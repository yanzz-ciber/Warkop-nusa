package com.example.multiplayer

import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await

class MultiplayerRepository(private val db: FirebaseFirestore) {
  private val auth = Firebase.auth

  private fun requireUserId(): String =
    auth.currentUser?.uid
      ?: throw IllegalStateException("Harus login Google terlebih dahulu.")

  fun observeRoom(roomId: String): Flow<RoomState?> = flow {
    val uid = requireUserId()
    val docRef = db.collection("rooms").document(roomId)
    emitAll(
      docRef
        .snapshots()
        .map { snap ->
          snap.toObject(RoomState::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
        }
        .catch { error ->
          val fsErr =
            generateSequence(error) { it.cause }
              .filterIsInstance<FirebaseFirestoreException>()
              .firstOrNull()
          if (fsErr == null && error is CancellationException) throw error
          val toLog = fsErr ?: (error as? Exception)
          if (toLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(toLog, OperationType.GET, docRef.path)
          }
          throw error
        }
    )
  }

  fun observePlayer(roomId: String, playerId: String): Flow<RoomPlayerState?> = flow {
    val uid = requireUserId()
    val docRef = db.collection("rooms").document(roomId).collection("players").document(playerId)
    emitAll(
      docRef
        .snapshots()
        .map { snap ->
          snap.toObject(
            RoomPlayerState::class.java,
            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE,
          )
        }
        .catch { error ->
          val fsErr =
            generateSequence(error) { it.cause }
              .filterIsInstance<FirebaseFirestoreException>()
              .firstOrNull()
          if (fsErr == null && error is CancellationException) throw error
          val toLog = fsErr ?: (error as? Exception)
          if (toLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(toLog, OperationType.GET, docRef.path)
          }
          throw error
        }
    )
  }

  suspend fun createRoom(roomCode: String, displayName: String): Result<String> {
    val cleanCode = roomCode.trim().uppercase()
    var path = "rooms/$cleanCode"
    return try {
      val uid = requireUserId()
      require(cleanCode.length in 3..16) { "Kode room harus 3-16 karakter." }
      val roomRef = db.collection("rooms").document(cleanCode)
      path = roomRef.path

      val roomPayload =
        mapOf(
          "hostUid" to uid,
          "roomCode" to cleanCode,
          "status" to "waiting",
          "memberUids" to listOf(uid),
          "trainT" to 0.0,
          "trainThrottle" to 0L,
          "trainHp" to 120.0,
          "trainMaxHp" to 120.0,
          "scrap" to 12L,
          "relicsCollected" to 0L,
          "relicMask" to 0L,
          "monsterHp" to 1800.0,
          "monsterMaxHp" to 1800.0,
          "monsterX" to -72.0,
          "monsterZ" to -45.0,
          "monsterYaw" to 0.0,
          "monsterState" to "PATROL",
          "pendingDamage" to 0.0,
          "createdAt" to FieldValue.serverTimestamp(),
          "updatedAt" to FieldValue.serverTimestamp(),
        )
      roomRef.set(roomPayload).await()

      val playerRef = roomRef.collection("players").document(uid)
      path = playerRef.path
      playerRef.set(initialPlayerPayload(uid, cleanCode, displayName)).await()
      Result.success(cleanCode)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.CREATE, path)
      Result.failure(e)
    }
  }

