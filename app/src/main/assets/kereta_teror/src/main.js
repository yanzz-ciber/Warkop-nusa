import * as THREE from '../vendor/three.module.min.js';
import { createGameTextures } from './textures.js';
import { SoundEngine } from './audio.js';
import { createHauntedWorld } from './world.js';
import { PlayerTrain } from './train.js';
import { WeaponSystem, TURRET_WEAPONS, HAND_WEAPONS } from './weapons.js';
import { SpiderTrainMonster } from './monster.js';
import { PlayerController } from './player.js';
import { RemotePlayersManager } from './multiplayer.js';

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.15, 230);

const textures = createGameTextures();
const sound = new SoundEngine();
const world = createHauntedWorld(scene, textures);
const train = new PlayerTrain(scene, world.trackCurve, world.trackLength, textures);
const weapons = new WeaponSystem(scene, sound);
const monster = new SpiderTrainMonster(scene, sound, textures);
const player = new PlayerController(camera, scene);
const remotePlayers = new RemotePlayersManager(scene, sound);

player.spawnAtStation(train);
player.update(0.016, train, world);

const state = {
  running: false,
  paused: false,
  gameOver: false,
  victory: false,
  scrap: 12,
  relicsCollected: 0,
  activeHandWeapon: 'rifle',
  activeTurretWeapon: 'mg',
  unlockedTurrets: { mg: true, rpg: false, flame: false },
  firing: false,
  shake: 0,
  elapsed: 0,
  hitMarkerTimer: 0,
  vignetteTimer: 0,
  shotsHit: 0,
  ambushCooldown: 22,
};

const mp = {
  active: false,
  isHost: false,
  selfUid: '',
  displayName: 'Pemburu',
  activeRoomId: null,
  launchedRoomId: null,
  busy: false,
  error: null,
  room: null,
  players: [],
  relicMask: 0,
  lastAppliedPendingDamage: 0,
  pendingDamageBuffer: 0,
  damageFlushTimer: 0,
  selfSyncTimer: 0,
  hostSyncTimer: 0,
  guestTargetTrainT: null,
  guestMonsterTarget: {
    x: -72,
    z: -45,
    yaw: 0,
    hp: 1800,
    maxHp: 1800,
    state: 'PATROL',
  },
};

const hudEl = document.getElementById('hud');
const startOverlay = document.getElementById('start-overlay');
const upgradeOverlay = document.getElementById('upgrade-overlay');
const endOverlay = document.getElementById('end-overlay');
const toastEl = document.getElementById('toast');
const crosshairEl = document.getElementById('crosshair');
const vignetteEl = document.getElementById('damage-vignette');
const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas.getContext('2d');

let toastTimeout = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.style.opacity = '1';
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.style.opacity = '0';
  }, 2400);
}

function haptic(heavy = false) {
  try {
    if (window.AndroidBridge) {
      heavy ? window.AndroidBridge.hapticHeavy() : window.AndroidBridge.hapticTap();
    }
  } catch (_) {}
}

