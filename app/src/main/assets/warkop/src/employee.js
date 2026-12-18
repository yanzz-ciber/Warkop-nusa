// Sistem Karyawan 3D Otomatis
// 5 Peran: Kasir, Koki, Pelayan, Petugas Kebersihan, Barista.
// Dilengkapi gaji harian, level kecepatan kerja, stamina, rekrut/berhentikan, serta animasi berjalan dan bekerja.

import * as THREE from '../vendor/three.module.min.js';
import { getFaceTexture } from './textures.js';

export const EMPLOYEE_ROLES = [
  {
    id: 'kasir',
    title: 'Kasir (Meja Transaksi)',
    description: 'Berjaga di meja kasir depan & melayani pembayaran antrean pembeli secara berurutan.',
    minLevel: 1,
    hireCost: 140000,
    dailyWage: 35000,
    shirtColor: 0x2563eb,
    apronColor: 0xf8fafc,
    icon: '💳',
  },
  {
    id: 'teknisi_kuota',
    title: 'Petugas Konter & Kuota',
    description: 'Memasang paket Kuota Internet & menyiapkan pesanan etalase sesuai permintaan pembeli.',
    minLevel: 1,
    hireCost: 135000,
    dailyWage: 36000,
    shirtColor: 0x0ea5e9,
    apronColor: 0x1e293b,
    icon: '📶',
  },
  {
    id: 'koki',
    title: 'Koki Dapur',
    description: 'Memasak Mie Ayam, Indomie, Nasgor, Bakso, dan Soto otomatis di kompor.',
    hireCost: 150000,
    dailyWage: 45000,
    shirtColor: 0xf8fafc,
    apronColor: 0xdc2626,
    icon: '👨‍🍳',
  },
  {
    id: 'barista',
    title: 'Barista Kopi',
    description: 'Menyeduh Kopi Hitam, Kopi Susu, Susu Jahe, dan Es Teh otomatis di bar.',
    hireCost: 140000,
    dailyWage: 42000,
    shirtColor: 0x27272a,
    apronColor: 0xb45309,
    icon: '☕',
  },
  {
    id: 'pelayan',
    title: 'Pelayan',
    description: 'Mengantar makanan & minuman siap saji ke meja pembeli atau loket pickup.',
    hireCost: 110000,
    dailyWage: 32000,
    shirtColor: 0x059669,
    apronColor: 0x1e293b,
    icon: '🍽️',
  },
  {
    id: 'kebersihan',
    title: 'Petugas Kebersihan',
    description: 'Membersihkan meja kotor otomatis agar pembeli baru bisa duduk.',
    hireCost: 95000,
    dailyWage: 28000,
    shirtColor: 0x0284c7,
    apronColor: 0xfacc15,
    icon: '🧹',
  },
];

function createEmployeeMesh(roleDef) {
  const group = new THREE.Group();
  const skinHex = '#d69e70';
  const hairHex = '#1e1b18';
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: getFaceTexture(skinHex, 'happy', hairHex),
    roughness: 0.65,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: roleDef.shirtColor, roughness: 0.75 });
  const apronMat = new THREE.MeshStandardMaterial({ color: roleDef.apronColor, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  const body = new THREE.Group();
  body.position.y = 0.72;
  group.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.66, 0.28), shirtMat);
  torso.position.y = 0.33;
  torso.castShadow = true;
  body.add(torso);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.05), apronMat);
  apron.position.set(0, -0.04, 0.15);
  torso.add(apron);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.36, 0.36),
    [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]
  );
  head.position.y = 0.86;
  head.castShadow = true;
  body.add(head);

  // Topi khas profesi (Topi Koki putih tinggi / Topi Kasir & Konter)
  if (roleDef.id === 'koki') {
    const hatBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.21, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
    );
    hatBrim.position.y = 0.21;
    head.add(hatBrim);
    const hatTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.2, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 })
    );
    hatTop.position.y = 0.34;
    head.add(hatTop);
  } else if (roleDef.id === 'kasir' || roleDef.id === 'teknisi_kuota' || roleDef.id === 'barista') {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.39, 0.11, 0.39),
      new THREE.MeshStandardMaterial({ color: roleDef.id === 'kasir' ? 0x1e3a8a : 0x0f172a, roughness: 0.7 })
    );
    cap.position.y = 0.2;
    head.add(cap);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.04, 0.16),
      new THREE.MeshStandardMaterial({ color: roleDef.id === 'kasir' ? 0x1e3a8a : 0x0f172a })
    );
    visor.position.set(0, 0.15, 0.22);
    head.add(visor);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.33, 0.56, 0);
  const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), skinMat);
  laMesh.position.y = -0.22;
  leftArm.add(laMesh);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.33, 0.56, 0);
  const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), skinMat);
  raMesh.position.y = -0.22;
  rightArm.add(raMesh);
  // Spatula / sodet masak di tangan kanan koki
  if (roleDef.id === 'koki') {
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.04, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x78350f })
    );
    handle.position.set(0, -0.44, 0.18);
    rightArm.add(handle);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.02, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 })
    );
    blade.position.set(0, -0.44, 0.4);
    rightArm.add(blade);
  }
  body.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.72, 0);
  const llMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.19), pantsMat);
  llMesh.position.y = -0.36;
  leftLeg.add(llMesh);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.72, 0);
  const rlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.19), pantsMat);
  rlMesh.position.y = -0.36;
  rightLeg.add(rlMesh);
  group.add(rightLeg);

  return { group, body, leftArm, rightArm, leftLeg, rightLeg, faceMat, skinHex, hairHex, expression: 'happy' };
}

