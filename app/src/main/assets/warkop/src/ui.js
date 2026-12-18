// Sistem UI Sederhana & Responsif (Landscape) untuk Warkop 3D Indonesia

import * as THREE from '../vendor/three.module.min.js';
import { formatRupiah } from './economy.js';
import { EMPLOYEE_ROLES } from './employee.js';
import { BRANCH_DEFINITIONS, BOSS_SKILL_DEFINITIONS, SIDE_WARUNG_DEF } from './expansion.js';
import { MAX_SHOP_LEVEL } from './mission.js';
import { PLAYER_SKINS } from './player.js';
import { RAW_INGREDIENTS } from './products.js';
import { UPGRADE_DEFINITIONS } from './upgrade.js';

export class UIManager {
  constructor(game) {
    this.game = game;
    this.activeTab = 'market';
    this.isModalOpen = false;

    this.els = {
      money: document.getElementById('hud-money'),
      target: document.getElementById('hud-target'),
      level: document.getElementById('hud-level'),
      xpFill: document.getElementById('hud-xp-fill'),
      weatherIcon: document.getElementById('hud-weather-icon'),
      time: document.getElementById('hud-time'),
      customers: document.getElementById('hud-customers'),
      reputation: document.getElementById('hud-reputation'),
      orderList: document.getElementById('order-list'),
      rushBadge: document.getElementById('rush-badge'),
      toastContainer: document.getElementById('toast-container'),
      actionProgressBox: document.getElementById('action-progress-box'),
      actionProgressLabel: document.getElementById('action-progress-label'),
      actionProgressFill: document.getElementById('action-progress-fill'),
      btnInteract: document.getElementById('btn-interact'),
      interactIcon: document.getElementById('interact-icon'),
      interactLabel: document.getElementById('interact-label'),
      btnCameraLabel: document.getElementById('btn-camera-label'),
      btnSprint: document.getElementById('btn-sprint'),
      menuBadge: document.getElementById('menu-badge'),
      modal: document.getElementById('menu-modal'),
      modalBody: document.getElementById('modal-body'),
      modalTabs: document.getElementById('modal-tabs'),
      cookSimModal: document.getElementById('cook-sim-modal'),
      cookSimTitle: document.getElementById('cook-sim-title'),
      cookSimRecipe: document.getElementById('cook-sim-recipe'),
      cookPerfectZone: document.getElementById('cook-perfect-zone'),
      cookNeedle: document.getElementById('cook-needle'),
      kuotaSimModal: document.getElementById('kuota-sim-modal'),
      kuotaSimTitle: document.getElementById('kuota-sim-title'),
      kuotaSimRequest: document.getElementById('kuota-sim-request'),
      kuotaSimOptions: document.getElementById('kuota-sim-options'),
      speechLayer: document.getElementById('speech-bubbles-layer'),
      moneyPill: document.querySelector('.money-pill'),
      lastIncome: document.getElementById('hud-last-income'),
      shopDot: document.getElementById('hud-shop-dot'),
      shopText: document.getElementById('hud-shop-text'),
      daySummaryModal: document.getElementById('day-summary-modal'),
      daySummaryTitle: document.getElementById('day-summary-title'),
      daySummaryBody: document.getElementById('day-summary-body'),
    };
    this._projVec = new THREE.Vector3();
    this._paymentNotifTimer = null;
    this._hudCache = {};
    this._lastSpeechHtml = '';
    this._lastOrderHtml = '';
    this._speechTick = 0;

    this._bindEvents();
  }