function wrapRad(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function sendCoopAction(actionObj) {
  if (!mp.active) return;
  try {
    window.AndroidBridge?.pushCoopActionJson?.(JSON.stringify(actionObj));
  } catch (_) {}
}

function pushHostWorld(extraStatus = null) {
  if (!mp.active || !mp.isHost) return;
  try {
    const payload = {
      trainT: Math.max(0, Math.min(1, train.t)),
      trainHp: Math.max(0, Math.min(1000, train.hp)),
      trainMaxHp: Math.max(100, Math.min(1000, train.getMaxHp())),
      monsterHp: Math.max(0, Math.min(5000, monster.hp)),
      monsterMaxHp: Math.max(100, Math.min(5000, monster.maxHp)),
      monsterX: Math.max(-195, Math.min(195, monster.pos.x)),
      monsterZ: Math.max(-195, Math.min(195, monster.pos.z)),
      monsterYaw: wrapRad(monster.yaw),
      monsterState: monster.state || 'PATROL',
    };
    if (extraStatus) payload.status = extraStatus;
    window.AndroidBridge?.pushHostWorldJson?.(JSON.stringify(payload));
  } catch (_) {}
}

function pushSelfPlayerState() {
  if (!mp.active) return;
  try {
    const pPos = player.getWorldPosition(train);
    const activeWeapon =
      player.mode === 'TURRET' ? state.activeTurretWeapon : state.activeHandWeapon;
    const rawYaw = player.mode === 'TURRET' ? train.turretYaw : player.yaw;
    const payload = {
      x: Math.max(-195, Math.min(195, pPos.x)),
      y: Math.max(-15, Math.min(45, pPos.y - 1.6)),
      z: Math.max(-195, Math.min(195, pPos.z)),
      yaw: wrapRad(rawYaw),
      mode: player.mode === 'TURRET' ? 'TURRET' : 'FOOT',
      weapon: activeWeapon,
      hp: Math.max(0, Math.min(200, player.hp)),
      shooting: Boolean(state.firing && state.running && !state.paused && !state.gameOver),
    };
    window.AndroidBridge?.pushSelfPlayerJson?.(JSON.stringify(payload));
  } catch (_) {}
}

window.__setSafeInsets = (top, bottom, left, right) => {
  const root = document.documentElement.style;
  root.setProperty('--safe-top', `${top}px`);
  root.setProperty('--safe-bottom', `${bottom}px`);
  root.setProperty('--safe-left', `${left}px`);
  root.setProperty('--safe-right', `${right}px`);
};

function saveGame() {
  if (mp.active) return;
  try {
    const payload = {
      scrap: state.scrap,
      relics: world.relics.map((r) => r.collected),
      trainT: train.t,
      trainHp: train.hp,
      armorLevel: train.armorLevel,
      speedLevel: train.speedLevel,
      damageLevel: train.damageLevel,
      unlockedTurrets: state.unlockedTurrets,
      activeTurretWeapon: state.activeTurretWeapon,
      activeHandWeapon: state.activeHandWeapon,
      monsterHp: monster.hp,
      monsterState: monster.state,
    };
    const json = JSON.stringify(payload);
    if (window.AndroidBridge && window.AndroidBridge.saveToDevice) {
      window.AndroidBridge.saveToDevice(json);
    } else {
      localStorage.setItem('kereta_teror_save', json);
    }
  } catch (_) {}
}

function loadSavedData() {
  try {
    const raw =
      window.AndroidBridge && window.AndroidBridge.loadFromDevice
        ? window.AndroidBridge.loadFromDevice()
        : localStorage.getItem('kereta_teror_save') || '';
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

window.__forceSave = () => {
  if (state.running && !state.gameOver && !mp.active) saveGame();
};

window.__onAndroidBack = () => {
  if (!upgradeOverlay.classList.contains('hidden')) {
    closeUpgradeModal();
    return 'handled';
  }
  return 'exit';
};

function applySave(data) {
  state.scrap = data.scrap ?? 12;
  train.t = data.trainT ?? 0;
  train.update(0);
  train.armorLevel = data.armorLevel ?? 1;
  train.speedLevel = data.speedLevel ?? 1;
  train.damageLevel = data.damageLevel ?? 1;
  train.maxHp = train.getMaxHp();
  train.hp = Math.min(train.maxHp, data.trainHp ?? train.maxHp);
  state.unlockedTurrets = data.unlockedTurrets || { mg: true, rpg: false, flame: false };
  state.activeTurretWeapon = data.activeTurretWeapon || 'mg';
  state.activeHandWeapon = data.activeHandWeapon || 'rifle';
  train.setWeaponVisual(state.activeTurretWeapon);
  player.setHandheldVisual(state.activeHandWeapon);
  player.spawnAtStation(train);

  let relicCount = 0;
  (data.relics || []).forEach((col, i) => {
    if (world.relics[i]) {
      world.relics[i].collected = Boolean(col);
      world.relics[i].group.visible = !col;
      if (col) relicCount++;
    }
  });
  state.relicsCollected = relicCount;

  if (typeof data.monsterHp === 'number' && data.monsterHp > 0) {
    monster.hp = data.monsterHp;
    if (data.monsterState === 'FINAL_BOSS') monster.startFinalShowdown();
  }
}

function resetMatchWorld(persistSoloSave = true) {
  state.scrap = 12;
  state.relicsCollected = 0;
  mp.relicMask = 0;
  mp.lastAppliedPendingDamage = 0;
  mp.pendingDamageBuffer = 0;
  state.activeHandWeapon = 'rifle';
  state.activeTurretWeapon = 'mg';
  state.unlockedTurrets = { mg: true, rpg: false, flame: false };
  state.gameOver = false;
  state.victory = false;
  state.shotsHit = 0;
  state.elapsed = 0;
  state.ambushCooldown = 22;

  train.t = 0;
  train.throttle = 0;
  train.speed = 0;
  train.armorLevel = 1;
  train.speedLevel = 1;
  train.damageLevel = 1;
  train.maxHp = train.getMaxHp();
  train.hp = train.maxHp;
  train.setWeaponVisual('mg');
  train.update(0);

  weapons.ammo = { rifle: 30, shotgun: 8 };
  weapons.reloadingTimer = 0;

  player.hp = player.maxHp;
  player.stamina = player.maxStamina;
  player.setHandheldVisual('rifle');
  player.spawnAtStation(train);

  world.relics.forEach((r) => {
    r.collected = false;
    r.group.visible = true;
  });
  world.scrapCrates.forEach((c) => {
    c.active = true;
    c.group.visible = true;
  });

  monster.reset();
  setThrottle(0, false);
  document.getElementById('btn-summon').classList.add('hidden');
  if (persistSoloSave && !mp.active) saveGame();
}

function syncRelicMask(mask) {
  mp.relicMask = mask;
  let count = 0;
  for (let i = 0; i < world.relics.length; i++) {
    const hasBit = Boolean(mask & (1 << i));
    if (hasBit) {
      count++;
      if (!world.relics[i].collected) {
        world.relics[i].collected = true;
        world.relics[i].group.visible = false;
      }
    }
  }
  state.relicsCollected = count;
}

function launchCoopMatch(room) {
  sound.unlock();
  mp.active = true;
  mp.launchedRoomId = room.id;
  mp.isHost = room.hostUid === mp.selfUid;

  resetMatchWorld(false);
  remotePlayers.clear();

  state.scrap = room.scrap ?? 12;
  train.t = room.trainT ?? 0;
  train.throttle = room.trainThrottle ?? 0;
  train.maxHp = room.trainMaxHp ?? 120;
  train.hp = room.trainHp ?? train.maxHp;
  train.update(0);
  setThrottle(train.throttle, false);

  syncRelicMask(room.relicMask ?? 0);
  mp.lastAppliedPendingDamage = room.pendingDamage ?? 0;

  monster.maxHp = room.monsterMaxHp ?? 1800;
  monster.hp = room.monsterHp ?? monster.maxHp;
  monster.pos.set(room.monsterX ?? -72, monster.pos.y, room.monsterZ ?? -45);
  monster.yaw = room.monsterYaw ?? 0;
  monster.state = room.monsterState || 'PATROL';
  monster.alive = monster.state !== 'DEAD' && monster.hp > 0;

  mp.guestTargetTrainT = room.trainT ?? 0;
  mp.guestMonsterTarget = {
    x: room.monsterX ?? -72,
    z: room.monsterZ ?? -45,
    yaw: room.monsterYaw ?? 0,
    hp: room.monsterHp ?? 1800,
    maxHp: room.monsterMaxHp ?? 1800,
    state: room.monsterState || 'PATROL',
  };

  startOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');
  state.running = true;
  state.paused = false;

  remotePlayers.syncPlayers(mp.players);
  refreshHud();
  sound.playTrainWhistle(false);
  showToast(
    mp.isHost
      ? `Co-Op dimulai! Kamu Host (${room.memberUids.length} pemburu)`
      : `Co-Op dimulai! Bergabung dengan ${room.memberUids.length} pemburu`
  );
  pushSelfPlayerState();
}

function applyIncomingRoomState(room, players) {
  remotePlayers.syncPlayers(players);

  if (typeof room.scrap === 'number') {
    state.scrap = room.scrap;
  }

  if (typeof room.trainThrottle === 'number' && room.trainThrottle !== train.throttle) {
    setThrottle(room.trainThrottle, false);
  }

  if (typeof room.relicMask === 'number' && (room.relicMask | mp.relicMask) !== mp.relicMask) {
    syncRelicMask(room.relicMask | mp.relicMask);
    if (state.relicsCollected >= 3) {
      showToast('3/3 Telur Terkutuk lengkap oleh tim! Siap panggil Charles!');
    }
  }

  if (mp.isHost) {
    const incomingPending = room.pendingDamage ?? 0;
    if (incomingPending > mp.lastAppliedPendingDamage) {
      const dmg = incomingPending - mp.lastAppliedPendingDamage;
      mp.lastAppliedPendingDamage = incomingPending;
      monster.takeDamage(dmg, false);
      if (!monster.alive && !state.gameOver) {
        pushHostWorld('victory');
        setTimeout(() => endGame(true), 1200);
      }
    }
    if (room.monsterState === 'FINAL_BOSS' && monster.state !== 'FINAL_BOSS' && monster.alive) {
      monster.startFinalShowdown();
      document.getElementById('btn-summon').classList.add('hidden');
      showToast('Rekan tim memanggil CHARLES!');
    }
  } else {
    mp.guestTargetTrainT = room.trainT ?? mp.guestTargetTrainT;
    train.maxHp = room.trainMaxHp ?? train.maxHp;
    train.hp = room.trainHp ?? train.hp;
    mp.guestMonsterTarget = {
      x: room.monsterX ?? mp.guestMonsterTarget.x,
      z: room.monsterZ ?? mp.guestMonsterTarget.z,
      yaw: room.monsterYaw ?? mp.guestMonsterTarget.yaw,
      hp: room.monsterHp ?? mp.guestMonsterTarget.hp,
      maxHp: room.monsterMaxHp ?? mp.guestMonsterTarget.maxHp,
      state: room.monsterState || mp.guestMonsterTarget.state,
    };

    if ((room.status === 'victory' || room.status === 'defeat') && !state.gameOver) {
      endGame(room.status === 'victory', true);
    }
  }
}

function refreshCoopLobbyUi() {
  document.getElementById('auth-user-name').textContent = mp.displayName || 'Pemburu';

  const entryPanel = document.getElementById('coop-entry-panel');
  const lobbyPanel = document.getElementById('coop-lobby-panel');
  const errEl = document.getElementById('coop-error-msg');
  const btnCreate = document.getElementById('btn-coop-create');
  const btnJoin = document.getElementById('btn-coop-join');

  btnCreate.disabled = mp.busy;
  btnJoin.disabled = mp.busy;
  btnCreate.textContent = mp.busy ? '⏳ Memproses Room...' : '🌐 Buat Room Co-Op';

  if (mp.error) {
    errEl.textContent = mp.error;
    errEl.classList.remove('hidden');
  } else {
    errEl.classList.add('hidden');
  }

  if (mp.room) {
    entryPanel.classList.add('hidden');
    lobbyPanel.classList.remove('hidden');
    document.getElementById('lobby-room-code').textContent = mp.room.roomCode || mp.room.id;
    const members = mp.room.memberUids || [];
    document.getElementById('lobby-member-count').textContent = String(members.length);

    const listEl = document.getElementById('lobby-players-list');
    listEl.innerHTML = '';

    const nameLookup = new Map();
    nameLookup.set(mp.selfUid, mp.displayName || 'Kamu');
    (mp.players || []).forEach((p) => {
      if (p && p.userId) nameLookup.set(p.userId, p.displayName || 'Pemburu');
    });

    members.forEach((uid) => {
      const chip = document.createElement('span');
      chip.className = 'player-chip';
      const label = nameLookup.get(uid) || 'Pemburu';
      const tags = [];
      if (uid === mp.room.hostUid) tags.push('Host');
      if (uid === mp.selfUid) tags.push('Kamu');
      chip.textContent = tags.length ? `${label} (${tags.join(', ')})` : label;
      listEl.appendChild(chip);
    });

    const amHost = mp.room.hostUid === mp.selfUid;
    document.getElementById('btn-coop-start').classList.toggle('hidden', !amHost);
    document.getElementById('lobby-wait-note').classList.toggle('hidden', amHost);
  } else {
    entryPanel.classList.remove('hidden');
    lobbyPanel.classList.add('hidden');
  }
}

window.__onMultiplayerState = (payload) => {
  try {
    const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
    if (!data) return;

    mp.selfUid = data.selfUid || mp.selfUid;
    mp.displayName = data.displayName || mp.displayName;
    mp.activeRoomId = data.activeRoomId || null;
    mp.busy = Boolean(data.busy);
    mp.error = data.error || null;
    mp.room = data.room || null;
    mp.players = Array.isArray(data.players) ? data.players : [];

    refreshCoopLobbyUi();

    if (mp.room && mp.room.status === 'playing') {
      if (mp.launchedRoomId !== mp.room.id) {
        launchCoopMatch(mp.room);
      } else if (mp.active) {
        applyIncomingRoomState(mp.room, mp.players);
      }
    } else if (mp.room && (mp.room.status === 'victory' || mp.room.status === 'defeat')) {
      if (mp.active && !state.gameOver) {
        endGame(mp.room.status === 'victory', true);
      }
    }
  } catch (_) {}
};

// Bootstrap initial auth/multiplayer profile synchronously if available
try {
  if (window.AndroidBridge && window.AndroidBridge.getMultiplayerStateJson) {
    window.__onMultiplayerState(window.AndroidBridge.getMultiplayerStateJson());
  }
} catch (_) {}

// Start Menu Solo & Co-Op Wiring
const existingSave = loadSavedData();
const btnContinue = document.getElementById('btn-continue');
if (existingSave && existingSave.monsterHp > 0) {
  btnContinue.classList.remove('hidden');
}

btnContinue.addEventListener('click', () => {
  sound.unlock();
  haptic();
  mp.active = false;
  mp.launchedRoomId = null;
  remotePlayers.clear();
  const data = loadSavedData();
  if (data) applySave(data);
  startOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');
  state.running = true;
  state.paused = false;
  refreshHud();
  showToast('Lanjutkan perburuan solo!');
});

document.getElementById('btn-new-game').addEventListener('click', () => {
  sound.unlock();
  haptic();
  mp.active = false;
  mp.launchedRoomId = null;
  remotePlayers.clear();
  resetMatchWorld(true);
  startOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');
  state.running = true;
  state.paused = false;
  refreshHud();
  sound.playTrainWhistle(false);
  showToast('Naik ke kereta kuningmu atau jelajahi rumah di sekitar rel!');
});

document.getElementById('btn-signout').addEventListener('click', () => {
  haptic();
  window.AndroidBridge?.signOutUser?.();
});

document.getElementById('btn-coop-create').addEventListener('click', () => {
  sound.unlock();
  haptic();
  window.AndroidBridge?.createCoopRoom?.();
});

document.getElementById('btn-coop-join').addEventListener('click', () => {
  sound.unlock();
  haptic();
  const input = document.getElementById('join-code-input');
  const code = (input.value || '').trim().toUpperCase();
  if (code.length < 3) {
    showToast('Masukkan kode room minimal 3 karakter!');
    return;
  }
  window.AndroidBridge?.joinCoopRoom?.(code);
});

document.getElementById('btn-copy-code').addEventListener('click', () => {
  haptic();
  const code = mp.room?.roomCode || mp.room?.id || '';
  if (!code) return;
  window.AndroidBridge?.copyRoomCode?.(code);
  showToast(`Kode ${code} disalin!`);
});

document.getElementById('btn-coop-start').addEventListener('click', () => {
  sound.unlock();
  haptic(true);
  window.AndroidBridge?.startCoopRoom?.();
});

document.getElementById('btn-coop-leave').addEventListener('click', () => {
  haptic();
  mp.active = false;
  mp.launchedRoomId = null;
  remotePlayers.clear();
  window.AndroidBridge?.leaveCoopRoom?.();
});

function returnToMainMenu() {
  state.running = false;
  state.paused = false;
  state.firing = false;
  if (mp.active) {
    mp.active = false;
    mp.launchedRoomId = null;
    remotePlayers.clear();
    window.AndroidBridge?.leaveCoopRoom?.();
  }
  endOverlay.classList.add('hidden');
  upgradeOverlay.classList.add('hidden');
  hudEl.classList.add('hidden');
  startOverlay.classList.remove('hidden');
  refreshCoopLobbyUi();
}

document.getElementById('btn-retry').addEventListener('click', () => {
  sound.unlock();
  haptic();
  if (mp.active) {
    returnToMainMenu();
    return;
  }
  endOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');
  resetMatchWorld(true);
  state.running = true;
  state.paused = false;
  refreshHud();
});

document.getElementById('btn-back-menu').addEventListener('click', () => {
  haptic();
  returnToMainMenu();
});

// Train Throttle
function setThrottle(val, broadcast = true) {
  train.throttle = val;
  document.getElementById('btn-rev').classList.toggle('active', val === -1);
  document.getElementById('btn-stop').classList.toggle('active', val === 0);
  document.getElementById('btn-fwd').classList.toggle('active', val === 1);
  document.getElementById('btn-turbo').classList.toggle('active', val === 2);
  if (broadcast && mp.active) {
    sendCoopAction({ throttle: val });
  }
}

document.getElementById('btn-rev').addEventListener('click', () => { sound.unlock(); haptic(); setThrottle(-1); });
document.getElementById('btn-stop').addEventListener('click', () => { sound.unlock(); haptic(); setThrottle(0); });
document.getElementById('btn-fwd').addEventListener('click', () => { sound.unlock(); haptic(); setThrottle(1); });
document.getElementById('btn-turbo').addEventListener('click', () => { sound.unlock(); haptic(); setThrottle(2); });

document.getElementById('btn-whistle').addEventListener('click', () => {
  sound.unlock();
  haptic();
  sound.playTrainWhistle(false);
  if ((!mp.active || mp.isHost) && monster.state === 'PATROL') {
    monster.triggerImmediateAmbush(player.getWorldPosition(train));
    showToast('Klakson memancing Charles keluar dari kabut!');
  }
});

document.getElementById('btn-repair').addEventListener('click', () => {
  sound.unlock();
  if (mp.active && !mp.isHost) return;
  if (train.hp >= train.getMaxHp()) return showToast('HP kereta sudah penuh!');
  if (state.scrap < 5) return showToast('Butuh 5 Rongsokan untuk perbaikan!');
  state.scrap -= 5;
  if (mp.active) sendCoopAction({ scrapDelta: -5 });
  train.hp = Math.min(train.getMaxHp(), train.hp + 35);
  haptic();
  sound.playScrapPickup();
  refreshHud();
  showToast('Kereta diperbaiki (+35 HP)');
});

// Quick Board / Dismount button
document.getElementById('btn-board-toggle').addEventListener('click', () => {
  sound.unlock();
  haptic();
  const res = player.quickBoardOrDismount(train);
  if (res === 'boarded') showToast('Naik ke dek kereta! Dekati tuas atau turret!');
  else if (res === 'dismounted') showToast('Turun dari kereta!');
  refreshHud();
});

// Mount / Exit Heavy Turret
document.getElementById('btn-turret-toggle').addEventListener('click', () => {
  sound.unlock();
  haptic();
  if (player.mode === 'TURRET') {
    player.exitTurret(train);
    showToast('Lepas turret — bebas bergerak di dek kereta!');
  } else {
    player.enterTurret(train);
    showToast('Menggunakan Turret Berat Kereta!');
  }
  refreshHud();
});

// Jump & Reload & Flashlight
document.getElementById('btn-jump').addEventListener('click', () => {
  sound.unlock();
  if (player.mode === 'TURRET') {
    player.exitTurret(train);
  }
  player.jump(sound);
});

document.getElementById('btn-reload').addEventListener('click', () => {
  sound.unlock();
  if (player.mode === 'FOOT') {
    if (weapons.startReload(state.activeHandWeapon)) {
      player.triggerReloadAnim();
    }
  }
});

document.getElementById('btn-flashlight').addEventListener('click', (e) => {
  sound.unlock();
  const on = player.toggleFlashlight();
  e.currentTarget.textContent = on ? '🔦 SENTER' : '🔦 MATI';
});

// Weapon Switchers
document.querySelectorAll('#hand-weapon-bar .wpn-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    haptic();
    state.activeHandWeapon = btn.dataset.hand;
    player.setHandheldVisual(state.activeHandWeapon);
    weapons.reloadingTimer = 0;
    refreshHud();
  });
});

