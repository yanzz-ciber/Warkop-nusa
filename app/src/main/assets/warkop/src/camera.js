// Sistem Kamera 3D yang Halus dan Nyaman:
// Mendukung Third-Person Orbit dengan damping halus + perlindungan tabrakan lantai/atap,
// serta First-Person setinggi mata karakter.

import * as THREE from '../vendor/three.module.min.js';

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'third_person'; // 'third_person' | 'first_person'
    this.yaw = 0.0;
    this.pitch = 0.48;
    this.targetYaw = 0.0;
    this.targetPitch = 0.48;
    this.distance = 8.2;
    this.sensMult = 1.0;

    this.currentPos = new THREE.Vector3(0, 5.2, 6.2);
    this.currentLook = new THREE.Vector3(0, 1.2, -1.5);
  }

  toggleMode() {
    this.mode = this.mode === 'third_person' ? 'first_person' : 'third_person';
    if (this.mode === 'first_person') {
      this.targetPitch = Math.max(-1.38, Math.min(1.38, this.targetPitch - 0.35));
    } else {
      this.targetPitch = 0.42;
    }
    return this.mode;
  }

  resetView() {
    this.targetYaw = 0.0;
    this.targetPitch = this.mode === 'first_person' ? 0.0 : 0.42;
  }

  rotate(deltaX, deltaY) {
    const mult = this.sensMult || 1.0;
    const sens = (this.mode === 'first_person' ? 0.005 : 0.0058) * mult;
    // Geser kanan (deltaX > 0) -> kamera menoleh ke kanan (yaw mengecil)
    this.targetYaw -= deltaX * sens;
    if (this.mode === 'first_person') {
      // Geser atas (deltaY < 0) -> menoleh ke atas penuh hingga langit, geser bawah -> nunduk ke lantai
      this.targetPitch = Math.max(-1.38, Math.min(1.38, this.targetPitch - deltaY * 0.0052 * mult));
    } else {
      // Geser bawah (deltaY > 0) -> kamera naik hingga menengok lurus ke bawah (-81 deg);
      // Geser atas (deltaY < 0) -> kamera turun sejajar badan hingga menengok ke atas atap/langit
      this.targetPitch = Math.max(-0.55, Math.min(1.42, this.targetPitch + deltaY * 0.0055 * mult));
    }
  }

  update(dt, playerPos) {
    const rotSmooth = 1 - Math.exp(-16 * dt);
    this.yaw += (this.targetYaw - this.yaw) * rotSmooth;
    this.pitch += (this.targetPitch - this.pitch) * rotSmooth;

    const posSmooth = 1 - Math.exp(-11 * dt);

    if (this.mode === 'first_person') {
      const eyePos = new THREE.Vector3(playerPos.x, playerPos.y + 1.68, playerPos.z);
      const lookDir = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
      this.currentPos.lerp(eyePos, 1 - Math.exp(-22 * dt));
      const targetLook = this.currentPos.clone().add(lookDir.multiplyScalar(5));
      this.currentLook.lerp(targetLook, 1 - Math.exp(-22 * dt));
    } else {
      const horizDist = this.distance * Math.cos(this.pitch);
      const vertDist = this.distance * Math.sin(this.pitch);
      const desiredY = playerPos.y + 1.32 + vertDist;
      const clampedY = Math.max(0.45, desiredY);
      const lookLift = Math.max(0, 0.45 - desiredY);
      const targetPos = new THREE.Vector3(
        playerPos.x + Math.sin(this.yaw) * horizDist,
        clampedY,
        playerPos.z + Math.cos(this.yaw) * horizDist
      );
      const targetLook = new THREE.Vector3(
        playerPos.x,
        playerPos.y + 1.25 + lookLift * 1.15,
        playerPos.z
      );

      this.currentPos.lerp(targetPos, posSmooth);
      this.currentLook.lerp(targetLook, posSmooth);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
