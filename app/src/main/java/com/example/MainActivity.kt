package com.example

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color as AndroidColor
import android.media.AudioManager
import android.os.Bundle
import android.speech.tts.TextToSpeech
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.ui.theme.MyApplicationTheme
import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import java.util.Locale

class MainActivity : ComponentActivity() {
  private var tts: TextToSpeech? = null
  private var ttsReady = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    tts =
      TextToSpeech(this) { status ->
        if (status == TextToSpeech.SUCCESS) {
          val idLocale = Locale("id", "ID")
          val res = tts?.setLanguage(idLocale)
          if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
            tts?.language = Locale.getDefault()
          }
          tts?.setSpeechRate(0.96f)
          tts?.setPitch(1.06f)
          ttsReady = true
        }
      }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
    )
    setContent {
      MyApplicationTheme(darkTheme = true, dynamicColor = false) {
        WarkopGameHost(
          onSpeak = { text, vol ->
            if (ttsReady && text.isNotBlank()) {
              val clampedVol = vol.coerceIn(0f, 1f)
              val params = Bundle().apply {
                putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, clampedVol)
                putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
              }
              tts?.speak(text, TextToSpeech.QUEUE_FLUSH, params, "npc_${System.currentTimeMillis()}")
            }
          },
          onExitApp = { finish() },
        )
      }
    }
  }

  override fun onDestroy() {
    tts?.stop()
    tts?.shutdown()
    tts = null
    super.onDestroy()
  }
}

private class WarkopAssetWebViewClient(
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
    val cleanPath = if (normalized.isEmpty()) "warkop/index.html" else normalized
    if (cleanPath.contains("..")) return null

    val isStaticMedia = cleanPath.endsWith(".mp3", ignoreCase = true) ||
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

private class WarkopJsBridge(
  private val context: Context,
  private val hostView: View,
  private val onSpeak: (String, Float) -> Unit,
  private val onReady: () -> Unit,
) {
  private val saveFile: File
    get() = File(context.filesDir, "warkop_3d_save.json")

  @JavascriptInterface
  fun hapticTap() {
    hostView.post { hostView.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP) }
  }

  @JavascriptInterface
  fun onGameReady() {
    hostView.post { onReady() }
  }

  @JavascriptInterface
  fun speakIndonesian(text: String) {
    hostView.post { onSpeak(text, 1.0f) }
  }

  @JavascriptInterface
  fun speakIndonesianWithVolume(text: String, volume: Float) {
    hostView.post { onSpeak(text, volume) }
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
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WarkopGameHost(onSpeak: (String, Float) -> Unit, onExitApp: () -> Unit) {
  var isGameReady by remember { mutableStateOf(false) }
  var loadError by remember { mutableStateOf<String?>(null) }
  var showExitDialog by remember { mutableStateOf(false) }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }

  LaunchedEffect(Unit) {
    kotlinx.coroutines.delay(2500)
    isGameReady = true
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
      wv.evaluateJavascript("(function(){return window.__onAndroidBack ? window.__onAndroidBack() : 'exit';})()") { result ->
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

  Box(modifier = Modifier.fillMaxSize().background(Color(0xFF1A0F0A))) {
    AndroidView(
      modifier = Modifier.fillMaxSize().testTag("warkop_webview"),
      factory = { ctx ->
        WebView(ctx).apply {
          layoutParams =
            ViewGroup.LayoutParams(
              ViewGroup.LayoutParams.MATCH_PARENT,
              ViewGroup.LayoutParams.MATCH_PARENT,
            )
          setBackgroundColor(AndroidColor.parseColor("#2B1810"))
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
                    "WarkopWebView",
                    "${consoleMessage.messageLevel()}: ${consoleMessage.message()} (${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})",
                  )
                }
                return true
              }
            }

          webViewClient =
            WarkopAssetWebViewClient(
              context = ctx,
              onPageLoaded = {
                evaluateJavascript(
                  "window.__setSafeInsets && window.__setSafeInsets($safeTopDp,$safeBottomDp,$safeLeftDp,$safeRightDp);",
                  null,
                )
              },
              onLoadError = { err ->
                Log.e("WarkopWebView", "Main frame load error: $err")
                loadError = err
                isGameReady = true
              },
            )

          addJavascriptInterface(
            WarkopJsBridge(ctx, this, onSpeak) { isGameReady = true },
            "AndroidBridge",
          )

          loadUrl("https://appassets.androidplatform.net/assets/warkop/index.html")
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
        modifier = Modifier.fillMaxSize().background(Color(0xFF2B1810)).padding(24.dp),
        contentAlignment = Alignment.Center,
      ) {
        Text(
          text = "Gagal memuat tampilan game: $loadError",
          color = Color(0xFFF6C469),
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
                colors = listOf(Color(0xFF2B1810), Color(0xFF160B07))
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
            text = "WARKOP 3D INDONESIA",
            color = Color(0xFFF6C469),
            fontSize = 24.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 1.5.sp,
          )
          Spacer(modifier = Modifier.height(8.dp))
          Text(
            text = "Menyiapkan dunia 3D & menyeduh kopi...",
            color = Color(0xFFE7D4C0),
            fontSize = 14.sp,
          )
          Spacer(modifier = Modifier.height(24.dp))
          CircularProgressIndicator(
            modifier = Modifier.size(40.dp),
            color = Color(0xFFF6C469),
            trackColor = Color(0xFF4A2E20),
          )
        }
      }
    }
  }

  if (showExitDialog) {
    AlertDialog(
      onDismissRequest = { showExitDialog = false },
      containerColor = Color(0xFF291811),
      titleContentColor = Color(0xFFF6C469),
      textContentColor = Color(0xFFEAD9C8),
      title = { Text("Keluar dari Warkop 3D?", fontWeight = FontWeight.Bold) },
      text = {
        Text(
          "Progres usaha warkop akan disimpan otomatis sebelum menutup permainan.",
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
          Text("Simpan & Keluar", color = Color(0xFFF6C469), fontWeight = FontWeight.Bold)
        }
      },
      dismissButton = {
        TextButton(
          onClick = { showExitDialog = false },
          modifier = Modifier.testTag("cancel_exit_button"),
        ) {
          Text("Lanjut Main", color = Color(0xFFD0BFB0))
        }
      },
    )
  }
}