document.querySelectorAll('#turret-weapon-bar .wpn-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    const wId = btn.dataset.wpn;
    const cost = TURRET_WEAPONS[wId].unlockCost;
    if (!state.unlockedTurrets[wId]) {
      if (state.scrap >= cost) {
        state.scrap -= cost;
        if (mp.active) sendCoopAction({ scrapDelta: -cost });
        state.unlockedTurrets[wId] = true;
        state.activeTurretWeapon = wId;
        train.setWeaponVisual(wId);
        sound.playRelicPickup();
        haptic(true);
        showToast(`${TURRET_WEAPONS[wId].name} terbuka!`);
        refreshHud();
      } else {
        showToast(`Butuh ${cost} Rongsokan!`);
      }
      return;
    }
    state.activeTurretWeapon = wId;
    train.setWeaponVisual(wId);
    haptic();
    refreshHud();
  });
});

document.getElementById('btn-summon').addEventListener('click', () => {
  sound.unlock();
  haptic(true);
  if (!mp.active || mp.isHost) {
    monster.startFinalShowdown();
  }
  if (mp.active) sendCoopAction({ summonBoss: true });
  document.getElementById('btn-summon').classList.add('hidden');
  showToast('PERTARUNGAN TERAKHIR DIMULAI!');
});

const btnSound = document.getElementById('btn-sound');
btnSound.addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
  btnSound.textContent = sound.muted ? '🔇 BISU' : '🔊 SUARA';
});