function setEmpExpression(mesh, expr) {
  if (mesh.expression === expr) return;
  mesh.expression = expr;
  mesh.faceMat.map = getFaceTexture(mesh.skinHex, expr, mesh.hairHex);
  mesh.faceMat.needsUpdate = true;
}

export class EmployeeManager {
  constructor(scene, world, catalog, inventory, upgradeManager, customerManager, savedEmployees = null) {
    this.scene = scene;
    this.world = world;
    this.catalog = catalog;
    this.inventory = inventory;
    this.upgradeManager = upgradeManager;
    this.customerManager = customerManager;

    this.employees = [];
    this.nextId = 1;

    if (Array.isArray(savedEmployees)) {
      for (const s of savedEmployees) {
        this._spawnEmployee(s.role, s.level ?? 1, s.stamina ?? 100);
      }
    } else {
      // Staf awal langsung hadir saat buka warkop: Koki masak di kompor, Kasir di meja kasir, & Petugas Konter Kuota
      this.ensureStarterStaff();
    }
  }

  ensureStarterStaff() {
    const hasRole = (role) => this.employees.some((e) => e.role === role);
    if (!hasRole('koki')) this._spawnEmployee('koki', 1, 100);
    if (!hasRole('barista')) this._spawnEmployee('barista', 1, 100);
    if (!hasRole('teknisi_kuota')) this._spawnEmployee('teknisi_kuota', 1, 100);
    if (!hasRole('pelayan')) this._spawnEmployee('pelayan', 1, 100);
    if (!hasRole('kasir')) this._spawnEmployee('kasir', 1, 100);
    while (this.employees.filter((e) => e.role === 'kebersihan').length < 3) {
      this._spawnEmployee('kebersihan', 1, 100);
    }
  }

  _getHomePos(role, slotIndex = 0) {
    const dx = slotIndex === 0 ? 0 : (slotIndex % 2 === 1 ? 0.68 : -0.68) * Math.ceil(slotIndex / 2);
    if (role === 'kebersihan') {
      const cleanerSpots = [
        new THREE.Vector3(-6.4, 0, 0.4),
        new THREE.Vector3(-0.3, 0, 0.4),
        new THREE.Vector3(-4.6, 0, 2.4),
        new THREE.Vector3(4.9, 0, 0.4),
      ];
      const spot = cleanerSpots[slotIndex % cleanerSpots.length].clone();
      if (slotIndex >= cleanerSpots.length) {
        spot.x += (slotIndex % 2 === 0 ? 1 : -1) * 0.55 * Math.floor(slotIndex / cleanerSpots.length);
      }
      return spot;
    }
    let base;
    if (role === 'koki') base = this.world.stations.kompor.workPos.clone();
    else if (role === 'barista') base = this.world.stations.bar_kopi.workPos.clone();
    else if (role === 'kasir') base = this.world.stations.meja_kasir.staffPos.clone();
    else if (role === 'teknisi_kuota') base = (this.world.stations.konter_kuota?.staffPos || this.world.stations.etalase.workPos).clone();
    else if (role === 'pelayan') base = this.world.stations.meja_saji.workPos.clone();
    else base = new THREE.Vector3(-3.2, 0, -2.5);
    base.x += dx;
    return base;
  }

  _getStationFacing(role) {
    if (role === 'kasir' || role === 'teknisi_kuota' || role === 'pelayan') return 0; // menghadap +Z (pembeli)
    if (role === 'koki' || role === 'barista') return Math.PI; // menghadap -Z (kompor / mesin kopi)
    return 0;
  }

  _isStationaryRole(role) {
    return role === 'koki' || role === 'barista' || role === 'teknisi_kuota' || role === 'kasir';
  }

