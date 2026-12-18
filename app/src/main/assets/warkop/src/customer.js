// Sistem Pembeli / Customer AI 3D
// Variasi pembeli (Pelajar, Pekerja Kantoran, Ojek Online, Warga Sekitar, Keluarga, Pembeli Minuman)
// dengan state machine lengkap, animasi halus, tingkat kesabaran, pesanan bungkus, online, dan katering.

import * as THREE from '../vendor/three.module.min.js';
import { getFaceTexture } from './textures.js';

export const CUSTOMER_TYPES = [
  {
    id: 'pelajar',
    label: 'Pelajar',
    shirtColor: 0xf8fafc,
    pantsColor: 0x1e3a8a,
    hatColor: null,
    speed: 2.8,
    patienceMax: 60,
    budgetMult: 1.0,
    preferCategories: ['mie_ayam', 'bakwan', 'tempe_goreng', 'es_teh', 'pisang_goreng', 'kuota_1gb_3d', 'kuota_2gb_7d'],
  },
  {
    id: 'kantoran',
    label: 'Pekerja Kantoran',
    shirtColor: 0x0f766e,
    pantsColor: 0x1e293b,
    hatColor: null,
    speed: 3.1,
    patienceMax: 52,
    budgetMult: 1.25,
    preferCategories: ['kopi_susu', 'kopi_hitam', 'soto', 'bakso', 'tahu_isi', 'kuota_20gb'],
  },
  {
    id: 'ojol',
    label: 'Pengemudi Ojol',
    shirtColor: 0x16a34a,
    pantsColor: 0x18181b,
    hatColor: 0x22c55e,
    speed: 3.4,
    patienceMax: 55,
    budgetMult: 1.05,
    preferCategories: ['kopi_hitam', 'es_teh', 'bakwan', 'tempe_goreng', 'mie_ayam', 'kuota_2gb_7d', 'kuota_20gb'],
  },
  {
    id: 'warga',
    label: 'Warga Sekitar',
    shirtColor: 0xd97706,
    pantsColor: 0x451a03,
    hatColor: 0x78350f,
    speed: 2.5,
    patienceMax: 65,
    budgetMult: 1.0,
    preferCategories: ['kopi_hitam', 'teh_hangat', 'bakwan', 'pisang_goreng', 'rokok_dagangan', 'kuota_2gb_7d'],
  },
  {
    id: 'keluarga',
    label: 'Keluarga',
    shirtColor: 0xdb2777,
    pantsColor: 0x334155,
    hatColor: null,
    speed: 2.4,
    patienceMax: 62,
    budgetMult: 1.35,
    minItems: 2,
    preferCategories: ['mie_ayam', 'bakso', 'soto', 'es_teh', 'kopi_susu', 'pisang_goreng'],
  },
  {
    id: 'minuman',
    label: 'Pembeli Minuman',
    shirtColor: 0x0284c7,
    pantsColor: 0x334155,
    hatColor: null,
    speed: 3.0,
    patienceMax: 55,
    budgetMult: 1.0,
    drinksOnly: true,
    preferCategories: ['kopi_hitam', 'kopi_susu', 'es_teh', 'teh_hangat', 'susu_jahe', 'es_jeruk', 'air_mineral'],
  },
  {
    id: 'pembeli_kuota',
    label: 'Pembeli Kuota',
    shirtColor: 0x2563eb,
    pantsColor: 0x0f172a,
    hatColor: 0x38bdf8,
    speed: 3.1,
    patienceMax: 60,
    budgetMult: 1.15,
    kuotaOnly: true,
    preferCategories: ['kuota_1gb_3d', 'kuota_2gb_7d', 'kuota_5gb', 'kuota_20gb', 'kuota_unlimited'],
  },
  {
    id: 'vlogger',
    label: 'Food Vlogger VIP',
    shirtColor: 0xf59e0b,
    pantsColor: 0x111827,
    hatColor: 0xfde047,
    speed: 2.9,
    patienceMax: 60,
    budgetMult: 1.85,
    isVipGuest: true,
    minItems: 2,
    preferCategories: ['indomie_telur', 'nasi_goreng', 'kopi_susu', 'roti_bakar', 'es_jeruk', 'bakso', 'kuota_unlimited'],
  },
];

const TIKTOK_GREETING_LINES = [
  'Mass nasi goreng nya satu ya!',
  'Mass es teh nya satu ya!',
  'Mass kopi hitam nya satu ya!',
  'Mass mie ayam nya satu ya!',
  'Mass bakso urat nya satu dong!',
  'Mass pesan kopi susu nya satu ya!',
];

const NORMAL_GREETING_LINES = [
  'Mass es teh nya satu ya!',
  'Mass nasi goreng nya satu ya!',
  'Permisi mass, pesan kopi hitam nya satu!',
  'Mass gorengan bakwan nya satu porsi ya!',
  'Mass masih buka kan? Mau pesan nih!',
  'Mass bisa isi kuota internet juga ya?',
];