// Upgrade Modal
function openUpgradeModal() {
  state.paused = true;
  state.firing = false;
  upgradeOverlay.classList.remove('hidden');
  refreshUpgradeModal();
}

function closeUpgradeModal() {
  upgradeOverlay.classList.add('hidden');
  state.paused = false;
  saveGame();
}

function refreshUpgradeModal() {
  document.getElementById('modal-scrap').textContent = `${state.scrap} ⚙`;
  document.getElementById('lv-armor').textContent = train.armorLevel;
  document.getElementById('lv-speed').textContent = train.speedLevel;
  document.getElementById('lv-damage').textContent = train.damageLevel;

  const upRpg = document.getElementById('up-rpg');
  upRpg.textContent = state.unlockedTurrets.rpg ? 'Terbuka ✓' : 'Buka (20⚙)';
  upRpg.disabled = state.unlockedTurrets.rpg;

  const upFlame = document.getElementById('up-flame');
  upFlame.textContent = state.unlockedTurrets.flame ? 'Terbuka ✓' : 'Buka (35⚙)';
  upFlame.disabled = state.unlockedTurrets.flame;
}

document.getElementById('btn-upgrade-menu').addEventListener('click', openUpgradeModal);
document.getElementById('btn-close-upgrade').addEventListener('click', closeUpgradeModal);

