// Sistem Level Toko, XP Bisnis, Reputasi, Popularitas, Misi Harian, dan Achievement

export const MAX_SHOP_LEVEL = 10000;

export function getShopRankTitle(level) {
  if (level >= 10000) return 'MAX PRO SULTAN 10.000';
  if (level >= 5000) return 'Legenda Warkop';
  if (level >= 1000) return 'Taipan Nusantara';
  if (level >= 200) return 'Pengusaha Kopi';
  if (level >= 50) return 'Bos Kuliner';
  if (level >= 10) return 'Juragan Warkop';
  return 'Pedagang Pemula';
}

export const ACHIEVEMENT_DEFS = [
  {
    id: 'ach_first_sale',
    title: 'Seduhan Pertama',
    description: 'Layani pembeli pertama di warkopmu.',
    metric: 'customersServed',
    target: 1,
    rewardMoney: 25000,
    rewardXp: 50,
  },
  {
    id: 'ach_ten_customers',
    title: 'Warkop Ramai',
    description: 'Layani total 10 pembeli.',
    metric: 'customersServed',
    target: 10,
    rewardMoney: 60000,
    rewardXp: 120,
  },
  {
    id: 'ach_hundred_customers',
    title: 'Langganan Sekampung',
    description: 'Layani total 100 pembeli.',
    metric: 'customersServed',
    target: 100,
    rewardMoney: 250000,
    rewardXp: 650,
  },
  {
    id: 'ach_mie_master',
    title: 'Jagoan Mie Ayam',
    description: 'Jual 5 porsi Mie Ayam.',
    metric: 'mieAyamSold',
    target: 5,
    rewardMoney: 50000,
    rewardXp: 90,
  },
  {
    id: 'ach_profit_100k',
    title: 'Cuan Pertama Rp100rb',
    description: 'Raih total pendapatan penjualan Rp100.000.',
    metric: 'totalSalesRevenue',
    target: 100000,
    rewardMoney: 45000,
    rewardXp: 100,
  },
  {
    id: 'ach_first_hire',
    title: 'Bos Muda Warkop',
    description: 'Rekrut minimal 1 karyawan untuk membantu operasional.',
    metric: 'employeesHired',
    target: 1,
    rewardMoney: 75000,
    rewardXp: 140,
  },
  {
    id: 'ach_upgrade_tables',
    title: 'Ekspansi Tempat Duduk',
    description: 'Upgrade Meja & Kursi minimal ke Level 2.',
    metric: 'tableUpgradeLevel',
    target: 2,
    rewardMoney: 85000,
    rewardXp: 150,
  },
  {
    id: 'ach_warkop_sedang',
    title: 'Naik Kelas!',
    description: 'Upgrade bangunan menjadi Warkop Sedang (Level 2).',
    metric: 'buildingTier',
    target: 2,
    rewardMoney: 180000,
    rewardXp: 300,
  },
  {
    id: 'ach_warkop_besar',
    title: 'Juragan Warkop Modern',
    description: 'Upgrade bangunan menjadi Warkop Besar Modern (Level 3).',
    metric: 'buildingTier',
    target: 3,
    rewardMoney: 450000,
    rewardXp: 750,
  },
  {
    id: 'ach_vlogger_viral',
    title: 'Viral Masuk FYP!',
    description: 'Layani 3 Tamu Vlogger / VIP spesial.',
    metric: 'vipsServed',
    target: 3,
    rewardMoney: 350000,
    rewardXp: 550,
  },
  {
    id: 'ach_level_10',
    title: 'Menuju Level 10.000',
    description: 'Capai Level Toko 10.',
    metric: 'shopLevelReached',
    target: 10,
    rewardMoney: 500000,
    rewardXp: 900,
  },
  {
    id: 'ach_level_100',
    title: 'Bos Pro Level 100',
    description: 'Capai Level Toko 100.',
    metric: 'shopLevelReached',
    target: 100,
    rewardMoney: 2500000,
    rewardXp: 4000,
  },
];

