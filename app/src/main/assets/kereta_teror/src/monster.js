import * as THREE from '../vendor/three.module.min.js';
import { getTerrainHeight } from './world.js';

export class SpiderTrainMonster {
  constructor(scene, sound, textures) {
    this.scene = scene;
    this.sound = sound;
    this.textures = textures;

    this.alive = true;
    this.state = 'PATROL'; // PATROL | CHASE | RETREAT | FINAL_BOSS | DEAD
    this.hp = 1800;
    this.maxHp = 1800;
    this.burstDamage = 0;
    this.retreatThreshold = 220;

    this.pos = new THREE.Vector3(-72, 0, -45);
    this.pos.y = getTerrainHeight(this.pos.x, this.pos.z) + 1.8;
    this.yaw = 0;
    this.bankRoll = 0;
    this.patrolAngle = Math.random() * Math.PI * 2;
    this.stateTimer = 10;
    this.attackCooldown = 0;
    this.burnTimer = 0;
    this.hitFlashTimer = 0;
    this.legPhase = 0;
    this.smokeTimer = 0;

    this.group = new THREE.Group();
    this.legs = [];
    this.smokePuffs = [];
    scene.add(this.group);

    this._buildMonsterMesh();
    this.group.position.copy(this.pos);
  }

  _createCreepyFaceTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#140f12';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#d6c8c2';
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.fill();

    // Grime & cracks
    ctx.strokeStyle = 'rgba(40,20,20,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(45, 70);
    ctx.lineTo(80, 100);
    ctx.moveTo(205, 65);
    ctx.lineTo(175, 95);
    ctx.stroke();