  _bindEvents() {
    document.getElementById('btn-settings').addEventListener('click', () => {
      this.game.playTap();
      this.openModal('settings');
    });

    document.getElementById('btn-menu').addEventListener('click', () => {
      this.game.playTap();
      this.openModal(this.activeTab === 'settings' ? 'market' : this.activeTab);
    });

    document.getElementById('btn-close-modal').addEventListener('click', () => {
      this.game.playTap();
      this.closeModal();
    });

    this.els.modal.addEventListener('click', (e) => {
      if (e.target === this.els.modal) this.closeModal();
    });

    this.els.modalTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      this.game.playTap();
      this.activeTab = btn.dataset.tab;
      this._highlightActiveTab();
      this.renderModalBody();
    });

    document.getElementById('btn-cam-reset').addEventListener('click', () => {
      this.game.playTap();
      this.game.cameraController.resetView();
      this.showToast('🎯 Posisi kamera direset.');
    });

    this.els.btnCameraLabel.parentElement.addEventListener('click', () => {
      this.game.playTap();
      const mode = this.game.cameraController.toggleMode();
      this.game.player.setVisibleForFirstPerson(mode === 'first_person');
      this.els.btnCameraLabel.textContent = mode === 'first_person' ? '1P' : '3P';
      this.showToast(mode === 'first_person' ? '👁️ Kamera First-Person' : '🎥 Kamera Third-Person');
    });

    this.els.btnSprint.addEventListener('click', () => {
      this.game.playTap();
      this.game.player.isRunning = !this.game.player.isRunning;
      this.els.btnSprint.classList.toggle('active', this.game.player.isRunning);
    });

    document.getElementById('btn-jump').addEventListener('click', () => {
      this.game.playTap();
      this.game.player.jump();
    });

    document.getElementById('btn-next-day').addEventListener('click', () => {
      this.game.playTap();
      this.game.advanceToNextDay();
    });

    this.els.btnInteract.addEventListener('click', () => {
      this.game.triggerPlayerInteract();
    });

    document.getElementById('cook-sim-action').addEventListener('click', () => {
      this.game.completeInteractiveCook();
    });

    document.getElementById('cook-sim-cancel').addEventListener('click', () => {
      this.game.cancelInteractiveCook();
    });

    document.getElementById('kuota-sim-cancel').addEventListener('click', () => {
      this.game.cancelKuotaSelector();
    });

    this.els.kuotaSimOptions.addEventListener('click', (e) => {
      const btn = e.target.closest('.kuota-opt-btn[data-prod-id]');
      if (!btn || btn.disabled) return;
      this.game.selectKuotaPackage(btn.dataset.prodId);
    });

    this.els.modalBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn || btn.disabled) return;
      this.game.playTap();
      this._handleModalAction(btn.dataset);
    });

    this.els.modalBody.addEventListener('input', (e) => {
      const rng = e.target.closest('input[type="range"][data-setting]');
      if (!rng) return;
      this.game.applySetting(rng.dataset.setting, parseFloat(rng.value), false);
      const valSpan = rng.parentElement?.querySelector('.range-val');
      if (valSpan) {
        valSpan.textContent =
          rng.dataset.setting === 'camSens'
            ? `${Number(rng.value).toFixed(1)}x`
            : `${Math.round(Number(rng.value) * 100)}%`;
      }
    });

    this.els.modalBody.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-setting]');
      if (!sel) return;
      const val =
        sel.type === 'checkbox'
          ? sel.checked
          : sel.type === 'range'
            ? parseFloat(sel.value)
            : sel.value;
      this.game.applySetting(sel.dataset.setting, val, true);
      if (sel.type !== 'range') this.renderModalBody();
    });
  }

  _highlightActiveTab() {
    for (const btn of this.els.modalTabs.querySelectorAll('.tab-btn')) {
      btn.classList.toggle('active', btn.dataset.tab === this.activeTab);
    }
  }

  openModal(tab = 'market') {
    this.activeTab = tab;
    this.isModalOpen = true;
    this.els.modal.classList.remove('hidden');
    this._highlightActiveTab();
    this.renderModalBody();
  }

  closeModal() {
    this.isModalOpen = false;
    this.els.modal.classList.add('hidden');
  }

  showCookSim(title, recipeText, zoneBonusPct = 0) {
    this.els.cookSimTitle.textContent = title;
    this.els.cookSimRecipe.textContent = recipeText;
    if (this.els.cookPerfectZone) {
      const widthPct = Math.min(44, 24 + zoneBonusPct);
      const leftPct = Math.max(28, 52 - widthPct / 2);
      this.els.cookPerfectZone.style.left = `${leftPct}%`;
      this.els.cookPerfectZone.style.width = `${widthPct}%`;
    }
    this.els.cookSimModal.classList.remove('hidden');
  }

  hideCookSim() {
    this.els.cookSimModal.classList.add('hidden');
  }

  updateCookNeedle(pct) {
    this.els.cookNeedle.style.left = `${pct}%`;
  }

  showKuotaModal(requestText, packages, requestedId) {
    this.els.kuotaSimTitle.textContent = '📶 Pilih Paket & Masa Aktif Kuota';
    this.els.kuotaSimRequest.textContent = requestText;
    this.els.kuotaSimOptions.innerHTML = packages
      .map((pkg) => {
        const isReq = pkg.prod.id === requestedId;
        const noStock = pkg.stock <= 0;
        return `
          <button type="button" class="kuota-opt-btn ${isReq ? 'requested' : ''}" data-prod-id="${pkg.prod.id}" ${noStock ? 'disabled' : ''}>
            <div class="kuota-opt-name">${pkg.prod.icon} ${pkg.prod.name} ${isReq ? '⭐' : ''}</div>
            <div class="kuota-opt-meta">${formatRupiah(pkg.prod.sellPrice)} • Stok: ${pkg.stock}</div>
          </button>
        `;
      })
      .join('');
    this.els.kuotaSimModal.classList.remove('hidden');
  }

  hideKuotaModal() {
    this.els.kuotaSimModal.classList.add('hidden');
  }

  showDaySummary(s) {
    if (!this.els.daySummaryModal) return;
    this.els.daySummaryTitle.textContent = `🌙 Jam ${s.timeLabel} • Laporan Hari ke-${s.day}`;
    const netColor = s.netProfit >= 0 ? '#4ade80' : '#f87171';
    this.els.daySummaryBody.innerHTML = `
      <div class="day-summary-grid">
        <div class="stat-box">
          <div class="stat-label">Pendapatan Hari Ini</div>
          <div class="stat-val" style="color:#4ade80">${formatRupiah(s.revenue)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Uang yang Digunakan</div>
          <div class="stat-val" style="color:#fca5a5">${formatRupiah(s.totalSpent)}</div>
        </div>
        <div class="stat-box" style="grid-column:span 2;">
          <div class="stat-label">Laba Bersih Operasional</div>
          <div class="stat-val" style="font-size:17px;color:${netColor}">${formatRupiah(s.netProfit)}</div>
        </div>
      </div>
      <div class="day-summary-row"><span>🥬 Belanja Bahan</span><strong>${formatRupiah(s.expenseStock)}</strong></div>
      <div class="day-summary-row"><span>👥 Gaji Karyawan</span><strong>${formatRupiah(s.expenseSalary)}</strong></div>
      <div class="day-summary-row"><span>⚡ Listrik &amp; Air</span><strong>${formatRupiah(s.expenseElectricity)}</strong></div>
      <div class="day-summary-row"><span>🏗️ Upgrade &amp; Cabang</span><strong>${formatRupiah(s.expenseUpgrade)}</strong></div>
      <div class="day-summary-ach">
        <strong>🏆 Pencapaian Hari Ini:</strong><br/>
        • Target Harian: <strong>${s.targetMet ? '✅ Tercapai!' : '⏳ Belum tercapai'}</strong><br/>
        • Misi Harian Selesai: <strong>${s.missionsCompleted}/${s.missionsTotal}</strong> • Pembeli: <strong>${s.transactionsCount} transaksi</strong><br/>
        • Level Warkop: <strong>Lv.${s.shopLevel}</strong> • Reputasi: <strong>★ ${s.reputation}</strong>
      </div>
    `;
    this.els.daySummaryModal.classList.remove('hidden');
  }

  hideDaySummary() {
    this.els.daySummaryModal?.classList.add('hidden');
  }

  showToast(message) {
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = message;
    this.els.toastContainer.appendChild(div);
    while (this.els.toastContainer.children.length > 3) {
      this.els.toastContainer.removeChild(this.els.toastContainer.firstChild);
    }
    setTimeout(() => {
      if (div.parentNode) div.parentNode.removeChild(div);
    }, 3200);
  }

  showPaymentNotification(amount, payerName) {
    if (this.els.lastIncome) {
      this.els.lastIncome.textContent = `+${formatRupiah(amount)} • ${payerName}`;
      this.els.lastIncome.classList.remove('hidden');
    }
    if (this.els.moneyPill) {
      this.els.moneyPill.classList.add('flash');
    }
    if (this._paymentNotifTimer) clearTimeout(this._paymentNotifTimer);
    this._paymentNotifTimer = setTimeout(() => {
      if (this.els.lastIncome) this.els.lastIncome.classList.add('hidden');
      if (this.els.moneyPill) this.els.moneyPill.classList.remove('flash');
    }, 3500);
  }

  updateSpeechBubbles(customers, camera) {
    const layer = this.els.speechLayer;
    if (!layer || !camera) return;
    // Batasi proyeksi & update DOM lingkaran kesabaran + balon ucapan agar CPU WebView ringan
    this._speechTick = (this._speechTick + 1) % 2;
    if (this._speechTick !== 0) return;

    const showTextBubbles = this.game.settings.showBubbles !== false;
    const w = window.innerWidth;
    const h = window.innerHeight;
    let html = '';
    let count = 0;

    for (const c of customers) {
      if (count >= 10) break;
      const showPatience =
        c.state === 'browsing' ||
        c.state === 'waiting_food' ||
        c.state === 'going_to_pay' ||
        c.state === 'waiting_pay';
      const hasSpeech = showTextBubbles && !!c.speechText && c.speechTimer > 0 && c.state !== 'leaving';
      if (!showPatience && !hasSpeech) continue;

      this._projVec.copy(c.mesh.group.position);
      this._projVec.y += 2.38;
      this._projVec.project(camera);
      if (this._projVec.z > 1 || this._projVec.z < -1) continue;
      const sx = (this._projVec.x * 0.5 + 0.5) * w;
      const sy = (-this._projVec.y * 0.5 + 0.5) * h;
      if (sx < 28 || sx > w - 28 || sy < 35 || sy > h - 30) continue;

      let inner = '';
      if (hasSpeech) {
        const safeTxt = c.speechText.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        inner += `<div class="speech-bubble ${c.isVipGuest ? 'vip' : ''}">${safeTxt}</div>`;
      }
      if (showPatience) {
        const ratio = Math.max(0, Math.min(1, c.patience / (c.patienceMax || 60)));
        const deg = Math.round((ratio * 360) / 6) * 6;
        const col = ratio > 0.55 ? '#22c55e' : ratio > 0.28 ? '#f59e0b' : '#ef4444';
        const icon = c.state === 'waiting_pay' || c.state === 'going_to_pay' ? '💳' : ratio < 0.28 ? '😠' : '⏳';
        inner += `<div class="patience-ring ${ratio < 0.28 ? 'low' : ''}" style="--p-deg:${deg}deg;--p-col:${col}"><div class="patience-ring-inner">${icon}</div></div>`;
      }

      html += `<div class="customer-float-hud" style="left:${Math.round(sx)}px;top:${Math.round(sy)}px">${inner}</div>`;
      count += 1;
    }

    if (html !== this._lastSpeechHtml) {
      this._lastSpeechHtml = html;
      layer.innerHTML = html;
    }
  }

  _setCachedText(key, el, val) {
    if (!el || this._hudCache[key] === val) return;
    this._hudCache[key] = val;
    el.textContent = val;
  }

  updateHUD(promptInfo) {
    const { economy, world, mission, customerManager, inventory } = this.game;

    this._setCachedText('money', this.els.money, formatRupiah(economy.balance));
    this._setCachedText(
      'target',
      this.els.target,
      `Target: ${formatRupiah(economy.getTodayRevenue())} / ${formatRupiah(economy.dailyTarget)}`
    );
    this._setCachedText(
      'level',
      this.els.level,
      `Lv.${mission.shopLevel}/${MAX_SHOP_LEVEL.toLocaleString('id-ID')} • ${mission.getRankTitle()}`
    );
    const xpPct = `${Math.min(100, Math.round((mission.xp / mission.xpToNext) * 100))}%`;
    if (this._hudCache.xpPct !== xpPct) {
      this._hudCache.xpPct = xpPct;
      this.els.xpFill.style.width = xpPct;
    }

    const weatherIcon = world.weather === 'hujan' ? '🌧️' : world.timeOfDay >= 18.2 ? '🌙' : '☀️';
    this._setCachedText('weather', this.els.weatherIcon, weatherIcon);
    this._setCachedText('time', this.els.time, `H${world.day} • ${world.getTimeLabel()} ${world.getTimePhase()}`);
    this._setCachedText('shopDot', this.els.shopDot, world.isShopOpen ? '🟢' : '🔴');
    this._setCachedText('shopText', this.els.shopText, world.isShopOpen ? 'BUKA' : 'TUTUP');
    this._setCachedText('cust', this.els.customers, `${customerManager.getActiveCustomerCount()}/${customerManager.maxCustomers}`);
    this._setCachedText('rep', this.els.reputation, mission.reputation.toFixed(1));

    const rushOn = !!customerManager.rushEventActive;
    if (this._hudCache.rush !== rushOn) {
      this._hudCache.rush = rushOn;
      this.els.rushBadge.classList.toggle('hidden', !rushOn);
    }

    const badgeCount =
      mission.getClaimableCount() +
      inventory.getOutOfStockCount() +
      (customerManager.pendingCateringOffer ? 1 : 0);
    if (this._hudCache.badge !== badgeCount) {
      this._hudCache.badge = badgeCount;
      this.els.menuBadge.textContent = String(badgeCount);
      this.els.menuBadge.classList.toggle('hidden', badgeCount <= 0);
    }

    const qCount = customerManager.getCashierQueueCount ? customerManager.getCashierQueueCount() : 0;
    const activeOrders = customerManager.orders.slice(0, 3);
    const queueBanner =
      qCount > 0
        ? `<div class="order-chip ready"><strong>💳 Antrean Kasir: ${qCount} orang</strong><br/><span>Urut di Meja Kasir dalam</span></div>`
        : '';
    const orderHtml =
      activeOrders.length === 0 && !queueBanner
        ? `<div class="order-empty">Menunggu pembeli...</div>`
        : queueBanner +
          activeOrders
            .map((o) => {
              const itemStr = o.items.map((it) => `${it.name} (${it.prepared}/${it.qty})`).join(', ');
              const badge = o.status === 'ready' ? '✅ Siap' : '⏳ Proses';
              return `<div class="order-chip ${o.status === 'ready' ? 'ready' : ''}">
                <strong>${o.customerName}</strong> • ${badge}<br/>
                <span>${itemStr}</span>
              </div>`;
            })
            .join('');
    if (orderHtml !== this._lastOrderHtml) {
      this._lastOrderHtml = orderHtml;
      this.els.orderList.innerHTML = orderHtml;
    }

    const avail = !!(promptInfo && promptInfo.available);
    const pIcon = avail ? promptInfo.icon || '✋' : '✋';
    const pLabel = avail ? promptInfo.label : 'Dekati Stasiun';
    const promptKey = `${avail}|${pIcon}|${pLabel}`;
    if (this._hudCache.promptKey !== promptKey) {
      this._hudCache.promptKey = promptKey;
      this.els.btnInteract.classList.toggle('disabled', !avail);
      this.els.interactIcon.textContent = pIcon;
      this.els.interactLabel.textContent = pLabel;
    }

    const task = this.game.activePlayerTask;
    if (task) {
      if (this._hudCache.taskVis !== true) {
        this._hudCache.taskVis = true;
        this.els.actionProgressBox.classList.remove('hidden');
      }
      this._setCachedText('taskLbl', this.els.actionProgressLabel, task.label);
      const pct = `${Math.min(100, Math.round((task.elapsed / task.duration) * 100))}%`;
      if (this._hudCache.taskPct !== pct) {
        this._hudCache.taskPct = pct;
        this.els.actionProgressFill.style.width = pct;
      }
    } else if (this._hudCache.taskVis !== false) {
      this._hudCache.taskVis = false;
      this.els.actionProgressBox.classList.add('hidden');
    }
  }

  renderModalBody() {
    if (!this.isModalOpen) return;
    const t = this.activeTab;
    if (t === 'market') this._renderMarket();
    else if (t === 'upgrade') this._renderUpgrades();
    else if (t === 'employees') this._renderEmployees();
    else if (t === 'expansion') this._renderExpansionAndSkills();
    else if (t === 'finance') this._renderFinanceAndMissions();
    else if (t === 'settings') this._renderSettingsAndSkins();
  }

  _renderMarket() {
    const { catalog, inventory, economy } = this.game;
    const ingredients = inventory.getAllIngredients();
    const products = catalog.getAll();

    this.els.modalBody.innerHTML = `
      <div class="summary-row">
        <div class="stat-box">
          <div class="stat-label">Saldo Belanja</div>
          <div class="stat-val">${formatRupiah(economy.balance)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Total Bahan di Dapur</div>
          <div class="stat-val">${inventory.getTotalItemsInStock()} / ${ingredients.length * inventory.maxCapacityPerItem}</div>
        </div>
        <div class="stat-box" style="display:flex;align-items:center;">
          <button class="btn primary" data-action="restock_all_low">🛒 Beli Bahan Menipis (+10)</button>
        </div>
      </div>

      <div class="section-title">🥬 Pasar Bahan Baku (Untuk Dimasak Sendiri & Koki)</div>
      <div class="grid-cards">
        ${ingredients
          .map((ing) => {
            const max = inventory.maxCapacityPerItem;
            const statusClass = ing.stock <= 0 ? 'warn' : ing.stock <= 5 ? 'warn' : 'good';
            const cost5 = ing.unitCost * Math.min(5, max - ing.stock);
            const cost15 = ing.unitCost * Math.min(15, max - ing.stock);
            return `
              <div class="card">
                <div class="card-top">
                  <div class="card-title">${ing.icon} ${ing.name}</div>
                  <span class="tag ${statusClass}">${ing.stock}/${max}</span>
                </div>
                <div class="card-meta">
                  <span class="tag">Harga Bahan: ${formatRupiah(ing.unitCost)}</span>
                </div>
                <div class="card-actions">
                  <button class="btn secondary" data-action="buy_ing" data-id="${ing.id}" data-qty="5" ${ing.stock >= max || economy.balance < cost5 ? 'disabled' : ''}>+5 (${formatRupiah(cost5)})</button>
                  <button class="btn primary" data-action="buy_ing" data-id="${ing.id}" data-qty="15" ${ing.stock >= max || economy.balance < cost15 ? 'disabled' : ''}>+15 (${formatRupiah(cost15)})</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="section-title">🍜 Daftar Menu & Harga Jual</div>
      <div class="grid-cards">
        ${products
          .map((p) => {
            const profit = catalog.getProfit(p.id);
            const portions = inventory.getStock(p.id);
            const ingNames = p.recipe
              .map((rid) => RAW_INGREDIENTS.find((r) => r.id === rid)?.name || rid)
              .join(' + ');
            return `
              <div class="card">
                <div class="card-top">
                  <div class="card-title">${p.icon} ${p.name}</div>
                  <span class="tag ${portions <= 0 ? 'warn' : 'good'}">Bisa buat: ${portions}</span>
                </div>
                <div class="card-desc">Bahan: ${ingNames}</div>
                <div class="card-meta">
                  <span class="tag">Jual: ${formatRupiah(p.sellPrice)}</span>
                  <span class="tag good">Laba: ${formatRupiah(profit)}</span>
                  <span class="tag">Terjual: ${p.soldCount}x</span>
                </div>
                <div class="card-actions">
                  <button class="btn secondary" data-action="price_down" data-id="${p.id}">- Rp500</button>
                  <button class="btn primary" data-action="price_up" data-id="${p.id}">+ Rp500</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  _renderUpgrades() {
    const { upgradeManager, economy } = this.game;
    const renderSimpleCard = (u) => {
      const lvl = upgradeManager.getLevel(u.id);
      const maxed = upgradeManager.isMaxed(u.id);
      const reqOk = upgradeManager.meetsRequirements(u.id);
      const cost = upgradeManager.getNextCost(u.id);
      const canBuy = !maxed && reqOk && economy.balance >= cost;
      const labelLvl = u.tierNames
        ? u.tierNames[Math.max(0, lvl - 1)]
        : u.id === 'second_floor' && lvl === 0
          ? 'Belum Dibangun'
          : `Lv.${lvl}/${u.maxLevel}`;
      return `
        <div class="card">
          <div class="card-top">
            <div class="card-title">${u.icon} ${u.name}</div>
            <span class="tag ${maxed ? 'good' : ''}">${labelLvl}</span>
          </div>
          <div class="card-desc">${u.description}</div>
          <div class="card-actions">
            <button class="btn primary" data-action="buy_upgrade" data-id="${u.id}" ${!canBuy ? 'disabled' : ''}>
              ${maxed ? '✅ Maksimal' : !reqOk ? '🔒 Butuh Warkop Sedang' : `Upgrade • ${formatRupiah(cost)}`}
            </button>
          </div>
        </div>
      `;
    };

    const buildings = UPGRADE_DEFINITIONS.filter((u) => u.category === 'Bangunan');
    const equips = UPGRADE_DEFINITIONS.filter((u) => u.category === 'Peralatan');

    this.els.modalBody.innerHTML = `
      <div class="summary-row">
        <div class="stat-box">
          <div class="stat-label">Bentuk Warkop Saat Ini</div>
          <div class="stat-val">${upgradeManager.getBuildingTitle()}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Jumlah Meja Aktif</div>
          <div class="stat-val">${upgradeManager.getMaxTablesCount()} meja</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Saldo Tersedia</div>
          <div class="stat-val">${formatRupiah(economy.balance)}</div>
        </div>
      </div>

      <div class="section-title">🏠 Bangunan & Fasilitas</div>
      <div class="grid-cards">${buildings.map(renderSimpleCard).join('')}</div>
      <div class="section-title">🍳 Peralatan Dapur & Kasir</div>
      <div class="grid-cards">${equips.map(renderSimpleCard).join('')}</div>
    `;
  }

  _renderEmployees() {
    const { employeeManager, economy, mission } = this.game;
    const hired = employeeManager.employees;

    this.els.modalBody.innerHTML = `
      <div class="summary-row">
        <div class="stat-box">
          <div class="stat-label">Level Toko Saat Ini</div>
          <div class="stat-val">Level ${mission.shopLevel}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Jumlah Karyawan</div>
          <div class="stat-val">${hired.length} orang</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Total Gaji Harian</div>
          <div class="stat-val">${formatRupiah(employeeManager.getTotalDailyWages())}</div>
        </div>
      </div>

      ${
        hired.length > 0
          ? `<div class="section-title">Tim Karyawan Aktif</div>
            <div class="grid-cards" style="margin-bottom:10px;">
              ${hired
                .map((e) => {
                  const upgCost = employeeManager.getUpgradeCost(e);
                  return `
                    <div class="card">
                      <div class="card-top">
                        <div class="card-title">${e.icon} ${e.title} #${e.id}</div>
                        <span class="tag good">Lv.${e.level}/20</span>
                      </div>
                      <div class="card-meta">
                        <span class="tag">Gaji: ${formatRupiah(e.dailyWage)}/hr</span>
                        <span class="tag">Stamina: ${Math.round(e.stamina)}%</span>
                      </div>
                      <div class="card-actions">
                        <button class="btn primary" data-action="upgrade_emp" data-id="${e.id}" ${e.level >= 20 || economy.balance < upgCost ? 'disabled' : ''}>
                          ${e.level >= 20 ? 'Max' : `Naik Lv (${formatRupiah(upgCost)})`}
                        </button>
                        <button class="btn danger" data-action="fire_emp" data-id="${e.id}">Berhentikan</button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>`
          : ''
      }

      <div class="section-title">Rekrut Karyawan (Bebas Rekrut • Tanpa Batas Maksimal)</div>
      <div class="grid-cards">
        ${EMPLOYEE_ROLES.map((r) => {
          const minLvl = r.minLevel ?? 1;
          const locked = mission.shopLevel < minLvl;
          const canHire = !locked && economy.balance >= r.hireCost;
          return `
            <div class="card">
              <div class="card-top">
                <div class="card-title">${r.icon} ${r.title}</div>
                <span class="tag ${locked ? 'warn' : ''}">${locked ? `🔒 Lv.${minLvl}` : `${formatRupiah(r.dailyWage)}/hr`}</span>
              </div>
              <div class="card-desc">${r.description}</div>
              <div class="card-actions">
                <button class="btn ${locked ? 'secondary' : 'green'}" data-action="hire_emp" data-role="${r.id}" ${!canHire ? 'disabled' : ''}>
                  ${locked ? `Terbuka di Level ${minLvl}` : `Rekrut (${formatRupiah(r.hireCost)})`}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  _renderFinanceAndMissions() {
    const { economy, mission, customerManager, catalog } = this.game;
    const net = economy.getTodayNetProfit();
    const cat = customerManager.pendingCateringOffer;
    const daily = mission.getDailyMissions();
    const achs = mission.getAchievementList();
    const best = catalog.getBestSellers(3);

    this.els.modalBody.innerHTML = `
      <div class="summary-row">
        <div class="stat-box">
          <div class="stat-label">Saldo Kas</div>
          <div class="stat-val">${formatRupiah(economy.balance)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Omzet Hari Ini</div>
          <div class="stat-val">${formatRupiah(economy.getTodayRevenue())}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Laba Bersih Hari Ini</div>
          <div class="stat-val" style="color:${net >= 0 ? '#86efac' : '#fca5a5'}">${formatRupiah(net)}</div>
        </div>
      </div>

      ${
        cat
          ? `<div class="card" style="margin-bottom:8px; border-color:var(--gold);">
              <div class="card-top">
                <div class="card-title">🍱 Tawaran Katering: ${cat.clientName}</div>
                <span class="tag good">${formatRupiah(cat.totalPrice)}</span>
              </div>
              <div class="card-desc">${cat.items.map((x) => `${x.qty}x ${x.name}`).join(', ')}</div>
              <div class="card-actions"><button class="btn green" data-action="accept_catering">Terima Katering</button></div>
            </div>`
          : ''
      }

      <div class="card" style="margin-bottom:8px;">
        <div class="card-top">
          <div class="card-title">🔥 Promo &amp; Istirahat</div>
          <div style="display:flex;gap:6px;">
            <button class="btn primary" style="flex:0 0 auto;" data-action="trigger_rush" ${customerManager.rushEventActive || economy.balance < 35000 ? 'disabled' : ''}>
              ${customerManager.rushEventActive ? 'Sedang Aktif' : 'Promo (Rp35.000)'}
            </button>
            <button class="btn secondary" style="flex:0 0 auto;" data-action="open_day_summary" ${this.game.world.timeOfDay < 18.0 && this.game.world.isShopOpen ? 'disabled' : ''}>
              🌙 Tutup &amp; Istirahat
            </button>
          </div>
        </div>
      </div>

      <div class="section-title">🎯 Misi Harian & Pencapaian</div>
      <div class="grid-cards">
        ${daily
          .map(
            (m) => `
            <div class="card">
              <div class="card-top">
                <div class="card-title">${m.title}</div>
                <span class="tag ${m.completed ? 'good' : ''}">${Math.min(m.progress, m.target)}/${m.target}</span>
              </div>
              <div class="card-desc">Hadiah: ${formatRupiah(m.rewardMoney)} + ${m.rewardXp} XP</div>
              <div class="card-actions">
                <button class="btn ${m.completed && !m.claimed ? 'green' : 'secondary'}" data-action="claim_daily" data-id="${m.id}" ${!m.completed || m.claimed ? 'disabled' : ''}>
                  ${m.claimed ? '✅ Diklaim' : m.completed ? '🎁 Klaim' : 'Berjalan'}
                </button>
              </div>
            </div>`
          )
          .join('')}
        ${achs
          .filter((a) => !a.claimed)
          .slice(0, 4)
          .map(
            (a) => `
            <div class="card">
              <div class="card-top">
                <div class="card-title">🏆 ${a.title}</div>
                <span class="tag ${a.completed ? 'good' : ''}">${Math.min(a.progress, a.target)}/${a.target}</span>
              </div>
              <div class="card-desc">${a.description}</div>
              <div class="card-actions">
                <button class="btn ${a.completed ? 'green' : 'secondary'}" data-action="claim_ach" data-id="${a.id}" ${!a.completed ? 'disabled' : ''}>
                  ${a.completed ? `🎁 Klaim ${formatRupiah(a.rewardMoney)}` : 'Belum Selesai'}
                </button>
              </div>
            </div>`
          )
          .join('')}
      </div>

      <div class="section-title">🔥 Terlaris & Riwayat Kas Terbaru</div>
      ${best.map((p, i) => `<div class="list-item"><div>#${i + 1} ${p.icon} ${p.name}</div><strong>${p.soldCount}x (${formatRupiah(p.revenueTotal)})</strong></div>`).join('')}
      ${economy.transactions
        .slice(0, 6)
        .map(
          (tx) => `<div class="list-item"><div>${tx.source} (${tx.timestamp})</div><strong style="color:${tx.type === 'in' ? '#86efac' : '#fca5a5'}">${tx.type === 'in' ? '+' : '-'}${formatRupiah(tx.amount)}</strong></div>`
        )
        .join('')}
    `;
  }

  _renderExpansionAndSkills() {
    const { expansion, economy, mission } = this.game;
    const branchIncome = expansion.getCyclePassiveIncome(mission.shopLevel);
    const sideLvl = expansion.getSideWarungLevel();
    const sideMaxed = sideLvl >= SIDE_WARUNG_DEF.maxLevel;
    const sideCost = expansion.getSideWarungNextCost();
    const sideIncome = expansion.getSideWarungIncome(mission.shopLevel);
    const canBuySide = !sideMaxed && economy.balance >= sideCost;

    this.els.modalBody.innerHTML = `
      <div class="summary-row">
        <div class="stat-box">
          <div class="stat-label">Peringkat Bisnis</div>
          <div class="stat-val">Lv.${mission.shopLevel}/10.000 • ${mission.getRankTitle()}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Cabang &amp; Warung Samping</div>
          <div class="stat-val">${expansion.getTotalOwnedBranches() + (sideLvl > 0 ? 1 : 0)} / ${BRANCH_DEFINITIONS.length + 1}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Setoran Pasif (/22 dtk)</div>
          <div class="stat-val">${formatRupiah(branchIncome + sideIncome)}</div>
        </div>
      </div>

      <div class="section-title">🏪 Warung Samping (Sebelah Warkop)</div>
      <div class="card" style="margin-bottom:10px;border-color:rgba(56,189,248,0.45);">
        <div class="card-top">
          <div class="card-title">${SIDE_WARUNG_DEF.icon} ${SIDE_WARUNG_DEF.name}</div>
          <span class="tag ${sideLvl > 0 ? 'good' : 'warn'}">${sideLvl === 0 ? 'Dijual' : `Lv.${sideLvl}/${SIDE_WARUNG_DEF.maxLevel}`}</span>
        </div>
        <div class="card-desc">${SIDE_WARUNG_DEF.description}</div>
        <div class="card-meta">
          <span class="tag good">Setoran Saat Ini: ${formatRupiah(sideIncome)} / 22 dtk</span>
        </div>
        <div class="card-actions">
          <button class="btn ${sideLvl === 0 ? 'green' : 'primary'}" data-action="buy_side_warung" ${!canBuySide ? 'disabled' : ''}>
            ${sideMaxed ? '✅ Maksimal' : sideLvl === 0 ? `Beli Warung Samping • ${formatRupiah(sideCost)}` : `Upgrade Lv.${sideLvl + 1} • ${formatRupiah(sideCost)}`}
          </button>
        </div>
      </div>

      <div class="section-title">🏢 Ekspansi Cabang & Waralaba Warkop</div>
      <div class="grid-cards">
        ${BRANCH_DEFINITIONS.map((b) => {
          const lvl = expansion.getBranchLevel(b.id);
          const maxed = lvl >= b.maxLevel;
          const unlocked = mission.shopLevel >= b.minShopLevel;
          const cost = expansion.getBranchNextCost(b.id);
          const canBuy = unlocked && !maxed && economy.balance >= cost;
          return `
            <div class="card">
              <div class="card-top">
                <div class="card-title">${b.icon} ${b.name}</div>
                <span class="tag ${lvl > 0 ? 'good' : ''}">Lv.${lvl}/${b.maxLevel}</span>
              </div>
              <div class="card-desc">${b.description}</div>
              <div class="card-meta">
                <span class="tag good">+${formatRupiah(b.baseIncomePerCycle)}/lv/siklus</span>
                ${!unlocked ? `<span class="tag warn">🔒 Butuh Lv.${b.minShopLevel}</span>` : ''}
              </div>
              <div class="card-actions">
                <button class="btn primary" data-action="buy_branch" data-id="${b.id}" ${!canBuy ? 'disabled' : ''}>
                  ${maxed ? '✅ Maksimal' : !unlocked ? `Buka di Lv.${b.minShopLevel}` : `${lvl === 0 ? 'Buka Cabang' : 'Upgrade'} • ${formatRupiah(cost)}`}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="section-title">⚡ Skill Pemilik Max Pro</div>
      <div class="grid-cards">
        ${BOSS_SKILL_DEFINITIONS.map((sk) => {
          const lvl = expansion.getSkillLevel(sk.id);
          const maxed = lvl >= sk.maxLevel;
          const cost = expansion.getSkillNextCost(sk.id);
          const canBuy = !maxed && economy.balance >= cost;
          return `
            <div class="card">
              <div class="card-top">
                <div class="card-title">${sk.icon} ${sk.name}</div>
                <span class="tag ${lvl > 0 ? 'good' : ''}">Lv.${lvl}/${sk.maxLevel}</span>
              </div>
              <div class="card-desc">${sk.description}</div>
              <div class="card-actions">
                <button class="btn green" data-action="buy_skill" data-id="${sk.id}" ${!canBuy ? 'disabled' : ''}>
                  ${maxed ? '✅ Maksimal' : `Latih Skill • ${formatRupiah(cost)}`}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  _renderSettingsAndSkins() {
    const s = this.game.settings;
    const currentSkin = this.game.player.skinId;

    this.els.modalBody.innerHTML = `
      <div class="section-title">👕 Pilih Skin Karakter Pemilik</div>
      <div class="grid-cards" style="margin-bottom:10px;">
        ${PLAYER_SKINS.map(
          (sk) => `
          <div class="card" style="${currentSkin === sk.id ? 'border-color: var(--gold);' : ''}">
            <div class="card-top">
              <div class="card-title">${sk.icon} ${sk.name}</div>
              ${currentSkin === sk.id ? '<span class="tag good">Dipakai</span>' : ''}
            </div>
            <div class="card-actions">
              <button class="btn ${currentSkin === sk.id ? 'secondary' : 'primary'}" data-action="pick_skin" data-id="${sk.id}" ${currentSkin === sk.id ? 'disabled' : ''}>
                ${currentSkin === sk.id ? 'Sedang Dipakai' : 'Pakai Skin'}
              </button>
            </div>
          </div>`
        ).join('')}
      </div>

      <div class="section-title">🗣️ Suara Pembeli (Google Voice), Lagu Backsound &amp; Kontrol Tombol</div>
      <div class="grid-cards">
        <div class="card">
          <div class="card-title">Suara &amp; Ucapan Pembeli</div>
          <label class="list-item" style="cursor:pointer;margin:0;">
            <span>Suara Pembeli (Google Voice)</span>
            <input type="checkbox" data-setting="voice" ${s.voice !== false ? 'checked' : ''} style="width:20px;height:20px;" />
          </label>
          <label class="list-item" style="cursor:pointer;margin:0;">
            <span>Balon Teks Pesanan Pembeli</span>
            <input type="checkbox" data-setting="showBubbles" ${s.showBubbles !== false ? 'checked' : ''} style="width:20px;height:20px;" />
          </label>
          <div class="list-item" style="margin:0;">
            <span>Gaya Teks Ucapan</span>
            <select class="btn secondary" style="flex:0 0 auto;" data-setting="voiceStyle">
              <option value="tiktok" ${s.voiceStyle !== 'normal' ? 'selected' : ''}>Pesan Santai</option>
              <option value="normal" ${s.voiceStyle === 'normal' ? 'selected' : ''}>Klasik</option>
            </select>
          </div>
          <div class="list-item" style="margin:0;">
            <span>Volume Pembeli (<span class="range-val">${Math.round((s.voiceVolume ?? 1) * 100)}%</span>)</span>
            <input type="range" min="0" max="1" step="0.1" value="${s.voiceVolume ?? 1}" data-setting="voiceVolume" style="width:105px;" />
          </div>
          <div class="card-actions">
            <button class="btn primary" data-action="test_voice">🔊 Tes Suara Pembeli</button>
          </div>
        </div>

        <div class="card">
          <div class="card-title">Lagu Backsound &amp; Efek Tombol</div>
          <label class="list-item" style="cursor:pointer;margin:0;">
            <span>Lagu Backsound Game</span>
            <input type="checkbox" data-setting="music" ${s.music !== false ? 'checked' : ''} style="width:20px;height:20px;" />
          </label>
          <div class="list-item" style="margin:0;">
            <span>Volume Lagu (<span class="range-val">${Math.round((s.musicVolume ?? 0.7) * 100)}%</span>)</span>
            <input type="range" min="0" max="1" step="0.1" value="${s.musicVolume ?? 0.7}" data-setting="musicVolume" style="width:105px;" />
          </div>
          <label class="list-item" style="cursor:pointer;margin:0;">
            <span>Efek Suara Tombol &amp; Masak</span>
            <input type="checkbox" data-setting="sound" ${s.sound ? 'checked' : ''} style="width:20px;height:20px;" />
          </label>
          <div class="list-item" style="margin:0;">
            <span>Volume Efek (<span class="range-val">${Math.round((s.sfxVolume ?? 1) * 100)}%</span>)</span>
            <input type="range" min="0" max="1" step="0.1" value="${s.sfxVolume ?? 1}" data-setting="sfxVolume" style="width:105px;" />
          </div>
          <label class="list-item" style="cursor:pointer;margin:0;">
            <span>Suara Motor &amp; Mobil Jalan</span>
            <input type="checkbox" data-setting="motor" ${s.motor !== false ? 'checked' : ''} style="width:20px;height:20px;" />
          </label>
        </div>

        <div class="card">
          <div class="card-title">Tombol Kontrol &amp; Kamera</div>
          <div class="list-item" style="margin:0;">
            <span>Ukuran Tombol Layar</span>
            <select class="btn secondary" style="flex:0 0 auto;" data-setting="buttonSize">
              <option value="small" ${s.buttonSize === 'small' ? 'selected' : ''}>Kecil</option>
              <option value="normal" ${(s.buttonSize || 'normal') === 'normal' ? 'selected' : ''}>Normal</option>
              <option value="large" ${s.buttonSize === 'large' ? 'selected' : ''}>Besar</option>
            </select>
          </div>
          <div class="list-item" style="margin:0;">
            <span>Sensitivitas Kamera (<span class="range-val">${Number(s.camSens ?? 1).toFixed(1)}x</span>)</span>
            <input type="range" min="0.5" max="2.0" step="0.1" value="${s.camSens ?? 1.0}" data-setting="camSens" style="width:105px;" />
          </div>
          <div class="list-item" style="margin:0;">
            <span>Kualitas Grafik</span>
            <select class="btn secondary" style="flex:0 0 auto;" data-setting="quality">
              <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low (Ringan)</option>
              <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="high" ${s.quality === 'high' ? 'selected' : ''}>High</option>
            </select>
          </div>
          <div class="card-actions">
            <select class="btn secondary" data-setting="targetFps">
              <option value="30" ${s.targetFps === 30 ? 'selected' : ''}>30 FPS</option>
              <option value="60" ${s.targetFps === 60 ? 'selected' : ''}>60 FPS</option>
            </select>
            <select class="btn secondary" data-setting="maxNpc">
              <option value="5" ${s.maxNpc === 5 ? 'selected' : ''}>Max 5 NPC</option>
              <option value="8" ${s.maxNpc === 8 ? 'selected' : ''}>Max 8 NPC</option>
              <option value="12" ${s.maxNpc === 12 ? 'selected' : ''}>Max 12 NPC</option>
            </select>
          </div>
        </div>

        <div class="card">
          <div class="card-title">Database Perangkat (Auto-Save)</div>
          <div class="card-desc">Tersimpan otomatis di penyimpanan perangkat setiap 10 detik.</div>
          <div class="card-actions">
            <button class="btn green" data-action="save_now">💾 Simpan</button>
            <button class="btn danger" data-action="reset_game">🗑️ Reset</button>
          </div>
        </div>
      </div>
    `;
  }

  _handleModalAction(data) {
    const g = this.game;
    const act = data.action;

    if (act === 'buy_ing') {
      g.buyIngredient(data.id, parseInt(data.qty, 10));
    } else if (act === 'restock_all_low') {
      g.buyAllLowIngredients(10);
    } else if (act === 'price_up') {
      g.catalog.adjustSellPrice(data.id, 500);
    } else if (act === 'price_down') {
      g.catalog.adjustSellPrice(data.id, -500);
    } else if (act === 'buy_upgrade') {
      g.buyUpgrade(data.id);
    } else if (act === 'buy_side_warung') {
      g.buySideWarung();
    } else if (act === 'buy_branch') {
      g.buyBranch(data.id);
    } else if (act === 'buy_skill') {
      g.buyBossSkill(data.id);
    } else if (act === 'hire_emp') {
      g.hireEmployee(data.role);
    } else if (act === 'fire_emp') {
      g.employeeManager.fire(parseInt(data.id, 10));
      this.showToast('Karyawan diberhentikan.');
    } else if (act === 'upgrade_emp') {
      g.upgradeEmployee(parseInt(data.id, 10));
    } else if (act === 'accept_catering') {
      const order = g.customerManager.acceptCateringOffer();
      if (order) this.showToast('🍱 Pesanan katering diterima!');
    } else if (act === 'trigger_rush') {
      g.triggerPromoRush();
    } else if (act === 'open_day_summary') {
      this.closeModal();
      g.openDaySummary();
    } else if (act === 'claim_daily') {
      g.claimDailyMission(data.id);
    } else if (act === 'claim_ach') {
      g.claimAchievement(data.id);
    } else if (act === 'pick_skin') {
      g.setPlayerSkin(data.id);
    } else if (act === 'test_voice') {
      g.sfx.unlock();
      g.sfx.speakIndonesian('Mas, nasi goreng nya satu ya!', true);
    } else if (act === 'save_now') {
      g.saveGame(true);
    } else if (act === 'reset_game') {
      if (window.confirm('Yakin ingin mengulang Warkop dari awal?')) {
        g.resetGame();
      }
    }

    this.renderModalBody();
  }
}