  suspend fun joinRoom(roomCode: String, displayName: String): Result<String> {
    val cleanCode = roomCode.trim().uppercase()
    var path = "rooms/$cleanCode"
    return try {
      val uid = requireUserId()
      require(cleanCode.length in 3..16) { "Kode room tidak valid." }
      val roomRef = db.collection("rooms").document(cleanCode)
      path = roomRef.path
      val snap = roomRef.get().await()
      if (!snap.exists()) {
        return Result.failure(IllegalArgumentException("Room $cleanCode tidak ditemukan."))
      }
      val room =
        snap.toObject(RoomState::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
          ?: return Result.failure(IllegalStateException("Gagal membaca data room."))

      if (room.status == "victory" || room.status == "defeat") {
        return Result.failure(IllegalStateException("Pertandingan di room ini sudah selesai."))
      }
      if (uid !in room.memberUids) {
        if (room.memberUids.size >= 4) {
          return Result.failure(IllegalStateException("Room sudah penuh (maksimal 4 pemain)."))
        }
        roomRef
          .update(
            mapOf(
              "memberUids" to FieldValue.arrayUnion(uid),
              "updatedAt" to FieldValue.serverTimestamp(),
            )
          )
          .await()
      }

      val playerRef = roomRef.collection("players").document(uid)
      path = playerRef.path
      val existingPlayer = playerRef.get().await()
      if (!existingPlayer.exists()) {
        playerRef.set(initialPlayerPayload(uid, cleanCode, displayName)).await()
      }
      Result.success(cleanCode)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  suspend fun startRoomGame(roomId: String): Result<Unit> {
    val path = "rooms/$roomId"
    return try {
      requireUserId()
      db.collection("rooms")
        .document(roomId)
        .update(
          mapOf(
            "status" to "playing",
            "updatedAt" to FieldValue.serverTimestamp(),
          )
        )
        .await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  suspend fun syncHostWorld(roomId: String, updates: Map<String, Any>): Result<Unit> {
    val path = "rooms/$roomId"
    return try {
      requireUserId()
      val payload = HashMap(updates)
      payload["updatedAt"] = FieldValue.serverTimestamp()
      db.collection("rooms").document(roomId).update(payload).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  suspend fun syncGuestCombatAction(
    roomId: String,
    damageIncrement: Double,
    throttle: Long?,
    scrapDelta: Long?,
    relicMask: Long?,
    relicsCount: Long?,
    summonBoss: Boolean,
  ): Result<Unit> {
    val path = "rooms/$roomId"
    return try {
      requireUserId()
      val payload = mutableMapOf<String, Any>("updatedAt" to FieldValue.serverTimestamp())
      if (damageIncrement > 0.0) {
        payload["pendingDamage"] = FieldValue.increment(damageIncrement)
      }
      if (throttle != null) payload["trainThrottle"] = throttle
      if (scrapDelta != null && scrapDelta != 0L) {
        payload["scrap"] = FieldValue.increment(scrapDelta)
      }
      if (relicMask != null && relicsCount != null) {
        payload["relicMask"] = relicMask
        payload["relicsCollected"] = relicsCount
      }
      if (summonBoss) {
        payload["monsterState"] = "FINAL_BOSS"
      }
      if (payload.size <= 1) return Result.success(Unit)
      db.collection("rooms").document(roomId).update(payload).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  suspend fun syncSelfPlayer(roomId: String, updates: Map<String, Any>): Result<Unit> {
    var path = "rooms/$roomId/players"
    return try {
      val uid = requireUserId()
      path = "rooms/$roomId/players/$uid"
      val payload = HashMap(updates)
      payload["updatedAt"] = FieldValue.serverTimestamp()
      db.collection("rooms").document(roomId).collection("players").document(uid).update(payload).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  suspend fun deleteSelfPlayer(roomId: String): Result<Unit> {
    var path = "rooms/$roomId/players"
    return try {
      val uid = requireUserId()
      path = "rooms/$roomId/players/$uid"
      db.collection("rooms").document(roomId).collection("players").document(uid).delete().await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.DELETE, path)
      Result.failure(e)
    }
  }

  private fun initialPlayerPayload(uid: String, roomId: String, displayName: String): Map<String, Any> {
    val safeName = displayName.trim().ifEmpty { "Pemburu" }.take(32)
    return mapOf(
      "userId" to uid,
      "roomId" to roomId,
      "displayName" to safeName,
      "x" to 0.0,
      "y" to 0.0,
      "z" to -62.0,
      "yaw" to 0.0,
      "mode" to "FOOT",
      "weapon" to "rifle",
      "hp" to 100.0,
      "shooting" to false,
      "createdAt" to FieldValue.serverTimestamp(),
      "updatedAt" to FieldValue.serverTimestamp(),
    )
  }
}