  _spawnEmployee(roleId, level = 1, stamina = 100) {
    const def = EMPLOYEE_ROLES.find((r) => r.id === roleId);
    if (!def) return null;
    const sameRoleCount = this.employees.filter((e) => e.role === roleId).length;
    const mesh = createEmployeeMesh(def);
    const home = this._getHomePos(roleId, sameRoleCount);
    mesh.group.position.copy(home);
    mesh.group.rotation.y = this._getStationFacing(roleId);
    this.scene.add(mesh.group);

    const emp = {
      id: this.nextId++,
      role: roleId,
      slotIndex: sameRoleCount,
      homePos: home,
      title: def.title,
      icon: def.icon,
      level,
      stamina,
      dailyWage: def.dailyWage + (level - 1) * 12000,
      state: 'idle', // 'idle' | 'moving' | 'working' | 'returning'
      targetPos: null,
      waypoints: [],
      workTimer: 0,
      activeTask: null,
      animTime: Math.random() * 4,
      mesh,
    };
    this.employees.push(emp);
    return emp;
  }

  hire(roleId) {
    return this._spawnEmployee(roleId, 1, 100);
  }

  fire(empId) {
    const idx = this.employees.findIndex((e) => e.id === empId);
    if (idx === -1) return false;
    const [removed] = this.employees.splice(idx, 1);
    this.scene.remove(removed.mesh.group);
    return true;
  }

  upgradeEmployee(empId) {
    const emp = this.employees.find((e) => e.id === empId);
    if (!emp || emp.level >= 20) return false;
    emp.level += 1;
    emp.dailyWage += 10000;
    emp.stamina = 100;
    return true;
  }

  getUpgradeCost(emp) {
    return Math.round(95000 * Math.pow(1.22, emp.level - 1) / 1000) * 1000;
  }

  getTotalDailyWages() {
    return this.employees.reduce((s, e) => s + e.dailyWage, 0);
  }