const WAITING_LINES = [
  'Mas, pesanan saya sudah jadi belum ya?',
  'Pelan-pelan mas, saya antre tertib kok!',
  'Masih nunggu pesanan dibuat ya mas!',
];

const EATING_LINES = [
  'Mantap banget rasanya mas!',
  'Enak banget masakannya mas!',
  'Harga kaki lima rasa bintang lima!',
  'Kopi sama makanannya pas banget mas!',
];

const RAIN_EATING_LINES = [
  'Hujan gini paling pas ngopi anget mas!',
  'Hangat dan nikmat banget makan pas hujan!',
];

const PAYING_LINES = [
  'Mas, saya bayar pesanan ini ya!',
  'Ini uangnya mas, terima kasih banyak!',
  'Makasih ya mas, besok mampir lagi!',
  'Sudah lunas ya mas, laris terus warungnya!',
];

function createHumanoidMesh(typeDef) {
  const group = new THREE.Group();
  const skinTones = ['#d69e70', '#c78c5e', '#e2b187'];
  const skinHex = skinTones[Math.floor(Math.random() * skinTones.length)];
  const hairColors = ['#1e1b18', '#362316', '#0f172a'];
  const hairHex = hairColors[Math.floor(Math.random() * hairColors.length)];

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.75 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: getFaceTexture(skinHex, 'neutral', hairHex),
    roughness: 0.65,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: typeDef.shirtColor, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: typeDef.pantsColor, roughness: 0.85 });

  const body = new THREE.Group();
  body.position.y = 0.72;
  group.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.28), shirtMat);
  torso.position.y = 0.32;
  torso.castShadow = true;
  body.add(torso);

  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), headMats);
  head.position.y = 0.85;
  head.castShadow = true;
  body.add(head);

  if (typeDef.hatColor) {
    const hat = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.16, 0.38),
      new THREE.MeshStandardMaterial({ color: typeDef.hatColor })
    );
    hat.position.y = 0.18;
    head.add(hat);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.56, 0);
  const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), shirtMat);
  laMesh.position.y = -0.22;
  leftArm.add(laMesh);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 0.56, 0);
  const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), shirtMat);
  raMesh.position.y = -0.22;
  rightArm.add(raMesh);
  body.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.72, 0);
  const llMesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.72, 0.18), pantsMat);
  llMesh.position.y = -0.36;
  leftLeg.add(llMesh);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.72, 0);
  const rlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.72, 0.18), pantsMat);
  rlMesh.position.y = -0.36;
  rightLeg.add(rlMesh);
  group.add(rightLeg);

  // Indikator status 3D mengambang di atas kepala (disembunyikan saat UI lingkaran sabar aktif)
  const statusOrbMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const statusOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), statusOrbMat);
  statusOrb.position.y = 2.15;
  statusOrb.visible = false;
  group.add(statusOrb);

  return {
    group,
    body,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    statusOrb,
    statusOrbMat,
    faceMat,
    skinHex,
    hairHex,
    expression: 'neutral',
  };
}

function setCustomerExpression(mesh, expr) {
  if (mesh.expression === expr) return;
  mesh.expression = expr;
  mesh.faceMat.map = getFaceTexture(mesh.skinHex, expr, mesh.hairHex);
  mesh.faceMat.needsUpdate = true;
}

export class CustomerManager {
  constructor(scene, world, catalog, inventory, upgradeManager, missionManager, expansionManager = null) {
    this.scene = scene;
    this.world = world;
    this.catalog = catalog;
    this.inventory = inventory;
    this.upgradeManager = upgradeManager;
    this.missionManager = missionManager;
    this.expansionManager = expansionManager;

    this.customers = [];
    this.maxCustomers = 7;
    this.spawnTimer = 1.8;
    this.nextCustomerId = 1;

    // Antrean pesanan & antrean kasir FIFO berurutan
    this.orders = [];
    this.cashierQueue = [];
    this.nextOrderId = 1;

    // Pesanan Online & Katering
    this.onlineOfferTimer = 18;
    this.cateringOfferTimer = 42;
    this.pendingCateringOffer = null;
    this.rushEventTimer = 75;
    this.rushEventActive = false;
    this.rushEventRemaining = 0;
  }

  _enqueueCashier(c) {
    if (!this.cashierQueue.includes(c.id)) {
      this.cashierQueue.push(c.id);
    }
  }

  _dequeueCashier(customerId) {
    const idx = this.cashierQueue.indexOf(customerId);
    if (idx !== -1) this.cashierQueue.splice(idx, 1);
  }

