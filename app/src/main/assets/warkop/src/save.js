// Sistem Penyimpanan Perangkat Permanen: Android Device File Storage + IndexedDB + LocalStorage
// Memastikan seluruh data tersimpan aman di perangkat dan tidak hilang saat aplikasi ditutup.

const DB_NAME = 'warkop_3d_indonesia_db';
const STORE_NAME = 'game_state';
const SAVE_KEY = 'primary_save_v2';
const LS_KEY = 'warkop_3d_indonesia_save_v2';

export class SaveManager {
  constructor() {
    this.db = null;
  }

  async init() {
    if (typeof indexedDB === 'undefined') return;
    try {
      this.db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch {
      this.db = null;
    }
  }

  async load() {
    // 1. Cek database file perangkat Android terlebih dahulu
    try {
      if (window.AndroidBridge?.loadFromDevice) {
        const rawDevice = window.AndroidBridge.loadFromDevice();
        if (rawDevice && rawDevice.trim().length > 2) {
          return JSON.parse(rawDevice);
        }
      }
    } catch {
      // lanjut ke IndexedDB / LocalStorage
    }

    // 2. IndexedDB
    if (this.db) {
      try {
        const data = await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(SAVE_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        if (data) return data;
      } catch {
        // fallback ke LocalStorage
      }
    }

    // 3. LocalStorage
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  saveSyncBackup(payload) {
    const stamped = {
      ...payload,
      savedAt: Date.now(),
      version: 2,
    };
    const json = JSON.stringify(stamped);
    try {
      localStorage.setItem(LS_KEY, json);
    } catch {
      // ignore
    }
    try {
      if (window.AndroidBridge?.saveToDevice) {
        window.AndroidBridge.saveToDevice(json);
      }
    } catch {
      // ignore
    }
    return stamped;
  }

  async save(payload) {
    const stamped = this.saveSyncBackup(payload);

    if (this.db) {
      try {
        await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.put(stamped, SAVE_KEY);
          req.onsuccess = () => resolve(true);
          req.onerror = () => reject(req.error);
        });
      } catch {
        // sudah tersimpan di file perangkat & LocalStorage
      }
    }
    return stamped.savedAt;
  }

  async clear() {
    try {
      localStorage.removeItem(LS_KEY);
    } catch {
      // ignore
    }
    try {
      if (window.AndroidBridge?.clearDeviceSave) {
        window.AndroidBridge.clearDeviceSave();
      }
    } catch {
      // ignore
    }
    if (this.db) {
      try {
        await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.delete(SAVE_KEY);
          req.onsuccess = () => resolve(true);
          req.onerror = () => reject(req.error);
        });
      } catch {
        // ignore
      }
    }
  }
}
