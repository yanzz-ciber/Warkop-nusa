// Karakter Pemain 3D: Skin Kustom, Ekspresi Wajah, Fitur Loncat, Lengan First-Person + Bawaan di Tangan.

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
    this.group.position.set(0, 0, -1.2);
    scene.add(this.group);

    this.speedWalk = 4.9;
    this.speedRun = 7.9;
    this.isRunning = false;
    this.state = 'idle'; // 'idle' | 'walk' | 'run' | 'cook' | 'serve' | 'pickup'
    this.expression = 'happy';
    this.skinId = initialSkinId;
    this.animTime = 0;
    this.isFirstPerson = false;

    // Fisika loncat
    this.vy = 0;
    this.isGrounded = true;
    this.jumpForce = 6.7;
    this.gravity = 19.5;
    this._stepTime = 0;

    this.carriedOrder = null;

    this._buildCharacterMesh();
    this._buildFirstPersonRig();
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

    const headMats = [
      this.skinMat,
      this.skinMat,
      this.skinMat,
      this.skinMat,
      this.faceMat,
      this.skinMat,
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

    // Nampan saji 3P
    this.tray = this._createCarryTrayMesh();
    this.tray.position.set(0, -0.04, 0.52);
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

  _createCarryTrayMesh() {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.24, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.35 })
    );
    g.add(plate);

    const foodMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
    const foodObj = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.2), foodMat);
    foodObj.position.set(-0.08, 0.08, 0.01);
    g.add(foodObj);

    const bowlRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.09, 0.07, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    bowlRim.position.set(-0.08, 0.05, 0.01);
    g.add(bowlRim);

    const cupMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 });
    const cupObj = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.16, 10), cupMat);
    cupObj.position.set(0.11, 0.1, -0.02);
    g.add(cupObj);

    const cardObj = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.02, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.35 })
    );
    cardObj.position.set(0, 0.035, 0);
    cardObj.visible = false;
    g.add(cardObj);

    g.userData = { foodObj, bowlRim, cupObj, cardObj };
    return g;
  }

  _buildFirstPersonRig() {
    this.fpRig = new THREE.Group();
    this.fpRig.visible = false;

    const buildArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.32, -0.32, -0.42);
      arm.rotation.set(0.48, side * -0.18, side * -0.08);

      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.28), this.shirtMat);
      sleeve.position.set(0, 0, 0.1);
      arm.add(sleeve);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.105, 0.3), this.skinMat);
      forearm.position.set(0, 0, -0.16);
      arm.add(forearm);

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.095, 0.13), this.skinMat);
      hand.position.set(0, 0.008, -0.34);
      arm.add(hand);

      return arm;
    };

    this.fpLeftArm = buildArm(-1);
    this.fpRightArm = buildArm(1);
    this.fpRig.add(this.fpLeftArm, this.fpRightArm);

    this.fpTray = this._createCarryTrayMesh();
    this.fpTray.scale.setScalar(0.88);
    this.fpTray.position.set(0, -0.22, -0.58);
    this.fpTray.rotation.x = 0.14;
    this.fpTray.visible = false;
    this.fpRig.add(this.fpTray);
  }

  attachFirstPersonToCamera(camera) {
    if (camera && this.fpRig.parent !== camera) {
      camera.add(this.fpRig);
    }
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
    else this.setExpression('happy');
  }

  setVisibleForFirstPerson(isFirstPerson) {
    this.isFirstPerson = isFirstPerson;
    this.group.visible = !isFirstPerson;
    this.fpRig.visible = isFirstPerson;
  }

  jump() {
    if (!this.isGrounded || this.state === 'cook') return false;
    this.vy = this.jumpForce;
    this.isGrounded = false;
    return true;
  }

  _syncCarriedVisual(trayGroup) {
    const ord = this.carriedOrder;
    trayGroup.visible = !!ord;
    if (!ord || !trayGroup.userData) return;
    const isKuota = ord.items?.some((it) => it.station === 'konter_kuota');
    const hasDrink = ord.items?.some((it) => it.station === 'bar_kopi');
    const hasFood = ord.items?.some((it) => it.station === 'kompor' || it.station === 'etalase');
    const { foodObj, bowlRim, cupObj, cardObj } = trayGroup.userData;
    if (cardObj) cardObj.visible = !!isKuota;
    if (foodObj) foodObj.visible = !isKuota && (hasFood || !hasDrink);
    if (bowlRim) bowlRim.visible = !isKuota && (hasFood || !hasDrink);
    if (cupObj) cupObj.visible = !isKuota && (hasDrink || !hasFood);
  }

  _computeGroundHeight(px, pz, curY, stairInfo) {
    if (!stairInfo) return 0;
    const onStairX = px >= stairInfo.minX && px <= stairInfo.maxX;
    const onStairZ = pz >= stairInfo.topZ && pz <= stairInfo.bottomZ;
    if (onStairX && onStairZ) {
      const t = Math.max(0, Math.min(1, (stairInfo.bottomZ - pz) / (stairInfo.bottomZ - stairInfo.topZ)));
      return t * stairInfo.topY;
    }
    const inCutoutHole = px >= stairInfo.minX - 0.14 && pz >= stairInfo.topZ && pz <= stairInfo.bottomZ + 0.35;
    if (curY >= stairInfo.topY - 0.45 && !inCutoutHole) {
      return stairInfo.topY;
    }
    return 0;
  }

  update(dt, moveInput, cameraYaw, colliders, worldBounds, stairInfo = null) {
    this.animTime += dt;

    const inputMag = Math.hypot(moveInput.x, moveInput.y);
    const isMoving = inputMag > 0.08 && this.state !== 'cook';
    const currentFloor = stairInfo && this.group.position.y > stairInfo.topY * 0.5 ? 1 : 0;

    if (isMoving) {
      this._stepTime += dt * (this.isRunning ? 1.55 : 1.0);
      const speed = this.isRunning ? this.speedRun : this.speedWalk;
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

    // Fisika gravitasi & pendaratan tangga / Lantai 2 / Lantai 1
    const px = this.group.position.x;
    const pz = this.group.position.z;
    const groundY = this._computeGroundHeight(px, pz, this.group.position.y, stairInfo);

    if (!this.isGrounded || this.group.position.y > groundY + 0.02) {
      this.vy -= this.gravity * dt;
      this.group.position.y += this.vy * dt;
      if (this.group.position.y <= groundY) {
        this.group.position.y = groundY;
        this.vy = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }
    } else {
      this.group.position.y = groundY;
      this.vy = 0;
      this.isGrounded = true;
    }

    this._animate(dt);
    this._animateFirstPerson(dt, isMoving);
  }

  _hitsCollider(x, z, y, colliders, bounds, currentFloor = 0, stairInfo = null) {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return true;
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
    this._syncCarriedVisual(this.tray);
    const lerp = (a, b, t) => a + (b - a) * Math.min(1, t);

    if (!this.isGrounded) {
      this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, 0.45, dt * 12);
      this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, -0.38, dt * 12);
      if (!this.carriedOrder) {
        this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, -0.85, dt * 12);
        this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, -0.85, dt * 12);
      } else {
        this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, -1.05, dt * 12);
        this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, -1.05, dt * 12);
      }
      return;
    }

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

  _animateFirstPerson(dt, isMoving) {
    if (!this.isFirstPerson) return;
    this._syncCarriedVisual(this.fpTray);
    const carrying = !!this.carriedOrder;
    const bobX = isMoving ? Math.sin(this._stepTime * 8) * 0.018 : Math.sin(this.animTime * 1.8) * 0.004;
    const bobY = isMoving ? Math.abs(Math.cos(this._stepTime * 8)) * 0.022 : Math.sin(this.animTime * 2.2) * 0.006;
    const jumpOff = this.isGrounded ? 0 : Math.max(-0.06, Math.min(0.05, -this.vy * 0.008));

    if (carrying) {
      this.fpLeftArm.position.set(-0.24 + bobX, -0.26 + bobY + jumpOff, -0.36);
      this.fpRightArm.position.set(0.24 + bobX, -0.26 + bobY + jumpOff, -0.36);
      this.fpLeftArm.rotation.set(0.26, -0.24, 0.04);
      this.fpRightArm.rotation.set(0.26, 0.24, -0.04);
      this.fpTray.position.set(bobX, -0.21 + bobY + jumpOff, -0.58);
      this.fpTray.rotation.set(0.14, 0, bobX * 0.8);
    } else if (this.state === 'cook') {
      const stir = Math.sin(this.animTime * 11) * 0.06;
      this.fpLeftArm.position.set(-0.3, -0.31, -0.4);
      this.fpRightArm.position.set(0.26 + stir, -0.27 + Math.cos(this.animTime * 11) * 0.03, -0.44);
      this.fpLeftArm.rotation.set(0.42, -0.22, 0.05);
      this.fpRightArm.rotation.set(0.32 + stir, 0.2, -0.05);
    } else if (this.state === 'serve' || this.state === 'pickup') {
      this.fpLeftArm.position.set(-0.29, -0.28, -0.46);
      this.fpRightArm.position.set(0.29, -0.26, -0.48);
      this.fpLeftArm.rotation.set(0.18, -0.18, 0.05);
      this.fpRightArm.rotation.set(0.15, 0.18, -0.05);
    } else {
      const walkSwing = isMoving ? Math.sin(this._stepTime * 8) * 0.04 : 0;
      this.fpLeftArm.position.set(-0.31 + bobX * 0.7, -0.32 + bobY + jumpOff, -0.4 + walkSwing);
      this.fpRightArm.position.set(0.31 + bobX * 0.7, -0.32 + bobY + jumpOff, -0.4 - walkSwing);
      this.fpLeftArm.rotation.set(0.46 + walkSwing * 1.4, -0.16, 0.08);
      this.fpRightArm.rotation.set(0.46 - walkSwing * 1.4, 0.16, -0.08);
    }
  }
}
