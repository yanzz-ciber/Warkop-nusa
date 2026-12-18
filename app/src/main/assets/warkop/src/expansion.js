// Sistem Ekspansi Cabang Warkop & Skill Pemilik Max Pro (hingga Level 10.000)

export const BRANCH_DEFINITIONS = [
  {
    id: 'gerobak_keliling',
    name: 'Gerobak Kopi Keliling',
    description: 'Armada kopi sepeda/gerobak keliling di sekitar perumahan.',
    baseCost: 420000,
    costMultiplier: 1.28,
    baseIncomePerCycle: 28000,
    maxLevel: 50,
    minShopLevel: 1,
    icon: '🚲',
  },
  {
    id: 'warkop_kampus',
    name: 'Cabang Warkop Kampus',
    description: 'Warung kopi rame mahasiswa & pekerja lepas dekat kampus.',
    baseCost: 1150000,
    costMultiplier: 1.32,
    baseIncomePerCycle: 78000,
    maxLevel: 50,
    minShopLevel: 3,
    icon: '🎓',
  },
  {
    id: 'warkop_stasiun',
    name: 'Cabang Warkop Stasiun',
    description: 'Gerai cepat saji di persimpangan stasiun dan terminal KRL.',
    baseCost: 2600000,
    costMultiplier: 1.35,
    baseIncomePerCycle: 185000,
    maxLevel: 50,
    minShopLevel: 8,
    icon: '🚆',
  },
  {
    id: 'warkop_mall',
    name: 'Kedai Kopi Pusat Kota',
    description: 'Kafe warkop modern di kawasan perkantoran pusat kota.',
    baseCost: 6200000,
    costMultiplier: 1.38,
    baseIncomePerCycle: 440000,
    maxLevel: 50,
    minShopLevel: 20,
    icon: '🏙️',
  },
  {
    id: 'waralaba_nusantara',
    name: 'Waralaba Warkop Nusantara',
    description: 'Jaringan waralaba nasional dengan pendapatan royalti besar.',
    baseCost: 14500000,
    costMultiplier: 1.42,
    baseIncomePerCycle: 1150000,
    maxLevel: 100,
    minShopLevel: 50,
    icon: '👑',
  },
];

export const BOSS_SKILL_DEFINITIONS = [
  {
    id: 'tangan_kilat',
    name: 'Tangan Kilat',
    description: 'Mempercepat mini-game masak & memperlebar zona emas (+XP sajian).',
    baseCost: 140000,
    costMultiplier: 1.45,
    maxLevel: 25,
    icon: '⚡',
  },
  {
    id: 'racikan_rahasia',
    name: 'Racikan Rahasia Nusantara',
    description: 'Menaikkan tips pelanggan (+4% per level) & daya tarik vlogger.',
    baseCost: 180000,
    costMultiplier: 1.48,
    maxLevel: 25,
    icon: '✨',
  },
  {
    id: 'magnet_pembeli',
    name: 'Magnet Pengunjung',
    description: 'Mempercepat kedatangan pembeli & menambah batas kesabaran.',
    baseCost: 165000,
    costMultiplier: 1.45,
    maxLevel: 25,
    icon: '🧲',
  },
  {
    id: 'hemat_listrik',
    name: 'Manajemen Hemat Energi',
    description: 'Menghemat tagihan listrik harian warkop (-3.5% per level).',
    baseCost: 120000,
    costMultiplier: 1.42,
    maxLevel: 20,
    icon: '🔋',
  },
  {
    id: 'mentor_tim',
    name: 'Pelatihan Tim Pro',
    description: 'Meningkatkan kecepatan kerja & daya tahan stamina semua karyawan.',
    baseCost: 195000,
    costMultiplier: 1.48,
    maxLevel: 25,
    icon: '📣',
  },
];

export const SIDE_WARUNG_DEF = {
  id: 'warung_samping',
  name: 'Warung Samping (Sebelah Warkop)',
  description: 'Beli ruko warung di sebelah warkop & upgrade levelnya agar setoran pasif terus naik!',
  buyCost: 650000,
  upgradeBaseCost: 380000,
  costMultiplier: 1.32,
  baseIncomePerCycle: 35000,
  maxLevel: 20,
  icon: '🏪',
};

export class ExpansionManager {
  constructor(saved = null) {
    this.branches = {};
    this.skills = {};
    for (const b of BRANCH_DEFINITIONS) {
      this.branches[b.id] = saved?.branches?.[b.id] ?? 0;
    }
    for (const s of BOSS_SKILL_DEFINITIONS) {
      this.skills[s.id] = saved?.skills?.[s.id] ?? 0;
    }
    this.sideWarungLevel = saved?.sideWarungLevel ?? 0;
    this.cycleTimer = saved?.cycleTimer ?? 22;
  }

  getSideWarungLevel() {
    return this.sideWarungLevel ?? 0;
  }

