// Generator Tekstur Realistis & Ekspresi Wajah Karakter untuk Warkop 3D Indonesia
// Menggunakan CanvasTexture ringan yang di-cache agar tajam namun tetap ringan di HP Android.

import * as THREE from '../vendor/three.module.min.js';

const texCache = new Map();

function makeTex(key, w, h, drawFn, repeatX = 1, repeatY = 1) {
  if (texCache.has(key)) return texCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  texCache.set(key, tex);
  return tex;
}

export function getWoodTexture(base = '#7a4b2a', grain = '#5a3319', rx = 2, ry = 2) {
  return makeTex(`wood_${base}_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const plankH = 32;
    for (let y = 0; y < h; y += plankH) {
      ctx.fillStyle = 'rgba(255,235,205,0.08)';
      ctx.fillRect(0, y + 2, w, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = grain;
      for (let i = 0; i < 6; i++) {
        ctx.globalAlpha = 0.16 + (i % 3) * 0.08;
        ctx.fillRect(0, y + 6 + i * 4, w, 1.5);
      }
      ctx.globalAlpha = 1;
      // Sambungan papan kayu vertikal bergantian
      const jointX = ((y / plankH) % 2 === 0 ? 0.35 : 0.72) * w;
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fillRect(jointX, y, 2, plankH);
    }
  }, rx, ry);
}

export function getTileFloorTexture(c1 = '#e7dfd3', c2 = '#d7cbb8', rx = 6, ry = 6) {
  return makeTex(`tile_${c1}_${c2}_${rx}_${ry}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2;
    ctx.fillRect(0, 0, w / 2, h / 2);
    ctx.fillRect(w / 2, h / 2, w / 2, h / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(3, 3, w / 2 - 8, 4);
    ctx.fillRect(w / 2 + 3, h / 2 + 3, w / 2 - 8, 4);
    ctx.strokeStyle = 'rgba(70,50,35,0.26)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, w / 2, h / 2);
    ctx.strokeRect(w / 2, 0, w / 2, h / 2);
    ctx.strokeRect(0, h / 2, w / 2, h / 2);
    ctx.strokeRect(w / 2, h / 2, w / 2, h / 2);
  }, rx, ry);
}

export function getBrickTexture(brick = '#a34832', mortar = '#d6cfc7', rx = 3, ry = 2) {
  return makeTex(`brick_${brick}_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, w, h);
    const bh = 32;
    const bw = 64;
    for (let row = 0; row < h / bh; row++) {
      const offset = row % 2 === 0 ? 0 : bw / 2;
      for (let col = -1; col <= w / bw; col++) {
        ctx.fillStyle = brick;
        ctx.fillRect(col * bw + offset + 3, row * bh + 3, bw - 6, bh - 6);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(col * bw + offset + 3, row * bh + 3, bw - 6, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(col * bw + offset + 3, row * bh + bh - 8, bw - 6, 5);
      }
    }
  }, rx, ry);
}

export function getRoofTexture(base = '#9e4228', rx = 5, ry = 4) {
  return makeTex(`roof_v2_${base}_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const rowH = 32;
    const colW = 32;
    for (let y = 0; y < h; y += rowH) {
      // Gradasi bayangan susunan genteng
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, y + rowH - 5, w, 5);
      ctx.fillStyle = 'rgba(255,235,210,0.14)';
      ctx.fillRect(0, y + 2, w, 4);
      for (let x = 0; x < w; x += colW) {
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x + 4, y + 4, colW / 2 - 4, rowH - 9);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(x + colW - 3, y, 3, rowH);
      }
    }
  }, rx, ry);
}

export function getAsphaltTexture() {
  return makeTex('asphalt', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 450; i++) {
      const x = (i * 73) % w;
      const y = (i * 41) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.15)';
      ctx.fillRect(x, y, 2, 2);
    }
  }, 16, 2);
}

export function getGrassTexture() {
  return makeTex('grass', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#4a7736';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 360; i++) {
      const x = (i * 53) % w;
      const y = (i * 97) % h;
      ctx.fillStyle = i % 3 === 0 ? '#5c8c42' : '#3d662b';
      ctx.fillRect(x, y, 3, 4);
    }
  }, 18, 16);
}

export function getMenuBoardTexture() {
  return makeTex('menu_board_v2', 256, 192, (ctx, w, h) => {
    ctx.fillStyle = '#1b1815';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MENU WARKOP & KUOTA', w / 2, 28);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#f8ede3';
    ctx.textAlign = 'left';
    const lines = [
      '• Mie Ayam/Indomie .. 12-15rb',
      '• Bakso & Soto ...... 17-18rb',
      '• Kopi Hitam/Susu ... 6-12rb',
      '• Gorengan Hangat ... 2.5rb',
      '• Kuota 5GB / 20GB .. 18-45rb',
      '• WiFi & Kuota Pro .. 75rb',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 18, 58 + i * 21));
  });
}

