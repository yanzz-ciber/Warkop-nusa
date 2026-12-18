package com.example

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Color as AndroidColor
import android.os.Bundle
import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.credentials.CredentialManager
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.multiplayer.AuthScreen
import com.example.multiplayer.MultiplayerRepository
import com.example.multiplayer.MultiplayerViewModel
import com.example.multiplayer.authStateFlow
import com.example.multiplayer.signOutUserSession
import com.example.ui.theme.MyApplicationTheme
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import org.json.JSONObject

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
    )
    setContent {
      MyApplicationTheme(darkTheme = true, dynamicColor = false) {
        KeretaTerorApp(onExitApp = { finish() })
      }
    }
  }
}

@Composable
fun KeretaTerorApp(onExitApp: () -> Unit) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  val credentialManager = remember(context) { CredentialManager.create(context) }
  val currentUser by Firebase.auth.authStateFlow().collectAsStateWithLifecycle(
    initialValue = Firebase.auth.currentUser
  )

  val user = currentUser
  if (user == null) {
    AuthScreen(onAuthSuccess = {})
  } else {
    key(user.uid) {
      val viewModel: MultiplayerViewModel =
        viewModel(
          key = user.uid,
          factory =
            viewModelFactory {
              initializer {
                val appCtx = context.applicationContext
                val dbId = appCtx.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(dbId)
                val repo = MultiplayerRepository(db)
                val name =
                  user.displayName?.takeIf { it.isNotBlank() }
                    ?: user.email?.substringBefore('@')?.takeIf { it.isNotBlank() }
                    ?: "Pemburu"
                MultiplayerViewModel(
                  repository = repo,
                  currentUserId = user.uid,
                  displayName = name,
                )
              }
            },
        )

      KeretaTerorHost(
        viewModel = viewModel,
        onSignOut = {
          viewModel.leaveRoom()
          signOutUserSession(credentialManager, scope)
        },
        onExitApp = onExitApp,
      )
    }
  }
}

private class GameAssetWebViewClient(
  private val context: Context,
  private val onPageLoaded: () -> Unit,
  private val onLoadError: (String) -> Unit,
) : WebViewClient() {

  override fun shouldInterceptRequest(
    view: WebView?,
    request: WebResourceRequest?,
  ): WebResourceResponse? {
    val url = request?.url ?: return null
    if (url.host != "appassets.androidplatform.net") return null

    val rawPath = url.path?.trimStart('/') ?: ""
    val normalized = rawPath.removePrefix("assets/")
    val cleanPath = if (normalized.isEmpty()) "kereta_teror/index.html" else normalized
    if (cleanPath.contains("..")) return null

    val isStaticMedia =
      cleanPath.endsWith(".mp3", ignoreCase = true) ||
        cleanPath.endsWith(".png", ignoreCase = true) ||
        cleanPath.endsWith(".jpg", ignoreCase = true)
    val headers =
      mapOf(
        "Access-Control-Allow-Origin" to "*",
        "Cache-Control" to if (isStaticMedia) "public, max-age=86400" else "no-cache",
      )
    return try {
      val stream = context.assets.open(cleanPath)
      val mimeType = guessMimeType(cleanPath)
      WebResourceResponse(mimeType, "UTF-8", 200, "OK", headers, stream)
    } catch (_: IOException) {
      WebResourceResponse(
        "text/plain",
        "UTF-8",
        404,
        "Not Found",
        headers,
        ByteArrayInputStream(ByteArray(0)),
      )
    }
  }

  override fun onReceivedError(
    view: WebView?,
    request: WebResourceRequest?,
    error: WebResourceError?,
  ) {
    super.onReceivedError(view, request, error)
    if (request?.isForMainFrame == true) {
      onLoadError("${error?.errorCode}: ${error?.description}")
    }
  }

  override fun onPageFinished(view: WebView?, url: String?) {
    super.onPageFinished(view, url)
    onPageLoaded()
  }

  private fun guessMimeType(path: String): String =
    when {
      path.endsWith(".html", ignoreCase = true) -> "text/html"
      path.endsWith(".js", ignoreCase = true) || path.endsWith(".mjs", ignoreCase = true) ->
        "application/javascript"
      path.endsWith(".css", ignoreCase = true) -> "text/css"
      path.endsWith(".json", ignoreCase = true) -> "application/json"
      path.endsWith(".png", ignoreCase = true) -> "image/png"
      path.endsWith(".jpg", ignoreCase = true) || path.endsWith(".jpeg", ignoreCase = true) ->
        "image/jpeg"
      path.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
      path.endsWith(".wav", ignoreCase = true) -> "audio/wav"
      path.endsWith(".mp3", ignoreCase = true) -> "audio/mpeg"
      path.endsWith(".woff2", ignoreCase = true) -> "font/woff2"
      else -> "application/octet-stream"
    }
}