const DAILY_MISSION_POOL = [
  {
    id: 'dm_serve',
    title: 'Layani {t} Pembeli Hari Ini',
    metric: 'dailyCustomers',
    baseTarget: 6,
    stepPerLevel: 1,
    rewardMoney: 40000,
    rewardXp: 80,
  },
  {
    id: 'dm_mie',
    title: 'Jual {t} Porsi Mie / Indomie',
    metric: 'dailyMieAyam',
    baseTarget: 3,
    stepPerLevel: 1,
    rewardMoney: 35000,
    rewardXp: 70,
  },
  {
    id: 'dm_kopi',
    title: 'Seduh {t} Gelas Kopi / Jahe',
    metric: 'dailyKopi',
    baseTarget: 5,
    stepPerLevel: 1,
    rewardMoney: 38000,
    rewardXp: 75,
  },
  {
    id: 'dm_online',
    title: 'Selesaikan {t} Pesanan Online/Bungkus',
    metric: 'dailyOnlineOrTakeaway',
    baseTarget: 2,
    stepPerLevel: 1,
    rewardMoney: 45000,
    rewardXp: 90,
  },
];

export class MissionManager {
  constructor(saved = null) {
    this.shopLevel = Math.min(MAX_SHOP_LEVEL, saved?.shopLevel ?? 1);
    this.xp = saved?.xp ?? 0;
    this.xpToNext = saved?.xpToNext ?? this._calcXpToNext(this.shopLevel);
    this.reputation = saved?.reputation ?? 3.6; // 1.0 - 5.0 bintang
    this.popularity = saved?.popularity ?? 25; // 0 - 100

    this.stats = {
      customersServed: 0,
      mieAyamSold: 0,
      totalSalesRevenue: 0,
      employeesHired: 0,
      tableUpgradeLevel: 1,
      buildingTier: 1,
      onlineCompleted: 0,
      cateringCompleted: 0,
      vipsServed: 0,
      shopLevelReached: this.shopLevel,
      ...(saved?.stats || {}),
    };
    this.stats.shopLevelReached = Math.max(this.stats.shopLevelReached || 1, this.shopLevel);

    this.dailyStats = {
      dailyCustomers: 0,
      dailyMieAyam: 0,
      dailyKopi: 0,
      dailyOnlineOrTakeaway: 0,
      ...(saved?.dailyStats || {}),
    };

    this.claimedAchievements = new Set(saved?.claimedAchievements ?? []);
    this.dailyMissions = saved?.dailyMissions ?? this._generateDailyMissions();
  }

  _calcXpToNext(level) {
    return Math.round(120 + level * 26 + Math.pow(level, 1.12) * 5);
  }

  getRankTitle() {
    return getShopRankTitle(this.shopLevel);
  }

  _generateDailyMissions() {
    const lvlScale = Math.min(25, Math.floor((this.shopLevel - 1) / 3));
    return DAILY_MISSION_POOL.map((tpl) => {
      const target = tpl.baseTarget + lvlScale * tpl.stepPerLevel;
      return {
        id: tpl.id,
        title: tpl.title.replace('{t}', String(target)),
        metric: tpl.metric,
        target,
        rewardMoney: tpl.rewardMoney + Math.min(500000, (this.shopLevel - 1) * 8000),
        rewardXp: tpl.rewardXp + Math.min(5000, (this.shopLevel - 1) * 20),
        claimed: false,
      };
    });
  }

  addXp(amount) {
    if (this.shopLevel >= MAX_SHOP_LEVEL) {
      this.xp = this.xpToNext;
      return false;
    }
    this.xp += amount;
    let leveledUp = false;
    while (this.xp >= this.xpToNext && this.shopLevel < MAX_SHOP_LEVEL) {
      this.xp -= this.xpToNext;
      this.shopLevel += 1;
      this.stats.shopLevelReached = Math.max(this.stats.shopLevelReached || 1, this.shopLevel);
      this.xpToNext = this._calcXpToNext(this.shopLevel);
      this.popularity = Math.min(100, this.popularity + 2);
      leveledUp = true;
    }
    if (this.shopLevel >= MAX_SHOP_LEVEL) {
      this.xp = this.xpToNext;
    }
    return leveledUp;
  }