export function getKuotaSignTexture() {
  return makeTex('kuota_sign', 256, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KONTER KUOTA', w / 2, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('5GB • 20GB • WIFI PRO', w / 2, 76);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '14px sans-serif';
    ctx.fillText('Pasang Sesuai Permintaan', w / 2, 104);
  });
}

export function getPosScreenTexture() {
  return makeTex('pos_screen', 256, 160, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(8, 8, w - 16, 26);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KASIR POS WARKOP 3D', 14, 26);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(14, 42, 136, 42);
    ctx.fillStyle = '#052e16';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Rp 45.000', 22, 70);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px sans-serif';
    ctx.fillText('1x Mie Ayam   15.000', 14, 104);
    ctx.fillText('1x Kopi Susu  12.000', 14, 121);
    ctx.fillText('1x Kuota 5GB  18.000', 14, 138);
    // Tombol kasir kanan
    const btnColors = ['#f59e0b', '#38bdf8', '#22c55e', '#ef4444'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = btnColors[i];
      ctx.fillRect(164, 42 + i * 28, 76, 22);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BAYAR', 202, 114);
    ctx.fillText('QRIS', 202, 86);
  });
}

export function getQrisStandTexture() {
  return makeTex('qris_stand', 128, 160, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QRIS BAYAR', w / 2, 20);
    ctx.fillStyle = '#0f172a';
    // Pola QR kode realistis
    const startX = 24;
    const startY = 38;
    const cell = 8;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const corner =
          (r < 3 && c < 3) || (r < 3 && c > 6) || (r > 6 && c < 3);
        if (corner || ((r * 7 + c * 13) % 3 === 0)) {
          ctx.fillRect(startX + c * cell, startY + r * cell, cell - 1, cell - 1);
        }
      }
    }
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('WARKOP 3D ID', w / 2, 142);
  });
}

// Ekspresi wajah 3D karakter: 'happy' | 'neutral' | 'waiting' | 'angry' | 'eating' | 'cooking' | 'sleepy'
export function getFaceTexture(skinHex = '#d8a373', expression = 'neutral', hairHex = '#1e1b18') {
  return makeTex(`face_${skinHex}_${expression}_${hairHex}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, w, h);

    // Poni rambut atas
    ctx.fillStyle = hairHex;
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(10, 20, 22, 8);
    ctx.fillRect(w - 32, 20, 22, 8);

    // Pipi merona saat senang/makan
    if (expression === 'happy' || expression === 'eating') {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.38)';
      ctx.beginPath();
      ctx.arc(28, 76, 11, 0, Math.PI * 2);
      ctx.arc(100, 76, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Alis
    ctx.strokeStyle = '#1f1610';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (expression === 'angry') {
      ctx.moveTo(24, 42);
      ctx.lineTo(48, 52);
      ctx.moveTo(104, 42);
      ctx.lineTo(80, 52);
    } else if (expression === 'waiting' || expression === 'cooking') {
      ctx.moveTo(24, 46);
      ctx.lineTo(48, 43);
      ctx.moveTo(80, 43);
      ctx.lineTo(104, 46);
    } else {
      ctx.moveTo(24, 44);
      ctx.lineTo(48, 44);
      ctx.moveTo(80, 44);
      ctx.lineTo(104, 44);
    }
    ctx.stroke();

    // Mata
    if (expression === 'happy' || expression === 'sleepy') {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (expression === 'happy') {
        ctx.arc(38, 63, 10, Math.PI, 0);
        ctx.moveTo(80, 63);
        ctx.arc(90, 63, 10, Math.PI, 0);
      } else {
        ctx.moveTo(28, 62);
        ctx.lineTo(48, 62);
        ctx.moveTo(80, 62);
        ctx.lineTo(100, 62);
      }
      ctx.stroke();
    } else {
      // Putih mata + pupil
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(38, 61, 10, 0, Math.PI * 2);
      ctx.arc(90, 61, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(38, 62, 5.5, 0, Math.PI * 2);
      ctx.arc(90, 62, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(40, 59, 2, 0, Math.PI * 2);
      ctx.arc(92, 59, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mulut berdasarkan ekspresi
    ctx.strokeStyle = '#3b1c14';
    ctx.fillStyle = '#991b1b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (expression === 'happy') {
      ctx.arc(64, 88, 16, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (expression === 'eating') {
      ctx.arc(64, 92, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (expression === 'angry') {
      ctx.arc(64, 102, 14, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else if (expression === 'waiting') {
      ctx.moveTo(52, 94);
      ctx.lineTo(76, 91);
      ctx.stroke();
    } else if (expression === 'cooking') {
      ctx.arc(64, 90, 12, 0, Math.PI);
      ctx.stroke();
    } else {
      ctx.moveTo(52, 92);
      ctx.lineTo(76, 92);
      ctx.stroke();
    }

    // Tetes keringat saat menunggu lama / memasak
    if (expression === 'waiting' || expression === 'cooking') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(110, 44, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
