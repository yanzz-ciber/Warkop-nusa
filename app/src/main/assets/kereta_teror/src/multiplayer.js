import * as THREE from '../vendor/three.module.min.js';

export class RemotePlayersManager {
  constructor(scene, sound) {
    this.scene = scene;
    this.sound = sound;
    this.avatars = new Map();
    this.tracers = [];
  }

  _createNameplateSprite(name) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
    ctx.strokeStyle = 'rgba(61, 242, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e8fbff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = (name || 'Pemburu').slice(0, 16);
    ctx.fillText(label, 128, 33);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.2, 0.55, 1);
    sprite.position.set(0, 2.35, 0);
    return sprite;
  }

  _createAvatar(playerData) {
    const group = new THREE.Group();

    const jacketColors = [0x1c7ed6, 0x2f9e44, 0xf08c00, 0xae3ec9];
    const colorIdx = Math.abs((playerData.userId || '').charCodeAt(0) || 0) % jacketColors.length;

    const torsoMat = new THREE.MeshStandardMaterial({
      color: jacketColors[colorIdx],
      roughness: 0.72,
    });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a882, roughness: 0.75 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x252830, metalness: 0.7, roughness: 0.35 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.24), pantsMat);
    leftLeg.position.set(-0.16, 0.38, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.24), pantsMat);
    rightLeg.position.set(0.16, 0.38, 0);
    group.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.34), torsoMat);
    torso.position.set(0, 1.12, 0);
    group.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat);
    head.position.set(0, 1.72, 0);
    group.add(head);

    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), pantsMat);
    helmet.position.set(0, 1.88, 0);
    group.add(helmet);

    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.65), gunMat);
    gun.position.set(0.26, 1.24, -0.36);
    group.add(gun);

    const muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffdf6b })
    );
    muzzle.position.set(0.26, 1.24, -0.74);
    muzzle.visible = false;
    group.add(muzzle);

    const nameplate = this._createNameplateSprite(playerData.displayName);
    group.add(nameplate);

    const pos = new THREE.Vector3(
      playerData.x ?? 0,
      playerData.y ?? 0,
      playerData.z ?? -62
    );
    group.position.copy(pos);
    group.rotation.y = playerData.yaw ?? 0;
    this.scene.add(group);

    return {
      userId: playerData.userId,
      displayName: playerData.displayName || 'Pemburu',
      group,
      leftLeg,
      rightLeg,
      muzzle,
      pos,
      targetPos: pos.clone(),
      yaw: playerData.yaw ?? 0,
      targetYaw: playerData.yaw ?? 0,
      mode: playerData.mode || 'FOOT',
      weapon: playerData.weapon || 'rifle',
      hp: playerData.hp ?? 100,
      shooting: Boolean(playerData.shooting),
      walkPhase: 0,
      shotCooldown: 0,
      muzzleTimer: 0,
    };
  }

  syncPlayers(players) {
    const incomingIds = new Set();
    for (const p of players || []) {
      if (!p || !p.userId) continue;
      incomingIds.add(p.userId);
      let av = this.avatars.get(p.userId);
      if (!av) {
        av = this._createAvatar(p);
        this.avatars.set(p.userId, av);
      }
      av.targetPos.set(p.x ?? 0, p.y ?? 0, p.z ?? -62);
      av.targetYaw = p.yaw ?? 0;
      av.mode = p.mode || 'FOOT';
      av.weapon = p.weapon || 'rifle';
      av.hp = p.hp ?? 100;
      av.shooting = Boolean(p.shooting);
    }

    for (const [uid, av] of this.avatars.entries()) {
      if (!incomingIds.has(uid)) {
        this.scene.remove(av.group);
        this.avatars.delete(uid);
      }
    }
  }

  _spawnRemoteTracer(av) {
    const dir = new THREE.Vector3(-Math.sin(av.yaw), 0, -Math.cos(av.yaw)).normalize();
    const start = av.pos.clone().add(new THREE.Vector3(0, 1.24, 0)).addScaledVector(dir, 0.7);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 5, 5),
      new THREE.MeshBasicMaterial({ color: av.weapon === 'flame' ? 0xff7b29 : 0xffe478 })
    );
    mesh.scale.set(0.8, 0.8, 3.2);
    mesh.position.copy(start);
    mesh.lookAt(start.clone().add(dir));
    this.scene.add(mesh);
    this.tracers.push({ mesh, vel: dir.multiplyScalar(92), life: 0.55 });
  }

  update(dt) {
    for (const av of this.avatars.values()) {
      const prevX = av.pos.x;
      const prevZ = av.pos.z;
      const alpha = Math.min(1, dt * 11);
      av.pos.lerp(av.targetPos, alpha);

      let diff = av.targetYaw - av.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      av.yaw += diff * Math.min(1, dt * 12);

      av.group.position.copy(av.pos);
      av.group.rotation.y = av.yaw;

      const moveDist = Math.hypot(av.pos.x - prevX, av.pos.z - prevZ);
      if (moveDist > 0.01) {
        av.walkPhase += dt * 12;
        av.leftLeg.rotation.x = Math.sin(av.walkPhase) * 0.55;
        av.rightLeg.rotation.x = -Math.sin(av.walkPhase) * 0.55;
      } else {
        av.leftLeg.rotation.x *= 0.85;
        av.rightLeg.rotation.x *= 0.85;
      }

      if (av.shotCooldown > 0) av.shotCooldown -= dt;
      if (av.muzzleTimer > 0) {
        av.muzzleTimer -= dt;
        av.muzzle.visible = av.muzzleTimer > 0;
      }

      if (av.shooting && av.shotCooldown <= 0) {
        av.shotCooldown = av.weapon === 'rpg' ? 0.8 : 0.18;
        av.muzzleTimer = 0.07;
        av.muzzle.visible = true;
        this._spawnRemoteTracer(av);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.mesh.position.addScaledVector(tr.vel, dt);
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        this.tracers.splice(i, 1);
      }
    }
  }

  getRadarBlips() {
    const out = [];
    for (const av of this.avatars.values()) {
      out.push({ x: av.pos.x, z: av.pos.z, name: av.displayName });
    }
    return out;
  }

  clear() {
    for (const av of this.avatars.values()) {
      this.scene.remove(av.group);
    }
    this.avatars.clear();
    for (const tr of this.tracers) {
      this.scene.remove(tr.mesh);
    }
    this.tracers.length = 0;
  }
}
