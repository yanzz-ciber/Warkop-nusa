import * as THREE from '../vendor/three.module.min.js';

export const TURRET_WEAPONS = {
  mg: {
    id: 'mg',
    name: 'Turret Gatling',
    unlockCost: 0,
    fireRate: 0.1,
    damage: 16,
    speed: 112,
    spread: 0.022,
    color: 0xffd559,
    splash: 0,
  },
  rpg: {
    id: 'rpg',
    name: 'Peluncur Roket',
    unlockCost: 20,
    fireRate: 1.0,
    damage: 105,
    speed: 62,
    spread: 0.008,
    color: 0xff5a2b,
    splash: 8.0,
  },
  flame: {
    id: 'flame',
    name: 'Penyembur Api',
    unlockCost: 35,
    fireRate: 0.075,
    damage: 12,
    speed: 34,
    spread: 0.09,
    color: 0xff7722,
    splash: 3.0,
  },
};

export const HAND_WEAPONS = {
  rifle: {
    id: 'rifle',
    name: 'Senapan Serbu',
    fireRate: 0.125,
    damage: 15,
    speed: 110,
    spread: 0.018,
    pellets: 1,
    magSize: 30,
    reloadTime: 1.15,
    color: 0xffdd75,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun Pompa',
    fireRate: 0.72,
    damage: 14,
    speed: 92,
    spread: 0.085,
    pellets: 6,
    magSize: 8,
    reloadTime: 1.35,
    color: 0xff9b42,
  },
};