function spendScrap(cost) {
  if (state.scrap < cost) return false;
  state.scrap -= cost;
  if (mp.active) sendCoopAction({ scrapDelta: -cost });
  return true;
}

document.getElementById('up-armor').addEventListener('click', () => {
  if (!spendScrap(12)) return showToast('Butuh 12 Rongsokan!');
  train.armorLevel++;
  train.maxHp = train.getMaxHp();
  train.hp = Math.min(train.maxHp, train.hp + 45);
  sound.playScrapPickup();
  refreshUpgradeModal();
  refreshHud();
});

document.getElementById('up-speed').addEventListener('click', () => {
  if (!spendScrap(12)) return showToast('Butuh 12 Rongsokan!');
  train.speedLevel++;
  sound.playScrapPickup();
  refreshUpgradeModal();
  refreshHud();
});

document.getElementById('up-damage').addEventListener('click', () => {
  if (!spendScrap(15)) return showToast('Butuh 15 Rongsokan!');
  train.damageLevel++;
  sound.playScrapPickup();
  refreshUpgradeModal();
  refreshHud();
});

document.getElementById('up-rpg').addEventListener('click', () => {
  if (state.unlockedTurrets.rpg || !spendScrap(20)) return showToast('Butuh 20 Rongsokan!');
  state.unlockedTurrets.rpg = true;
  state.activeTurretWeapon = 'rpg';
  train.setWeaponVisual('rpg');
  sound.playRelicPickup();
  refreshUpgradeModal();
  refreshHud();
});

document.getElementById('up-flame').addEventListener('click', () => {
  if (state.unlockedTurrets.flame || !spendScrap(35)) return showToast('Butuh 35 Rongsokan!');
  state.unlockedTurrets.flame = true;
  state.activeTurretWeapon = 'flame';
  train.setWeaponVisual('flame');
  sound.playRelicPickup();
  refreshUpgradeModal();
  refreshHud();
});

// Fire Button
const fireBtn = document.getElementById('btn-fire');
fireBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  state.firing = true;
  fireBtn.classList.add('firing');
});
const stopFire = () => {
  state.firing = false;
  fireBtn.classList.remove('firing');
};
fireBtn.addEventListener('pointerup', stopFire);
fireBtn.addEventListener('pointercancel', stopFire);
fireBtn.addEventListener('pointerleave', stopFire);

// Touch Aiming on Canvas
let aimPointerId = null;
let lastAimX = 0;
let lastAimY = 0;

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (!state.running || state.paused) return;
  aimPointerId = e.pointerId;
  lastAimX = e.clientX;
  lastAimY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerId !== aimPointerId) return;
  const dx = e.clientX - lastAimX;
  const dy = e.clientY - lastAimY;
  lastAimX = e.clientX;
  lastAimY = e.clientY;
  player.addLookDelta(dx, dy, train);
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === aimPointerId) aimPointerId = null;
});
window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === aimPointerId) aimPointerId = null;
});

// Left Virtual Joystick
const joyBase = document.getElementById('joystick-base');
const joyKnob = document.getElementById('joystick-knob');
let joyPointerId = null;

function updateJoystick(clientX, clientY) {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  player.moveInput.x = dx / maxR;
  player.moveInput.y = -dy / maxR;
}

joyBase.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  joyPointerId = e.pointerId;
  updateJoystick(e.clientX, e.clientY);
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyPointerId) updateJoystick(e.clientX, e.clientY);
});
const resetJoy = (e) => {
  if (e.pointerId === joyPointerId) {
    joyPointerId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    player.moveInput.x = 0;
    player.moveInput.y = 0;
  }
};
window.addEventListener('pointerup', resetJoy);
window.addEventListener('pointercancel', resetJoy);

document.getElementById('btn-sprint').addEventListener('click', (e) => {
  player.sprinting = !player.sprinting;
  e.currentTarget.classList.toggle('active', player.sprinting);
});