  getFrontCashierCustomer() {
    // Bersihkan ID yang sudah pergi
    this.cashierQueue = this.cashierQueue.filter((id) =>
      this.customers.some((c) => c.id === id && (c.state === 'going_to_pay' || c.state === 'waiting_pay'))
    );
    const slot0 = this.world.getCashierQueueSlot
      ? this.world.getCashierQueueSlot(0)
      : new THREE.Vector3(2.8, 0, -2.55);
    for (const id of this.cashierQueue) {
      const cust = this.customers.find((c) => c.id === id);
      if (cust && cust.state === 'waiting_pay' && cust.mesh.group.position.distanceTo(slot0) < 0.45) {
        return cust;
      }
    }
    return null;
  }

  getCashierQueueCount() {
    return this.cashierQueue.length;
  }

  _say(c, text, callbacks, speakVoice = true) {
    // Pembeli hanya boleh berbicara saat sudah berada di dalam warung / depan konter / kasir, bukan di luar jalanan
    const frontZ = this.world.frontZ ?? 4.6;
    if (!c || c.state === 'leaving' || c.mesh.group.position.z > frontZ - 0.1) {
      return;
    }
    c.speechText = text;
    c.speechTimer = 3.4;
    if (speakVoice) {
      callbacks?.onCustomerSpeak?.(c, text);
    }
  }

  setMaxCustomers(maxN) {
    this.maxCustomers = Math.max(3, Math.min(16, maxN));
  }

  getActiveCustomerCount() {
    return this.customers.filter((c) => c.state !== 'leaving').length;
  }

