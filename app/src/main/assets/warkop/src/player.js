// Karakter Pemain 3D: Mendukung Skin Kustom, Ekspresi Wajah Dinamis, serta Animasi Berjalan, Berlari, Memasak, dan Menyajikan.

import * as THREE from '../vendor/three.module.min.js';
import { getFaceTexture } from './textures.js';

export const PLAYER_SKINS = [
  {
    id: 'barista_klasik',
    name: 'Barista Klasik',
    shirt: 0x1e293b,
    apron: 0xb45309,
    pants: 0x334155,
    cap: 0x78350f,
    skin: '#d8a373',
    hair: '#1e1b18',
    icon: '☕',
  },
  {
    id: 'juragan_batik',
    name: 'Juragan Batik',
    shirt: 0x7c2d12,
    apron: 0xf59e0b,
    pants: 0x1c1917,
    cap: 0x0f172a,
    skin: '#cf9663',
    hair: '#111827',
    icon: '🇮🇩',
  },
  {
    id: 'anak_senja',
    name: 'Anak Kopi Senja',
    shirt: 0x0f766e,
    apron: 0xfef3c7,
    pants: 0x1e293b,
    cap: 0xd97706,
    skin: '#e0af82',
    hair: '#3b2416',
    icon: '🧢',
  },
  {
    id: 'koki_nusantara',
    name: 'Koki Nusantara',
    shirt: 0xf8fafc,
    apron: 0xdc2626,
    pants: 0x1f2937,
    cap: 0xf8fafc,
    skin: '#d8a373',
    hair: '#1e1b18',
    icon: '👨‍🍳',
  },
];

export class PlayerController {
  constructor(scene, initialSkinId = 'barista_klasik') {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(0, 0, -1.5);
    scene.add(this.group);

    this.speedWalk = 4.8;
    this.speedRun = 7.8;
    this.isRunning = false;
    this.state = 'idle'; // 'idle' | 'walk' | 'run' | 'cook' | 'serve' | 'pickup'
    this.expression = 'happy';
    this.skinId = initialSkinId;
    this.animTime = 0;

    this.carriedOrder = null;

    this._buildCharacterMesh();
    this.applySkin(this.skinId);
  }

