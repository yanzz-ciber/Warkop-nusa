// Sistem Ekonomi, Keuangan Real-Time, Laporan Harian, dan Sumber Pendapatan Tambahan

export const INITIAL_CAPITAL = 2000000;

export function formatRupiah(amount) {
  const safeNum = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safeNum < 0 ? '-' : '';
  const absStr = BigInt(Math.abs(safeNum)).toString();
  return `${sign}Rp${absStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export class EconomyManager {
  constructor(saved = null) {
    this.balance = saved?.balance ?? INITIAL_CAPITAL;
    this.capital2MNormalized = saved?.capital2MNormalized ?? true;
    if (saved && !saved.capital2MNormalized && (saved.capital500TGranted || this.balance >= 100000000000)) {
      this.balance = INITIAL_CAPITAL;
      this.capital2MNormalized = true;
    }
    this.totalRevenue = saved?.totalRevenue ?? 0;
    this.totalExpenses = saved?.totalExpenses ?? 0;
    this.totalNetProfit = saved?.totalNetProfit ?? 0;

    this.dailyTarget = saved?.dailyTarget ?? 180000;
    this.dailyTargetClaimed = saved?.dailyTargetClaimed ?? false;

    this.today = saved?.today ?? {
      revenueSales: 0,
      revenueOnline: 0,
      revenueCatering: 0,
      revenueBranch: 0,
      revenueBonus: 0,
      expenseStock: 0,
      expenseSalary: 0,
      expenseElectricity: 0,
      expenseUpgrade: 0,
      transactionsCount: 0,
    };

    this.dailyReports = saved?.dailyReports ?? [];
    this.transactions = saved?.transactions ?? [];
  }

  addIncome(amount, source, description, category = 'sales') {
    if (amount <= 0) return;
    this.balance += amount;
    this.totalRevenue += amount;
    this.totalNetProfit += amount;

    if (category === 'online') this.today.revenueOnline += amount;
    else if (category === 'catering') this.today.revenueCatering += amount;
    else if (category === 'cabang') this.today.revenueBranch = (this.today.revenueBranch || 0) + amount;
    else if (category === 'bonus') this.today.revenueBonus += amount;
    else this.today.revenueSales += amount;

    this.today.transactionsCount += 1;
    this._pushTransaction('in', amount, source, description);
  }

  spend(amount, source, description, category = 'stock') {
    if (amount <= 0) return true;
    if (this.balance < amount) return false;
    this.balance -= amount;
    this.totalExpenses += amount;
    this.totalNetProfit -= amount;

    if (category === 'stock') this.today.expenseStock += amount;
    else if (category === 'salary') this.today.expenseSalary += amount;
    else if (category === 'electricity') this.today.expenseElectricity += amount;
    else if (category === 'upgrade') this.today.expenseUpgrade += amount;

    this._pushTransaction('out', amount, source, description);
    return true;
  }

  // Biaya operasional wajib (gaji & listrik) tetap ditagihkan saat tutup hari
  forceChargeOperational(amount, source, description, category = 'electricity') {
    if (amount <= 0) return;
    this.balance = Math.max(0, this.balance - amount);
    this.totalExpenses += amount;
    this.totalNetProfit -= amount;
    if (category === 'salary') this.today.expenseSalary += amount;
    else this.today.expenseElectricity += amount;
    this._pushTransaction('out', amount, source, description);
  }

  getTodayRevenue() {
    return (
      this.today.revenueSales +
      this.today.revenueOnline +
      this.today.revenueCatering +
      (this.today.revenueBranch || 0) +
      this.today.revenueBonus
    );
  }

  getTodayOperatingExpenses() {
    return (
      this.today.expenseStock +
      this.today.expenseSalary +
      this.today.expenseElectricity
    );
  }

  getTodayNetProfit() {
    return this.getTodayRevenue() - this.getTodayOperatingExpenses();
  }

  checkDailyTargetBonus() {
    if (this.dailyTargetClaimed) return 0;
    if (this.getTodayRevenue() >= this.dailyTarget) {
      this.dailyTargetClaimed = true;
      const bonus = Math.round(this.dailyTarget * 0.2);
      this.addIncome(bonus, 'Target Harian', 'Bonus pencapaian target pendapatan harian', 'bonus');
      return bonus;
    }
    return 0;
  }

  closeDay(dayNumber, totalDailySalary, electricityCost) {
    if (totalDailySalary > 0) {
      this.forceChargeOperational(
        totalDailySalary,
        'Gaji Karyawan',
        `Pembayaran gaji harian tim (Hari ke-${dayNumber})`,
        'salary'
      );
    }
    if (electricityCost > 0) {
      this.forceChargeOperational(
        electricityCost,
        'Listrik & Air',
        `Biaya operasional listrik & air (Hari ke-${dayNumber})`,
        'electricity'
      );
    }

    const report = {
      day: dayNumber,
      revenue: this.getTodayRevenue(),
      expenses: this.getTodayOperatingExpenses() + this.today.expenseUpgrade,
      netProfit: this.getTodayNetProfit(),
      transactions: this.today.transactionsCount,
      targetMet: this.getTodayRevenue() >= this.dailyTarget,
    };

    this.dailyReports.unshift(report);
    if (this.dailyReports.length > 14) {
      this.dailyReports.pop();
    }

    // Naikkan target secara bertahap seiring perkembangan hari
    this.dailyTarget = Math.round(this.dailyTarget * 1.1 + 15000);
    this.dailyTargetClaimed = false;
    this.today = {
      revenueSales: 0,
      revenueOnline: 0,
      revenueCatering: 0,
      revenueBranch: 0,
      revenueBonus: 0,
      expenseStock: 0,
      expenseSalary: 0,
      expenseElectricity: 0,
      expenseUpgrade: 0,
      transactionsCount: 0,
    };

    return report;
  }

  _pushTransaction(type, amount, source, description) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.transactions.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      amount,
      source,
      description,
      timestamp: `${hh}:${mm}`,
    });
    if (this.transactions.length > 40) {
      this.transactions.pop();
    }
  }

  serialize() {
    return {
      balance: this.balance,
      capital2MNormalized: this.capital2MNormalized,
      totalRevenue: this.totalRevenue,
      totalExpenses: this.totalExpenses,
      totalNetProfit: this.totalNetProfit,
      dailyTarget: this.dailyTarget,
      dailyTargetClaimed: this.dailyTargetClaimed,
      today: { ...this.today },
      dailyReports: [...this.dailyReports],
      transactions: [...this.transactions],
    };
  }
}