  getSideWarungNextCost() {
    const lvl = this.getSideWarungLevel();
    if (lvl >= SIDE_WARUNG_DEF.maxLevel) return Infinity;
    if (lvl === 0) return SIDE_WARUNG_DEF.buyCost;
    return Math.round((SIDE_WARUNG_DEF.upgradeBaseCost * Math.pow(SIDE_WARUNG_DEF.costMultiplier, lvl - 1)) / 1000) * 1000;
  }

  upgradeSideWarung() {
    if (this.sideWarungLevel >= SIDE_WARUNG_DEF.maxLevel) return false;
    this.sideWarungLevel += 1;
    return true;
  }

  getSideWarungIncome(shopLevel = 1) {
    const lvl = this.getSideWarungLevel();
    if (lvl <= 0) return 0;
    const levelMult = 1 + Math.min(10, shopLevel * 0.01);
    const tierMult = 1 + (lvl - 1) * 0.22;
    return Math.round((SIDE_WARUNG_DEF.baseIncomePerCycle * lvl * tierMult * levelMult) / 500) * 500;
  }

  getBranchLevel(id) {
    return this.branches[id] ?? 0;
  }

  getSkillLevel(id) {
    return this.skills[id] ?? 0;
  }

  getTotalOwnedBranches() {
    return Object.values(this.branches).reduce((acc, v) => acc + (v > 0 ? 1 : 0), 0);
  }

  getBranchNextCost(id) {
    const def = BRANCH_DEFINITIONS.find((b) => b.id === id);
    if (!def) return Infinity;
    const lvl = this.getBranchLevel(id);
    if (lvl >= def.maxLevel) return Infinity;
    return Math.round((def.baseCost * Math.pow(def.costMultiplier, lvl)) / 1000) * 1000;
  }

  getSkillNextCost(id) {
    const def = BOSS_SKILL_DEFINITIONS.find((s) => s.id === id);
    if (!def) return Infinity;
    const lvl = this.getSkillLevel(id);
    if (lvl >= def.maxLevel) return Infinity;
    return Math.round((def.baseCost * Math.pow(def.costMultiplier, lvl)) / 1000) * 1000;
  }

  upgradeBranch(id) {
    const def = BRANCH_DEFINITIONS.find((b) => b.id === id);
    if (!def || this.getBranchLevel(id) >= def.maxLevel) return false;
    this.branches[id] += 1;
    return true;
  }

  upgradeSkill(id) {
    const def = BOSS_SKILL_DEFINITIONS.find((s) => s.id === id);
    if (!def || this.getSkillLevel(id) >= def.maxLevel) return false;
    this.skills[id] += 1;
    return true;
  }

  getCyclePassiveIncome(shopLevel = 1) {
    let sum = 0;
    const levelMult = 1 + Math.min(20, shopLevel * 0.015);
    for (const def of BRANCH_DEFINITIONS) {
      const lvl = this.getBranchLevel(def.id);
      if (lvl > 0) {
        sum += def.baseIncomePerCycle * lvl * levelMult;
      }
    }
    return Math.round(sum / 500) * 500;
  }

  update(dt, shopLevel = 1) {
    const branchIncome = this.getCyclePassiveIncome(shopLevel);
    const sideWarungIncome = this.getSideWarungIncome(shopLevel);
    const totalIncome = branchIncome + sideWarungIncome;
    if (totalIncome <= 0) return { branchIncome: 0, sideWarungIncome: 0, totalIncome: 0 };
    this.cycleTimer -= dt;
    if (this.cycleTimer <= 0) {
      this.cycleTimer = 22;
      return { branchIncome, sideWarungIncome, totalIncome };
    }
    return { branchIncome: 0, sideWarungIncome: 0, totalIncome: 0 };
  }

  // Efek gameplay dari Skill Pemilik Pro
  getTipBonusRate() {
    return this.getSkillLevel('racikan_rahasia') * 0.04;
  }

  getPerfectZoneBonusPct() {
    return Math.min(18, this.getSkillLevel('tangan_kilat') * 0.7);
  }

  getXpBonus() {
    return this.getSkillLevel('tangan_kilat') * 8;
  }

  getAttractionBonus() {
    return this.getSkillLevel('magnet_pembeli') * 0.06;
  }

  getPatienceBonusSeconds() {
    return this.getSkillLevel('magnet_pembeli') * 1.4;
  }

  getElectricityDiscountFactor() {
    return Math.max(0.25, 1 - this.getSkillLevel('hemat_listrik') * 0.035);
  }

  getEmployeeSpeedBonus() {
    return 1 + this.getSkillLevel('mentor_tim') * 0.05;
  }

  serialize() {
    return {
      branches: { ...this.branches },
      skills: { ...this.skills },
      sideWarungLevel: this.sideWarungLevel,
      cycleTimer: this.cycleTimer,
    };
  }
}