    // Eye sockets
    ctx.fillStyle = '#0e0506';
    ctx.beginPath();
    ctx.ellipse(84, 96, 27, 21, -0.2, 0, Math.PI * 2);
    ctx.ellipse(172, 96, 27, 21, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff1c1c';
    ctx.beginPath();
    ctx.arc(86, 98, 11, 0, Math.PI * 2);
    ctx.arc(170, 98, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe5ad';
    ctx.beginPath();
    ctx.arc(86, 98, 4, 0, Math.PI * 2);
    ctx.arc(170, 98, 4, 0, Math.PI * 2);
    ctx.fill();

    // Sinister open jaw
    ctx.fillStyle = '#120406';
    ctx.beginPath();
    ctx.arc(128, 142, 76, 0.12, Math.PI - 0.12);
    ctx.lineTo(198, 145);
    ctx.quadraticCurveTo(128, 172, 58, 145);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f5eadf';
    for (let i = 0; i < 9; i++) {
      const x = 66 + i * 15;
      ctx.beginPath();
      ctx.moveTo(x - 6, 148);
      ctx.lineTo(x, 174);
      ctx.lineTo(x + 6, 148);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x - 5, 200);
      ctx.lineTo(x, 177);
      ctx.lineTo(x + 5, 200);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  _buildMonsterMesh() {
    this.bodyMat = new THREE.MeshStandardMaterial({
      map: this.textures.darkIronTex,
      roughness: 0.6,
      metalness: 0.52,
    });
    const darkCrimsonMat = new THREE.MeshStandardMaterial({
      color: 0x4d1316,
      roughness: 0.72,
      metalness: 0.35,
    });
    const legMat = new THREE.MeshStandardMaterial({
      map: this.textures.darkIronTex,
      roughness: 0.45,
      metalness: 0.72,
    });

    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.42, 3.85, 16), this.bodyMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 1.28, 0.4);
    this.group.add(boiler);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.55, 1.95), darkCrimsonMat);
    cab.position.set(0, 1.55, -2.0);
    this.group.add(cab);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 1.7, 10), this.bodyMat);
    chimney.position.set(0, 3.1, 1.55);
    this.group.add(chimney);

    const faceTex = this._createCreepyFaceTexture();
    const faceMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.34, 24),
      new THREE.MeshBasicMaterial({ map: faceTex })
    );
    faceMesh.position.set(0, 1.28, 2.36);
    this.group.add(faceMesh);

    // Snapping side mandibles
    this.mandibleL = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 6), legMat);
    this.mandibleL.rotation.set(Math.PI / 2.2, 0, -0.45);
    this.mandibleL.position.set(-1.15, 0.75, 2.45);
    this.mandibleR = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 6), legMat);
    this.mandibleR.rotation.set(Math.PI / 2.2, 0, 0.45);
    this.mandibleR.position.set(1.15, 0.75, 2.45);
    this.group.add(this.mandibleL, this.mandibleR);

    // Glowing red spotlight sweeping ahead
    this.eyeLight = new THREE.SpotLight(0xff1e1e, 6.5, 42, Math.PI / 4, 0.5, 1.2);
    this.eyeLight.position.set(0, 1.9, 2.5);
    const eyeTarget = new THREE.Object3D();
    eyeTarget.position.set(0, 0.5, 18);
    this.group.add(eyeTarget);
    this.eyeLight.target = eyeTarget;
    this.group.add(this.eyeLight);

    const eyeGlow = new THREE.PointLight(0xff1c1c, 3.8, 18);
    eyeGlow.position.set(0, 1.6, 2.9);
    this.group.add(eyeGlow);

    const headRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff2b2b })
    );
    headRed.position.set(0, 2.78, 2.15);
    this.group.add(headRed);

    // 8 Articulated Spider Legs with hip + knee joints
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 4; i++) {
        const hip = new THREE.Group();
        hip.position.set(side * 1.15, 0.88, 1.45 - i * 1.15);
        this.group.add(hip);

        const upper = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 0.28), legMat);
        upper.position.set(side * 1.0, 0.48, 0);
        upper.rotation.z = side * 0.45;
        hip.add(upper);

        const knee = new THREE.Group();
        knee.position.set(side * 1.85, 0.88, 0);
        hip.add(knee);

        const lower = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.75, 6), legMat);
        lower.rotation.z = Math.PI - side * 0.2;
        lower.position.set(side * 0.25, -1.32, 0);
        knee.add(lower);

        this.legs.push({ hip, knee, side, index: i });
      }
    }
  }

  getHitCenter() {
    return this.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
  }

  getHitRadius() {
    return 2.75;
  }

  startFinalShowdown() {
    if (!this.alive) return;
    this.state = 'FINAL_BOSS';
    this.hp = Math.max(this.hp, 1100);
    this.sound.playMonsterScreech();
  }

  triggerImmediateAmbush(playerPos) {
    if (!this.alive || this.state === 'DEAD') return;
    const angle = Math.random() * Math.PI * 2;
    this.pos.set(
      Math.max(-108, Math.min(108, playerPos.x + Math.cos(angle) * 44)),
      0,
      Math.max(-108, Math.min(108, playerPos.z + Math.sin(angle) * 44))
    );
    this.pos.y = getTerrainHeight(this.pos.x, this.pos.z) + 1.68;
    this.state = 'CHASE';
    this.stateTimer = 26;
    this.burstDamage = 0;
    this.sound.playMonsterScreech();
  }

  takeDamage(amount, isFire = false) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    this.burstDamage += amount;
    this.hitFlashTimer = 0.08;
    if (isFire) this.burnTimer = 2.6;

    if (this.hp <= 0) {
      this.alive = false;
      this.state = 'DEAD';
      this.sound.playExplosion();
      this.sound.playMonsterScreech();
      return;
    }

    if (this.state === 'CHASE' && this.burstDamage >= this.retreatThreshold) {
      this.state = 'RETREAT';
      this.stateTimer = 14;
      this.burstDamage = 0;
      this.sound.playMonsterScreech();
    } else if (this.state === 'PATROL') {
      this.state = 'CHASE';
      this.stateTimer = 24;
      this.burstDamage = 0;
      this.sound.playMonsterScreech();
    }
  }

  reset() {
    this.alive = true;
    this.state = 'PATROL';
    this.hp = this.maxHp;
    this.burstDamage = 0;
    this.pos.set(-72, getTerrainHeight(-72, -45) + 1.68, -45);
    this.stateTimer = 10;
    this.attackCooldown = 0;
    this.burnTimer = 0;
    this.group.visible = true;
    this.group.rotation.set(0, 0, 0);
  }

  _spawnSmoke() {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x1a1518, transparent: true, opacity: 0.55 })
    );
    const chimneyWorld = new THREE.Vector3(0, 3.9, 1.55);
    this.group.localToWorld(chimneyWorld);
    puff.position.copy(chimneyWorld);
    this.scene.add(puff);
    this.smokePuffs.push({ mesh: puff, life: 1.2 });
  }

  update(dt, elapsed, targetPos, onAttackHit, onRetreatReward) {
    // Update chimney smoke puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sp = this.smokePuffs[i];
      sp.life -= dt;
      sp.mesh.position.y += dt * 3.4;
      sp.mesh.scale.addScalar(dt * 1.4);
      sp.mesh.material.opacity = Math.max(0, sp.life * 0.45);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.smokePuffs.splice(i, 1);
      }
    }

    if (!this.alive) {
      this.group.position.y = Math.max(
        getTerrainHeight(this.pos.x, this.pos.z) - 1.2,
        this.group.position.y - dt * 3.5
      );
      this.group.rotation.z = Math.min(Math.PI / 2.2, this.group.rotation.z + dt * 2.2);
      return;
    }

    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.22;
      this._spawnSmoke();
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.hp = Math.max(1, this.hp - 9 * dt);
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.bodyMat.emissive.setHex(0x881a14);
    } else if (this.burnTimer > 0) {
      this.bodyMat.emissive.setHex(0x4a1d06);
    } else {
      this.bodyMat.emissive.setHex(0x000000);
    }

    this.stateTimer -= dt;
    const distToPlayer = Math.hypot(targetPos.x - this.pos.x, targetPos.z - this.pos.z);

    if (this.state === 'PATROL') {
      this.patrolAngle += dt * 0.24;
      const goalX = Math.cos(this.patrolAngle) * 62;
      const goalZ = Math.sin(this.patrolAngle) * 62;
      this._steerTowards(goalX, goalZ, 10.2, dt);
      if (distToPlayer < 36 || this.stateTimer <= 0) {
        this.state = 'CHASE';
        this.stateTimer = 25;
        this.burstDamage = 0;
        this.sound.playMonsterScreech();
      }
    } else if (this.state === 'RETREAT') {
      const awayX = this.pos.x + (this.pos.x - targetPos.x);
      const awayZ = this.pos.z + (this.pos.z - targetPos.z);
      this._steerTowards(awayX, awayZ, 17.5, dt);
      if (this.stateTimer <= 0) {
        this.state = 'PATROL';
        this.stateTimer = 11;
        onRetreatReward && onRetreatReward();
      }
    } else if (this.state === 'CHASE' || this.state === 'FINAL_BOSS') {
      const chaseSpeed =
        this.state === 'FINAL_BOSS'
          ? 14.5 + Math.sin(elapsed * 2.2) * 1.6
          : 12.8 + Math.sin(elapsed * 1.8) * 1.4;

      const weave = Math.sin(elapsed * 2.5) * (distToPlayer > 14 ? 5.2 : 0.8);
      const dx = targetPos.x - this.pos.x;
      const dz = targetPos.z - this.pos.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      this._steerTowards(targetPos.x + (-dz / len) * weave, targetPos.z + (dx / len) * weave, chaseSpeed, dt);

      if (distToPlayer <= 4.7 && this.attackCooldown <= 0) {
        this.attackCooldown = this.state === 'FINAL_BOSS' ? 1.45 : 1.9;
        this.sound.playDamageCrunch();
        onAttackHit && onAttackHit(this.state === 'FINAL_BOSS' ? 18 : 13);
      }

      if (this.state === 'CHASE' && this.stateTimer <= 0) {
        this.state = 'PATROL';
        this.stateTimer = 10;
      }
    }

    this.pos.x = Math.max(-115, Math.min(115, this.pos.x));
    this.pos.z = Math.max(-115, Math.min(115, this.pos.z));
    this.pos.y = getTerrainHeight(this.pos.x, this.pos.z) + 1.64 + Math.sin(elapsed * 9) * 0.12;

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
    this.group.rotation.z = this.bankRoll;
    this.group.rotation.x = Math.sin(elapsed * 6) * 0.04;

    // Snapping jaws
    const snap = Math.abs(Math.sin(elapsed * (this.state === 'PATROL' ? 4 : 11))) * 0.28;
    this.mandibleL.rotation.z = -0.45 - snap;
    this.mandibleR.rotation.z = 0.45 + snap;

    this.eyeLight.intensity = this.state === 'FINAL_BOSS' ? 8.0 + Math.sin(elapsed * 12) * 2.5 : 5.8;

    // Smooth fluid 8-leg spider walk cycle
    this.legPhase += dt * (this.state === 'RETREAT' ? 20 : this.state === 'PATROL' ? 11 : 15);
    for (const leg of this.legs) {
      const phase = this.legPhase + leg.index * 1.35 + (leg.side > 0 ? 0 : Math.PI);
      const lift = Math.max(0, Math.sin(phase));
      leg.hip.rotation.y = Math.cos(phase) * 0.42;
      leg.hip.rotation.z = lift * 0.28 * leg.side;
      leg.knee.rotation.z = -lift * 0.32 * leg.side;
    }
  }

  _steerTowards(gx, gz, moveSpeed, dt) {
    const dx = gx - this.pos.x;
    const dz = gz - this.pos.z;
    if (Math.hypot(dx, dz) < 0.2) return;

    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = diff * Math.min(1, dt * 6.5);
    this.yaw += turn;
    this.bankRoll += (Math.max(-0.22, Math.min(0.22, -diff * 0.3)) - this.bankRoll) * Math.min(1, dt * 8);

    this.pos.x += Math.sin(this.yaw) * moveSpeed * dt;
    this.pos.z += Math.cos(this.yaw) * moveSpeed * dt;
  }

  updateRemote(dt, elapsed, targetPos, rx, rz, ryaw, rHp, rMaxHp, rState, onAttackHit) {
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sp = this.smokePuffs[i];
      sp.life -= dt;
      sp.mesh.position.y += dt * 3.4;
      sp.mesh.scale.addScalar(dt * 1.4);
      sp.mesh.material.opacity = Math.max(0, sp.life * 0.45);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.smokePuffs.splice(i, 1);
      }
    }

    this.maxHp = rMaxHp || this.maxHp;
    this.hp = Math.max(0, rHp ?? this.hp);
    this.state = rState || this.state;
    this.alive = this.state !== 'DEAD' && this.hp > 0;

    if (!this.alive) {
      this.group.position.y = Math.max(
        getTerrainHeight(this.pos.x, this.pos.z) - 1.2,
        this.group.position.y - dt * 3.5
      );
      this.group.rotation.z = Math.min(Math.PI / 2.2, this.group.rotation.z + dt * 2.2);
      return;
    }

    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.22;
      this._spawnSmoke();
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.bodyMat.emissive.setHex(0x881a14);
    } else {
      this.bodyMat.emissive.setHex(0x000000);
    }

    const alpha = Math.min(1, dt * 9);
    this.pos.x += (rx - this.pos.x) * alpha;
    this.pos.z += (rz - this.pos.z) * alpha;
    this.pos.y = getTerrainHeight(this.pos.x, this.pos.z) + 1.64 + Math.sin(elapsed * 9) * 0.12;

    let diff = ryaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * alpha;

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
    this.group.rotation.z = 0;
    this.group.rotation.x = Math.sin(elapsed * 6) * 0.04;

    const snap = Math.abs(Math.sin(elapsed * (this.state === 'PATROL' ? 4 : 11))) * 0.28;
    this.mandibleL.rotation.z = -0.45 - snap;
    this.mandibleR.rotation.z = 0.45 + snap;
    this.eyeLight.intensity = this.state === 'FINAL_BOSS' ? 8.0 + Math.sin(elapsed * 12) * 2.5 : 5.8;

    this.legPhase += dt * (this.state === 'RETREAT' ? 20 : this.state === 'PATROL' ? 11 : 15);
    for (const leg of this.legs) {
      const phase = this.legPhase + leg.index * 1.35 + (leg.side > 0 ? 0 : Math.PI);
      const lift = Math.max(0, Math.sin(phase));
      leg.hip.rotation.y = Math.cos(phase) * 0.42;
      leg.hip.rotation.z = lift * 0.28 * leg.side;
      leg.knee.rotation.z = -lift * 0.32 * leg.side;
    }

    const distToPlayer = Math.hypot(targetPos.x - this.pos.x, targetPos.z - this.pos.z);
    if ((this.state === 'CHASE' || this.state === 'FINAL_BOSS') && distToPlayer <= 4.7 && this.attackCooldown <= 0) {
      this.attackCooldown = this.state === 'FINAL_BOSS' ? 1.45 : 1.9;
      this.sound.playDamageCrunch();
      onAttackHit && onAttackHit(this.state === 'FINAL_BOSS' ? 16 : 11);
    }
  }
}
