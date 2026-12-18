import * as THREE from '../vendor/three.module.min.js';

export class PlayerTrain {
  constructor(scene, trackCurve, trackLength, textures) {
    this.trackCurve = trackCurve;
    this.trackLength = trackLength;
    this.textures = textures;

    this.t = 0.0;
    this.throttle = 0; // -1 reverse, 0 stop, 1 cruise, 2 turbo
    this.speed = 0;
    this.hp = 120;
    this.maxHp = 120;

    this.armorLevel = 1;
    this.speedLevel = 1;
    this.damageLevel = 1;

    this.turretYaw = 0;
    this.turretPitch = 0.04;
    this.recoilOffset = 0;
    this.muzzleFlashTimer = 0;

    this.group = new THREE.Group();
    scene.add(this.group);

    this.prevPos = new THREE.Vector3();
    this.prevQuat = new THREE.Quaternion();
    this.deltaPos = new THREE.Vector3();
    this.deltaYaw = 0;

    this._buildTrainMesh();
    this._syncTransform();
    this.prevPos.copy(this.group.position);
    this.prevQuat.copy(this.group.quaternion);
  }

  _buildTrainMesh() {
    const yellowMat = new THREE.MeshStandardMaterial({
      map: this.textures.yellowMetalTex,
      roughness: 0.5,
      metalness: 0.35,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      map: this.textures.darkIronTex,
      roughness: 0.52,
      metalness: 0.65,
    });
    const deckWoodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodTex,
      roughness: 0.85,
    });
    const rustMat = new THREE.MeshStandardMaterial({
      color: 0x5c2f1f,
      roughness: 0.85,
      metalness: 0.25,
    });

    // Main chassis & walkable deck (deck top y = 0.92)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 6.8), darkSteelMat);
    chassis.position.set(0, 0.58, -0.1);
    this.group.add(chassis);

    const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 4.4), deckWoodMat);
    deckFloor.position.set(0, 0.85, -1.2);
    this.group.add(deckFloor);

    // Walkable rear boarding ramp (z from -3.4 down to -4.9)
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.85), deckWoodMat);
    ramp.position.set(0, 0.45, -4.15);
    ramp.rotation.x = 0.46;
    this.group.add(ramp);

    // Low side rails on deck so it looks armored & readable
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 3.8), yellowMat);
    railL.position.set(-1.16, 1.24, -1.2);
    const railR = railL.clone();
    railR.position.x = 1.16;
    this.group.add(railL, railR);

    // 6 train wheels
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    [-2.2, 0.0, 2.2].forEach((wz) => {
      [-0.95, 0.95].forEach((wx) => {
        const w = new THREE.Mesh(wheelGeo, darkSteelMat);
        w.position.set(wx, 0.42, wz);
        this.group.add(w);
      });
    });

    // Front armored boiler & cowcatcher
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 2.35, 14), yellowMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 1.58, 1.85);
    this.group.add(boiler);

    const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.15, 4), rustMat);
    cowcatcher.rotation.x = Math.PI / 2;
    cowcatcher.rotation.z = Math.PI / 4;
    cowcatcher.position.set(0, 0.72, 3.55);
    this.group.add(cowcatcher);

    // Chimney
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.18, 10), darkSteelMat);
    chimney.position.set(0, 2.7, 2.35);
    this.group.add(chimney);

    // Driver Cab Roof + Pillars + Glowing Boiler Furnace + Throttle Lever
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.16, 1.85), yellowMat);
    roof.position.set(0, 2.85, 0.25);
    this.group.add(roof);

    [-1.08, 1.08].forEach((px) => {
      [-0.55, 1.05].forEach((pz) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 0.14), darkSteelMat);
        p.position.set(px, 1.88, pz);
        this.group.add(p);
      });
    });

    // Glowing furnace door & warm cab light
    const furnace = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.55, 0.25),
      new THREE.MeshBasicMaterial({ color: 0xff6e1f })
    );
    furnace.position.set(0, 1.25, 0.8);
    this.group.add(furnace);

    const cabLight = new THREE.PointLight(0xff8e36, 2.2, 9);
    cabLight.position.set(0, 2.4, 0.2);
    this.group.add(cabLight);

    // Interactive Throttle Lever inside cab
    const leverBase = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.35), darkSteelMat);
    leverBase.position.set(0.55, 1.1, 0.45);
    this.group.add(leverBase);

    this.leverPivot = new THREE.Group();
    this.leverPivot.position.set(0.55, 1.25, 0.45);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), darkSteelMat);
    stick.position.y = 0.27;
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd93025 })
    );
    knob.position.y = 0.55;
    this.leverPivot.add(stick, knob);
    this.group.add(this.leverPivot);

    // Headlight bulb + spotlight + cone
    const headBulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff2bf })
    );
    headBulb.rotation.x = Math.PI / 2;
    headBulb.position.set(0, 1.85, 3.05);
    this.group.add(headBulb);

    this.headLight = new THREE.SpotLight(0xffe9a6, 7.0, 74, Math.PI / 4.5, 0.45, 1.2);
    this.headLight.position.set(0, 1.9, 3.1);
    const target = new THREE.Object3D();
    target.position.set(0, 0.4, 24);
    this.group.add(target);
    this.headLight.target = target;
    this.group.add(this.headLight);

    const beamGeo = new THREE.ConeGeometry(4.8, 22, 16, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    beamGeo.translate(0, 0, 11);
    const beamCone = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.075,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beamCone.position.set(0, 1.88, 3.12);
    this.group.add(beamCone);

    // Mounted Rear Heavy Turret (z = -2.25)
    this.turretBase = new THREE.Group();
    this.turretBase.position.set(0, 1.48, -2.25);
    this.group.add(this.turretBase);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.6, 12), darkSteelMat);
    pedestal.position.y = -0.3;
    this.turretBase.add(pedestal);

    this.turretPivot = new THREE.Group();
    this.turretBase.add(this.turretPivot);

    this.weaponMeshes = {
      mg: this._createMgMesh(darkSteelMat),
      rpg: this._createRpgMesh(darkSteelMat, rustMat),
      flame: this._createFlameMesh(darkSteelMat, yellowMat),
    };
    Object.values(this.weaponMeshes).forEach((m) => this.turretPivot.add(m));
    this.setWeaponVisual('mg');

    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd15c })
    );
    this.muzzleFlash.position.set(0, 0.08, 1.85);
    this.muzzleFlash.visible = false;
    this.turretPivot.add(this.muzzleFlash);
  }

  _createMgMesh(metalMat) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.8), metalMat);
    body.position.set(0, 0, 0.25);
    g.add(body);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x454c59, metalness: 0.8, roughness: 0.28 });
    [-0.1, 0.1].forEach((bx) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.25, 8), barrelMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, 0.03, 1.05);
      g.add(b);
    });
    return g;
  }

  _createRpgMesh(metalMat, rustMat) {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.65, 12), rustMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.06, 0.75);
    g.add(tube);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.28, 12), metalMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 0.06, 1.62);
    g.add(cone);
    return g;
  }

  _createFlameMesh(metalMat, yellowMat) {
    const g = new THREE.Group();
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.55, 10), yellowMat);
    tank.position.set(0.22, -0.04, 0.3);
    g.add(tank);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.35, 10), metalMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.04, 0.88);
    g.add(nozzle);
    return g;
  }

  setWeaponVisual(weaponId) {
    Object.entries(this.weaponMeshes).forEach(([k, mesh]) => {
      mesh.visible = k === weaponId;
    });
  }

  getMaxHp() {
    return 120 + (this.armorLevel - 1) * 45;
  }

  getMaxSpeed() {
    return 18.0 + (this.speedLevel - 1) * 3.5;
  }

  getDamageMult() {
    return 1 + (this.damageLevel - 1) * 0.25;
  }

  triggerMuzzleFlash(colorHex = 0xffd15c) {
    this.muzzleFlash.material.color.setHex(colorHex);
    this.muzzleFlash.visible = true;
    this.muzzleFlashTimer = 0.055;
    this.recoilOffset = 0.16;
  }

  getMuzzleWorldPos() {
    const p = new THREE.Vector3(0, 0.06, 1.8);
    this.turretPivot.localToWorld(p);
    return p;
  }

  getTurretCameraPose() {
    const baseWorld = new THREE.Vector3();
    this.turretBase.getWorldPosition(baseWorld);
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(
      new THREE.Euler(this.turretPitch, this.turretYaw, 0, 'YXZ')
    );
    const eye = baseWorld.clone().addScaledVector(forward, -0.78);
    eye.y += 0.56;
    return { eye, lookAt: eye.clone().addScaledVector(forward, 12) };
  }

  getWorldPosition() {
    return this.group.position.clone();
  }

  // Returns local deck floor Y if worldPos (x, z) is on the train deck or boarding ramp, else null
  getWalkableFloorY(worldPos) {
    const local = this.group.worldToLocal(worldPos.clone());
    if (Math.abs(local.x) <= 1.28) {
      // Main deck & cab floor
      if (local.z >= -3.4 && local.z <= 1.15) {
        return this.group.position.y + 0.94;
      }
      // Sloped rear boarding ramp
      if (local.z >= -5.0 && local.z < -3.4) {
        const frac = (local.z - -5.0) / 1.6;
        return this.group.position.y + frac * 0.94;
      }
    }
    return null;
  }

  isNearTurret(worldPos) {
    const turretWorld = new THREE.Vector3();
    this.turretBase.getWorldPosition(turretWorld);
    return Math.hypot(worldPos.x - turretWorld.x, worldPos.z - turretWorld.z) < 2.3;
  }

  isNearLever(worldPos) {
    const leverWorld = new THREE.Vector3();
    this.leverPivot.getWorldPosition(leverWorld);
    return Math.hypot(worldPos.x - leverWorld.x, worldPos.z - leverWorld.z) < 2.4;
  }

  getSpawnBesideTrain() {
    const p = new THREE.Vector3(0, 0, -6.2);
    this.group.localToWorld(p);
    return p;
  }

  update(dt, remoteTargetT = null) {
    this.prevPos.copy(this.group.position);
    const prevEuler = new THREE.Euler().setFromQuaternion(this.group.quaternion, 'YXZ');

    const targetSpeed =
      this.throttle === -1
        ? -this.getMaxSpeed() * 0.65
        : this.throttle === 1
        ? this.getMaxSpeed() * 0.62
        : this.throttle === 2
        ? this.getMaxSpeed()
        : 0;

    const accel = this.throttle === 0 ? 15 : 9.5;
    if (this.speed < targetSpeed) {
      this.speed = Math.min(targetSpeed, this.speed + accel * dt);
    } else if (this.speed > targetSpeed) {
      this.speed = Math.max(targetSpeed, this.speed - accel * dt);
    }

    if (Math.abs(this.speed) > 0.02) {
      const dtSpline = (this.speed * dt) / this.trackLength;
      this.t = (this.t + dtSpline + 1) % 1;
    }

    if (typeof remoteTargetT === 'number' && Number.isFinite(remoteTargetT)) {
      const diff = ((remoteTargetT - this.t + 1.5) % 1) - 0.5;
      if (Math.abs(diff) > 0.12) {
        this.t = ((remoteTargetT % 1) + 1) % 1;
      } else {
        this.t = (this.t + diff * Math.min(1, dt * 8) + 1) % 1;
      }
    }

    this._syncTransform();

    this.deltaPos.subVectors(this.group.position, this.prevPos);
    const newEuler = new THREE.Euler().setFromQuaternion(this.group.quaternion, 'YXZ');
    this.deltaYaw = newEuler.y - prevEuler.y;
    while (this.deltaYaw > Math.PI) this.deltaYaw -= Math.PI * 2;
    while (this.deltaYaw < -Math.PI) this.deltaYaw += Math.PI * 2;

    // Tilt lever visually
    const desiredLeverX = this.throttle === -1 ? -0.45 : this.throttle === 1 ? 0.35 : this.throttle === 2 ? 0.62 : 0;
    this.leverPivot.rotation.x += (desiredLeverX - this.leverPivot.rotation.x) * Math.min(1, dt * 10);

    // Turret independent world orientation (barrel points +Z in local space, aligned to -Z FPS aim)
    const parentQuat = this.group.quaternion;
    const desiredWorldQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-this.turretPitch, this.turretYaw + Math.PI, 0, 'YXZ')
    );
    this.turretPivot.quaternion.copy(parentQuat.clone().invert().multiply(desiredWorldQuat));

    if (this.recoilOffset > 0) {
      this.recoilOffset = Math.max(0, this.recoilOffset - dt * 1.6);
      this.turretPivot.position.set(0, 0, -this.recoilOffset);
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleFlash.visible = false;
    }
  }

  _syncTransform() {
    const pos = this.trackCurve.getPointAt(this.t);
    const tan = this.trackCurve.getTangentAt(this.t).normalize();
    this.group.position.copy(pos);
    this.group.lookAt(pos.clone().add(tan));
  }
}