  update(dt, callbacks) {
    const canAcceptNewCustomers = this.world.isShopOpen !== false && !this.world.isRestTime;

    // Event Ramai Pengunjung (Jam Sibuk / Rush Hour)
    if (this.rushEventActive) {
      this.rushEventRemaining -= dt;
      if (this.rushEventRemaining <= 0) {
        this.rushEventActive = false;
        callbacks.onToast?.('Jam ramai pengunjung selesai.');
      }
    } else if (canAcceptNewCustomers) {
      this.rushEventTimer -= dt;
      if (this.rushEventTimer <= 0) {
        this.rushEventActive = true;
        this.rushEventRemaining = 32;
        this.rushEventTimer = 95 + Math.random() * 40;
        callbacks.onToast?.('🔥 Event Ramai Pengunjung! Pelanggan berdatangan & bonus tips aktif!');
      }
    }

    // Spawn pelanggan reguler atau bungkus hanya jika warung BUKA dan belum jam istirahat
    if (canAcceptNewCustomers) {
      const skillAttract = this.expansionManager?.getAttractionBonus() ?? 0;
      const attraction = 1 + this.upgradeManager.getAttractionBonus() + skillAttract + (this.missionManager.reputation - 3) * 0.15;
      const rushMult = this.rushEventActive ? 1.85 : 1.0;
      const nightPenalty = this.world.timeOfDay >= 20.5 ? 0.6 : 1.0;
      this.spawnTimer -= dt * attraction * rushMult * nightPenalty;

      if (this.spawnTimer <= 0 && this.customers.length < this.maxCustomers) {
        this._trySpawnWalkIn(callbacks);
        this.spawnTimer = 6.2 + Math.random() * 4.2;
      }

      // Tawaran Pesanan Online (WarkopGo)
      this.onlineOfferTimer -= dt * (1 + (this.upgradeManager.getLevel('cashier_desk') - 1) * 0.25);
      if (this.onlineOfferTimer <= 0) {
        this.onlineOfferTimer = 24 + Math.random() * 14;
        if (this.customers.length < this.maxCustomers + 2) {
          this._spawnOnlineOrder(callbacks);
        }
      }

      // Tawaran Pesanan Katering Besar
      this.cateringOfferTimer -= dt;
      if (this.cateringOfferTimer <= 0 && !this.pendingCateringOffer) {
        this.cateringOfferTimer = 50 + Math.random() * 25;
        this._createCateringOffer(callbacks);
      }
    }

    // Update setiap pelanggan
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      if (c.speechTimer > 0) {
        c.speechTimer -= dt;
        if (c.speechTimer <= 0) c.speechText = '';
      }
      this._updateCustomer(c, dt, callbacks);
      if (c.removeMe) {
        this.scene.remove(c.mesh.group);
        this.customers.splice(i, 1);
      }
    }
  }

  _pickType() {
    const hasParking = this.upgradeManager.getLevel('parking_area') > 0;
    const basePool = CUSTOMER_TYPES.filter((t) => !t.isVipGuest);
    if (hasParking) basePool.push(basePool[1], basePool[4]);
    const vipChance = 0.08 + Math.max(0, (this.missionManager.reputation - 3.5) * 0.05);
    if (Math.random() < vipChance) {
      return CUSTOMER_TYPES.find((t) => t.isVipGuest) || basePool[0];
    }
    return basePool[Math.floor(Math.random() * basePool.length)];
  }

  _trySpawnWalkIn(callbacks) {
    const typeDef = this._pickType();
    const isTakeaway = typeDef.kuotaOnly ? true : Math.random() < 0.28;
    const cleanTables = this.world.tables.filter((t) => t.state === 'clean');

    if (!isTakeaway && cleanTables.length === 0) {
      return; // semua meja penuh atau kotor
    }

    const spawnSide = Math.random() < 0.5 ? -18 : 18;
    const spawnZ = (this.world.frontZ ?? 4.6) + 3.2;
    const mesh = createHumanoidMesh(typeDef);
    mesh.group.position.set(spawnSide, 0, spawnZ);
    this.scene.add(mesh.group);

    let targetTable = null;
    if (!isTakeaway) {
      // Keluarga & pekerja suka meja VIP jika tersedia
      const vipClean = cleanTables.filter((t) => t.isVip);
      if (vipClean.length > 0 && (typeDef.id === 'keluarga' || typeDef.id === 'kantoran' || Math.random() < 0.4)) {
        targetTable = vipClean[0];
      } else {
        targetTable = cleanTables[Math.floor(Math.random() * cleanTables.length)];
      }
      targetTable.state = 'occupied';
      targetTable.occupiedBy = this.nextCustomerId;
    }

    const skillPatience = this.expansionManager?.getPatienceBonusSeconds() ?? 0;
    const maxPatience = typeDef.patienceMax + this.upgradeManager.getLevel('interior_decor') * 5 + skillPatience;

    const counterWaitIdx = this.customers.filter((x) => x.isTakeaway && x.state !== 'leaving').length;
    const counterPos = this.world.getCounterWaitSlot
      ? this.world.getCounterWaitSlot(counterWaitIdx)
      : new THREE.Vector3(-0.8, 0, -2.55 + (counterWaitIdx % 4) * 0.9);

    const customer = {
      id: this.nextCustomerId++,
      typeDef,
      label: typeDef.kuotaOnly ? `${typeDef.label}` : isTakeaway ? `${typeDef.label} (Konter)` : typeDef.label,
      isTakeaway,
      isOnline: false,
      isCatering: false,
      isVipGuest: !!typeDef.isVipGuest,
      mesh,
      table: targetTable,
      state: 'entering',
      waypoints: this._buildPathToTarget(
        new THREE.Vector3(spawnSide, 0, spawnZ),
        isTakeaway ? counterPos : targetTable.seatPos,
        targetTable?.isUpper
      ),
      stateTimer: 0,
      patience: maxPatience,
      patienceMax: maxPatience,
      orderId: null,
      animTime: Math.random() * 5,
      speechText: '',
      speechTimer: 0,
      warnedSlow: false,
      removeMe: false,
    };

    if (typeDef.isVipGuest) {
      callbacks.onToast?.('📸 Food Vlogger VIP masuk ke warkop! Layani cepat untuk bonus viral!');
    }

    this.customers.push(customer);
  }

  _spawnOnlineOrder(callbacks) {
    const ojolDef = CUSTOMER_TYPES.find((t) => t.id === 'ojol');
    const items = this._generateOrderItems(ojolDef, 1, 2);
    if (items.length === 0) return;

    const totalPrice = items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
    const spawnSide = Math.random() < 0.5 ? -18 : 18;
    const spawnZ = (this.world.frontZ ?? 4.6) + 3.2;
    const mesh = createHumanoidMesh(ojolDef);
    mesh.group.position.set(spawnSide, 0, spawnZ);
    this.scene.add(mesh.group);

    const orderId = this.nextOrderId++;
    const customerId = this.nextCustomerId++;

    const order = {
      id: orderId,
      customerId,
      customerName: 'Ojol (WarkopGo)',
      tableId: null,
      items,
      status: 'pending',
      totalPrice,
      isTakeaway: true,
      isOnline: true,
      isCatering: false,
    };
    this.orders.push(order);

    // Ojol masuk ke dalam warkop antre di konter dalam, lalu bayar di kasir
    const waitIdx = this.customers.filter((x) => x.isTakeaway && x.state !== 'leaving').length;
    const pickupPos = this.world.getCounterWaitSlot
      ? this.world.getCounterWaitSlot(waitIdx)
      : new THREE.Vector3(1.65, 0, 0.5);

    const doorZ = (this.world.frontZ ?? 4.6) + 0.8;
    const customer = {
      id: customerId,
      typeDef: ojolDef,
      label: 'Ojol WarkopGo',
      isTakeaway: true,
      isOnline: true,
      isCatering: false,
      mesh,
      table: null,
      state: 'entering',
      waypoints: [new THREE.Vector3(0, 0, doorZ), pickupPos],
      stateTimer: 0,
      patience: 68,
      patienceMax: 68,
      orderId,
      animTime: 0,
      speechText: '',
      speechTimer: 0,
      warnedSlow: false,
      removeMe: false,
    };

    this.customers.push(customer);
    callbacks.onToast?.(`📱 Pesanan Online masuk: ${items.map((x) => `${x.qty}x ${x.name}`).join(', ')}`);
  }

  _createCateringOffer(callbacks) {
    const foods = this.catalog.getAll().filter((p) => p.station === 'kompor');
    const drinks = this.catalog.getAll().filter((p) => p.station === 'bar_kopi');
    const f = foods[Math.floor(Math.random() * foods.length)];
    const d = drinks[Math.floor(Math.random() * drinks.length)];
    const qty = 3 + Math.floor(Math.random() * 2);
    const baseTotal = (f.sellPrice + d.sellPrice) * qty;
    const bonusTotal = Math.round(baseTotal * 1.18);

    this.pendingCateringOffer = {
      id: `cat_${Date.now()}`,
      clientName: ['Kantor Kelurahan', 'Rapat Karang Taruna', 'Bengkel Maju Jaya', 'Klinik Sehat'][
        Math.floor(Math.random() * 4)
      ],
      items: [
        { id: f.id, name: f.name, station: f.station, qty, prepared: 0, unitPrice: f.sellPrice },
        { id: d.id, name: d.name, station: d.station, qty, prepared: 0, unitPrice: d.sellPrice },
      ],
      totalPrice: bonusTotal,
      expiresIn: 35,
    };
    callbacks.onToast?.(`🍱 Tawaran Katering dari ${this.pendingCateringOffer.clientName}! Cek Menu Pesanan.`);
  }

  acceptCateringOffer() {
    const offer = this.pendingCateringOffer;
    if (!offer) return null;
    this.pendingCateringOffer = null;

    const orderId = this.nextOrderId++;
    const order = {
      id: orderId,
      customerId: null,
      customerName: `Katering: ${offer.clientName}`,
      tableId: null,
      items: offer.items.map((it) => ({ ...it })),
      status: 'pending',
      totalPrice: offer.totalPrice,
      isTakeaway: true,
      isOnline: false,
      isCatering: true,
    };
    this.orders.push(order);
    return order;
  }

  _buildPathToTarget(start, target, isUpper = false) {
    const doorZ = (this.world.frontZ ?? 4.6) + 0.8;
    const pts = [new THREE.Vector3(0, 0, doorZ)]; // Pintu masuk trotoar ke warkop
    if (isUpper && this.world.stairInfo) {
      const st = this.world.stairInfo;
      pts.push(new THREE.Vector3(st.centerX, 0, st.bottomZ + 0.45));
      pts.push(new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5));
    }
    pts.push(target.clone());
    return pts;
  }

  _generateOrderItems(typeDef, minCount = null, maxCount = null) {
    const available = this.inventory.getAvailableProducts();
    if (available.length === 0) return [];

    const isRain = this.world.weather === 'hujan';
    const count =
      minCount && maxCount
        ? minCount + Math.floor(Math.random() * (maxCount - minCount + 1))
        : typeDef.minItems || (Math.random() < 0.45 ? 2 : 1);

    const chosen = [];
    for (let i = 0; i < count; i++) {
      let pool = available;
      if (typeDef.kuotaOnly) {
        const kuotaPool = available.filter((p) => p.station === 'konter_kuota');
        if (kuotaPool.length > 0) pool = kuotaPool;
      } else if (typeDef.drinksOnly) {
        const drinks = available.filter((p) => p.category === 'Minuman');
        if (drinks.length > 0) pool = drinks;
      }

      // Bobot pilihan berdasarkan preferensi, popularitas & cuaca hujan
      const weighted = pool.map((p) => {
        let w = p.popularity;
        if (typeDef.preferCategories.includes(p.id)) w *= 2.1;
        if (isRain && p.warmPreference >= 0.7) w *= 1.8;
        if (!isRain && p.id === 'es_teh') w *= 1.35;
        return { p, w };
      });
      const totalW = weighted.reduce((s, x) => s + x.w, 0);
      let r = Math.random() * totalW;
      let picked = weighted[0].p;
      for (const item of weighted) {
        r -= item.w;
        if (r <= 0) {
          picked = item.p;
          break;
        }
      }

      const existing = chosen.find((c) => c.id === picked.id);
      if (existing) {
        if (this.inventory.hasStock(picked.id, existing.qty + 1)) {
          existing.qty += 1;
        }
      } else {
        chosen.push({
          id: picked.id,
          name: picked.name,
          station: picked.station,
          qty: 1,
          prepared: 0,
          unitPrice: picked.sellPrice,
        });
      }
    }

    // Etalase gorengan memicu pembelian impulsif gorengan (tidak untuk pembeli khusus minuman / kuota)
    if (!typeDef.drinksOnly && !typeDef.kuotaOnly && Math.random() < this.upgradeManager.getGorenganImpulseChance()) {
      const gorengan = available.filter((p) => p.station === 'etalase' && p.category === 'Makanan');
      if (gorengan.length > 0) {
        const g = gorengan[Math.floor(Math.random() * gorengan.length)];
        if (!chosen.some((x) => x.id === g.id)) {
          chosen.push({
            id: g.id,
            name: g.name,
            station: g.station,
            qty: 1,
            prepared: 0,
            unitPrice: g.sellPrice,
          });
        }
      }
    }

    return chosen;
  }

  _updateCustomer(c, dt, callbacks) {
    c.animTime += dt;

    if (c.state === 'entering') {
      c.mesh.statusOrbMat.color.setHex(0x38bdf8);
      setCustomerExpression(c.mesh, 'neutral');
      if (this._moveAlongWaypoints(c, dt)) {
        if (c.isOnline) {
          c.state = 'waiting_food';
          this._say(c, 'Mas, ambil pesanan WarkopGo di konter ya!', callbacks, true);
        } else {
          c.state = 'browsing';
          c.stateTimer = 1.4;
          if (c.isVipGuest) {
            this._say(c, 'Permisi mas, menu spesial hari ini apa ya?', callbacks, true);
          } else if (c.typeDef.kuotaOnly) {
            this._say(c, 'Permisi mas, mau beli paket kuota internet ya!', callbacks, true);
          }
        }
      }
    } else if (c.state === 'browsing') {
      c.mesh.statusOrbMat.color.setHex(0xfacc15);
      setCustomerExpression(c.mesh, 'neutral');
      this._poseSitting(c, dt);
      c.stateTimer -= dt;
      if (c.stateTimer <= 0) {
        const items = this._generateOrderItems(c.typeDef);
        if (items.length === 0) {
          callbacks.onToast?.('⚠️ Stok habis! Pembeli pergi karena menu kosong.');
          this.missionManager.adjustReputation(-0.08);
          this._startLeaving(c);
          return;
        }
        const totalPrice = items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
        const orderId = this.nextOrderId++;
        c.orderId = orderId;
        this.orders.push({
          id: orderId,
          customerId: c.id,
          customerName: c.label,
          tableId: c.table?.id || null,
          items,
          status: 'pending',
          totalPrice,
          isTakeaway: c.isTakeaway,
          isOnline: false,
          isCatering: false,
          isVipGuest: c.isVipGuest,
        });
        c.state = 'waiting_food';
        const firstOrder = items[0];
        const lowerName = firstOrder.name.toLowerCase();
        const orderTemplates = [
          `Mas, pesan ${lowerName} satu ya!`,
          `Permisi mas, ${lowerName} nya satu dong!`,
          `Mas, saya mau ${lowerName} satu ya!`,
        ];
        const takeawayTemplates = [
          `Mas, bungkus ${lowerName} satu ya!`,
          `Mas, ${lowerName} nya satu dibungkus ya!`,
        ];
        const reqText =
          firstOrder.station === 'konter_kuota'
            ? `Mas, pasang kuota ${firstOrder.name} ya!`
            : c.isTakeaway
              ? takeawayTemplates[Math.floor(Math.random() * takeawayTemplates.length)]
              : orderTemplates[Math.floor(Math.random() * orderTemplates.length)];
        this._say(c, reqText, callbacks, true);
      }
    } else if (c.state === 'waiting_food') {
      if (!c.isTakeaway) this._poseSitting(c, dt);
      else {
        c.mesh.group.rotation.y = Math.PI;
        this._poseIdle(c, dt);
      }

      if (!this.world.isRestTime) {
        c.patience -= dt;
      }
      const ratio = Math.max(0, c.patience / c.patienceMax);
      c.mesh.statusOrbMat.color.setHex(ratio > 0.4 ? 0xf59e0b : 0xef4444);
      setCustomerExpression(c.mesh, ratio < 0.3 ? 'angry' : ratio < 0.65 ? 'waiting' : 'neutral');

      if (!c.warnedSlow && ratio < 0.36) {
        c.warnedSlow = true;
        const slowLine = WAITING_LINES[Math.floor(Math.random() * WAITING_LINES.length)];
        this._say(c, slowLine, callbacks, true);
      }

      if (c.patience <= 0) {
        this._removeOrder(c.orderId);
        this.missionManager.adjustReputation(-0.12);
        this._say(c, 'Lama banget mas, saya batalin pesanannya ya!', callbacks, true);
        callbacks.onToast?.(`😞 ${c.label} pergi karena terlalu lama menunggu!`);
        this._startLeaving(c);
      }
    } else if (c.state === 'eating') {
      c.mesh.statusOrbMat.color.setHex(0x22c55e);
      setCustomerExpression(c.mesh, 'eating');
      this._poseEating(c, dt);
      c.stateTimer -= dt;
      if (c.stateTimer <= 0) {
        if (c.table) {
          c.table.state = 'dirty';
          c.table.occupiedBy = null;
          this.world.setTableVisualState(c.table, 'dirty');
        }
        this._routeToCashierQueue(c, callbacks);
      }
    } else if (c.state === 'going_to_pay') {
      c.mesh.statusOrbMat.color.setHex(0xa855f7);
      setCustomerExpression(c.mesh, 'happy');
      if (this._moveAlongWaypoints(c, dt)) {
        c.state = 'waiting_pay';
        c.mesh.group.rotation.y = Math.PI; // menghadap kasir
        this._say(c, 'Mas kasir, saya mau bayar ya!', callbacks, true);
      }
    } else if (c.state === 'waiting_pay') {
      c.mesh.statusOrbMat.color.setHex(0xa855f7);
      if (!this.world.isRestTime) {
        c.patience -= dt * 0.45;
      }
      const payRatio = Math.max(0, c.patience / c.patienceMax);
      setCustomerExpression(c.mesh, payRatio < 0.25 ? 'angry' : payRatio < 0.55 ? 'waiting' : 'happy');
      if (c.patience <= 0) {
        this._removeOrder(c.orderId);
        this.missionManager.adjustReputation(-0.1);
        this._say(c, 'Antre kasirnya lama sekali mas!', callbacks, true);
        callbacks.onToast?.(`😞 ${c.label} batal bayar karena antre kasir terlalu lama!`);
        this._startLeaving(c);
        return;
      }
      // Pembeli antre berurutan dan otomatis maju satu langkah ketika barisan depan selesai bayar
      const qIdx = Math.max(0, this.cashierQueue.indexOf(c.id));
      const slotPos = this.world.getCashierQueueSlot
        ? this.world.getCashierQueueSlot(qIdx)
        : new THREE.Vector3(2.8, 0, -2.55 + qIdx * 0.9);
      const distToSlot = c.mesh.group.position.distanceTo(slotPos);
      if (distToSlot > 0.14) {
        c.waypoints = [slotPos];
        this._moveAlongWaypoints(c, dt);
      } else {
        c.mesh.group.position.copy(slotPos);
        c.mesh.group.rotation.y = Math.PI; // menghadap Meja Kasir
        this._poseIdle(c, dt);
      }
    } else if (c.state === 'leaving') {
      c.mesh.statusOrbMat.color.setHex(0x94a3b8);
      if (c.mesh.group.position.z > (this.world.frontZ ?? 4.6) - 0.1) {
        c.speechText = '';
        c.speechTimer = 0;
      }
      if (this._moveAlongWaypoints(c, dt)) {
        c.removeMe = true;
      }
    }
  }

  _routeToCashierQueue(c, callbacks) {
    this._enqueueCashier(c);
    const qIdx = Math.max(0, this.cashierQueue.indexOf(c.id));
    const slotPos = this.world.getCashierQueueSlot
      ? this.world.getCashierQueueSlot(qIdx)
      : new THREE.Vector3(2.8, 0, -2.55 + qIdx * 0.9);

    c.state = 'going_to_pay';
    this._say(c, qIdx === 0 ? 'Bayar di kasir ya mas!' : `Antre kasir urutan #${qIdx + 1}...`, callbacks, false);
    if (c.table?.isUpper && this.world.stairInfo) {
      const st = this.world.stairInfo;
      c.waypoints = [
        new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5),
        new THREE.Vector3(st.centerX, 0, st.bottomZ + 0.45),
        slotPos,
      ];
    } else {
      c.waypoints = [slotPos];
    }
  }

  serveOrder(orderId, callbacks) {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return false;
    order.status = 'served';

    if (order.isCatering) {
      return this.completePayment(orderId, callbacks);
    }

    const c = this.customers.find((x) => x.id === order.customerId);
    if (!c) {
      this._removeOrder(orderId);
      return false;
    }

    // Pulihkan sebagian kesabaran saat pesanan berhasil disajikan agar adil saat antre di kasir
    c.patience = Math.min(c.patienceMax, c.patience + c.patienceMax * 0.35);

    // Pembeli kuota, bungkus, & ojol setelah dipasang/disiapkan tetap menuju antrean Kasir untuk membayar
    if (c.isTakeaway || c.isOnline) {
      this._routeToCashierQueue(c, callbacks);
      return true;
    }

    c.state = 'eating';
    c.stateTimer = 4.5 + Math.random() * 1.5;
    if (c.isVipGuest) {
      this._say(c, 'Wah mantap banget mas, rasanya juara!', callbacks, true);
    } else if (Math.random() < 0.7) {
      const pool = this.world.weather === 'hujan' ? RAIN_EATING_LINES : EATING_LINES;
      this._say(c, pool[Math.floor(Math.random() * pool.length)], callbacks, false);
    }
    if (c.table) {
      const firstItem = this.catalog.get(order.items[0]?.id);
      this.world.setTableVisualState(c.table, 'serving', firstItem?.meshColor ?? 0xd97706);
    }
    return true;
  }

  completePayment(orderId, callbacks) {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order || order.status === 'paid') return false;
    order.status = 'paid';

    const c = this.customers.find((x) => x.id === order.customerId);
    if (c) this._dequeueCashier(c.id);
    const patienceRatio = c ? Math.max(0, c.patience / c.patienceMax) : 0.8;
    const skillTipRate = this.expansionManager?.getTipBonusRate() ?? 0;
    const tipRate =
      this.upgradeManager.getTipBonusRate() +
      skillTipRate +
      (patienceRatio > 0.55 ? 0.08 : 0) +
      (this.rushEventActive ? 0.1 : 0);
    const vipBonus = (c?.table?.isVip ? 0.25 : 0) + (c?.isVipGuest ? 0.65 : 0);
    const finalTotal = Math.round(order.totalPrice * (1 + tipRate + vipBonus));

    for (const item of order.items) {
      this.catalog.recordSale(item.id, item.qty, item.unitPrice);
    }

    const label = order.isOnline
      ? 'WarkopGo Online'
      : order.isCatering
        ? 'Pesanan Katering'
        : c?.isVipGuest
          ? 'Tamu Vlogger VIP'
          : c?.isTakeaway
            ? 'Pesanan Bungkus'
            : 'Penjualan Dine-In';

    callbacks.onPaymentCollected?.(finalTotal, label, order, patienceRatio);

    if (c) {
      if (Math.random() < 0.75) {
        const payLine = PAYING_LINES[Math.floor(Math.random() * PAYING_LINES.length)];
        this._say(c, payLine, callbacks, true);
      }
      this._startLeaving(c);
    }
    this._removeOrder(orderId);
    return true;
  }

  _removeOrder(orderId) {
    const idx = this.orders.findIndex((o) => o.id === orderId);
    if (idx !== -1) this.orders.splice(idx, 1);
  }

  _startLeaving(c) {
    this._dequeueCashier(c.id);
    if (c.table && c.table.occupiedBy === c.id) {
      c.table.state = 'clean';
      c.table.occupiedBy = null;
    }
    c.state = 'leaving';
    const exitX = Math.random() < 0.5 ? -18 : 18;
    const doorZ = (this.world.frontZ ?? 4.6) + 0.8;
    const exitZ = (this.world.frontZ ?? 4.6) + 3.2;
    if (c.table?.isUpper && this.world.stairInfo) {
      const st = this.world.stairInfo;
      c.waypoints = [
        new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5),
        new THREE.Vector3(st.centerX, 0, st.bottomZ + 0.45),
        new THREE.Vector3(0, 0, doorZ),
        new THREE.Vector3(exitX, 0, exitZ),
      ];
    } else {
      c.waypoints = [new THREE.Vector3(0, 0, doorZ), new THREE.Vector3(exitX, 0, exitZ)];
    }
  }

  _moveAlongWaypoints(c, dt) {
    if (!c.waypoints || c.waypoints.length === 0) return true;
    const target = c.waypoints[0];
    const pos = c.mesh.group.position;
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist < 0.16) {
      pos.copy(target);
      c.waypoints.shift();
      return c.waypoints.length === 0;
    }

    const step = Math.min(dist, c.typeDef.speed * dt);
    pos.x += (dx / dist) * step;
    pos.y += (dy / dist) * step;
    pos.z += (dz / dist) * step;

    const targetRot = Math.atan2(dx, dz);
    c.mesh.group.rotation.y = targetRot;

    // Animasi jalan halus
    const swing = Math.sin(c.animTime * 9) * 0.55;
    c.mesh.body.position.y = 0.72 + Math.abs(Math.cos(c.animTime * 9)) * 0.04;
    c.mesh.leftLeg.rotation.x = swing;
    c.mesh.rightLeg.rotation.x = -swing;
    c.mesh.leftArm.rotation.x = -swing * 0.7;
    c.mesh.rightArm.rotation.x = swing * 0.7;
    return false;
  }

  _poseSitting(c, dt) {
    if (c.table) {
      c.mesh.group.rotation.y = Math.PI / 2; // menghadap meja
    }
    c.mesh.body.position.y = 0.44;
    c.mesh.leftLeg.rotation.x = -1.25;
    c.mesh.rightLeg.rotation.x = -1.25;
    c.mesh.leftArm.rotation.x = -0.35;
    c.mesh.rightArm.rotation.x = -0.35;
  }

  _poseEating(c, dt) {
    this._poseSitting(c, dt);
    c.mesh.rightArm.rotation.x = -1.1 + Math.sin(c.animTime * 5.5) * 0.35;
    c.mesh.leftArm.rotation.x = -0.5;
  }

  _poseIdle(c, dt) {
    c.mesh.body.position.y = 0.72;
    c.mesh.leftLeg.rotation.x = 0;
    c.mesh.rightLeg.rotation.x = 0;
    c.mesh.leftArm.rotation.x = 0;
    c.mesh.rightArm.rotation.x = 0;
  }
}
