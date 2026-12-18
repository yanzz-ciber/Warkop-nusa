import * as THREE from '../vendor/three.module.min.js';
import { getTerrainHeight } from './world.js';

export class PlayerController {
  constructor(camera, scene) {
    this.camera = camera;
    this.mode = 'FOOT'; // 'FOOT' | 'TURRET'
    this.hp = 100;
    this.maxHp = 100;
    this.stamina = 100;
    this.maxStamina = 100;

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.velY = 0;
    this.grounded = true;
    this.onTrainDeck = false;

    this.yaw = 0;
    this.pitch = 0;
    this.moveInput = { x: 0, y: 0 };
    this.sprinting = false;
    this.flashlightOn = true;

    this.bobPhase = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.recoilKick = 0;
    this.reloadDip = 0;
    this.grabAnim = 0;

    // Build first-person arms, gun viewmodel, and tactical flashlight attached to camera!
    this.viewModel = new THREE.Group();
    this.camera.add(this.viewModel);
    scene.add(this.camera);

    this._buildFirstPersonRig();
  }

  _buildFirstPersonRig() {
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x26323d, roughness: 0.8 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.7 });
    const gunBodyMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.72, roughness: 0.32 });
    const gunAccentMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.7 });

    // Right arm + hand
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.45), sleeveMat);
    rightArm.position.set(0.24, -0.25, -0.22);
    rightArm.rotation.set(0.22, 0.16, 0);
    this.viewModel.add(rightArm);

    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.13), gloveMat);
    rightHand.position.set(0.21, -0.2, -0.4);
    this.viewModel.add(rightHand);

    // Left support arm
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.44), sleeveMat);
    leftArm.position.set(-0.08, -0.27, -0.34);
    leftArm.rotation.set(0.25, -0.58, 0.25);
    this.viewModel.add(leftArm);

    // Gun Holder Group (swapped cleanly per handheld weapon!)
    this.gunGroup = new THREE.Group();
    this.gunGroup.position.set(0.2, -0.17, -0.46);
    this.viewModel.add(this.gunGroup);

    // Assault Rifle mesh
    this.rifleMesh = new THREE.Group();
    const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.44), gunBodyMat);
    const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.34, 8), gunBodyMat);
    rBarrel.rotation.x = Math.PI / 2;
    rBarrel.position.set(0, 0.02, -0.34);
    const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.18), gunAccentMat);
    rStock.position.set(0, -0.02, 0.25);
    const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.07), gunBodyMat);
    rMag.position.set(0, -0.09, -0.08);
    rMag.rotation.x = -0.2;
    this.rifleMesh.add(rBody, rBarrel, rStock, rMag);
    this.gunGroup.add(this.rifleMesh);

    // Shotgun mesh
    this.shotgunMesh = new THREE.Group();
    const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.095, 0.42), gunBodyMat);
    const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 8), gunBodyMat);
    sBarrel.rotation.x = Math.PI / 2;
    sBarrel.position.set(0, 0.028, -0.35);
    const sPump = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.18), gunAccentMat);
    sPump.position.set(0, -0.025, -0.25);
    this.shotgunMesh.add(sBody, sBarrel, sPump);
    this.shotgunMesh.visible = false;
    this.gunGroup.add(this.shotgunMesh);

    // Muzzle flash on handheld gun
    this.handMuzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 7, 7),
      new THREE.MeshBasicMaterial({ color: 0xffd56b })
    );
    this.handMuzzleFlash.position.set(0, 0.025, -0.56);
    this.handMuzzleFlash.visible = false;
    this.gunGroup.add(this.handMuzzleFlash);
    this.muzzleTimer = 0;

    // Tactical Flashlight attached to weapon
    this.flashlight = new THREE.SpotLight(0xfff5dc, 5.2, 52, Math.PI / 5.2, 0.45, 1.3);
    this.flashlight.position.set(0.18, -0.1, -0.45);
    const flTarget = new THREE.Object3D();
    flTarget.position.set(0.05, -0.05, -14);
    this.camera.add(flTarget);
    this.flashlight.target = flTarget;
    this.camera.add(this.flashlight);
  }

  setHandheldVisual(id) {
    this.rifleMesh.visible = id !== 'shotgun';
    this.shotgunMesh.visible = id === 'shotgun';
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.visible = this.flashlightOn;
    return this.flashlightOn;
  }

  spawnAtStation(train) {
    this.mode = 'FOOT';
    this.pos.copy(train.getSpawnBesideTrain());
    this.pos.y = getTerrainHeight(this.pos.x, this.pos.z);
    this.vel.set(0, 0, 0);
    this.velY = 0;
    this.grounded = true;
    this.onTrainDeck = false;
    const tp = train.getWorldPosition();
    this.yaw = Math.atan2(-(tp.x - this.pos.x), -(tp.z - this.pos.z));
    this.pitch = 0.03;
    this.viewModel.visible = true;
  }

  enterTurret(train) {
    this.mode = 'TURRET';
    this.vel.set(0, 0, 0);
    train.turretYaw = this.yaw;
    train.turretPitch = this.pitch;
    this.viewModel.visible = false;
  }

  exitTurret(train) {
    this.mode = 'FOOT';
    const standPos = new THREE.Vector3(0, 0.94, -1.35);
    train.group.localToWorld(standPos);
    this.pos.copy(standPos);
    this.yaw = train.turretYaw;
    this.pitch = train.turretPitch;
    this.velY = 0;
    this.grounded = true;
    this.onTrainDeck = true;
    this.viewModel.visible = true;
  }

  quickBoardOrDismount(train) {
    if (this.mode === 'TURRET') {
      this.exitTurret(train);
      return 'turret_exit';
    }
    if (this.onTrainDeck) {
      // Hop smoothly off beside the train ramp/side
      const offPos = new THREE.Vector3(2.4, 0, -2.0);
      train.group.localToWorld(offPos);
      offPos.y = getTerrainHeight(offPos.x, offPos.z);
      this.pos.copy(offPos);
      this.onTrainDeck = false;
      this.velY = 2.5;
      this.grounded = false;
      return 'dismounted';
    }
    // Board straight onto train deck
    const deckPos = new THREE.Vector3(0, 0.96, -1.2);
    train.group.localToWorld(deckPos);
    this.pos.copy(deckPos);
    this.vel.set(0, 0, 0);
    this.velY = 0;
    this.grounded = true;
    this.onTrainDeck = true;
    return 'boarded';
  }

  jump(sound) {
    if (this.mode !== 'FOOT' || !this.grounded) return false;
    this.velY = 8.4;
    this.grounded = false;
    sound.playJump();
    return true;
  }

  addLookDelta(dx, dy, train) {
    const sens = 0.0044;
    this.swayX = Math.max(-0.04, Math.min(0.04, this.swayX - dx * 0.0005));
    this.swayY = Math.max(-0.04, Math.min(0.04, this.swayY + dy * 0.0005));

    if (this.mode === 'TURRET') {
      train.turretYaw -= dx * sens;
      train.turretPitch = Math.max(-0.45, Math.min(0.65, train.turretPitch - dy * sens));
    } else {
      this.yaw -= dx * sens;
      this.pitch = Math.max(-0.85, Math.min(0.85, this.pitch - dy * sens));
    }
  }

  triggerFireKick(heavy = false) {
    this.recoilKick = heavy ? 0.14 : 0.065;
    this.handMuzzleFlash.visible = true;
    this.muzzleTimer = 0.05;
  }

  triggerReloadAnim() {
    this.reloadDip = 0.45;
  }

  getWorldPosition(train) {
    return this.mode === 'TURRET' ? train.getWorldPosition() : this.pos.clone();
  }

  getAimDirection(train) {
    const y = this.mode === 'TURRET' ? train.turretYaw : this.yaw;
    const p = this.mode === 'TURRET' ? train.turretPitch : this.pitch;
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyEuler(new THREE.Euler(p, y, 0, 'YXZ'));
    return dir.normalize();
  }

  getMuzzleWorldPos() {
    const p = new THREE.Vector3(0, 0.025, -0.58);
    this.gunGroup.localToWorld(p);
    return p;
  }

  update(dt, train, world) {
    this.flashlight.visible = this.flashlightOn && this.mode === 'FOOT';

    if (this.mode === 'TURRET') {
      const pose = train.getTurretCameraPose();
      this.camera.position.copy(pose.eye);
      this.camera.lookAt(pose.lookAt);
      this.hp = Math.min(this.maxHp, this.hp + dt * 3.0);
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 22);
      return 0;
    }

    // If riding the train deck, carry player along with train delta!
    if (this.onTrainDeck) {
      this.pos.add(train.deltaPos);
      // Rotate relative offset around train center if train turns along curve
      const rel = this.pos.clone().sub(train.group.position);
      rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), train.deltaYaw);
      this.pos.copy(train.group.position).add(rel);
      this.yaw += train.deltaYaw;
      this.hp = Math.min(this.maxHp, this.hp + dt * 1.5);
    }

    // Smooth inertia FPS walking/running
    const mx = this.moveInput.x;
    const my = this.moveInput.y;
    const mag = Math.hypot(mx, my);

    const canSprint = this.sprinting && this.stamina > 4 && mag > 0.15;
    if (canSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
      if (this.stamina <= 1) this.sprinting = false;
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 16);
    }

    const targetSpeed = canSprint ? 11.2 : 7.0;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const wishVel = new THREE.Vector3();
    if (mag > 0.05) {
      wishVel.addScaledVector(forward, my).addScaledVector(right, mx);
      if (wishVel.lengthSq() > 1) wishVel.normalize();
      wishVel.multiplyScalar(targetSpeed);
    }

    const smooth = this.grounded ? 12 : 4.5;
    this.vel.lerp(wishVel, Math.min(1, dt * smooth));
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // Gravity & Floor check (ground OR walkable train deck/ramp!)
    this.velY -= 22.0 * dt;
    this.pos.y += this.velY * dt;

    const terrainY = getTerrainHeight(this.pos.x, this.pos.z);
    const deckY = train.getWalkableFloorY(this.pos);
    const floorY = deckY !== null && this.pos.y >= deckY - 0.65 ? deckY : terrainY;

    if (this.pos.y <= floorY) {
      this.pos.y = floorY;
      this.velY = 0;
      this.grounded = true;
      this.onTrainDeck = deckY !== null && floorY === deckY;
    } else {
      this.grounded = false;
      if (deckY === null) this.onTrainDeck = false;
    }

    // Clamp island boundaries
    this.pos.x = Math.max(-112, Math.min(112, this.pos.x));
    this.pos.z = Math.max(-112, Math.min(112, this.pos.z));

    // Enterable Cabin wall collision (local-space walls keep doorway open!)
    for (const c of world.wallBoxes) {
      const dx = this.pos.x - c.x;
      const dz = this.pos.z - c.z;
      if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
      const cos = Math.cos(-c.rot);
      const sin = Math.sin(-c.rot);
      let lx = dx * cos - dz * sin;
      let lz = dx * sin + dz * cos;

      // Cabin interior is x in [-3.1, 3.1], z in [-2.75, 2.75]; doorway at z ~ 3.05, x in [-1.15, 1.15]
      const inBox = Math.abs(lx) < 3.85 && Math.abs(lz) < 3.45;
      if (inBox) {
        // Push out of walls while leaving doorway open
        if (lz < -2.6 && lz > -3.45) lz = -2.6;
        if (lx < -3.0 && lx > -3.85) lx = -3.0;
        if (lx > 3.0 && lx < 3.85) lx = 3.0;
        if (lz > 2.65 && lz < 3.45 && Math.abs(lx) > 1.05) {
          lz = lz < 3.05 ? 2.65 : 3.45;
        }
        const wCos = Math.cos(c.rot);
        const wSin = Math.sin(c.rot);
        this.pos.x = c.x + (lx * wCos - lz * wSin);
        this.pos.z = c.z + (lx * wSin + lz * wCos);
      }
    }

    // Update FPS camera pose
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && horizSpeed > 0.4) {
      this.bobPhase += dt * (horizSpeed > 8.5 ? 14.5 : 10);
    }
    const bobY = this.grounded ? Math.sin(this.bobPhase) * 0.045 * Math.min(1, horizSpeed / 6) : 0;
    const bobX = this.grounded ? Math.cos(this.bobPhase * 0.5) * 0.03 * Math.min(1, horizSpeed / 6) : 0;

    this.camera.position.set(this.pos.x, this.pos.y + 1.68 + bobY, this.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // Animate first-person arms/gun sway, recoil, and reload dip
    this.swayX += (0 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (0 - this.swayY) * Math.min(1, dt * 10);
    this.recoilKick = Math.max(0, this.recoilKick - dt * 0.65);
    this.reloadDip = Math.max(0, this.reloadDip - dt * 0.75);

    this.viewModel.position.set(
      bobX * 0.35 + this.swayX,
      -Math.abs(bobY) * 0.35 + this.swayY - Math.sin(this.reloadDip * Math.PI) * 0.22,
      this.recoilKick
    );
    this.viewModel.rotation.x = this.recoilKick * 1.4 - Math.sin(this.reloadDip * Math.PI) * 0.45;

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.handMuzzleFlash.visible = false;
    }

    return horizSpeed;
  }
}