// Keyboard support
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') state.firing = true;
  if (e.code === 'KeyE') player.jump(sound);
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space') state.firing = false;
});

function refreshHud() {
  const coopPill = document.getElementById('coop-hud-pill');
  if (mp.active && mp.room) {
    coopPill.classList.remove('hidden');
    const totalMembers = (mp.room.memberUids || []).length;
    document.getElementById('coop-hud-text').textContent = `${mp.room.roomCode} • ${totalMembers}/4`;
  } else {
    coopPill.classList.add('hidden');
  }

  document.getElementById('player-hp-text').textContent = `${Math.ceil(player.hp)}`;
  document.getElementById('player-hp-bar').style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  document.getElementById('stamina-bar').style.width = `${Math.max(0, (player.stamina / player.maxStamina) * 100)}%`;

  const maxTrainHp = train.getMaxHp();
  document.getElementById('train-hp-text').textContent = `${Math.ceil(train.hp)} / ${maxTrainHp}`;
  document.getElementById('train-hp-bar').style.width = `${Math.max(0, (train.hp / maxTrainHp) * 100)}%`;

  document.getElementById('scrap-count').textContent = state.scrap;
  document.getElementById('relic-count').textContent = state.relicsCollected;

  const kmh = Math.round(Math.abs(train.speed) * 3.6);
  document.getElementById('train-speed-label').textContent =
    train.speed < -0.5 ? `-${kmh} km/j` : `${kmh} km/j`;

  document.getElementById('boss-hp-bar').style.width = `${Math.max(0, (monster.hp / monster.maxHp) * 100)}%`;
  const pPos = player.getWorldPosition(train);
  const mDist = Math.round(pPos.distanceTo(monster.pos));
  const statusMap = {
    PATROL: `Mengintai di hutan (${mDist}m)`,
    CHASE: `⚠ MENGEJAR! (${mDist}m)`,
    RETREAT: `Kabur terluka (${mDist}m)`,
    FINAL_BOSS: `🔥 PERTARUNGAN TERAKHIR! (${mDist}m)`,
    DEAD: `CHARLES HANCUR!`,
  };
  document.getElementById('boss-status').textContent = statusMap[monster.state] || '';

  const aboard = player.onTrainDeck || player.mode === 'TURRET';
  const distToTrain = pPos.distanceTo(train.getWorldPosition());
  document.getElementById('train-controls').classList.toggle('hidden', !aboard);
  document.getElementById('btn-whistle').classList.toggle('hidden', !aboard);
  const canRepair = (!mp.active || mp.isHost) && (distToTrain <= 9 || aboard);
  document.getElementById('btn-repair').classList.toggle('hidden', !canRepair);

  const boardBtn = document.getElementById('btn-board-toggle');
  boardBtn.classList.toggle('hidden', !aboard && distToTrain > 9.5);
  boardBtn.textContent = player.mode === 'TURRET' ? '🚶 LEPAS TURRET' : aboard ? '🚶 TURUN' : '🚂 NAIK';

  const turretBtn = document.getElementById('btn-turret-toggle');
  const nearTurret = train.isNearTurret(player.pos) || player.onTrainDeck;
  turretBtn.classList.toggle('hidden', player.mode !== 'TURRET' && !nearTurret);
  turretBtn.textContent = player.mode === 'TURRET' ? '🔫 SENJATA TANGAN' : '🎯 PAKAI TURRET';

  document.getElementById('joystick-base').style.opacity = player.mode === 'TURRET' ? '0.35' : '1';
  document.getElementById('btn-reload').style.display = player.mode === 'TURRET' ? 'none' : 'block';
  document.getElementById('hand-weapon-bar').classList.toggle('hidden', player.mode === 'TURRET');
  document.getElementById('turret-weapon-bar').classList.toggle('hidden', player.mode !== 'TURRET');

  if (player.mode === 'TURRET') {
    const spec = TURRET_WEAPONS[state.activeTurretWeapon];
    document.getElementById('ammo-label').textContent = `${spec.name.toUpperCase()} • TURRET KERETA`;
  } else {
    const spec = HAND_WEAPONS[state.activeHandWeapon];
    const curAmmo = weapons.ammo[state.activeHandWeapon];
    document.getElementById('ammo-label').textContent =
      weapons.reloadingTimer > 0
        ? `MENGISI PELURU...`
        : `${spec.name.toUpperCase()} • ${curAmmo}/${spec.magSize}`;
  }

  document.querySelectorAll('#hand-weapon-bar .wpn-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.hand === state.activeHandWeapon);
  });
  document.querySelectorAll('#turret-weapon-bar .wpn-btn').forEach((b) => {
    const wId = b.dataset.wpn;
    const unlocked = Boolean(state.unlockedTurrets[wId]);
    b.classList.toggle('locked', !unlocked);
    b.classList.toggle('active', unlocked && state.activeTurretWeapon === wId);
    if (wId === 'rpg') b.textContent = unlocked ? '🚀 ROKET' : '🚀 ROKET (20⚙)';
    if (wId === 'flame') b.textContent = unlocked ? '🔥 API' : '🔥 API (35⚙)';
  });

  if (state.relicsCollected >= 3 && monster.state !== 'FINAL_BOSS' && monster.alive) {
    document.getElementById('btn-summon').classList.remove('hidden');
  }
}