export class WeaponSystem {
  constructor(scene, sound) {
    this.scene = scene;
    this.sound = sound;
    this.projectiles = [];
    this.particles = [];
    this.cooldown = 0;

    this.ammo = { rifle: 30, shotgun: 8 };
    this.reloadingTimer = 0;

    this.bulletGeo = new THREE.SphereGeometry(0.12, 6, 6);
    this.rocketGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.65, 8);
    this.rocketGeo.rotateX(Math.PI / 2);
    this.flameGeo = new THREE.SphereGeometry(0.32, 7, 7);
    this.sparkGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
  }

  canFire() {
    return this.cooldown <= 0 && this.reloadingTimer <= 0;
  }

  startReload(handWeaponId) {
    const spec = HAND_WEAPONS[handWeaponId];
    if (!spec || this.reloadingTimer > 0) return false;
    if (this.ammo[handWeaponId] >= spec.magSize) return false;
    this.reloadingTimer = spec.reloadTime;
    this.sound.playReload();
    return true;
  }

  fireHand(handWeaponId, origin, dir, damageMult = 1.0) {
    const spec = HAND_WEAPONS[handWeaponId] || HAND_WEAPONS.rifle;
    if (!this.canFire()) return false;

    if (this.ammo[handWeaponId] <= 0) {
      this.startReload(handWeaponId);
      return 'reload';
    }

    this.ammo[handWeaponId]--;
    this.cooldown = spec.fireRate;

    if (handWeaponId === 'shotgun') {
      this.sound.playShotgunBlast();
    } else {
      this.sound.playGunshot(1.06 + Math.random() * 0.12, 0.9);
    }

    for (let i = 0; i < spec.pellets; i++) {
      const shotDir = dir.clone();
      shotDir.x += (Math.random() - 0.5) * spec.spread;
      shotDir.y += (Math.random() - 0.5) * spec.spread;
      shotDir.z += (Math.random() - 0.5) * spec.spread;
      shotDir.normalize();

      const mesh = new THREE.Mesh(this.bulletGeo, new THREE.MeshBasicMaterial({ color: spec.color }));
      mesh.scale.set(0.75, 0.75, 3.0);
      mesh.position.copy(origin);
      mesh.lookAt(origin.clone().add(shotDir));
      this.scene.add(mesh);

      this.projectiles.push({
        type: handWeaponId,
        mesh,
        vel: shotDir.multiplyScalar(spec.speed),
        damage: spec.damage * damageMult,
        splash: 0,
        life: 1.15,
        burn: false,
      });
    }

    if (this.ammo[handWeaponId] <= 0) {
      this.startReload(handWeaponId);
    }
    return true;
  }

  fireTurret(weaponId, origin, dir, damageMult = 1.0) {
    const spec = TURRET_WEAPONS[weaponId] || TURRET_WEAPONS.mg;
    if (this.cooldown > 0) return false;
    this.cooldown = spec.fireRate;

    const shotDir = dir.clone();
    shotDir.x += (Math.random() - 0.5) * spec.spread;
    shotDir.y += (Math.random() - 0.5) * spec.spread;
    shotDir.z += (Math.random() - 0.5) * spec.spread;
    shotDir.normalize();

    let mesh;
    if (spec.id === 'rpg') {
      mesh = new THREE.Mesh(this.rocketGeo, new THREE.MeshBasicMaterial({ color: 0xff6229 }));
      mesh.lookAt(origin.clone().add(shotDir));
      this.sound.playRocketLaunch();
    } else if (spec.id === 'flame') {
      mesh = new THREE.Mesh(
        this.flameGeo,
        new THREE.MeshBasicMaterial({
          color: Math.random() > 0.4 ? 0xff7b1c : 0xffc83b,
          transparent: true,
          opacity: 0.85,
        })
      );
    } else {
      mesh = new THREE.Mesh(this.bulletGeo, new THREE.MeshBasicMaterial({ color: spec.color }));
      mesh.scale.set(0.85, 0.85, 3.4);
      mesh.lookAt(origin.clone().add(shotDir));
      this.sound.playGunshot(0.92 + Math.random() * 0.14, 1.1);
    }

    mesh.position.copy(origin);
    this.scene.add(mesh);

    this.projectiles.push({
      type: spec.id,
      mesh,
      vel: shotDir.multiplyScalar(spec.speed),
      damage: spec.damage * damageMult,
      splash: spec.splash,
      life: spec.id === 'flame' ? 0.54 : 1.35,
      burn: spec.id === 'flame',
    });

    return true;
  }

  spawnImpact(pos, colorHex = 0xffaa33, count = 7, scale = 1.0) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        this.sparkGeo,
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
      );
      mesh.position.copy(pos);
      mesh.scale.setScalar(scale * (0.7 + Math.random() * 0.9));
      this.scene.add(mesh);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 14 * scale,
        (Math.random() * 8 + 2) * scale,
        (Math.random() - 0.5) * 14 * scale
      );
      this.particles.push({ mesh, vel, life: 0.35 + Math.random() * 0.25, maxLife: 0.6 });
    }
  }

  update(dt, monster, handWeaponId, onHitCallback) {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.reloadingTimer > 0) {
      this.reloadingTimer -= dt;
      if (this.reloadingTimer <= 0) {
        this.reloadingTimer = 0;
        const spec = HAND_WEAPONS[handWeaponId];
        if (spec) this.ammo[handWeaponId] = spec.magSize;
      }
    }

    const mCenter = monster.getHitCenter();
    const hitRadius = monster.getHitRadius();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      if (p.type === 'flame') {
        p.mesh.scale.addScalar(dt * 3.4);
        p.mesh.material.opacity = Math.max(0, p.life * 1.6);
      }

      const distToMonster = p.mesh.position.distanceTo(mCenter);
      const hitMonster =
        monster.alive && distToMonster <= hitRadius + (p.type === 'flame' ? 1.25 : 0.48);
      const hitGround = p.mesh.position.y <= -0.5;

      if (hitMonster || hitGround || p.life <= 0) {
        if (hitMonster) {
          monster.takeDamage(p.damage, p.burn);
          this.sound.playHitMarker();
          onHitCallback && onHitCallback(p.damage, p.type === 'rpg');
          if (p.type === 'rpg') {
            this.sound.playExplosion();
            this.spawnImpact(p.mesh.position, 0xff5a1f, 16, 1.9);
          } else {
            this.spawnImpact(p.mesh.position, p.type === 'flame' ? 0xff7722 : 0xff4433, 5, 0.9);
          }
        } else if (p.type === 'rpg' && (hitGround || p.life <= 0)) {
          this.sound.playExplosion();
          this.spawnImpact(p.mesh.position, 0xff6b26, 14, 1.7);
          if (monster.alive && distToMonster <= p.splash + hitRadius) {
            const splashDmg = p.damage * 0.72;
            monster.takeDamage(splashDmg, true);
            onHitCallback && onHitCallback(splashDmg, true);
          }
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vel.y -= 18 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.material.opacity = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
}
