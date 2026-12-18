// Sistem Upgrade Bangunan & Peralatan Warkop 3D Indonesia
// Setiap upgrade memiliki efek nyata pada model 3D, kapasitas meja, kecepatan produksi, kualitas produk, dan daya tarik pelanggan.

export const UPGRADE_DEFINITIONS = [
  // === UPGRADE BANGUNAN ===
  {
    id: 'building_tier',
    category: 'Bangunan',
    name: 'Tingkat Bangunan Warkop',
    description: 'Upgrade fisik warung: Warung Kecil -> Warkop Sedang -> Warkop Besar Modern.',
    maxLevel: 3,
    baseCost: 550000,
    costMultiplier: 2.3,
    icon: '🏠',
    tierNames: ['Warung Kecil', 'Warkop Sedang', 'Warkop Besar Modern'],
  },
  {
    id: 'tables_chairs',
    category: 'Bangunan',
    name: 'Meja & Kursi Tambahan',
    description: 'Menambah meja makan 3D nyata di area warkop (+2 meja per level).',
    maxLevel: 4,
    baseCost: 160000,
    costMultiplier: 1.65,
    icon: '🪑',
  },
  {
    id: 'area_expansion',
    category: 'Bangunan',
    name: 'Perluasan Teras & Lantai',
    description: 'Memperluas teras kanopi warkop dan menambah ruang gerak.',
    maxLevel: 2,
    baseCost: 340000,
    costMultiplier: 2.0,
    icon: '📐',
  },
  {
    id: 'second_floor',
    category: 'Bangunan',
    name: 'Dek & Lounge Lantai 2',
    description: 'Lantai 2 sudah terbuka! Upgrade ke Lv.2 untuk memperbanyak meja santai di lantai atas.',
    maxLevel: 2,
    baseCost: 850000,
    costMultiplier: 1.5,
    icon: '🏢',
  },
  {
    id: 'interior_decor',
    category: 'Bangunan',
    name: 'Dekorasi Interior & Kipas',
    description: 'Menambah tanaman hias, lukisan dinding, dan lampu gantung (meningkatkan kesabaran & reputasi).',
    maxLevel: 3,
    baseCost: 140000,
    costMultiplier: 1.6,
    icon: '🪴',
  },
  {
    id: 'neon_sign',
    category: 'Bangunan',
    name: 'Lampu & Papan Nama Neon',
    description: 'Papan nama menyala cerah menarik lebih banyak pembeli terutama di malam hari.',
    maxLevel: 2,
    baseCost: 175000,
    costMultiplier: 1.8,
    icon: '💡',
  },
  {
    id: 'parking_area',
    category: 'Bangunan',
    name: 'Area Parkir Motor & Mobil',
    description: 'Membangun area parkir beraspal di samping warkop (+pengunjung pekerja & keluarga).',
    maxLevel: 2,
    baseCost: 220000,
    costMultiplier: 1.75,
    icon: '🅿️',
  },
  {
    id: 'toilet_facility',
    category: 'Bangunan',
    name: 'Fasilitas Toilet Bersih',
    description: 'Menambah bangunan toilet di belakang warkop (+reputasi & kepuasan keluarga).',
    maxLevel: 1,
    baseCost: 260000,
    costMultiplier: 1.0,
    icon: '🚻',
  },
  {
    id: 'vip_room',
    category: 'Bangunan',
    name: 'Ruangan VIP Ber-AC',
    description: 'Ruangan kaca ber-AC dengan sofa nyaman & pelanggan VIP bertip besar.',
    maxLevel: 1,
    baseCost: 1250000,
    costMultiplier: 1.0,
    icon: '🛋️',
    requires: { building_tier: 2 },
  },

  // === UPGRADE PERALATAN ===
  {
    id: 'stove',
    category: 'Peralatan',
    name: 'Kompor High-Pressure',
    description: 'Mempercepat memasak Mie Ayam, Indomie, Bakso, dan Nasgor.',
    maxLevel: 8,
    baseCost: 130000,
    costMultiplier: 1.45,
    icon: '🔥',
  },
  {
    id: 'coffee_machine',
    category: 'Peralatan',
    name: 'Mesin Kopi & Seduh',
    description: 'Mempercepat pembuatan kopi/teh dan menaikkan kualitas serta tips minuman.',
    maxLevel: 8,
    baseCost: 150000,
    costMultiplier: 1.48,
    icon: '☕',
  },
  {
    id: 'fridge',
    category: 'Peralatan',
    name: 'Kulkas & Gudang Stok',
    description: 'Menambah kapasitas penyimpanan stok setiap item (+15 slot per level).',
    maxLevel: 10,
    baseCost: 145000,
    costMultiplier: 1.45,
    icon: '🧊',
  },
  {
    id: 'gorengan_display',
    category: 'Peralatan',
    name: 'Etalase Gorengan Hangat',
    description: 'Menjaga gorengan renyah dan memicu pembeli pesan gorengan ekstra.',
    maxLevel: 5,
    baseCost: 110000,
    costMultiplier: 1.48,
    icon: '🪟',
  },
  {
    id: 'cashier_desk',
    category: 'Peralatan',
    name: 'Meja Kasir & POS Digital',
    description: 'Mempercepat transaksi pembayaran dan membuka lebih banyak pesanan online.',
    maxLevel: 6,
    baseCost: 165000,
    costMultiplier: 1.5,
    icon: '🖥️',
  },
  {
    id: 'cooking_utensils',
    category: 'Peralatan',
    name: 'Peralatan Memasak Premium',
    description: 'Meningkatkan kualitas rasa makanan & bonus reputasi tiap sajian.',
    maxLevel: 6,
    baseCost: 135000,
    costMultiplier: 1.48,
    icon: '🍳',
  },
  {
    id: 'serving_ware',
    category: 'Peralatan',
    name: 'Peralatan Penyajian & Nampan',
    description: 'Mempercepat pengantaran pesanan dan menaikkan kepuasan tamu.',
    maxLevel: 6,
    baseCost: 120000,
    costMultiplier: 1.45,
    icon: '🍽️',
  },
];