function drawRadar() {
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = 0.52;

  radarCtx.clearRect(0, 0, w, h);
  radarCtx.strokeStyle = 'rgba(255, 90, 72, 0.22)';
  radarCtx.lineWidth = 1;
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, 26, 0, Math.PI * 2);
  radarCtx.arc(cx, cy, 48, 0, Math.PI * 2);
  radarCtx.stroke();

  const pPos = player.getWorldPosition(train);
  const rot = player.mode === 'TURRET' ? train.turretYaw : player.yaw;

  const toRadar = (wx, wz) => {
    const dx = (wx - pPos.x) * scale;
    const dz = (wz - pPos.z) * scale;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const rx = dx * cos - dz * sin;
    const ry = dx * sin + dz * cos;
    const dist = Math.hypot(rx, ry);
    const maxR = 52;
    if (dist > maxR) return { x: cx + (rx / dist) * maxR, y: cy + (ry / dist) * maxR };
    return { x: cx + rx, y: cy + ry };
  };

  radarCtx.fillStyle = '#ffae34';
  for (const c of world.scrapCrates) {
    if (!c.active) continue;
    const rp = toRadar(c.x, c.z);
    radarCtx.fillRect(rp.x - 2, rp.y - 2, 4, 4);
  }

  radarCtx.fillStyle = '#d36bff';
  for (const r of world.relics) {
    if (r.collected) continue;
    const rp = toRadar(r.x, r.z);
    radarCtx.beginPath();
    radarCtx.arc(rp.x, rp.y, 4, 0, Math.PI * 2);
    radarCtx.fill();
  }

  const tp = toRadar(train.group.position.x, train.group.position.z);
  radarCtx.fillStyle = '#ffdf4d';
  radarCtx.fillRect(tp.x - 4, tp.y - 4, 8, 8);

  if (mp.active) {
    radarCtx.fillStyle = '#3df2ff';
    for (const mate of remotePlayers.getRadarBlips()) {
      const mpBlip = toRadar(mate.x, mate.z);
      radarCtx.beginPath();
      radarCtx.arc(mpBlip.x, mpBlip.y, 4.2, 0, Math.PI * 2);
      radarCtx.fill();
    }
  }

  if (monster.alive) {
    const mpPos = toRadar(monster.pos.x, monster.pos.z);
    radarCtx.fillStyle = '#ff2929';
    radarCtx.beginPath();
    radarCtx.arc(mpPos.x, mpPos.y, 5.2, 0, Math.PI * 2);
    radarCtx.fill();
  }

  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - 5);
  radarCtx.lineTo(cx - 4, cy + 4);
  radarCtx.lineTo(cx + 4, cy + 4);
  radarCtx.closePath();
  radarCtx.fill();
}