  _buildCharacterMesh() {
    this.skinMat = new THREE.MeshStandardMaterial({ color: 0xd8a373, roughness: 0.7 });
    this.shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    this.apronMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
    this.pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    this.capMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
    this.faceMat = new THREE.MeshStandardMaterial({
      map: getFaceTexture('#d8a373', 'happy', '#1e1b18'),
      roughness: 0.65,
    });

    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.7, 0.32), this.shirtMat);
    this.torso.position.y = 1.08;
    this.torso.castShadow = true;
    this.group.add(this.torso);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.06), this.apronMat);
    apron.position.set(0, -0.05, 0.16);
    this.torso.add(apron);

    // Kepala dengan wajah ekspresif di sisi depan (+Z)
    const headMats = [
      this.skinMat, // +X
      this.skinMat, // -X
      this.skinMat, // +Y
      this.skinMat, // -Y
      this.faceMat, // +Z (wajah depan)
      this.skinMat, // -Z
    ];
    this.head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), headMats);
    this.head.position.y = 0.63;
    this.head.castShadow = true;
    this.torso.add(this.head);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.44), this.capMat);
    cap.position.set(0, 0.21, 0);
    this.head.add(cap);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.2), this.capMat);
    visor.position.set(0, 0.15, 0.26);
    this.head.add(visor);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.37, 0.26, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), this.skinMat);
    lArmMesh.position.y = -0.24;
    lArmMesh.castShadow = true;
    this.leftArm.add(lArmMesh);
    this.torso.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.37, 0.26, 0);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), this.skinMat);
    rArmMesh.position.y = -0.24;
    rArmMesh.castShadow = true;
    this.rightArm.add(rArmMesh);
    this.torso.add(this.rightArm);

    // Nampan saji
    this.tray = new THREE.Group();
    this.tray.position.set(0, -0.04, 0.52);
    const trayPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.26, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.4 })
    );
    this.tray.add(trayPlate);
    const foodObj = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b })
    );
    foodObj.position.set(-0.08, 0.1, 0);
    this.tray.add(foodObj);
    const cupObj = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.06, 0.18, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03 })
    );
    cupObj.position.set(0.12, 0.11, 0);
    this.tray.add(cupObj);
    this.tray.visible = false;
    this.torso.add(this.tray);

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.15, 0.72, 0);
    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), this.pantsMat);
    lLegMesh.position.y = -0.36;
    lLegMesh.castShadow = true;
    this.leftLeg.add(lLegMesh);
    this.group.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.15, 0.72, 0);
    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), this.pantsMat);
    rLegMesh.position.y = -0.36;
    rLegMesh.castShadow = true;
    this.rightLeg.add(rLegMesh);
    this.group.add(this.rightLeg);
  }

  applySkin(skinId) {
    const skin = PLAYER_SKINS.find((s) => s.id === skinId) || PLAYER_SKINS[0];
    this.skinId = skin.id;
    this.shirtMat.color.setHex(skin.shirt);
    this.apronMat.color.setHex(skin.apron);
    this.pantsMat.color.setHex(skin.pants);
    this.capMat.color.setHex(skin.cap);
    this.skinMat.color.set(skin.skin);
    this._refreshFace();
  }

  setExpression(expr) {
    if (this.expression === expr) return;
    this.expression = expr;
    this._refreshFace();
  }

  _refreshFace() {
    const skin = PLAYER_SKINS.find((s) => s.id === this.skinId) || PLAYER_SKINS[0];
    this.faceMat.map = getFaceTexture(skin.skin, this.expression, skin.hair);
    this.faceMat.needsUpdate = true;
  }

  setActionState(actionState) {
    this.state = actionState;
    if (actionState === 'cook') this.setExpression('cooking');
    else if (actionState === 'serve') this.setExpression('happy');
    else this.setExpression('happy');
  }

  setVisibleForFirstPerson(isFirstPerson) {
    this.group.visible = !isFirstPerson;
  }

  update(dt, moveInput, cameraYaw, colliders, worldBounds, stairInfo = null) {
    this.animTime += dt;

    const inputMag = Math.hypot(moveInput.x, moveInput.y);
    const isMoving = inputMag > 0.08 && this.state !== 'cook';
    const currentFloor = stairInfo && this.group.position.y > stairInfo.topY * 0.5 ? 1 : 0;

    if (isMoving) {
      const speed = this.isRunning ? this.speedRun : this.speedWalk;
      // Selaraskan arah gerak 100% terhadap arah kamera (atas = menjauh dari kamera)
      const forwardX = -Math.sin(cameraYaw);
      const forwardZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);

      let vx = rightX * moveInput.x + forwardX * -moveInput.y;
      let vz = rightZ * moveInput.x + forwardZ * -moveInput.y;
      const len = Math.hypot(vx, vz) || 1;
      vx = (vx / len) * speed * Math.min(1, inputMag);
      vz = (vz / len) * speed * Math.min(1, inputMag);

      const curX = this.group.position.x;
      const curZ = this.group.position.z;
      const curY = this.group.position.y;
      const activeBounds = currentFloor === 1 && stairInfo?.floor2Bounds ? stairInfo.floor2Bounds : worldBounds;

      const nextX = curX + vx * dt;
      if (!this._hitsCollider(nextX, curZ, curY, colliders, activeBounds, currentFloor, stairInfo)) {
        this.group.position.x = nextX;
      }
      const nextZ = curZ + vz * dt;
      if (!this._hitsCollider(this.group.position.x, nextZ, curY, colliders, activeBounds, currentFloor, stairInfo)) {
        this.group.position.z = nextZ;
      }

      const targetRot = Math.atan2(vx, vz);
      let diff = targetRot - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, dt * 13);

      this.state = this.isRunning ? 'run' : 'walk';
      this.setExpression(this.isRunning ? 'waiting' : 'happy');
    } else if (this.state === 'walk' || this.state === 'run') {
      this.state = 'idle';
      this.setExpression('happy');
    }

    // Penyesuaian ketinggian Y otomatis saat menaiki / menuruni tangga ke Lantai 2
    if (stairInfo) {
      const px = this.group.position.x;
      const pz = this.group.position.z;
      const onStairX = px >= stairInfo.minX && px <= stairInfo.maxX;
      const onStairZ = pz >= stairInfo.topZ && pz <= stairInfo.bottomZ;
      if (onStairX && onStairZ) {
        const t = Math.max(0, Math.min(1, (stairInfo.bottomZ - pz) / (stairInfo.bottomZ - stairInfo.topZ)));
        this.group.position.y = t * stairInfo.topY;
      } else if (this.group.position.y > stairInfo.topY * 0.5) {
        this.group.position.y = stairInfo.topY;
      } else {
        this.group.position.y = 0;
      }
    } else {
      this.group.position.y = 0;
    }

    this._animate(dt);
  }

  _hitsCollider(x, z, y, colliders, bounds, currentFloor = 0, stairInfo = null) {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return true;
    // Jangan menabrak batas lantai atas saat masih di tangga
    const inStair =
      stairInfo &&
      x >= stairInfo.minX - 0.1 &&
      x <= stairInfo.maxX + 0.1 &&
      z >= stairInfo.topZ - 0.2 &&
      z <= stairInfo.bottomZ + 0.2;

    const r = 0.36;
    for (const c of colliders) {
      const cFloor = c.floor ?? 0;
      if (cFloor !== 'all' && cFloor !== currentFloor) continue;
      if (inStair && c.allowOnStair) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  _animate(dt) {
    this.tray.visible = !!this.carriedOrder;
    const lerp = (a, b, t) => a + (b - a) * Math.min(1, t);

    if (this.state === 'walk' || this.state === 'run') {
      const freq = this.state === 'run' ? 12 : 8;
      const amp = this.state === 'run' ? 0.8 : 0.55;
      const swing = Math.sin(this.animTime * freq) * amp;

      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;

      if (this.carriedOrder) {
        this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, -1.05, dt * 10);
        this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, -1.05, dt * 10);
      } else {
        this.leftArm.rotation.x = -swing * 0.8;
        this.rightArm.rotation.x = swing * 0.8;
      }
      this.torso.position.y = 1.08 + Math.abs(Math.cos(this.animTime * freq)) * 0.05;
    } else if (this.state === 'cook') {
      this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, 0, dt * 8);
      this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, 0, dt * 8);
      this.rightArm.rotation.x = -0.9 + Math.sin(this.animTime * 11) * 0.32;
      this.leftArm.rotation.x = -0.65 + Math.cos(this.animTime * 9) * 0.2;
      this.torso.position.y = 1.06 + Math.sin(this.animTime * 8) * 0.02;
    } else if (this.state === 'serve' || this.state === 'pickup') {
      this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, -1.2, dt * 14);
      this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, -0.7, dt * 14);
    } else {
      this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, 0, dt * 10);
      this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, 0, dt * 10);
      const armRest = this.carriedOrder ? -1.05 : 0;
      this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, armRest, dt * 10);
      this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, armRest, dt * 10);
      this.torso.position.y = 1.08 + Math.sin(this.animTime * 2.2) * 0.015;
    }
  }
}
