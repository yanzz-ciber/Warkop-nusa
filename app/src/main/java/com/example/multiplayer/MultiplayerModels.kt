package com.example.multiplayer

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

@Keep
@IgnoreExtraProperties
data class RoomState(
  @DocumentId val id: String = "",
  val hostUid: String = "",
  val roomCode: String = "",
  val status: String = "waiting",
  val memberUids: List<String> = emptyList(),
  val trainT: Double = 0.0,
  val trainThrottle: Long = 0L,
  val trainHp: Double = 120.0,
  val trainMaxHp: Double = 120.0,
  val scrap: Long = 12L,
  val relicsCollected: Long = 0L,
  val relicMask: Long = 0L,
  val monsterHp: Double = 1800.0,
  val monsterMaxHp: Double = 1800.0,
  val monsterX: Double = -72.0,
  val monsterZ: Double = -45.0,
  val monsterYaw: Double = 0.0,
  val monsterState: String = "PATROL",
  val pendingDamage: Double = 0.0,
  @ServerTimestamp val createdAt: Timestamp? = null,
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class RoomPlayerState(
  @DocumentId val id: String = "",
  val userId: String = "",
  val roomId: String = "",
  val displayName: String = "Pemburu",
  val x: Double = 0.0,
  val y: Double = 0.0,
  val z: Double = -62.0,
  val yaw: Double = 0.0,
  val mode: String = "FOOT",
  val weapon: String = "rifle",
  val hp: Double = 100.0,
  val shooting: Boolean = false,
  @ServerTimestamp val createdAt: Timestamp? = null,
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

sealed interface UiState<out T> {
  data object Loading : UiState<Nothing>
  data class Success<T>(val data: T) : UiState<T>
  data class Error(val message: String) : UiState<Nothing>
}