export class UpgradeManager {
  constructor(savedLevels = null) {
    this.levels = {
      building_tier: 1, // Mulai dari level 1 (Warung Kecil)
      tables_chairs: 1,
      area_expansion: 0,
      second_floor: 1,
      interior_decor: 0,
      neon_sign: 0,
      parking_area: 0,
      toilet_facility: 0,
      vip_room: 0,
      stove: 1,
      coffee_machine: 1,
      fridge: 1,
      gorengan_display: 1,
      cashier_desk: 1,
      cooking_utensils: 1,
      serving_ware: 1,
      ...(savedLevels || {}),
    };
    if (this.levels.second_floor < 1) {
      this.levels.second_floor = 1;
    }
  }

  getLevel(id) {
    return this.levels[id] ?? 0;
  }

  getDefinition(id) {
    return UPGRADE_DEFINITIONS.find((u) => u.id === id) || null;
  }

  isMaxed(id) {
    const def = this.getDefinition(id);
    if (!def) return true;
    return this.getLevel(id) >= def.maxLevel;
  }

  meetsRequirements(id) {
    const def = this.getDefinition(id);
    if (!def?.requires) return true;
    for (const [reqId, reqLvl] of Object.entries(def.requires)) {
      if (this.getLevel(reqId) < reqLvl) return false;
    }
    return true;
  }

  getNextCost(id) {
    const def = this.getDefinition(id);
    if (!def) return Infinity;
    const current = this.getLevel(id);
    if (current >= def.maxLevel) return Infinity;
    const step = id === 'building_tier' || current > 0 ? current : 0;
    const effectiveExp = id === 'building_tier' ? current - 1 : current;
    return Math.round((def.baseCost * Math.pow(def.costMultiplier, Math.max(0, effectiveExp))) / 1000) * 1000;
  }

  upgrade(id) {
    if (this.isMaxed(id) || !this.meetsRequirements(id)) return false;
    this.levels[id] = this.getLevel(id) + 1;
    return true;
  }

  // Kalkulasi efek gameplay nyata
  getCookSpeedMultiplier() {
    const stove = this.getLevel('stove');
    const utensils = this.getLevel('cooking_utensils');
    return 1 + (stove - 1) * 0.16 + (utensils - 1) * 0.08;
  }

  getBrewSpeedMultiplier() {
    const machine = this.getLevel('coffee_machine');
    return 1 + (machine - 1) * 0.18;
  }

  getServeSpeedMultiplier() {
    const serving = this.getLevel('serving_ware');
    return 1 + (serving - 1) * 0.15;
  }

  getMaxStockPerItem() {
    const fridge = this.getLevel('fridge');
    return 30 + (fridge - 1) * 15;
  }

  getAttractionBonus() {
    return (
      (this.getLevel('building_tier') - 1) * 0.25 +
      this.getLevel('neon_sign') * 0.15 +
      this.getLevel('parking_area') * 0.12 +
      this.getLevel('interior_decor') * 0.08 +
      this.getLevel('vip_room') * 0.22 +
      this.getLevel('second_floor') * 0.2
    );
  }

  getTipBonusRate() {
    return (
      (this.getLevel('coffee_machine') - 1) * 0.04 +
      (this.getLevel('cooking_utensils') - 1) * 0.04 +
      this.getLevel('interior_decor') * 0.03 +
      this.getLevel('toilet_facility') * 0.04 +
      this.getLevel('vip_room') * 0.12
    );
  }

  getGorenganImpulseChance() {
    return 0.18 + (this.getLevel('gorengan_display') - 1) * 0.12;
  }

  getMaxTablesCount() {
    let count = 4 + (this.getLevel('tables_chairs') - 1) * 2;
    if (this.getLevel('second_floor') >= 1) count += 3;
    if (this.getLevel('second_floor') >= 2) count += 3;
    if (this.getLevel('vip_room') >= 1) count += 2;
    return Math.min(18, count);
  }

  getDailyElectricityCost() {
    return (
      12000 +
      (this.getLevel('building_tier') - 1) * 14000 +
      this.getLevel('neon_sign') * 5000 +
      this.getLevel('vip_room') * 18000 +
      this.getLevel('second_floor') * 10000 +
      (this.getLevel('fridge') - 1) * 3500 +
      (this.getLevel('coffee_machine') - 1) * 3500
    );
  }

  getBuildingTitle() {
    const tier = this.getLevel('building_tier');
    if (tier >= 3) return 'Warkop Besar Modern';
    if (tier === 2) return 'Warkop Sedang';
    return 'Warung Kecil';
  }

  serialize() {
    return { ...this.levels };
  }
}
