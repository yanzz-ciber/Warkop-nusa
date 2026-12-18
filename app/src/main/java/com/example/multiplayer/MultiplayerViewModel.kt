package com.example.multiplayer

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.firestore.FirebaseFirestoreException
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.PI
import kotlin.random.Random
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

@OptIn(ExperimentalCoroutinesApi::class)
class MultiplayerViewModel(
  private val repository: MultiplayerRepository,
  val currentUserId: String,
  val displayName: String,
) : ViewModel() {

  private val _activeRoomId = MutableStateFlow<String?>(null)
  private val _isBusy = MutableStateFlow(false)
  private val _lastErrorMessage = MutableStateFlow<String?>(null)

  private val syncSelfInFlight = AtomicBoolean(false)
  private val syncHostInFlight = AtomicBoolean(false)

  val roomState: StateFlow<UiState<RoomState?>> =
    _activeRoomId
      .flatMapLatest { roomId ->
        if (roomId.isNullOrBlank()) {
          flowOf(UiState.Success(null))
        } else {
          repository
            .observeRoom(roomId)
            .map<RoomState?, UiState<RoomState?>> { UiState.Success(it) }
            .catch { error ->
              val firestoreError =
                generateSequence(error) { it.cause }
                  .filterIsInstance<FirebaseFirestoreException>()
                  .firstOrNull()
              if (firestoreError == null && error is CancellationException) throw error
              val rootError = firestoreError ?: error
              emit(UiState.Error(rootError.localizedMessage ?: "Gagal terhubung ke room"))
            }
        }
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000L),
        initialValue = UiState.Success(null),
      )

  private val teammatesState: StateFlow<List<RoomPlayerState>> =
    roomState
      .map { uiState ->
        val room = (uiState as? UiState.Success)?.data
        if (room == null) {
          null
        } else {
          room.id to room.memberUids.filter { it != currentUserId }.sorted()
        }
      }
      .distinctUntilChanged()
      .flatMapLatest { pair ->
        if (pair == null || pair.second.isEmpty()) {
          flowOf(emptyList())
        } else {
          val (roomId, otherUids) = pair
          combine(
            otherUids.map { uid ->
              repository.observePlayer(roomId, uid).catch { error ->
                val firestoreError =
                  generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                emit(null)
              }
            }
          ) { array ->
            array.filterNotNull()
          }
        }
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000L),
        initialValue = emptyList(),
      )

  val multiplayerJsonFlow: StateFlow<String> =
    combine(roomState, teammatesState, _activeRoomId, _isBusy, _lastErrorMessage) {
        roomUi,
        teammates,
        activeId,
        busy,
        err ->
        buildSnapshotJson(roomUi, teammates, activeId, busy, err)
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000L),
        initialValue = buildSnapshotJson(UiState.Success(null), emptyList(), null, false, null),
      )

  fun clearError() {
    _lastErrorMessage.value = null
  }

  fun createRoom() {
    if (_isBusy.value) return
    _lastErrorMessage.value = null
    _isBusy.value = true
    val code = generateRoomCode()
    viewModelScope.launch {
      val result = repository.createRoom(code, displayName)
      _isBusy.value = false
      result
        .onSuccess { createdId -> _activeRoomId.value = createdId }
        .onFailure { e -> _lastErrorMessage.value = e.localizedMessage ?: "Gagal membuat room." }
    }
  }

  fun joinRoom(rawCode: String) {
    if (_isBusy.value) return
    val cleanCode = rawCode.trim().uppercase().replace(Regex("[^A-Z0-9_-]"), "")
    if (cleanCode.length !in 3..16) {
      _lastErrorMessage.value = "Kode room harus 3-16 huruf/angka."
      return
    }
    _lastErrorMessage.value = null
    _isBusy.value = true
    viewModelScope.launch {
      val result = repository.joinRoom(cleanCode, displayName)
      _isBusy.value = false
      result
        .onSuccess { joinedId -> _activeRoomId.value = joinedId }
        .onFailure { e -> _lastErrorMessage.value = e.localizedMessage ?: "Gagal masuk room." }
    }
  }

  fun startMatch() {
    val roomId = _activeRoomId.value ?: return
    _lastErrorMessage.value = null
    viewModelScope.launch {
      repository.startRoomGame(roomId).onFailure { e ->
        _lastErrorMessage.value = e.localizedMessage ?: "Gagal memulai pertandingan."
      }
    }
  }

  fun leaveRoom() {
    val roomId = _activeRoomId.value
    _activeRoomId.value = null
    _lastErrorMessage.value = null
    if (!roomId.isNullOrBlank()) {
      viewModelScope.launch { repository.deleteSelfPlayer(roomId) }
    }
  }

  fun syncSelfFromJson(json: String) {
    val roomId = _activeRoomId.value ?: return
    if (!syncSelfInFlight.compareAndSet(false, true)) return
    viewModelScope.launch {
      try {
        val obj = JSONObject(json)
        val safeName = displayName.trim().ifEmpty { "Pemburu" }.take(32)
        val mode = obj.optString("mode", "FOOT").let { if (it == "TURRET") "TURRET" else "FOOT" }
        val weapon =
          obj.optString("weapon", "rifle").let {
            if (it in setOf("rifle", "shotgun", "mg", "rpg", "flame")) it else "rifle"
          }
        val payload =
          mapOf<String, Any>(
            "displayName" to safeName,
            "x" to obj.optDouble("x", 0.0).coerceIn(-195.0, 195.0),
            "y" to obj.optDouble("y", 0.0).coerceIn(-15.0, 45.0),
            "z" to obj.optDouble("z", -62.0).coerceIn(-195.0, 195.0),
            "yaw" to wrapAngle(obj.optDouble("yaw", 0.0)).coerceIn(-18.0, 18.0),
            "mode" to mode,
            "weapon" to weapon,
            "hp" to obj.optDouble("hp", 100.0).coerceIn(0.0, 200.0),
            "shooting" to obj.optBoolean("shooting", false),
          )
        repository.syncSelfPlayer(roomId, payload)
      } catch (e: CancellationException) {
        throw e
      } catch (_: Exception) {
        // Ignore malformed tick payloads; keep stream alive
      } finally {
        syncSelfInFlight.set(false)
      }
    }
  }

  fun syncHostWorldFromJson(json: String) {
    val roomId = _activeRoomId.value ?: return
    if (!syncHostInFlight.compareAndSet(false, true)) return
    viewModelScope.launch {
      try {
        val obj = JSONObject(json)
        val updates = mutableMapOf<String, Any>()
        if (obj.has("status")) {
          val st = obj.optString("status", "playing")
          if (st in setOf("waiting", "playing", "victory", "defeat")) {
            updates["status"] = st
          }
        }
        updates["trainT"] = obj.optDouble("trainT", 0.0).coerceIn(0.0, 1.0)
        updates["trainHp"] = obj.optDouble("trainHp", 120.0).coerceIn(0.0, 1000.0)
        updates["trainMaxHp"] = obj.optDouble("trainMaxHp", 120.0).coerceIn(100.0, 1000.0)
        if (obj.has("trainThrottle")) {
          updates["trainThrottle"] = obj.optLong("trainThrottle", 0L).coerceIn(-1L, 2L)
        }
        if (obj.has("scrap")) {
          updates["scrap"] = obj.optLong("scrap", 12L).coerceIn(0L, 99999L)
        }
        if (obj.has("relicsCollected")) {
          updates["relicsCollected"] = obj.optLong("relicsCollected", 0L).coerceIn(0L, 3L)
        }
        if (obj.has("relicMask")) {
          updates["relicMask"] = obj.optLong("relicMask", 0L).coerceIn(0L, 7L)
        }
        updates["monsterHp"] = obj.optDouble("monsterHp", 1800.0).coerceIn(0.0, 5000.0)
        updates["monsterMaxHp"] = obj.optDouble("monsterMaxHp", 1800.0).coerceIn(100.0, 5000.0)
        updates["monsterX"] = obj.optDouble("monsterX", -72.0).coerceIn(-195.0, 195.0)
        updates["monsterZ"] = obj.optDouble("monsterZ", -45.0).coerceIn(-195.0, 195.0)
        updates["monsterYaw"] = wrapAngle(obj.optDouble("monsterYaw", 0.0)).coerceIn(-18.0, 18.0)
        val mState = obj.optString("monsterState", "PATROL")
        updates["monsterState"] =
          if (mState in setOf("PATROL", "CHASE", "RETREAT", "FINAL_BOSS", "DEAD")) {
            mState
          } else {
            "PATROL"
          }
        repository.syncHostWorld(roomId, updates)
      } catch (e: CancellationException) {
        throw e
      } catch (_: Exception) {
        // Ignore malformed host sync payloads
      } finally {
        syncHostInFlight.set(false)
      }
    }
  }

  fun syncGuestActionFromJson(json: String) {
    val roomId = _activeRoomId.value ?: return
    viewModelScope.launch {
      try {
        val obj = JSONObject(json)
        val damageInc = obj.optDouble("damageIncrement", 0.0).coerceIn(0.0, 1000.0)
        val throttle =
          if (obj.has("throttle") && !obj.isNull("throttle")) {
            obj.optLong("throttle", 0L).coerceIn(-1L, 2L)
          } else {
            null
          }
        val scrapDelta =
          if (obj.has("scrapDelta") && !obj.isNull("scrapDelta")) {
            obj.optLong("scrapDelta", 0L).coerceIn(-500L, 500L)
          } else {
            null
          }
        val relicMask =
          if (obj.has("relicMask") && !obj.isNull("relicMask")) {
            obj.optLong("relicMask", 0L).coerceIn(0L, 7L)
          } else {
            null
          }
        val relicsCount =
          if (obj.has("relicsCount") && !obj.isNull("relicsCount")) {
            obj.optLong("relicsCount", 0L).coerceIn(0L, 3L)
          } else {
            null
          }
        val summonBoss = obj.optBoolean("summonBoss", false)

        repository.syncGuestCombatAction(
          roomId = roomId,
          damageIncrement = damageInc,
          throttle = throttle,
          scrapDelta = scrapDelta,
          relicMask = relicMask,
          relicsCount = relicsCount,
          summonBoss = summonBoss,
        )
      } catch (e: CancellationException) {
        throw e
      } catch (_: Exception) {
        // Ignore malformed guest action payloads
      }
    }
  }

  private fun buildSnapshotJson(
    roomUi: UiState<RoomState?>,
    teammates: List<RoomPlayerState>,
    activeId: String?,
    busy: Boolean,
    localErr: String?,
  ): String {
    val root = JSONObject()
    root.put("selfUid", currentUserId)
    root.put("displayName", displayName)
    root.put("activeRoomId", activeId ?: JSONObject.NULL)
    root.put("busy", busy)

    val streamErr = (roomUi as? UiState.Error)?.message
    val finalErr = localErr ?: streamErr
    root.put("error", finalErr ?: JSONObject.NULL)

    val room = (roomUi as? UiState.Success)?.data
    if (room != null) {
      val roomObj = JSONObject()
      roomObj.put("id", room.id)
      roomObj.put("hostUid", room.hostUid)
      roomObj.put("roomCode", room.roomCode)
      roomObj.put("status", room.status)
      roomObj.put("memberUids", JSONArray(room.memberUids))
      roomObj.put("trainT", room.trainT)
      roomObj.put("trainThrottle", room.trainThrottle)
      roomObj.put("trainHp", room.trainHp)
      roomObj.put("trainMaxHp", room.trainMaxHp)
      roomObj.put("scrap", room.scrap)
      roomObj.put("relicsCollected", room.relicsCollected)
      roomObj.put("relicMask", room.relicMask)
      roomObj.put("monsterHp", room.monsterHp)
      roomObj.put("monsterMaxHp", room.monsterMaxHp)
      roomObj.put("monsterX", room.monsterX)
      roomObj.put("monsterZ", room.monsterZ)
      roomObj.put("monsterYaw", room.monsterYaw)
      roomObj.put("monsterState", room.monsterState)
      roomObj.put("pendingDamage", room.pendingDamage)
      root.put("room", roomObj)
    } else {
      root.put("room", JSONObject.NULL)
    }

    val arr = JSONArray()
    teammates.forEach { p ->
      val po = JSONObject()
      po.put("userId", p.userId)
      po.put("displayName", p.displayName)
      po.put("x", p.x)
      po.put("y", p.y)
      po.put("z", p.z)
      po.put("yaw", p.yaw)
      po.put("mode", p.mode)
      po.put("weapon", p.weapon)
      po.put("hp", p.hp)
      po.put("shooting", p.shooting)
      arr.put(po)
    }
    root.put("players", arr)
    return root.toString()
  }

  private fun generateRoomCode(): String {
    val chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return buildString(6) {
      repeat(6) { append(chars[Random.nextInt(chars.length)]) }
    }
  }

  private fun wrapAngle(rad: Double): Double {
    if (!rad.isFinite()) return 0.0
    var a = rad % (2.0 * PI)
    if (a > PI) a -= 2.0 * PI
    if (a < -PI) a += 2.0 * PI
    return a
  }
}