private class GameJsBridge(
  private val context: Context,
  private val hostView: View,
  private val viewModel: MultiplayerViewModel,
  private val onSignOut: () -> Unit,
  private val onReady: () -> Unit,
) {
  private val saveFile: File
    get() = File(context.filesDir, "kereta_teror_save.json")

  @JavascriptInterface
  fun hapticTap() {
    hostView.post { hostView.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP) }
  }

  @JavascriptInterface
  fun hapticHeavy() {
    hostView.post { hostView.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS) }
  }

  @JavascriptInterface
  fun onGameReady() {
    hostView.post { onReady() }
  }

  @JavascriptInterface
  fun saveToDevice(json: String): Boolean {
    return try {
      saveFile.writeText(json, Charsets.UTF_8)
      true
    } catch (_: Exception) {
      false
    }
  }

  @JavascriptInterface
  fun loadFromDevice(): String {
    return try {
      if (saveFile.exists()) saveFile.readText(Charsets.UTF_8) else ""
    } catch (_: Exception) {
      ""
    }
  }

  @JavascriptInterface
  fun clearDeviceSave() {
    try {
      if (saveFile.exists()) saveFile.delete()
    } catch (_: Exception) {}
  }

  @JavascriptInterface
  fun getMultiplayerStateJson(): String = viewModel.multiplayerJsonFlow.value

  @JavascriptInterface
  fun createCoopRoom() {
    hostView.post { viewModel.createRoom() }
  }

  @JavascriptInterface
  fun joinCoopRoom(code: String) {
    hostView.post { viewModel.joinRoom(code) }
  }

  @JavascriptInterface
  fun startCoopRoom() {
    hostView.post { viewModel.startMatch() }
  }

  @JavascriptInterface
  fun leaveCoopRoom() {
    hostView.post { viewModel.leaveRoom() }
  }

  @JavascriptInterface
  fun pushSelfPlayerJson(json: String) {
    hostView.post { viewModel.syncSelfFromJson(json) }
  }

  @JavascriptInterface
  fun pushHostWorldJson(json: String) {
    hostView.post { viewModel.syncHostWorldFromJson(json) }
  }

  @JavascriptInterface
  fun pushCoopActionJson(json: String) {
    hostView.post { viewModel.syncGuestActionFromJson(json) }
  }

  @JavascriptInterface
  fun copyRoomCode(code: String) {
    hostView.post {
      val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
      cm?.setPrimaryClip(ClipData.newPlainText("Kode Room Kereta Teror", code))
    }
  }

  @JavascriptInterface
  fun signOutUser() {
    hostView.post { onSignOut() }
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun KeretaTerorHost(
  viewModel: MultiplayerViewModel,
  onSignOut: () -> Unit,
  onExitApp: () -> Unit,
) {
  var isGameReady by remember { mutableStateOf(false) }
  var loadError by remember { mutableStateOf<String?>(null) }
  var showExitDialog by remember { mutableStateOf(false) }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }

  val multiplayerJson by viewModel.multiplayerJsonFlow.collectAsStateWithLifecycle()

  LaunchedEffect(Unit) {
    kotlinx.coroutines.delay(2500)
    isGameReady = true
  }

  LaunchedEffect(webViewRef, isGameReady, multiplayerJson) {
    val wv = webViewRef
    if (wv != null && isGameReady) {
      val quoted = JSONObject.quote(multiplayerJson)
      wv.evaluateJavascript(
        "window.__onMultiplayerState && window.__onMultiplayerState($quoted);",
        null,
      )
    }
  }

  val safePadding = WindowInsets.safeDrawing.asPaddingValues()
  val density = LocalDensity.current
  val layoutDirection = LocalLayoutDirection.current
  val safeTopDp = with(density) { safePadding.calculateTopPadding().value }
  val safeBottomDp = with(density) { safePadding.calculateBottomPadding().value }
  val safeLeftDp = with(density) { safePadding.calculateLeftPadding(layoutDirection).value }
  val safeRightDp = with(density) { safePadding.calculateRightPadding(layoutDirection).value }

  BackHandler {
    val wv = webViewRef
    if (wv != null) {
      wv.evaluateJavascript(
        "(function(){return window.__onAndroidBack ? window.__onAndroidBack() : 'exit';})()"
      ) { result ->
        if (result == null || !result.contains("handled")) {
          showExitDialog = true
        }
      }
    } else {
      showExitDialog = true
    }
  }

  val lifecycleOwner = LocalLifecycleOwner.current
  DisposableEffect(lifecycleOwner, webViewRef) {
    val observer = LifecycleEventObserver { _, event ->
      if (event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP) {
        webViewRef?.evaluateJavascript("window.__forceSave && window.__forceSave();", null)
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
  }

  DisposableEffect(webViewRef, safeTopDp, safeBottomDp, safeLeftDp, safeRightDp, isGameReady) {
    val wv = webViewRef
    if (wv != null && isGameReady) {
      wv.evaluateJavascript(
        "window.__setSafeInsets && window.__setSafeInsets($safeTopDp,$safeBottomDp,$safeLeftDp,$safeRightDp);",
        null,
      )
    }
    onDispose {}
  }

  Box(modifier = Modifier.fillMaxSize().background(Color(0xFF0E0607))) {
    AndroidView(
      modifier = Modifier.fillMaxSize().testTag("game_webview"),
      factory = { ctx ->
        WebView(ctx).apply {
          layoutParams =
            ViewGroup.LayoutParams(
              ViewGroup.LayoutParams.MATCH_PARENT,
              ViewGroup.LayoutParams.MATCH_PARENT,
            )
          setBackgroundColor(AndroidColor.parseColor("#0E0607"))
          setLayerType(View.LAYER_TYPE_HARDWARE, null)
          isFocusable = true
          isFocusableInTouchMode = true
          overScrollMode = View.OVER_SCROLL_NEVER

          settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            allowFileAccess = true
            allowContentAccess = true
          }

          webChromeClient =
            object : WebChromeClient() {
              override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                if (consoleMessage != null) {
                  Log.d(
                    "KeretaTerorWebView",
                    "${consoleMessage.messageLevel()}: ${consoleMessage.message()} (${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})",
                  )
                }
                return true
              }
            }

          webViewClient =
            GameAssetWebViewClient(
              context = ctx,
              onPageLoaded = {
                evaluateJavascript(
                  "window.__setSafeInsets && window.__setSafeInsets($safeTopDp,$safeBottomDp,$safeLeftDp,$safeRightDp);",
                  null,
                )
                val quoted = JSONObject.quote(viewModel.multiplayerJsonFlow.value)
                evaluateJavascript(
                  "window.__onMultiplayerState && window.__onMultiplayerState($quoted);",
                  null,
                )
              },
              onLoadError = { err ->
                Log.e("KeretaTerorWebView", "Main frame load error: $err")
                loadError = err
                isGameReady = true
              },
            )

          addJavascriptInterface(
            GameJsBridge(
              context = ctx,
              hostView = this,
              viewModel = viewModel,
              onSignOut = onSignOut,
            ) {
              isGameReady = true
            },
            "AndroidBridge",
          )

          loadUrl("https://appassets.androidplatform.net/assets/kereta_teror/index.html")
          webViewRef = this
        }
      },
      onRelease = { wv ->
        wv.evaluateJavascript("window.__forceSave && window.__forceSave();", null)
        wv.destroy()
      },
    )

    if (loadError != null) {
      Box(
        modifier = Modifier.fillMaxSize().background(Color(0xFF140708)).padding(24.dp),
        contentAlignment = Alignment.Center,
      ) {
        Text(
          text = "Gagal memuat tampilan game: $loadError",
          color = Color(0xFFFF6B5B),
          fontSize = 15.sp,
        )
      }
    }

    AnimatedVisibility(visible = !isGameReady, exit = fadeOut()) {
      Box(
        modifier =
          Modifier.fillMaxSize()
            .background(
              Brush.verticalGradient(
                colors = listOf(Color(0xFF1C090B), Color(0xFF0A0405))
              )
            )
            .padding(24.dp),
        contentAlignment = Alignment.Center,
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.Center,
        ) {
          Text(
            text = "KERETA TEROR 3D",
            color = Color(0xFFFF4B3E),
            fontSize = 26.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 2.sp,
          )
          Spacer(modifier = Modifier.height(8.dp))
          Text(
            text = "Menyiapkan rel berhantu & senjata kereta...",
            color = Color(0xFFE7D0CC),
            fontSize = 14.sp,
          )
          Spacer(modifier = Modifier.height(24.dp))
          CircularProgressIndicator(
            modifier = Modifier.size(40.dp),
            color = Color(0xFFFF4B3E),
            trackColor = Color(0xFF3E181A),
          )
        }
      }
    }
  }

  if (showExitDialog) {
    AlertDialog(
      onDismissRequest = { showExitDialog = false },
      containerColor = Color(0xFF1E0D0E),
      titleContentColor = Color(0xFFFF6A5E),
      textContentColor = Color(0xFFEAD7D4),
      title = { Text("Keluar dari Kereta Teror?", fontWeight = FontWeight.Bold) },
      text = {
        Text(
          "Progres berburu, senjata, dan rongsokan akan disimpan otomatis sebelum menutup permainan.",
          style = MaterialTheme.typography.bodyMedium,
        )
      },
      confirmButton = {
        TextButton(
          onClick = {
            webViewRef?.evaluateJavascript("window.__forceSave && window.__forceSave();") {
              showExitDialog = false
              onExitApp()
            } ?: run {
              showExitDialog = false
              onExitApp()
            }
          },
          modifier = Modifier.testTag("confirm_exit_button"),
        ) {
          Text("Simpan & Keluar", color = Color(0xFFFF6A5E), fontWeight = FontWeight.Bold)
        }
      },
      dismissButton = {
        TextButton(
          onClick = { showExitDialog = false },
          modifier = Modifier.testTag("cancel_exit_button"),
        ) {
          Text("Lanjut Main", color = Color(0xFFCBB8B5))
        }
      },
    )
  }
}