function endGame(victory, fromRemote = false) {
  if (state.gameOver) return;
  state.running = false;
  state.gameOver = true;
  state.victory = victory;
  state.firing = false;
  hudEl.classList.add('hidden');
  endOverlay.classList.remove('hidden');

  if (mp.active && mp.isHost && !fromRemote) {
    pushHostWorld(victory ? 'victory' : 'defeat');
  }

  const retryBtn = document.getElementById('btn-retry');
  retryBtn.textContent = mp.active ? '🌐 Lobi Co-Op' : '🔄 Main Lagi';

  const title = document.getElementById('end-title');
  const desc = document.getElementById('end-desc');
  if (victory) {
    title.textContent = '🏆 CHARLES DIKALAHKAN!';
    title.style.color = '#ffcf4d';
    desc.textContent = mp.active
      ? `Kerja sama tim yang hebat! Kamu dan rekan pemburu berhasil menumbangkan Charles!`
      : `Selamat! Kamu berhasil menumbangkan monster kereta laba-laba! Tembakan tepat sasaran: ${state.shotsHit}.`;
  } else {
    title.textContent = '💀 KERETA HANCUR!';
    title.style.color = '#ff3b30';
    desc.textContent = `Charles menghancurkanmu setelah ${Math.round(state.elapsed)} detik bertahan. Gunakan kereta & turret roket untuk melawannya!`;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let hudAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.running && !state.paused && !state.gameOver) {
    state.elapsed += dt;

    if (keys['ArrowLeft']) player.addLookDelta(-220 * dt, 0, train);
    if (keys['ArrowRight']) player.addLookDelta(220 * dt, 0, train);
    if (player.mode === 'FOOT') {
      if (keys['KeyW']) player.moveInput.y = 1;
      else if (keys['KeyS']) player.moveInput.y = -1;
      else if (!joyPointerId) player.moveInput.y = 0;
      if (keys['KeyA']) player.moveInput.x = -1;
      else if (keys['KeyD']) player.moveInput.x = 1;
      else if (!joyPointerId) player.moveInput.x = 0;
    }

    const remoteT = mp.active && !mp.isHost ? mp.guestTargetTrainT : null;
    train.update(dt, remoteT);
    const footSpeed = player.update(dt, train, world);

    const pPos = player.getWorldPosition(train);
    const altarReady = state.relicsCollected >= 3;
    world.update(dt, state.elapsed, altarReady);

    if (mp.active) {
      remotePlayers.update(dt);
    }

    // Pickup Scrap Crates
    const pickupR = player.mode === 'TURRET' ? 5.2 : 3.4;
    for (const c of world.scrapCrates) {
      if (c.active && Math.hypot(pPos.x - c.x, pPos.z - c.z) <= pickupR) {
        c.active = false;
        c.respawnTimer = 28;
        c.group.visible = false;
        state.scrap += c.amount;
        if (mp.active) sendCoopAction({ scrapDelta: c.amount });
        sound.playScrapPickup();
        haptic();
        showToast(`+${c.amount} Rongsokan diambil!`);
      }
    }

    // Pickup Relics
    for (let i = 0; i < world.relics.length; i++) {
      const r = world.relics[i];
      if (!r.collected && Math.hypot(pPos.x - r.x, pPos.z - r.z) <= 3.6) {
        r.collected = true;
        r.group.visible = false;
        mp.relicMask |= 1 << i;
        let cnt = 0;
        for (let b = 0; b < 3; b++) if (mp.relicMask & (1 << b)) cnt++;
        state.relicsCollected = mp.active ? cnt : state.relicsCollected + 1;
        if (mp.active) {
          sendCoopAction({ relicMask: mp.relicMask, relicsCount: state.relicsCollected });
        } else {
          saveGame();
        }
        sound.playRelicPickup();
        haptic(true);
        if (state.relicsCollected >= 3) {
          showToast('3/3 Telur Terkutuk lengkap! Tekan PANGGIL BOS atau ke Altar Tengah!');
        } else {
          showToast(`Telur Terkutuk (${state.relicsCollected}/3): ${r.name}`);
        }
      }
    }

    if (altarReady && monster.state !== 'FINAL_BOSS' && monster.alive) {
      if (Math.hypot(pPos.x - world.altarPos.x, pPos.z - world.altarPos.z) < 12) {
        if (!mp.active || mp.isHost) {
          monster.startFinalShowdown();
        }
        if (mp.active) sendCoopAction({ summonBoss: true });
        document.getElementById('btn-summon').classList.add('hidden');
        showToast('Altar menyala! CHARLES DATANG!');
      }
    }

    if ((!mp.active || mp.isHost) && monster.state === 'PATROL') {
      state.ambushCooldown -= dt;
      if (state.ambushCooldown <= 0) {
        state.ambushCooldown = 28;
        monster.triggerImmediateAmbush(pPos);
        showToast('AWAS! Charles mendekat dari kabut!');
      }
    }

    // Shooting
    if (state.firing && weapons.canFire()) {
      const aimDir = player.getAimDirection(train);
      const targetPt = camera.position.clone().addScaledVector(aimDir, 38);

      if (player.mode === 'TURRET') {
        const origin = train.getMuzzleWorldPos();
        const dir = targetPt.sub(origin).normalize();
        const fired = weapons.fireTurret(state.activeTurretWeapon, origin, dir, train.getDamageMult());
        if (fired) {
          if (state.activeTurretWeapon === 'flame') {
            sound.playFlameTick(dt);
          } else {
            train.triggerMuzzleFlash(state.activeTurretWeapon === 'rpg' ? 0xff5522 : 0xffd15c);
            state.shake = Math.max(state.shake, state.activeTurretWeapon === 'rpg' ? 0.22 : 0.045);
          }
        }
      } else {
        const origin = player.getMuzzleWorldPos();
        const dir = targetPt.sub(origin).normalize();
        const fired = weapons.fireHand(state.activeHandWeapon, origin, dir, train.getDamageMult());
        if (fired === true) {
          player.triggerFireKick(state.activeHandWeapon === 'shotgun');
          state.shake = Math.max(state.shake, state.activeHandWeapon === 'shotgun' ? 0.14 : 0.04);
        } else if (fired === 'reload') {
          player.triggerReloadAnim();
        }
      }
    }

    weapons.update(dt, monster, state.activeHandWeapon, (dmg, isHeavy) => {
      state.shotsHit++;
      state.hitMarkerTimer = 0.1;
      if (isHeavy) state.shake = Math.max(state.shake, 0.32);

      if (mp.active && !mp.isHost) {
        mp.pendingDamageBuffer += dmg;
      } else if (!monster.alive) {
        if (mp.active && mp.isHost) pushHostWorld('victory');
        setTimeout(() => endGame(true), 1200);
      }
    });

    const handleLocalPlayerHurt = (dmg) => {
      state.shake = Math.max(state.shake, 0.42);
      state.vignetteTimer = 0.35;
      haptic(true);
      if (player.mode === 'TURRET' || player.onTrainDeck) {
        if (!mp.active || mp.isHost) {
          train.hp = Math.max(0, train.hp - dmg);
          if (train.hp <= 0) endGame(false);
        }
      } else {
        player.hp = Math.max(0, player.hp - dmg * 1.4);
        if (player.hp <= 0) {
          if (mp.active) {
            player.hp = player.maxHp;
            player.spawnAtStation(train);
            showToast('Kamu tumbang! Bangkit kembali di samping kereta!');
          } else {
            endGame(false);
          }
        }
      }
    };

    if (mp.active && !mp.isHost) {
      const gm = mp.guestMonsterTarget;
      monster.updateRemote(
        dt,
        state.elapsed,
        pPos,
        gm.x,
        gm.z,
        gm.yaw,
        gm.hp,
        gm.maxHp,
        gm.state,
        handleLocalPlayerHurt
      );
    } else {
      // Host & Solo pick closest alive target among self + remote teammates
      let chaseTarget = pPos;
      if (mp.active) {
        let bestDist = pPos.distanceTo(monster.pos);
        for (const mate of remotePlayers.getRadarBlips()) {
          const d = Math.hypot(mate.x - monster.pos.x, mate.z - monster.pos.z);
          if (d < bestDist) {
            bestDist = d;
            chaseTarget = new THREE.Vector3(mate.x, 0, mate.z);
          }
        }
      }

      monster.update(
        dt,
        state.elapsed,
        chaseTarget,
        (dmg) => {
          // Only hurt local host if Charles actually bit near host or train
          if (pPos.distanceTo(monster.pos) <= 5.8 || chaseTarget === pPos) {
            handleLocalPlayerHurt(dmg);
          }
        },
        () => {
          state.scrap += 10;
          if (mp.active) sendCoopAction({ scrapDelta: 10 });
          else saveGame();
          showToast('Charles kabur sementara! +10 Rongsokan!');
        }
      );
    }

    // Multiplayer network sync cadences
    if (mp.active) {
      mp.selfSyncTimer += dt;
      if (mp.selfSyncTimer >= 0.14) {
        mp.selfSyncTimer = 0;
        pushSelfPlayerState();
      }
      if (mp.isHost) {
        mp.hostSyncTimer += dt;
        if (mp.hostSyncTimer >= 0.18) {
          mp.hostSyncTimer = 0;
          pushHostWorld();
        }
      } else if (mp.pendingDamageBuffer > 0) {
        mp.damageFlushTimer += dt;
        if (mp.damageFlushTimer >= 0.18) {
          mp.damageFlushTimer = 0;
          const dmgToSend = mp.pendingDamageBuffer;
          mp.pendingDamageBuffer = 0;
          sendCoopAction({ damageIncrement: dmgToSend });
        }
      }
    }

    const mDist = pPos.distanceTo(monster.pos);
    sound.updateLoops(dt, Math.abs(train.speed), monster.alive ? mDist : 999, footSpeed);

    if (state.hitMarkerTimer > 0) {
      state.hitMarkerTimer -= dt;
      crosshairEl.classList.add('hit');
    } else {
      crosshairEl.classList.remove('hit');
    }
    if (state.vignetteTimer > 0) {
      state.vignetteTimer -= dt;
      vignetteEl.style.opacity = String(Math.min(1, state.vignetteTimer * 2.5));
    } else if (mDist < 22 && monster.alive) {
      vignetteEl.style.opacity = String((1 - mDist / 22) * 0.45);
    } else {
      vignetteEl.style.opacity = '0';
    }

    hudAccum += dt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      refreshHud();
      drawRadar();
    }
  }

  if (state.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * state.shake;
    camera.position.y += (Math.random() - 0.5) * state.shake;
    state.shake = Math.max(0, state.shake - dt * 1.8);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

if (window.AndroidBridge && window.AndroidBridge.onGameReady) {
  window.AndroidBridge.onGameReady();
}