  update(dt, callbacks, skillMult = 1.0) {
    for (const emp of this.employees) {
      emp.animTime += dt;
      const stationary = this._isStationaryRole(emp.role);

      // Pastikan peran stasiun tetap (Koki, Barista, Petugas Konter, Kasir) tidak pernah berpindah posisi
      if (stationary) {
        emp.mesh.group.position.copy(emp.homePos);
        emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
      }

      if (emp.state === 'working') {
        emp.stamina = Math.max(20, emp.stamina - dt * 1.4);
        emp.workTimer -= dt * skillMult;
        if (!stationary && emp.activeTask?.type === 'deliver') {
          // menghadap meja/konter
        } else {
          emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
        }
        setEmpExpression(emp.mesh, 'cooking');
        this._poseWork(emp, dt);
        if (emp.workTimer <= 0) {
          this._finishTask(emp, callbacks);
          emp.activeTask = null;
          if (!stationary && emp.mesh.group.position.distanceTo(emp.homePos) > 0.25) {
            emp.state = 'returning';
            emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, emp.homePos, false);
            emp.targetPos = emp.waypoints[0] || emp.homePos.clone();
          } else {
            emp.state = 'idle';
          }
        }
        continue;
      }

      if (!stationary && (emp.state === 'moving' || emp.state === 'returning') && emp.targetPos) {
        emp.stamina = Math.max(20, emp.stamina - dt * 1.0);
        setEmpExpression(emp.mesh, 'neutral');
        const speed = (3.4 + (emp.level - 1) * 0.35) * skillMult;
        if (this._moveToward(emp, emp.targetPos, speed, dt)) {
          if (emp.waypoints && emp.waypoints.length > 0) {
            emp.waypoints.shift();
          }
          if (emp.waypoints && emp.waypoints.length > 0) {
            emp.targetPos = emp.waypoints[0];
          } else if (emp.state === 'returning') {
            emp.mesh.group.position.copy(emp.homePos);
            emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
            emp.targetPos = null;
            emp.state = 'idle';
          } else {
            emp.targetPos = null;
            this._onArrivedAtTarget(emp, callbacks);
          }
        }
        continue;
      }

      // Idle di posisi stasiun masing-masing
      emp.stamina = Math.min(100, emp.stamina + dt * 3.5);
      emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
      setEmpExpression(emp.mesh, emp.role === 'koki' ? 'cooking' : 'happy');
      if (emp.role === 'koki') {
        this._poseCookIdle(emp);
      } else {
        this._poseIdle(emp);
      }
      this._assignNextTask(emp);
    }
  }

  _assignNextTask(emp) {
    const speedFactor = 1 + (emp.level - 1) * 0.22;

    if (emp.role === 'koki') {
      const order = this.customerManager.orders.find(
        (o) => o.status === 'pending' && o.items.some((it) => it.station === 'kompor' && it.prepared < it.qty)
      );
      if (order) {
        const item = order.items.find((it) => it.station === 'kompor' && it.prepared < it.qty);
        if (!this.inventory.hasStock(item.id, 1)) return;
        const prod = this.catalog.get(item.id);
        emp.activeTask = { type: 'cook', orderId: order.id, item };
        emp.workTimer = (prod.prepTime / this.upgradeManager.getCookSpeedMultiplier()) / speedFactor;
        emp.state = 'working';
      }
    } else if (emp.role === 'barista') {
      const order = this.customerManager.orders.find(
        (o) => o.status === 'pending' && o.items.some((it) => it.station === 'bar_kopi' && it.prepared < it.qty)
      );
      if (order) {
        const item = order.items.find((it) => it.station === 'bar_kopi' && it.prepared < it.qty);
        if (!this.inventory.hasStock(item.id, 1)) return;
        const prod = this.catalog.get(item.id);
        emp.activeTask = { type: 'brew', orderId: order.id, item };
        emp.workTimer = (prod.prepTime / this.upgradeManager.getBrewSpeedMultiplier()) / speedFactor;
        emp.state = 'working';
      }
    } else if (emp.role === 'teknisi_kuota') {
      // Tetap berdiri di Konter Kuota: pasang kuota & siapkan pesanan etalase dari tempatnya
      const kuotaOrder = this.customerManager.orders.find(
        (o) =>
          o.status === 'pending' &&
          o.items.some((it) => (it.station === 'konter_kuota' || it.station === 'etalase') && it.prepared < it.qty)
      );
      if (kuotaOrder) {
        const item = kuotaOrder.items.find(
          (it) => (it.station === 'konter_kuota' || it.station === 'etalase') && it.prepared < it.qty
        );
        if (this.inventory.hasStock(item.id, 1)) {
          const prod = this.catalog.get(item.id);
          emp.activeTask = { type: item.station === 'konter_kuota' ? 'kuota' : 'etalase', orderId: kuotaOrder.id, item };
          emp.workTimer = (prod?.prepTime || 1.2) / speedFactor;
          emp.state = 'working';
        }
      }
    } else if (emp.role === 'pelayan') {
      // Pelayan berjaga di Meja Saji dan mengantar pesanan yang sudah siap ('ready') ke meja / konter (termasuk Lantai 2)
      const readyOrder = this.customerManager.orders.find(
        (o) => o.status === 'ready' && !this.employees.some((other) => other.activeTask?.type === 'deliver' && other.activeTask.orderId === o.id)
      );
      if (readyOrder) {
        const table = this.world.tables.find((t) => t.id === readyOrder.tableId);
        const dest = table
          ? table.servePos.clone()
          : (this.world.stations.konter_kuota?.staffPos || this.world.stations.meja_saji.workPos).clone();
        emp.activeTask = { type: 'deliver', orderId: readyOrder.id };
        emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, dest, !!table?.isUpper);
        emp.targetPos = emp.waypoints[0];
        emp.workDuration = (0.65 / this.upgradeManager.getServeSpeedMultiplier()) / speedFactor;
        emp.state = 'moving';
      }
    } else if (emp.role === 'kasir') {
      // Kasir tetap di Meja Kasir: langsung layani pembeli paling depan di antrean kasir
      const frontCustomer = this.customerManager.getFrontCashierCustomer
        ? this.customerManager.getFrontCashierCustomer()
        : this.customerManager.customers.find((c) => c.state === 'waiting_pay');
      if (frontCustomer && frontCustomer.orderId) {
        emp.activeTask = { type: 'cashier', orderId: frontCustomer.orderId };
        emp.workTimer = 0.75 / speedFactor;
        emp.state = 'working';
      }
    } else if (emp.role === 'kebersihan') {
      const dirtyTable = this.world.tables.find(
        (t) =>
          t.state === 'dirty' &&
          !this.employees.some((other) => other.activeTask?.type === 'clean' && other.activeTask.tableId === t.id)
      );
      if (dirtyTable) {
        emp.activeTask = { type: 'clean', tableId: dirtyTable.id };
        emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, dirtyTable.servePos.clone(), !!dirtyTable.isUpper);
        emp.targetPos = emp.waypoints[0];
        emp.workDuration = 1.5 / speedFactor;
        emp.state = 'moving';
      }
    }
  }

  _buildEmpWaypoints(fromPos, toPos, targetIsUpper = false) {
    const st = this.world.stairInfo;
    if (!st) return [toPos.clone()];
    const fromUpper = fromPos.y > 1.2;
    const pts = [];
    if (!fromUpper && targetIsUpper) {
      pts.push(new THREE.Vector3(st.centerX, 0, st.bottomZ + 0.45));
      pts.push(new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5));
    } else if (fromUpper && !targetIsUpper) {
      pts.push(new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5));
      pts.push(new THREE.Vector3(st.centerX, 0, st.bottomZ + 0.45));
    }
    pts.push(toPos.clone());
    return pts;
  }

  _onArrivedAtTarget(emp, callbacks) {
    if (!emp.activeTask) {
      emp.state = 'returning';
      emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, emp.homePos, false);
      emp.targetPos = emp.waypoints[0] || emp.homePos.clone();
      return;
    }
    emp.state = 'working';
    emp.workTimer = emp.workDuration || 1.0;
  }

  _finishTask(emp, callbacks) {
    const task = emp.activeTask;
    if (!task) return;

    if (task.type === 'cook' || task.type === 'brew' || task.type === 'etalase' || task.type === 'kuota') {
      const order = this.customerManager.orders.find((o) => o.id === task.orderId);
      if (order && task.item.prepared < task.item.qty) {
        if (this.inventory.consume(task.item.id, 1)) {
          task.item.prepared += 1;
          const allReady = order.items.every((it) => it.prepared >= it.qty);
          if (allReady) {
            order.status = 'ready';
            // Jika pesanan konter/bungkus/ojol tanpa meja sudah siap oleh petugas konter, langsung serahkan agar antre bayar di Kasir
            if (!order.tableId && emp.role === 'teknisi_kuota') {
              this.customerManager.serveOrder(order.id, callbacks);
            }
          }
        }
      }
    } else if (task.type === 'deliver') {
      this.customerManager.serveOrder(task.orderId, callbacks);
    } else if (task.type === 'cashier') {
      this.customerManager.completePayment(task.orderId, callbacks);
    } else if (task.type === 'clean') {
      const table = this.world.tables.find((t) => t.id === task.tableId);
      if (table && table.state === 'dirty') {
        table.state = 'clean';
        this.world.setTableVisualState(table, 'clean');
      }
    }
  }

  _moveToward(emp, target, speed, dt) {
    const pos = emp.mesh.group.position;
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.18) {
      pos.copy(target);
      return true;
    }
    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.y += (dy / dist) * step;
    pos.z += (dz / dist) * step;
    emp.mesh.group.rotation.y = Math.atan2(dx, dz);

    const swing = Math.sin(emp.animTime * 9) * 0.52;
    emp.mesh.leftLeg.rotation.x = swing;
    emp.mesh.rightLeg.rotation.x = -swing;
    emp.mesh.leftArm.rotation.x = -swing * 0.6;
    emp.mesh.rightArm.rotation.x = swing * 0.6;
    return false;
  }

  _poseWork(emp, dt) {
    emp.mesh.leftLeg.rotation.x = 0;
    emp.mesh.rightLeg.rotation.x = 0;
    emp.mesh.rightArm.rotation.x = -0.9 + Math.sin(emp.animTime * 10) * 0.3;
    emp.mesh.leftArm.rotation.x = -0.6 + Math.cos(emp.animTime * 8) * 0.2;
  }

  _poseRest(emp, dt) {
    emp.mesh.leftLeg.rotation.x = 0;
    emp.mesh.rightLeg.rotation.x = 0;
    emp.mesh.leftArm.rotation.x = 0;
    emp.mesh.rightArm.rotation.x = 0;
    emp.mesh.body.position.y = 0.68 + Math.sin(emp.animTime * 2) * 0.02;
  }

  _poseCookIdle(emp) {
    emp.mesh.body.position.y = 0.72 + Math.sin(emp.animTime * 3) * 0.015;
    emp.mesh.leftLeg.rotation.x = 0;
    emp.mesh.rightLeg.rotation.x = 0;
    emp.mesh.rightArm.rotation.x = -0.65 + Math.sin(emp.animTime * 3.8) * 0.16;
    emp.mesh.leftArm.rotation.x = -0.25;
  }

  _poseIdle(emp) {
    emp.mesh.body.position.y = 0.72;
    emp.mesh.leftLeg.rotation.x = 0;
    emp.mesh.rightLeg.rotation.x = 0;
    emp.mesh.leftArm.rotation.x = 0;
    emp.mesh.rightArm.rotation.x = 0;
  }

  serialize() {
    return this.employees.map((e) => ({
      role: e.role,
      level: e.level,
      stamina: Math.round(e.stamina),
    }));
  }
}