  adjustReputation(delta) {
    this.reputation = Math.max(1.0, Math.min(5.0, +(this.reputation + delta).toFixed(2)));
    if (delta > 0) {
      this.popularity = Math.min(100, +(this.popularity + delta * 5).toFixed(1));
    } else if (delta < 0) {
      this.popularity = Math.max(10, +(this.popularity + delta * 4).toFixed(1));
    }
  }

  recordCustomerServed(items, totalAmount, isTakeawayOrOnline = false, isVipGuest = false) {
    this.stats.customersServed += 1;
    this.stats.totalSalesRevenue += totalAmount;
    this.dailyStats.dailyCustomers += 1;
    if (isVipGuest) this.stats.vipsServed = (this.stats.vipsServed || 0) + 1;

    if (isTakeawayOrOnline) {
      this.dailyStats.dailyOnlineOrTakeaway += 1;
    }

    for (const item of items) {
      if (item.id === 'mie_ayam' || item.id === 'indomie_telur') {
        this.stats.mieAyamSold += item.qty || 1;
        this.dailyStats.dailyMieAyam += item.qty || 1;
      }
      if (item.id === 'kopi_hitam' || item.id === 'kopi_susu' || item.id === 'susu_jahe') {
        this.dailyStats.dailyKopi += item.qty || 1;
      }
    }
  }

  syncUpgrades(upgradeManager, employeeCount) {
    this.stats.employeesHired = Math.max(this.stats.employeesHired, employeeCount);
    this.stats.tableUpgradeLevel = upgradeManager.getLevel('tables_chairs');
    this.stats.buildingTier = upgradeManager.getLevel('building_tier');
    this.stats.shopLevelReached = Math.max(this.stats.shopLevelReached || 1, this.shopLevel);
  }

  getAchievementList() {
    return ACHIEVEMENT_DEFS.map((def) => {
      const progress = this.stats[def.metric] ?? 0;
      const completed = progress >= def.target;
      const claimed = this.claimedAchievements.has(def.id);
      return { ...def, progress, completed, claimed };
    });
  }

  getDailyMissions() {
    return this.dailyMissions.map((m) => {
      const progress = this.dailyStats[m.metric] ?? 0;
      return {
        ...m,
        progress,
        completed: progress >= m.target,
      };
    });
  }

  claimAchievement(id) {
    const item = this.getAchievementList().find((a) => a.id === id);
    if (!item || !item.completed || item.claimed) return null;
    this.claimedAchievements.add(id);
    const leveledUp = this.addXp(item.rewardXp);
    return { rewardMoney: item.rewardMoney, rewardXp: item.rewardXp, leveledUp, title: item.title };
  }

  claimDailyMission(id) {
    const m = this.dailyMissions.find((x) => x.id === id);
    if (!m || m.claimed) return null;
    const progress = this.dailyStats[m.metric] ?? 0;
    if (progress < m.target) return null;
    m.claimed = true;
    const leveledUp = this.addXp(m.rewardXp);
    return { rewardMoney: m.rewardMoney, rewardXp: m.rewardXp, leveledUp, title: m.title };
  }

  resetDailyMissions() {
    this.dailyStats = {
      dailyCustomers: 0,
      dailyMieAyam: 0,
      dailyKopi: 0,
      dailyOnlineOrTakeaway: 0,
    };
    this.dailyMissions = this._generateDailyMissions();
  }

  getClaimableCount() {
    const ach = this.getAchievementList().filter((a) => a.completed && !a.claimed).length;
    const dm = this.getDailyMissions().filter((m) => m.completed && !m.claimed).length;
    return ach + dm;
  }

  serialize() {
    return {
      shopLevel: this.shopLevel,
      xp: this.xp,
      xpToNext: this.xpToNext,
      reputation: this.reputation,
      popularity: this.popularity,
      stats: { ...this.stats },
      dailyStats: { ...this.dailyStats },
      claimedAchievements: Array.from(this.claimedAchievements),
      dailyMissions: this.dailyMissions.map((m) => ({ ...m })),
    };
  }
}
