// Dunia 3D Warkop Indonesia: Lingkungan jalan raya, bangunan bertingkat, stasiun kerja, meja dinamis,
// kendaraan lalu-lalang, siklus waktu (Pagi/Siang/Sore/Malam), cuaca Hujan, serta optimasi LOD.

import * as THREE from '../vendor/three.module.min.js';
import {
  getAsphaltTexture,
  getBrickTexture,
  getGrassTexture,
  getKuotaSignTexture,
  getMenuBoardTexture,
  getPosScreenTexture,
  getQrisStandTexture,
  getRoofTexture,
  getTileFloorTexture,
  getWoodTexture,
} from './textures.js';

function createSignTexture(text, bgColor, textColor, borderColor = '#f6c469') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WarkopWorld {
  constructor(scene, upgradeManager, expansionManager = null) {
    this.scene = scene;
    this.upgradeManager = upgradeManager;
    this.expansionManager = expansionManager;
    this.quality = 'medium';

    // Grup utama
    this.envGroup = new THREE.Group();
    this.warkopGroup = new THREE.Group();
    this.tablesGroup = new THREE.Group();
    this.vehicleGroup = new THREE.Group();
    this.rainGroup = new THREE.Group();

    scene.add(this.envGroup);
    scene.add(this.warkopGroup);
    scene.add(this.tablesGroup);
    scene.add(this.vehicleGroup);
    scene.add(this.rainGroup);

    // Koleksi objek dinamis
    this.tables = [];
    this.stations = {};
    this.ceilingFans = [];
    this.streetLampBulbs = [];
    this.streetLampLights = [];
    this.warkopLights = [];
    this.neonSignMat = null;
    this.openSignMat = null;
    this.vehicles = [];
    this.lodObjects = [];
    this.envColliders = [];
    this.colliders = []; // { minX, maxX, minZ, maxZ, floor?: 0 | 1 | 'all' }
    this.roofFadeMeshes = [];
    this.floor2FadeMeshes = [];
    this.steamPuffs = [];
    this.stairInfo = null;
    this.frontZ = 4.6;
    this.frontWidth = 18.6;
    this.wallHeight = 3.45;
    this.isShopOpen = true;
    this.isRestTime = false;

    // Pool geometri & material statis untuk mengurangi alokasi GPU dan draw-state
    this._unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this._matPool = new Map();
    this._skyColor = new THREE.Color(0x7ec8f2);
    this._lastLightKey = '';

    // Pencahayaan hangat & fill light untuk grafis lebih tajam dan hidup
    this.hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x4b3a2e, 0.96);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 1.45);
    this.sunLight.position.set(18, 28, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xcbdfff, 0.42);
    this.fillLight.position.set(-16, 14, -14);
    scene.add(this.fillLight);

    // Waktu & Cuaca
    this.day = 1;
    this.timeOfDay = 7.0; // Jam 07:00 pagi
    this.weather = 'cerah'; // 'cerah' | 'hujan'
    this.weatherTimer = 55;
    this.rainPoints = null;
    this.rainPositions = null;

    this._buildEnvironment();
    this._buildRainSystem();
    this.rebuildWarkop();
    this._spawnVehicles();
  }

  setQuality(quality) {
    this.quality = quality;
    const shadowsEnabled = quality !== 'low';
    this.sunLight.castShadow = shadowsEnabled;
    if (quality === 'high') {
      this.sunLight.shadow.mapSize.set(1536, 1536);
    } else if (quality === 'medium') {
      this.sunLight.shadow.mapSize.set(1024, 1024);
    }
    this._lastLightKey = '';
    for (const l of this.streetLampLights) {
      l.visible = quality !== 'low' && l.intensity > 0.01;
    }
    for (const wl of this.warkopLights) {
      wl.visible = quality !== 'low';
    }
  }

  _getPooledStdMat(color, roughness, metalness, emissive, emissiveIntensity) {
    const key = `${color}|${roughness}|${metalness}|${emissive}|${emissiveIntensity}`;
    let mat = this._matPool.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity,
      });
      mat.userData.pooled = true;
      this._matPool.set(key, mat);
    }
    return mat;
  }

  _addBox(parent, w, h, d, color, x, y, z, options = {}) {
    const roughness = options.roughness ?? 0.78;
    const metalness = options.metalness ?? 0.08;
    const emissive = options.emissive ?? 0x000000;
    const emissiveIntensity = options.emissiveIntensity ?? 0;
    const usePool = !options.map && !options.transparent && !options.uniqueMat && (options.opacity ?? 1) >= 1;

    const mat = usePool
      ? this._getPooledStdMat(color, roughness, metalness, emissive, emissiveIntensity)
      : new THREE.MeshStandardMaterial({
          color: options.map ? 0xffffff : color,
          map: options.map ?? null,
          roughness,
          metalness,
          emissive,
          emissiveIntensity,
          transparent: options.transparent ?? false,
          opacity: options.opacity ?? 1,
        });

    const mesh = new THREE.Mesh(this._unitBoxGeo, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;
    if (options.rotY) mesh.rotation.y = options.rotY;
    if (options.rotX) mesh.rotation.x = options.rotX;
    if (options.rotZ) mesh.rotation.z = options.rotZ;
    if (options.static !== false) {
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
    }
    parent.add(mesh);
    return mesh;
  }

  _addCyl(parent, rt, rb, h, color, x, y, z, segs = 10, options = {}) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, segs);
    const mat = this._getPooledStdMat(
      color,
      options.roughness ?? 0.75,
      options.metalness ?? 0.1,
      options.emissive ?? 0x000000,
      options.emissiveIntensity ?? 0
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;
    if (options.rotX) mesh.rotation.x = options.rotX;
    if (options.rotY) mesh.rotation.y = options.rotY;
    if (options.rotZ) mesh.rotation.z = options.rotZ;
    if (options.static !== false) {
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
    }
    parent.add(mesh);
    return mesh;
  }

  _buildEnvironment() {
    // Tanah rumput & komplek luas bertekstur
    const groundGeo = new THREE.PlaneGeometry(140, 120);
    const groundMat = new THREE.MeshStandardMaterial({
      map: getGrassTexture(),
      roughness: 0.95,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.envGroup.add(ground);

    // Jalan Raya Aspal bertekstur (z = 9.7 .. 17.9) agar trotoar & teras toko jauh lebih lega
    this._addBox(this.envGroup, 140, 0.08, 8.2, 0x2d3036, 0, 0.0, 13.8, {
      castShadow: false,
      roughness: 0.92,
      map: getAsphaltTexture(),
    });

    // Garis marka jalan putus-putus
    for (let x = -60; x <= 60; x += 6) {
      this._addBox(this.envGroup, 2.8, 0.02, 0.18, 0xf3f4f6, x, 0.05, 13.8, {
        castShadow: false,
      });
    }

    // Zebra Cross di depan Warkop
    for (let z = 10.4; z <= 17.2; z += 1.1) {
      this._addBox(this.envGroup, 2.4, 0.02, 0.48, 0xf8fafc, 0, 0.05, z, { castShadow: false });
    }

    // Trotoar depan (z = 7.1 .. 9.6)
    this._addBox(this.envGroup, 140, 0.16, 2.5, 0x9ca3af, 0, 0.06, 8.35, {
      castShadow: false,
      roughness: 0.88,
    });
    // Kanstin merah-putih khas Indonesia
    for (let x = -46; x <= 46; x += 2) {
      const isRed = Math.abs(x) % 4 === 0;
      this._addBox(this.envGroup, 1.95, 0.18, 0.22, isRed ? 0xc8372d : 0xf1f5f9, x, 0.08, 9.58, {
        castShadow: false,
      });
    }

    // Trotoar seberang jalan (z = 18.0 .. 20.5)
    this._addBox(this.envGroup, 140, 0.16, 2.5, 0x9ca3af, 0, 0.06, 19.25, {
      castShadow: false,
    });

    // === RUMAH WARGA (kiri & seberang) ===
    this._buildIndonesianHouse(-26, -4, 0xfef3c7, 0xb45309);
    this._buildIndonesianHouse(-24, 25, 0xd1fae5, 0x9a3412, Math.PI);
    this._buildIndonesianHouse(24, 25, 0xe0f2fe, 0x991b1b, Math.PI);
    this.envColliders.push(
      { minX: -30.0, maxX: -22.0, minZ: -7.5, maxZ: 0.4, floor: 'all' },
      { minX: -28.0, maxX: -20.0, minZ: 20.6, maxZ: 28.5, floor: 'all' },
      { minX: 20.0, maxX: 28.0, minZ: 20.6, maxZ: 28.5, floor: 'all' }
    );

    // === MINIMARKET (seberang jalan) ===
    this._buildMinimarket(0, 25.5);
    this.envColliders.push({ minX: -5.4, maxX: 5.4, minZ: 21.8, maxZ: 29.2, floor: 'all' });

    // === BANGKU TAMAN DESA ===
    this._buildParkBench(-13.5, 21.8);
    this._buildParkBench(13.5, 21.8);

    // === LAMPU JALAN ===
    const lampPositions = [
      [-18, 9.15],
      [-6, 9.15],
      [7, 9.15],
      [19, 9.15],
      [-11, 18.2],
      [11, 18.2],
    ];
    for (const [lx, lz] of lampPositions) {
      this._buildStreetLamp(lx, lz);
    }

    // === PEPOHONAN TROPIS ===
    const treePositions = [
      [-18.5, 7.3],
      [17.5, 7.3],
      [-32, 7.4],
      [31, 7.4],
      [-17, -14],
      [17, -14],
      [-12, 21.5],
      [13, 21.5],
    ];
    for (const [tx, tz] of treePositions) {
      this._buildTree(tx, tz);
    }
  }

  _buildIndonesianHouse(x, z, wallColor, roofColor, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this._addBox(g, 7.2, 3.2, 6.0, wallColor, 0, 1.6, 0);
    // Atap genteng limasan sederhana
    const roofGeo = new THREE.ConeGeometry(5.6, 2.2, 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.85 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 4.3;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    // Pintu & jendela
    this._addBox(g, 1.2, 2.1, 0.14, 0x5c3a21, -1.2, 1.05, 3.04);
    this._addBox(g, 1.4, 1.1, 0.14, 0x38bdf8, 1.3, 1.7, 3.04);
    // Pagar depan
    this._addBox(g, 7.6, 0.8, 0.2, 0x475569, 0, 0.4, 4.2);
    this.envGroup.add(g);
    this.lodObjects.push({ group: g, maxDist: 45 });
  }

  _buildMinimarket(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI;
    this._addBox(g, 10.5, 4.2, 7.0, 0xf8fafc, 0, 2.1, 0);
    // Strip khas minimarket merah-biru-kuning
    this._addBox(g, 10.7, 0.4, 7.2, 0xdc2626, 0, 4.0, 0);
    this._addBox(g, 10.7, 0.35, 7.2, 0x2563eb, 0, 3.62, 0);
    this._addBox(g, 10.7, 0.25, 7.2, 0xfacc15, 0, 3.32, 0);
    // Pintu kaca
    this._addBox(g, 3.2, 2.4, 0.15, 0x7dd3fc, 0, 1.2, 3.55, { transparent: true, opacity: 0.78 });
    // Papan nama
    const signTex = createSignTexture('WARUNG MART 24J', '#1d4ed8', '#ffffff', '#facc15');
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x1e3a8a, emissiveIntensity: 0.3 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 0.2), signMat);
    sign.position.set(0, 4.9, 3.5);
    g.add(sign);
    this.envGroup.add(g);
    this.lodObjects.push({ group: g, maxDist: 52 });
  }

  _buildParkBench(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this._addBox(g, 1.9, 0.08, 0.56, 0x92400e, 0, 0.44, 0);
    this._addBox(g, 1.9, 0.42, 0.08, 0x78350f, 0, 0.72, 0.24);
    this._addBox(g, 0.1, 0.44, 0.5, 0x334155, -0.78, 0.22, 0);
    this._addBox(g, 0.1, 0.44, 0.5, 0x334155, 0.78, 0.22, 0);
    this.envGroup.add(g);
    this.envColliders.push({ minX: x - 1.0, maxX: x + 1.0, minZ: z - 0.35, maxZ: z + 0.35, floor: 0 });
  }

  _buildSideWarung(width, vip, roofTex) {
    const sideLvl = this.expansionManager?.getSideWarungLevel?.() ?? 0;
    const sx = width / 2 + (vip > 0 ? 8.8 : 6.6);
    const sz = -2.2;
    const g = new THREE.Group();
    g.position.set(sx, 0, sz);

    const wallColor = sideLvl === 0 ? 0xcbd5e1 : sideLvl >= 5 ? 0xfef3c7 : 0xbae6fd;
    const trimColor = sideLvl === 0 ? 0x64748b : sideLvl >= 3 ? 0x0f766e : 0x0369a1;
    const sideRoofTex = getRoofTexture(sideLvl === 0 ? '#64748b' : sideLvl >= 5 ? '#b45309' : '#0284c7', 3, 2);

    // Bangunan utama Warung Samping
    this._addBox(g, 5.4, 2.9, 4.8, wallColor, 0, 1.45, 0);
    this._addBox(g, 3.3, 0.14, 5.4, 0xffffff, -1.42, 3.4, 0, { rotZ: 0.42, map: sideRoofTex });
    this._addBox(g, 3.3, 0.14, 5.4, 0xffffff, 1.42, 3.4, 0, { rotZ: -0.42, map: sideRoofTex });
    this._addBox(g, 0.24, 0.22, 5.5, 0x0f172a, 0, 4.02, 0);

    // Etalase kaca / jendela depan warung samping
    if (sideLvl === 0) {
      // Masih tutup / dijual (rolling door tertutup)
      this._addBox(g, 3.2, 2.0, 0.1, 0x475569, 0, 1.0, 2.42);
    } else {
      // Aktif buka dengan etalase & kanopi depan
      this._addBox(g, 3.4, 1.15, 0.14, 0x7dd3fc, 0, 1.6, 2.42, { transparent: true, opacity: 0.5 });
      this._addBox(g, 3.4, 0.92, 0.65, trimColor, 0, 0.46, 2.58);
      this._addBox(g, 5.6, 0.12, 1.5, 0xffffff, 0, 2.65, 3.05, { rotX: 0.24, map: roofTex });
      // Meja luar tambahan di level 3+
      if (sideLvl >= 3) {
        this._addBox(g, 1.4, 0.08, 0.9, 0x92400e, 0, 0.72, 3.85);
        this._addBox(g, 0.45, 0.42, 0.45, 0xdc2626, -1.0, 0.21, 3.85);
        this._addBox(g, 0.45, 0.42, 0.45, 0xdc2626, 1.0, 0.21, 3.85);
      }
    }

    const signText = sideLvl === 0 ? 'DIJUAL • WARUNG SAMPING' : `WARUNG SAMPING Lv.${sideLvl}`;
    const signBg = sideLvl === 0 ? '#7f1d1d' : sideLvl >= 5 ? '#065f46' : '#0369a1';
    const signBorder = sideLvl === 0 ? '#fca5a5' : '#fde047';
    const signTex = createSignTexture(signText, signBg, '#ffffff', signBorder);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.88, 0.16),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: sideLvl >= 5 ? 0x10b981 : sideLvl > 0 ? 0x0284c7 : 0x000000,
        emissiveIntensity: sideLvl >= 5 ? 0.38 : sideLvl > 0 ? 0.16 : 0,
      })
    );
    sign.position.set(0, 3.45, 2.55);
    g.add(sign);

    this.warkopGroup.add(g);
    this.colliders.push({ minX: sx - 2.85, maxX: sx + 2.85, minZ: sz - 2.55, maxZ: sz + 2.75, floor: 'all' });
    this.stations.warung_samping = {
      id: 'warung_samping',
      label: sideLvl === 0 ? 'Beli Warung Samping' : `Upgrade Warung Samping Lv.${sideLvl}`,
      pos: new THREE.Vector3(sx, 0, sz + 2.95),
      workPos: new THREE.Vector3(sx, 0, sz + 3.8),
    };
  }

  setShopOpen(open) {
    this.isShopOpen = !!open;
    if (this.openSignMat) {
      const nextTex = this.isShopOpen
        ? createSignTexture('BUKA • OPEN', '#14532d', '#4ade80', '#22c55e')
        : createSignTexture('TUTUP • CLOSED', '#7f1d1d', '#fca5a5', '#ef4444');
      if (this.openSignMat.map) this.openSignMat.map.dispose();
      this.openSignMat.map = nextTex;
      this.openSignMat.emissive.setHex(this.isShopOpen ? 0x16a34a : 0xdc2626);
      this.openSignMat.emissiveIntensity = 0.38;
      this.openSignMat.needsUpdate = true;
    }
  }

  advanceToNextDay() {
    this.day += 1;
    this.timeOfDay = 6.5;
    this.isRestTime = false;
    this._lastLightKey = '';
  }

  _buildStreetLamp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this._addCyl(g, 0.09, 0.13, 4.6, 0x334155, 0, 2.3, 0, 8);
    this._addBox(g, 0.12, 0.1, 1.1, 0x334155, 0, 4.55, z < 10 ? 0.5 : -0.5);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.1,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.28), bulbMat);
    bulb.position.set(0, 4.46, z < 10 ? 0.95 : -0.95);
    g.add(bulb);
    this.streetLampBulbs.push(bulbMat);

    if (Math.abs(x) <= 8 && z < 12) {
      const light = new THREE.PointLight(0xffd27d, 0, 15, 1.8);
      light.position.set(x, 4.2, z + 0.95);
      light.visible = false;
      this.envGroup.add(light);
      this.streetLampLights.push(light);
    }
    this.envGroup.add(g);
  }

  _buildTree(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this._addCyl(g, 0.22, 0.34, 2.6, 0x6b4226, 0, 1.3, 0, 7);
    const leafMat = this._getPooledStdMat(0x2f7d32, 0.85, 0.05, 0x000000, 0);
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), leafMat);
    c1.position.set(0, 3.2, 0);
    c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), leafMat);
    c2.position.set(0.8, 2.7, 0.5);
    g.add(c2);
    this.envGroup.add(g);
    this.lodObjects.push({ group: g, maxDist: 48 });
  }

  _buildRainSystem() {
    const count = 260;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 38;
      pos[i * 3 + 1] = Math.random() * 14 + 0.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 34 + 3;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbfe6ff,
      size: 0.14,
      transparent: true,
      opacity: 0.65,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPositions = pos;
    this.rainGroup.add(this.rainPoints);
    this.rainGroup.visible = false;
  }

  _spawnVehicles() {
    const templates = [
      { type: 'motor', color: 0xdc2626, speed: 6.5, laneZ: 11.6, dir: -1 },
      { type: 'motor', color: 0x0284c7, speed: 7.2, laneZ: 15.4, dir: 1 },
      { type: 'motor', color: 0x16a34a, speed: 6.2, laneZ: 11.6, dir: -1 }, // Ojol vibe!
      { type: 'car', color: 0xf59e0b, speed: 5.2, laneZ: 15.4, dir: 1 },
      { type: 'car', color: 0xe2e8f0, speed: 5.6, laneZ: 11.6, dir: -1 },
    ];

    templates.forEach((tpl, idx) => {
      const g = new THREE.Group();
      if (tpl.type === 'motor') {
        this._addBox(g, 1.35, 0.55, 0.46, tpl.color, 0, 0.46, 0);
        this._addCyl(g, 0.25, 0.25, 0.14, 0x111827, -0.45, 0.25, 0, 8, { rotX: Math.PI / 2 });
        this._addCyl(g, 0.25, 0.25, 0.14, 0x111827, 0.45, 0.25, 0, 8, { rotX: Math.PI / 2 });
        // Pengendara + helm
        this._addBox(g, 0.42, 0.65, 0.36, 0x1e293b, -0.05, 1.0, 0);
        this._addBox(g, 0.3, 0.3, 0.3, tpl.color === 0x16a34a ? 0x22c55e : 0xf8fafc, -0.05, 1.48, 0);
      } else {
        this._addBox(g, 3.3, 0.85, 1.65, tpl.color, 0, 0.62, 0);
        this._addBox(g, 1.9, 0.68, 1.45, 0x334155, -0.1, 1.32, 0);
        this._addCyl(g, 0.3, 0.3, 0.2, 0x0f172a, -1.0, 0.3, 0.82, 8, { rotX: Math.PI / 2 });
        this._addCyl(g, 0.3, 0.3, 0.2, 0x0f172a, 1.0, 0.3, 0.82, 8, { rotX: Math.PI / 2 });
        this._addCyl(g, 0.3, 0.3, 0.2, 0x0f172a, -1.0, 0.3, -0.82, 8, { rotX: Math.PI / 2 });
        this._addCyl(g, 0.3, 0.3, 0.2, 0x0f172a, 1.0, 0.3, -0.82, 8, { rotX: Math.PI / 2 });
      }
      const startX = -32 + idx * 16;
      g.position.set(startX, 0, tpl.laneZ);
      g.rotation.y = tpl.dir === 1 ? 0 : Math.PI;
      this.vehicleGroup.add(g);
      this.vehicles.push({ group: g, speed: tpl.speed, dir: tpl.dir, type: tpl.type });
    });
  }

  _clearGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry && obj.geometry !== this._unitBoxGeo) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.pooled) {
            m.dispose();
          }
        }
      }
    });
    while (group.children.length > 0) {
      group.remove(group.children.pop());
    }
  }

  rebuildWarkop() {
    this._clearGroup(this.warkopGroup);
    this._clearGroup(this.tablesGroup);
    this.tables = [];
    this.stations = {};
    this.ceilingFans = [];
    this.warkopLights = [];
    this.colliders = [...this.envColliders];
    this.roofFadeMeshes = [];
    this.floor2FadeMeshes = [];
    this.steamPuffs = [];
    this.stairInfo = null;
    this.openSignMat = null;

    const tier = this.upgradeManager.getLevel('building_tier');
    const exp = this.upgradeManager.getLevel('area_expansion');
    const floor2 = this.upgradeManager.getLevel('second_floor');
    const decor = this.upgradeManager.getLevel('interior_decor');
    const neon = this.upgradeManager.getLevel('neon_sign');
    const parking = this.upgradeManager.getLevel('parking_area');
    const toilet = this.upgradeManager.getLevel('toilet_facility');
    const vip = this.upgradeManager.getLevel('vip_room');

    // Bangunan lebih luas & lapang sejak awal agar tidak sempit/padat
    const width = 18.6 + exp * 2.4;
    const backZ = -10.4;
    const frontZ = 4.6 + exp * 1.2;
    const depth = frontZ - backZ;
    const centerZ = (frontZ + backZ) / 2;
    this.frontZ = frontZ;
    this.frontWidth = width;

    // Lantai Warkop bertekstur realistis
    const floorTex =
      tier === 1
        ? getWoodTexture('#7c5a40', '#583d29', 5, 5)
        : tier === 2
          ? getTileFloorTexture('#e8dfd3', '#d4c6b2', 7, 6)
          : getTileFloorTexture('#4b3a30', '#3a2c24', 7, 6);
    this._addBox(this.warkopGroup, width, 0.16, depth, 0xffffff, 0, 0.08, centerZ, {
      castShadow: false,
      roughness: tier === 3 ? 0.5 : 0.85,
      map: floorTex,
    });

    // Dinding belakang & samping bertekstur sesuai tier (tanpa celah / bolong)
    const wallTex =
      tier === 1
        ? getWoodTexture('#8a562f', '#5e371a', 4, 2)
        : tier === 2
          ? getBrickTexture('#b2523a', '#dfd6cc', 5, 2)
          : getWoodTexture('#3b2c25', '#231914', 5, 2);
    const wallHeight = tier === 1 ? 3.35 : 3.6;
    this.wallHeight = wallHeight;
    const pillarColor = tier === 1 ? 0x5c3a21 : tier === 2 ? 0x451a03 : 0x1c1917;
    const trimColor = tier === 1 ? 0x78350f : tier === 2 ? 0xe7e5e4 : 0x44403c;
    const leftX = -width / 2 + 0.14;
    const rightX = width / 2 - 0.14;

    // 1. Dinding belakang penuh
    this._addBox(this.warkopGroup, width, wallHeight, 0.3, 0xffffff, 0, wallHeight / 2, backZ, {
      map: wallTex,
    });
    this.colliders.push({ minX: -width / 2, maxX: width / 2, minZ: backZ - 0.25, maxZ: backZ + 0.25, floor: 'all' });

    // Papan Menu Warkop di dinding belakang
    const menuMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.85, 0.08),
      new THREE.MeshStandardMaterial({ map: getMenuBoardTexture(), roughness: 0.6 })
    );
    menuMesh.position.set(2.4, 2.3, backZ + 0.19);
    this.warkopGroup.add(menuMesh);

    // 2. Dinding kiri penuh dengan jendela berkusen rapi
    this._buildWindowedSideWall(leftX, backZ, frontZ, wallHeight, wallTex, pillarColor, trimColor, false);
    this.colliders.push({
      minX: leftX - 0.28,
      maxX: leftX + 0.28,
      minZ: backZ - 0.2,
      maxZ: frontZ + 0.2,
      floor: 'all',
    });

    // 3. Dinding kanan penuh (berubah jadi pintu penghubung jika VIP Room dibangun)
    if (vip === 0) {
      this._buildWindowedSideWall(rightX, backZ, frontZ, wallHeight, wallTex, pillarColor, trimColor, false);
      this.colliders.push({
        minX: rightX - 0.28,
        maxX: rightX + 0.28,
        minZ: backZ - 0.2,
        maxZ: frontZ + 0.2,
        floor: 'all',
      });
    } else {
      // Dinding kanan terbagi: segmen depan & belakang tertutup, tengah jadi lorong VIP lebar 3.2m
      const doorMinZ = -4.2;
      const doorMaxZ = -0.8;
      const backSegD = doorMinZ - backZ;
      if (backSegD > 0.2) {
        this._addBox(this.warkopGroup, 0.28, wallHeight, backSegD, 0xffffff, rightX, wallHeight / 2, backZ + backSegD / 2, {
          map: wallTex,
        });
        this.colliders.push({ minX: rightX - 0.28, maxX: rightX + 0.28, minZ: backZ, maxZ: doorMinZ, floor: 0 });
      }
      const frontSegD = frontZ - doorMaxZ;
      if (frontSegD > 0.2) {
        this._addBox(this.warkopGroup, 0.28, wallHeight, frontSegD, 0xffffff, rightX, wallHeight / 2, doorMaxZ + frontSegD / 2, {
          map: wallTex,
        });
        this.colliders.push({ minX: rightX - 0.28, maxX: rightX + 0.28, minZ: doorMaxZ, maxZ: frontZ, floor: 0 });
      }
      // Balok atas pintu VIP + kusen
      this._addBox(this.warkopGroup, 0.3, wallHeight - 2.4, doorMaxZ - doorMinZ, 0xffffff, rightX, 2.4 + (wallHeight - 2.4) / 2, (doorMinZ + doorMaxZ) / 2, {
        map: wallTex,
      });
      this._addBox(this.warkopGroup, 0.32, 2.4, 0.14, pillarColor, rightX, 1.2, doorMinZ);
      this._addBox(this.warkopGroup, 0.32, 2.4, 0.14, pillarColor, rightX, 1.2, doorMaxZ);
    }

    // 4. Fasad depan: Pintu masuk lebar terbuka rapi (-2.6..2.6)
    const doorHalf = 2.6;
    const wingW = width / 2 - doorHalf;
    if (wingW > 0.3) {
      const leftWingX = -width / 2 + wingW / 2;
      const rightWingX = width / 2 - wingW / 2;
      for (const wx of [leftWingX, rightWingX]) {
        // Dinding bawah sayap depan
        this._addBox(this.warkopGroup, wingW, 1.08, 0.26, 0xffffff, wx, 0.54, frontZ, { map: wallTex });
        // Kusen & jendela kaca depan
        this._addBox(this.warkopGroup, wingW, 0.08, 0.3, trimColor, wx, 1.1, frontZ);
        this._addBox(this.warkopGroup, wingW - 0.2, 1.35, 0.08, 0xbae6fd, wx, 1.82, frontZ, {
          transparent: true,
          opacity: 0.34,
        });
        // Balok dinding atas sayap depan
        this._addBox(this.warkopGroup, wingW, wallHeight - 2.5, 0.28, 0xffffff, wx, 2.5 + (wallHeight - 2.5) / 2, frontZ, {
          map: wallTex,
        });
      }
      this.colliders.push({ minX: -width / 2, maxX: -doorHalf, minZ: frontZ - 0.25, maxZ: frontZ + 0.25, floor: 0 });
      this.colliders.push({ minX: doorHalf, maxX: width / 2, minZ: frontZ - 0.25, maxZ: frontZ + 0.25, floor: 0 });
    }
    // Balok atas pintu masuk depan
    this._addBox(this.warkopGroup, doorHalf * 2, wallHeight - 2.5, 0.28, 0xffffff, 0, 2.5 + (wallHeight - 2.5) / 2, frontZ, {
      map: wallTex,
    });

    // Tiang-tiang sudut & pintu masuk kokoh
    const pillarXs = [leftX, -doorHalf, doorHalf, rightX];
    for (const px of pillarXs) {
      this._addBox(this.warkopGroup, 0.32, wallHeight, 0.32, pillarColor, px, wallHeight / 2, frontZ);
    }
    this._addBox(this.warkopGroup, 0.34, wallHeight, 0.34, pillarColor, leftX, wallHeight / 2, backZ);
    this._addBox(this.warkopGroup, 0.34, wallHeight, 0.34, pillarColor, rightX, wallHeight / 2, backZ);

    // Atap genteng pelana / limasan realistis dengan bubungan & kanopi teras depan
    const roofTex =
      tier === 1
        ? getRoofTexture('#9e4228', 6, 4)
        : tier === 2
          ? getRoofTexture('#8c351e', 6, 4)
          : getRoofTexture('#3f3b39', 6, 4);
    const ridgeColor = tier === 1 ? 0x5c2516 : tier === 2 ? 0x451a03 : 0x18181b;

    if (floor2 === 0) {
      this._buildPitchedRoof(width, depth, wallHeight, centerZ, roofTex, ridgeColor, trimColor, true);
    }
    // Kanopi teras depan di atas pintu masuk
    this._addBox(this.warkopGroup, width + 0.4, 0.12, 1.55, 0xffffff, 0, wallHeight - 0.12, frontZ + 0.72, {
      rotX: 0.24,
      map: roofTex,
      roughness: 0.75,
    });
    this._addBox(this.warkopGroup, 0.14, 0.85, 0.14, pillarColor, -doorHalf - 0.2, wallHeight - 0.52, frontZ + 1.1, {
      rotX: -0.5,
    });
    this._addBox(this.warkopGroup, 0.14, 0.85, 0.14, pillarColor, doorHalf + 0.2, wallHeight - 0.52, frontZ + 1.1, {
      rotX: -0.5,
    });

    // Lampu gantung interior hangat
    const bulbPositions = [
      [-3.5, -3.5],
      [3.2, -1.8],
      [0, 0.5],
    ];
    for (const [bx, bz] of bulbPositions) {
      this._addCyl(this.warkopGroup, 0.03, 0.03, 0.6, 0x1e293b, bx, wallHeight - 0.25, bz, 6);
      this._addBox(this.warkopGroup, 0.35, 0.22, 0.35, 0xfbbf24, bx, wallHeight - 0.6, bz, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
      });
      if (this.quality !== 'low') {
        const pl = new THREE.PointLight(0xffcf87, 0.9, 12, 1.7);
        pl.position.set(bx, wallHeight - 0.7, bz);
        this.warkopGroup.add(pl);
        this.warkopLights.push(pl);
      }
    }

    // Papan Nama Warkop (+ Neon upgrade) di atas kanopi depan
    const signBg = neon > 0 ? '#1e1b4b' : tier === 1 ? '#5c3a21' : '#78350f';
    const signTxt = tier === 1 ? 'WARUNG KOPI' : tier === 2 ? 'WARKOP NUSANTARA' : 'WARKOP MODERN 3D';
    const signTex = createSignTexture(signTxt, signBg, '#fde047', neon > 0 ? '#f43f5e' : '#f59e0b');
    this.neonSignMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: neon > 0 ? 0xf59e0b : 0x422006,
      emissiveIntensity: neon > 0 ? 0.68 + neon * 0.32 : 0.14,
    });
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.12, 0.22), this.neonSignMat);
    signMesh.position.set(0, wallHeight + 0.78, frontZ + 0.25);
    this.warkopGroup.add(signMesh);

    // Papan Interaktif BUKA / TUTUP tepat di depan pintu warung
    const openSignPos = new THREE.Vector3(-3.3, 0, frontZ + 0.85);
    this._addBox(this.warkopGroup, 0.12, 1.55, 0.12, 0x334155, openSignPos.x - 0.65, 0.78, openSignPos.z);
    this._addBox(this.warkopGroup, 0.12, 1.55, 0.12, 0x334155, openSignPos.x + 0.65, 0.78, openSignPos.z);
    const openTex = this.isShopOpen
      ? createSignTexture('BUKA • OPEN', '#14532d', '#4ade80', '#22c55e')
      : createSignTexture('TUTUP • CLOSED', '#7f1d1d', '#fca5a5', '#ef4444');
    this.openSignMat = new THREE.MeshStandardMaterial({
      map: openTex,
      emissive: this.isShopOpen ? 0x16a34a : 0xdc2626,
      emissiveIntensity: 0.38,
    });
    const openBoard = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 0.1), this.openSignMat);
    openBoard.position.set(openSignPos.x, 1.38, openSignPos.z);
    this.warkopGroup.add(openBoard);
    this.colliders.push({ minX: openSignPos.x - 0.82, maxX: openSignPos.x + 0.82, minZ: openSignPos.z - 0.22, maxZ: openSignPos.z + 0.22, floor: 0 });
    this.stations.papan_buka = {
      id: 'papan_buka',
      label: 'Papan Buka / Tutup',
      pos: openSignPos,
      workPos: new THREE.Vector3(openSignPos.x, 0, openSignPos.z + 0.85),
    };

    // === WARUNG SAMPING (DAPAT DIBELI & DI-UPGRADE) ===
    this._buildSideWarung(width, vip, roofTex);

    // === STASIUN KERJA WARKOP ===
    this._buildStations(tier);

    // === DEKORASI INTERIOR ===
    if (decor > 0) {
      this._buildPotPlant(-width / 2 + 1.0, frontZ - 0.55);
      this._buildPotPlant(width / 2 - 1.0, frontZ - 0.55);
      const fanGroup = new THREE.Group();
      fanGroup.position.set(0, wallHeight - 0.35, -1.2);
      this._addCyl(fanGroup, 0.14, 0.14, 0.22, 0x1e293b, 0, 0, 0, 8);
      this._addBox(fanGroup, 1.9, 0.04, 0.18, 0x78350f, 0, -0.05, 0);
      this._addBox(fanGroup, 0.18, 0.04, 1.9, 0x78350f, 0, -0.05, 0);
      this.warkopGroup.add(fanGroup);
      this.ceilingFans.push(fanGroup);
      if (decor >= 2) {
        this._addBox(this.warkopGroup, 1.8, 1.1, 0.08, 0x92400e, -1.5, 2.1, backZ + 0.18);
        this._addBox(this.warkopGroup, 1.8, 1.1, 0.08, 0x065f46, 1.6, 2.1, backZ + 0.18);
      }
    }

    // === AREA PARKIR ===
    if (parking > 0) {
      const px = -width / 2 - 3.6;
      this._addBox(this.warkopGroup, 5.8, 0.08, 8.0, 0x334155, px, 0.04, 0.2, { castShadow: false });
      for (let pz = -2.2; pz <= 2.4; pz += 2.2) {
        this._addBox(this.warkopGroup, 4.4, 0.02, 0.1, 0xf8fafc, px, 0.09, pz, { castShadow: false });
      }
      const bikeCount = parking >= 2 ? 3 : 2;
      for (let i = 0; i < bikeCount; i++) {
        const bz = -1.3 + i * 2.0;
        this._addBox(this.warkopGroup, 1.25, 0.5, 0.42, i % 2 === 0 ? 0xef4444 : 0x0ea5e9, px, 0.42, bz);
        this._addCyl(this.warkopGroup, 0.22, 0.22, 0.12, 0x0f172a, px - 0.4, 0.22, bz, 8, {
          rotX: Math.PI / 2,
        });
        this._addCyl(this.warkopGroup, 0.22, 0.22, 0.12, 0x0f172a, px + 0.4, 0.22, bz, 8, {
          rotX: Math.PI / 2,
        });
      }
    }

    // === TOILET ===
    if (toilet > 0) {
      this._addBox(this.warkopGroup, 3.2, 2.7, 2.6, 0xe2e8f0, -5.2, 1.35, backZ - 1.35);
      this._addBox(this.warkopGroup, 3.5, 0.18, 2.9, 0x475569, -5.2, 2.75, backZ - 1.35);
      this._addBox(this.warkopGroup, 0.9, 2.0, 0.12, 0x0284c7, -5.2, 1.0, backZ - 0.05);
    }

    // === RUANGAN VIP ===
    if (vip > 0) {
      const vx = width / 2 + 2.4;
      this._addBox(this.warkopGroup, 4.8, 0.16, 7.6, 0x1e293b, vx, 0.08, -2.2, { castShadow: false });
      this._addBox(this.warkopGroup, 4.8, wallHeight, 0.24, 0x334155, vx, wallHeight / 2, -6.0);
      this._addBox(this.warkopGroup, 4.8, wallHeight, 0.24, 0x334155, vx, wallHeight / 2, 1.6);
      this._addBox(this.warkopGroup, 0.24, wallHeight, 7.8, 0x334155, vx + 2.35, wallHeight / 2, -2.2);
      // Atap pelana ruangan VIP
      const vipRoofMat = new THREE.MeshStandardMaterial({
        map: roofTex,
        roughness: 0.72,
        transparent: true,
        opacity: 1,
      });
      const vipSlopeL = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 8.2), vipRoofMat);
      vipSlopeL.position.set(vx - 1.25, wallHeight + 0.55, -2.2);
      vipSlopeL.rotation.z = 0.42;
      vipSlopeL.castShadow = true;
      const vipSlopeR = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 8.2), vipRoofMat);
      vipSlopeR.position.set(vx + 1.25, wallHeight + 0.55, -2.2);
      vipSlopeR.rotation.z = -0.42;
      vipSlopeR.castShadow = true;
      this.warkopGroup.add(vipSlopeL, vipSlopeR);
      this.roofFadeMeshes.push(vipRoofMat);
      this._addBox(this.warkopGroup, 0.22, 0.22, 8.3, ridgeColor, vx, wallHeight + 1.12, -2.2);

      this._addBox(this.warkopGroup, 1.5, 0.42, 0.35, 0xf8fafc, vx, wallHeight - 0.55, -5.75);
      this.colliders.push({ minX: vx + 2.1, maxX: vx + 2.6, minZ: -6.1, maxZ: 1.7 });
      this.colliders.push({ minX: vx - 2.4, maxX: vx + 2.4, minZ: -6.2, maxZ: -5.8 });
      this.colliders.push({ minX: vx - 2.4, maxX: vx + 2.4, minZ: 1.4, maxZ: 1.8 });
    }

    // === LANTAI 2 & TANGGA NAIK (HANYA DIBANGUN JIKA SUDAH UPGRADE second_floor) ===
    const y2 = wallHeight + 0.22;
    if (floor2 > 0) {
      const h2 = 3.15;
      const stairX = width / 2 - 1.35;
      const stairW = 1.9;
      const stairMinX = stairX - stairW / 2;
      const stairMaxX = stairX + stairW / 2;
      const stairBottomZ = 1.8;
      const stairTopZ = -5.6;

      this.stairInfo = {
        centerX: stairX,
        minX: stairMinX,
        maxX: stairMaxX,
        bottomZ: stairBottomZ,
        topZ: stairTopZ,
        topY: y2,
        floor2Bounds: {
          minX: -width / 2 + 0.45,
          maxX: width / 2 - 0.45,
          minZ: backZ + 0.45,
          maxZ: frontZ - 0.45,
        },
      };

      // Dek lantai 2 berlubang rapi di area tangga (berubah transparan saat pemain ada di lantai 1 mode 3P)
      const floor2Mat = new THREE.MeshStandardMaterial({
        map: getWoodTexture('#8a522a', '#5f3416', 5, 4),
        roughness: 0.78,
        transparent: true,
        opacity: 1.0,
      });
      const cutoutLeftX = stairMinX - 0.12;
      const leftDeckW = cutoutLeftX - (-width / 2);
      if (leftDeckW > 0.2) {
        const leftDeck = new THREE.Mesh(new THREE.BoxGeometry(leftDeckW, 0.2, depth), floor2Mat);
        leftDeck.position.set(-width / 2 + leftDeckW / 2, y2 - 0.1, centerZ);
        leftDeck.receiveShadow = true;
        this.warkopGroup.add(leftDeck);
      }
      const rightDeckW = width / 2 - cutoutLeftX;
      const backLandingD = stairTopZ - backZ;
      if (rightDeckW > 0.2 && backLandingD > 0.2) {
        const backLanding = new THREE.Mesh(new THREE.BoxGeometry(rightDeckW, 0.2, backLandingD), floor2Mat);
        backLanding.position.set(cutoutLeftX + rightDeckW / 2, y2 - 0.1, backZ + backLandingD / 2);
        backLanding.receiveShadow = true;
        this.warkopGroup.add(backLanding);
      }
      const frontLandingD = frontZ - (stairBottomZ + 0.35);
      if (rightDeckW > 0.2 && frontLandingD > 0.2) {
        const frontLanding = new THREE.Mesh(new THREE.BoxGeometry(rightDeckW, 0.2, frontLandingD), floor2Mat);
        frontLanding.position.set(
          cutoutLeftX + rightDeckW / 2,
          y2 - 0.1,
          stairBottomZ + 0.35 + frontLandingD / 2
        );
        frontLanding.receiveShadow = true;
        this.warkopGroup.add(frontLanding);
      }
      this.floor2FadeMeshes.push(floor2Mat);

      // Dinding belakang & samping lantai 2
      this._addBox(this.warkopGroup, width, h2, 0.26, 0xffffff, 0, y2 + h2 / 2, backZ, { map: wallTex });
      this._buildWindowedSideWall(leftX, backZ, frontZ, h2, wallTex, pillarColor, trimColor, true, y2);
      this._buildWindowedSideWall(rightX, backZ, frontZ, h2, wallTex, pillarColor, trimColor, true, y2);
      // Railing balkon depan lantai 2 + railing pengaman lubang tangga
      this._addBox(this.warkopGroup, width, 0.98, 0.12, 0x1e293b, 0, y2 + 0.52, frontZ, {
        transparent: true,
        opacity: 0.72,
      });
      this._addBox(this.warkopGroup, 0.1, 0.95, stairBottomZ + 0.35 - stairTopZ, 0x78350f, cutoutLeftX, y2 + 0.48, (stairTopZ + stairBottomZ + 0.35) / 2);
      this._addBox(this.warkopGroup, rightDeckW, 0.95, 0.1, 0x78350f, cutoutLeftX + rightDeckW / 2, y2 + 0.48, stairBottomZ + 0.35);
      this._addBox(this.warkopGroup, 0.28, h2, 0.28, pillarColor, leftX, y2 + h2 / 2, frontZ);
      this._addBox(this.warkopGroup, 0.28, h2, 0.28, pillarColor, rightX, y2 + h2 / 2, frontZ);

      // Tangga kayu lebar 14 anak tangga yang bisa dinaiki langsung
      const stepCount = 14;
      const stepRun = (stairBottomZ - stairTopZ) / stepCount;
      for (let s = 0; s < stepCount; s++) {
        const sz = stairBottomZ - (s + 0.5) * stepRun;
        const sy = ((s + 0.5) / stepCount) * y2;
        this._addBox(this.warkopGroup, stairW, 0.22, stepRun + 0.06, 0x92400e, stairX, sy, sz);
      }
      // Pegangan tangga kiri & kanan + papan penunjuk "LANTAI 2"
      const stairLen = Math.hypot(stairBottomZ - stairTopZ, y2);
      const stairPitch = Math.atan2(y2, stairBottomZ - stairTopZ);
      this._addBox(this.warkopGroup, 0.08, 0.1, stairLen, 0x334155, stairMinX + 0.06, y2 / 2 + 0.85, (stairBottomZ + stairTopZ) / 2, {
        rotX: -stairPitch,
      });
      this._addBox(this.warkopGroup, 0.08, 0.1, stairLen, 0x334155, stairMaxX - 0.06, y2 / 2 + 0.85, (stairBottomZ + stairTopZ) / 2, {
        rotX: -stairPitch,
      });
      const stairSignTex = createSignTexture('NAIK LANTAI 2', '#0f172a', '#fde047', '#f59e0b');
      const stairSign = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.45, 0.08),
        new THREE.MeshStandardMaterial({ map: stairSignTex })
      );
      stairSign.position.set(stairX, 2.55, stairBottomZ - 0.3);
      this.warkopGroup.add(stairSign);

      // Collider lantai 1 di kolong tangga & collider pengaman lubang tangga di lantai 2
      this.colliders.push({
        minX: stairMinX - 0.1,
        maxX: stairMaxX + 0.1,
        minZ: stairTopZ,
        maxZ: stairBottomZ - 3.0,
        floor: 0,
        allowOnStair: true,
      });
      this.colliders.push({
        minX: cutoutLeftX - 0.15,
        maxX: cutoutLeftX + 0.15,
        minZ: stairTopZ,
        maxZ: stairBottomZ + 0.45,
        floor: 1,
        allowOnStair: true,
      });
      this.colliders.push({
        minX: cutoutLeftX - 0.1,
        maxX: width / 2,
        minZ: stairBottomZ + 0.2,
        maxZ: stairBottomZ + 0.5,
        floor: 1,
        allowOnStair: true,
      });

      // Atap pelana lantai 2
      this._buildPitchedRoof(width, depth, y2 + h2, centerZ, roofTex, ridgeColor, trimColor, true);
    }

    // === BANGUN MEJA & KURSI DINAMIS ===
    this._buildTables(width, vip, floor2, y2);
  }

  _buildPitchedRoof(width, depth, baseY, centerZ, roofTex, ridgeColor, trimColor, registerFade = true) {
    const overhangW = width + 1.3;
    const overhangD = depth + 1.3;
    const ridgeH = 1.65;
    const halfW = overhangW / 2;
    const slopeLen = Math.hypot(halfW, ridgeH);
    const slopeAngle = Math.atan2(ridgeH, halfW);

    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofTex,
      roughness: 0.72,
      metalness: 0.08,
      transparent: true,
      opacity: 1.0,
    });

    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, overhangD), roofMat);
    leftSlope.position.set(-halfW / 2, baseY + ridgeH / 2, centerZ);
    leftSlope.rotation.z = slopeAngle;
    leftSlope.castShadow = true;
    leftSlope.receiveShadow = true;

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, overhangD), roofMat);
    rightSlope.position.set(halfW / 2, baseY + ridgeH / 2, centerZ);
    rightSlope.rotation.z = -slopeAngle;
    rightSlope.castShadow = true;
    rightSlope.receiveShadow = true;

    // Segitiga penutup atap depan & belakang (gable)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-width / 2, 0);
    gableShape.lineTo(width / 2, 0);
    gableShape.lineTo(0, ridgeH - 0.1);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false });
    const gableMat = new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.85,
      transparent: true,
      opacity: 1.0,
    });

    const frontGable = new THREE.Mesh(gableGeo, gableMat);
    frontGable.position.set(0, baseY, centerZ + depth / 2 - 0.14);
    const backGable = new THREE.Mesh(gableGeo, gableMat);
    backGable.position.set(0, baseY, centerZ - depth / 2 - 0.08);

    this.warkopGroup.add(leftSlope, rightSlope, frontGable, backGable);
    if (registerFade) {
      this.roofFadeMeshes.push(roofMat, gableMat);
    }

    // Bubungan atap tengah & lisplank sisi (selalu terlihat solid sebagai bingkai atap)
    this._addBox(this.warkopGroup, 0.34, 0.28, overhangD + 0.15, ridgeColor, 0, baseY + ridgeH + 0.04, centerZ);
    this._addBox(this.warkopGroup, 0.14, 0.24, overhangD, trimColor, -halfW, baseY - 0.02, centerZ);
    this._addBox(this.warkopGroup, 0.14, 0.24, overhangD, trimColor, halfW, baseY - 0.02, centerZ);
  }

  _buildWindowedSideWall(x, backZ, frontZ, wallHeight, wallTex, pillarColor, trimColor, isUpper = false, baseY = 0) {
    const span = frontZ - backZ;
    const midZ = (frontZ + backZ) / 2;
    const sillY = 1.15;
    const headY = 2.45;
    // Dinding bawah penuh
    this._addBox(this.warkopGroup, 0.28, sillY, span, 0xffffff, x, baseY + sillY / 2, midZ, { map: wallTex });
    // Dinding atas penuh
    const topH = Math.max(0.4, wallHeight - headY);
    this._addBox(this.warkopGroup, 0.28, topH, span, 0xffffff, x, baseY + headY + topH / 2, midZ, { map: wallTex });
    // Kaca jendela samping penuh
    this._addBox(this.warkopGroup, 0.08, headY - sillY, span - 0.3, 0xbae6fd, x, baseY + (sillY + headY) / 2, midZ, {
      transparent: true,
      opacity: isUpper ? 0.32 : 0.28,
    });
    // Lis kusen horizontal & tiang jendela vertikal
    this._addBox(this.warkopGroup, 0.32, 0.08, span, trimColor, x, baseY + sillY, midZ);
    this._addBox(this.warkopGroup, 0.32, 0.08, span, trimColor, x, baseY + headY, midZ);
    const dividers = 3;
    for (let i = 1; i < dividers; i++) {
      const dz = backZ + (span * i) / dividers;
      this._addBox(this.warkopGroup, 0.3, headY - sillY, 0.16, pillarColor, x, baseY + (sillY + headY) / 2, dz);
    }
  }

  _buildPotPlant(x, z) {
    this._addCyl(this.warkopGroup, 0.32, 0.22, 0.5, 0x9a3412, x, 0.25, z, 8);
    this._addCyl(this.warkopGroup, 0.06, 0.06, 0.7, 0x15803d, x, 0.7, z, 6);
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 })
    );
    leaf.position.set(x, 1.05, z);
    this.warkopGroup.add(leaf);
  }

  _buildStations(tier) {
    const stoveLvl = this.upgradeManager.getLevel('stove');
    const coffeeLvl = this.upgradeManager.getLevel('coffee_machine');
    const etalaseLvl = this.upgradeManager.getLevel('gorengan_display');
    const fridgeLvl = this.upgradeManager.getLevel('fridge');

    const exp = this.upgradeManager.getLevel('area_expansion');
    const width = 18.6 + exp * 2.4;
    const wallTex =
      tier === 1
        ? getWoodTexture('#8a562f', '#5e371a', 4, 2)
        : tier === 2
          ? getBrickTexture('#b2523a', '#dfd6cc', 5, 2)
          : getWoodTexture('#3b2c25', '#231914', 5, 2);
    const counterColor = tier === 1 ? 0x854d0e : tier === 2 ? 0x92400e : 0x27272a;
    const trimColor = tier === 1 ? 0x78350f : tier === 2 ? 0xe7e5e4 : 0x44403c;

    // === LANTAI KHUSUS RUANG DAPUR (z = -10.35 .. -5.75) AGAR TERPISAH NYATA DARI RUANG MAKAN ===
    this._addBox(this.warkopGroup, width - 0.35, 0.03, 4.55, 0xffffff, 0, 0.175, -8.05, {
      castShadow: false,
      map: getTileFloorTexture('#f1f5f9', '#cbd5e1', 8, 3),
      roughness: 0.55,
    });

    // === SEKAT DINDING DAPUR + JENDELA SAJI (z = -5.75) ALA KASIR DI DEPAN RUANG MASAK ===
    const partZ = -5.75;
    // Sayap kiri sampai pintu dapur (-width/2 .. -7.2)
    const leftPartW = Math.max(0.4, -7.2 - (-width / 2));
    this._addBox(this.warkopGroup, leftPartW, this.wallHeight, 0.24, 0xffffff, -width / 2 + leftPartW / 2, this.wallHeight / 2, partZ, {
      map: wallTex,
    });
    this.colliders.push({ minX: -width / 2, maxX: -7.2, minZ: partZ - 0.22, maxZ: partZ + 0.22, floor: 0 });

    // Kusen & balok atas Pintu Masuk Dapur (-7.2 .. -5.4)
    this._addBox(this.warkopGroup, 1.8, this.wallHeight - 2.35, 0.24, 0xffffff, -6.3, 2.35 + (this.wallHeight - 2.35) / 2, partZ, {
      map: wallTex,
    });
    this._addBox(this.warkopGroup, 0.14, 2.35, 0.28, trimColor, -7.18, 1.175, partZ);
    this._addBox(this.warkopGroup, 0.14, 2.35, 0.28, trimColor, -5.42, 1.175, partZ);

    // Dinding pembatas dapur utama (-5.4 .. 5.2) dengan Jendela Saji Lebar (-4.1 .. 3.4) tepat di belakang konter & kasir
    this._addBox(this.warkopGroup, 1.3, this.wallHeight, 0.24, 0xffffff, -4.75, this.wallHeight / 2, partZ, { map: wallTex });
    this._addBox(this.warkopGroup, 1.8, this.wallHeight, 0.24, 0xffffff, 4.3, this.wallHeight / 2, partZ, { map: wallTex });
    // Dinding bawah jendela saji (-4.1 .. 3.4)
    this._addBox(this.warkopGroup, 7.5, 1.02, 0.24, 0xffffff, -0.35, 0.51, partZ, { map: wallTex });
    // Meja pinggiran jendela stainless
    this._addBox(this.warkopGroup, 7.5, 0.08, 0.42, 0xcbd5e1, -0.35, 1.04, partZ, { metalness: 0.55, roughness: 0.3 });
    // Balok dinding di atas jendela saji
    this._addBox(this.warkopGroup, 7.5, this.wallHeight - 2.35, 0.24, 0xffffff, -0.35, 2.35 + (this.wallHeight - 2.35) / 2, partZ, {
      map: wallTex,
    });
    // Papan nama DAPUR MASAK di atas jendela saji
    const kitchenSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.46, 0.08),
      new THREE.MeshStandardMaterial({ map: createSignTexture('DAPUR MASAK', '#1e293b', '#fde047', '#f59e0b') })
    );
    kitchenSign.position.set(-0.35, 2.68, partZ + 0.16);
    this.warkopGroup.add(kitchenSign);

    this.colliders.push({ minX: -5.4, maxX: 5.2, minZ: partZ - 0.22, maxZ: partZ + 0.22, floor: 0 });

    // 1. KOMPOR MASAK REALISTIS DI DALAM RUANG DAPUR (x = -4.8, z = -8.9)
    const komporPos = new THREE.Vector3(-4.8, 0, -8.9);
    this._addBox(this.warkopGroup, 2.4, 0.9, 1.12, 0x475569, komporPos.x, 0.45, komporPos.z, {
      metalness: 0.45,
      roughness: 0.45,
    });
    this._addBox(
      this.warkopGroup,
      2.36,
      0.08,
      1.06,
      stoveLvl >= 3 ? 0xf1f5f9 : 0x94a3b8,
      komporPos.x,
      0.94,
      komporPos.z,
      { metalness: 0.6, roughness: 0.35 }
    );
    this._addBox(this.warkopGroup, 2.4, 0.65, 0.08, 0x94a3b8, komporPos.x, 1.3, komporPos.z - 0.52, {
      metalness: 0.5,
      roughness: 0.4,
    });
    this._addBox(this.warkopGroup, 2.45, 0.28, 1.15, 0x64748b, komporPos.x, 2.55, komporPos.z, {
      metalness: 0.6,
      roughness: 0.35,
    });
    this._addBox(this.warkopGroup, 0.55, 0.85, 0.55, 0x475569, komporPos.x, 3.05, komporPos.z - 0.2, {
      metalness: 0.5,
    });

    for (const offsetX of [-0.55, 0.45]) {
      this._addCyl(this.warkopGroup, 0.3, 0.32, 0.06, 0x0f172a, komporPos.x + offsetX, 1.0, komporPos.z, 10);
      this._addCyl(this.warkopGroup, 0.22, 0.22, 0.05, 0x38bdf8, komporPos.x + offsetX, 1.04, komporPos.z, 10, {
        emissive: 0x0284c7,
        emissiveIntensity: 0.95,
      });
    }
    this._addCyl(this.warkopGroup, 0.34, 0.3, 0.4, 0xe2e8f0, komporPos.x - 0.55, 1.24, komporPos.z, 12, {
      metalness: 0.55,
      roughness: 0.3,
    });
    this._addCyl(this.warkopGroup, 0.04, 0.04, 0.22, 0x1e293b, komporPos.x - 0.48, 1.48, komporPos.z + 0.05, 6);
    this._addCyl(this.warkopGroup, 0.4, 0.22, 0.2, 0x1e293b, komporPos.x + 0.45, 1.14, komporPos.z, 12, {
      metalness: 0.35,
      roughness: 0.5,
    });
    this._addBox(this.warkopGroup, 0.08, 0.06, 0.42, 0x78350f, komporPos.x + 0.45, 1.22, komporPos.z + 0.52, {
      rotX: -0.25,
    });
    this._addCyl(this.warkopGroup, 0.06, 0.06, 0.24, 0x1c1917, komporPos.x - 1.02, 1.1, komporPos.z - 0.22, 8);
    this._addCyl(this.warkopGroup, 0.055, 0.055, 0.22, 0xdc2626, komporPos.x - 1.02, 1.09, komporPos.z + 0.04, 8);
    this._addCyl(this.warkopGroup, 0.06, 0.06, 0.22, 0xfacc15, komporPos.x + 1.02, 1.09, komporPos.z - 0.12, 8);

    for (let i = 0; i < 6; i++) {
      const puffMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.42,
      });
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 2) * 0.04, 7, 7), puffMat);
      const baseX = i < 3 ? komporPos.x - 0.55 : komporPos.x + 0.45;
      puff.position.set(baseX + (Math.random() - 0.5) * 0.14, 1.48 + (i % 3) * 0.28, komporPos.z);
      this.warkopGroup.add(puff);
      this.steamPuffs.push({
        mesh: puff,
        mat: puffMat,
        baseX,
        baseZ: komporPos.z,
        phase: i * 0.55,
      });
    }

    this.colliders.push({ minX: komporPos.x - 1.3, maxX: komporPos.x + 1.3, minZ: komporPos.z - 0.65, maxZ: komporPos.z + 0.65, floor: 0 });
    this.stations.kompor = {
      id: 'kompor',
      label: 'Kompor Masak',
      pos: komporPos,
      workPos: new THREE.Vector3(komporPos.x, 0, komporPos.z + 1.25),
    };

    // 2. BAR KOPI DI DALAM DAPUR (x = -1.0, z = -8.9)
    const barPos = new THREE.Vector3(-1.0, 0, -8.9);
    this._addBox(this.warkopGroup, 2.4, 0.96, 1.1, counterColor, barPos.x, 0.48, barPos.z);
    const machineColor = coffeeLvl >= 3 ? 0xdc2626 : coffeeLvl === 2 ? 0x94a3b8 : 0x475569;
    this._addBox(this.warkopGroup, 0.85, 0.7, 0.65, machineColor, barPos.x - 0.45, 1.32, barPos.z);
    this._addCyl(this.warkopGroup, 0.24, 0.24, 0.58, 0xd97706, barPos.x + 0.55, 1.25, barPos.z, 10);
    this.colliders.push({ minX: barPos.x - 1.3, maxX: barPos.x + 1.3, minZ: barPos.z - 0.65, maxZ: barPos.z + 0.65, floor: 0 });
    this.stations.bar_kopi = {
      id: 'bar_kopi',
      label: 'Bar Kopi & Minuman',
      pos: barPos,
      workPos: new THREE.Vector3(barPos.x, 0, barPos.z + 1.25),
    };

    // 3. ETALASE GORENGAN & DAGANGAN DI SAMPING DAPUR (x = 2.8, z = -8.9)
    const etalasePos = new THREE.Vector3(2.8, 0, -8.9);
    this._addBox(this.warkopGroup, 2.2, 0.9, 1.0, counterColor, etalasePos.x, 0.45, etalasePos.z);
    this._addBox(
      this.warkopGroup,
      2.0,
      0.72,
      0.85,
      etalaseLvl >= 2 ? 0xfef08a : 0xbae6fd,
      etalasePos.x,
      1.26,
      etalasePos.z,
      { transparent: true, opacity: 0.48 }
    );
    this._addBox(this.warkopGroup, 0.7, 0.18, 0.55, 0xd97706, etalasePos.x - 0.45, 1.02, etalasePos.z);
    this._addBox(this.warkopGroup, 0.7, 0.18, 0.55, 0xeab308, etalasePos.x + 0.42, 1.02, etalasePos.z);
    this.colliders.push({ minX: etalasePos.x - 1.2, maxX: etalasePos.x + 1.2, minZ: etalasePos.z - 0.65, maxZ: etalasePos.z + 0.65, floor: 0 });
    this.stations.etalase = {
      id: 'etalase',
      label: 'Etalase Gorengan',
      pos: etalasePos,
      workPos: new THREE.Vector3(etalasePos.x, 0, etalasePos.z + 1.25),
    };

    // 4. RAK STOK & KULKAS DI DALAM DAPUR KIRI (x = -8.1, z = -8.2)
    const rakPos = new THREE.Vector3(-8.1, 0, -8.2);
    this._addBox(
      this.warkopGroup,
      1.05,
      2.1,
      1.6,
      fridgeLvl >= 3 ? 0x38bdf8 : 0xf1f5f9,
      rakPos.x,
      1.05,
      rakPos.z
    );
    this._addBox(this.warkopGroup, 0.12, 1.7, 1.35, 0x7dd3fc, rakPos.x + 0.5, 1.05, rakPos.z, {
      transparent: true,
      opacity: 0.6,
    });
    this.colliders.push({ minX: rakPos.x - 0.65, maxX: rakPos.x + 0.65, minZ: rakPos.z - 0.9, maxZ: rakPos.z + 0.9, floor: 0 });
    this.stations.rak_stok = {
      id: 'rak_stok',
      label: 'Kulkas & Gudang Stok',
      pos: rakPos,
      workPos: new THREE.Vector3(rakPos.x + 1.2, 0, rakPos.z),
    };

    // === KONTER DEPAN TERPADU TEPAT DI DEPAN SEKAT DAPUR (z = -3.9, MENGHADAP RUANG MAKAN +Z) ===
    // 5. MEJA SAJI / PICKUP (x = -3.75, z = -3.9)
    const sajiPos = new THREE.Vector3(-3.75, 0, -3.9);
    this._addBox(this.warkopGroup, 2.5, 0.94, 1.05, counterColor, sajiPos.x, 0.47, sajiPos.z);
    this._addBox(this.warkopGroup, 2.6, 0.08, 1.14, 0xe7d4c0, sajiPos.x, 0.98, sajiPos.z);
    this.colliders.push({ minX: sajiPos.x - 1.3, maxX: sajiPos.x + 1.3, minZ: sajiPos.z - 0.58, maxZ: sajiPos.z + 0.58, floor: 0 });
    this.stations.meja_saji = {
      id: 'meja_saji',
      label: 'Meja Saji Pesanan',
      pos: sajiPos,
      workPos: new THREE.Vector3(-5.85, 0, -3.9), // Pelayan berjaga di samping akses keluar dapur
    };

    // 6. KONTER KUOTA INTERNET (x = -1.0, z = -3.9, tersambung rapi dengan meja saji & kasir)
    const kuotaPos = new THREE.Vector3(-1.0, 0, -3.9);
    this._addBox(this.warkopGroup, 3.0, 0.95, 1.05, 0x0f172a, kuotaPos.x, 0.475, kuotaPos.z);
    this._addBox(this.warkopGroup, 3.05, 0.08, 1.14, 0x38bdf8, kuotaPos.x, 0.99, kuotaPos.z, {
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
    });
    // Monitor & Router WiFi di atas Konter Kuota
    this._addBox(this.warkopGroup, 0.58, 0.38, 0.08, 0x38bdf8, kuotaPos.x - 0.35, 1.26, kuotaPos.z, {
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
    });
    this._addBox(this.warkopGroup, 0.42, 0.1, 0.28, 0x1e293b, kuotaPos.x + 0.45, 1.08, kuotaPos.z);
    this._addCyl(this.warkopGroup, 0.02, 0.02, 0.32, 0xf8fafc, kuotaPos.x + 0.35, 1.24, kuotaPos.z - 0.08, 6);
    this._addCyl(this.warkopGroup, 0.02, 0.02, 0.32, 0xf8fafc, kuotaPos.x + 0.55, 1.24, kuotaPos.z - 0.08, 6);
    const kuotaFrontSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.65, 0.06),
      new THREE.MeshStandardMaterial({
        map: getKuotaSignTexture(),
        emissive: 0x0284c7,
        emissiveIntensity: 0.26,
      })
    );
    kuotaFrontSign.position.set(kuotaPos.x, 0.52, kuotaPos.z + 0.55);
    this.warkopGroup.add(kuotaFrontSign);

    this.colliders.push({ minX: kuotaPos.x - 1.5, maxX: kuotaPos.x + 1.5, minZ: kuotaPos.z - 0.58, maxZ: kuotaPos.z + 0.58, floor: 0 });
    this.stations.konter_kuota = {
      id: 'konter_kuota',
      label: 'Konter Kuota & WiFi',
      pos: kuotaPos,
      workPos: new THREE.Vector3(kuotaPos.x, 0, kuotaPos.z + 1.25),
      staffPos: new THREE.Vector3(kuotaPos.x, 0, kuotaPos.z - 1.02),
    };

    // 7. MEJA KASIR REALISTIS TERTUTUP DI DEPAN RUANG MASAK (x = 2.8, z = -3.9, tersambung sayap kanan sampai dinding dapur)
    const kasirPos = new THREE.Vector3(2.8, 0, -3.9);
    const kasirWoodTex = getWoodTexture('#693b1d', '#3e210e', 3, 1);

    // Meja kasir utama lebar + sayap penutup kanan (berbentuk konter L tertutup seperti kasir restoran asli)
    this._addBox(this.warkopGroup, 4.6, 0.96, 1.08, 0xffffff, kasirPos.x, 0.48, kasirPos.z, {
      map: kasirWoodTex,
      roughness: 0.72,
    });
    this._addBox(this.warkopGroup, 4.65, 0.09, 1.12, 0x334155, kasirPos.x, 0.045, kasirPos.z, {
      metalness: 0.5,
      roughness: 0.4,
    });
    this._addBox(this.warkopGroup, 4.7, 0.08, 1.18, 0x1e293b, kasirPos.x, 1.0, kasirPos.z, {
      roughness: 0.25,
      metalness: 0.2,
    });
    // Sayap kanan konter kasir (x = 4.95, z = -4.85) menempel ke dinding dapur z = -5.75
    this._addBox(this.warkopGroup, 0.55, 0.96, 1.85, 0xffffff, 4.82, 0.48, -4.82, { map: kasirWoodTex });
    this._addBox(this.warkopGroup, 0.62, 0.08, 1.92, 0x1e293b, 4.82, 1.0, -4.82, { roughness: 0.25, metalness: 0.2 });
    this.colliders.push({ minX: 4.5, maxX: 5.15, minZ: -5.75, maxZ: -3.4, floor: 0 });

    // Kaca pelindung kasir (sneeze guard) transparan dengan celah transaksi di tengah
    this._addBox(this.warkopGroup, 1.45, 0.66, 0.05, 0xbae6fd, kasirPos.x - 1.35, 1.37, kasirPos.z + 0.46, {
      transparent: true,
      opacity: 0.34,
    });
    this._addBox(this.warkopGroup, 1.45, 0.66, 0.05, 0xbae6fd, kasirPos.x + 1.35, 1.37, kasirPos.z + 0.46, {
      transparent: true,
      opacity: 0.34,
    });
    this._addBox(this.warkopGroup, 0.06, 0.68, 0.06, 0x94a3b8, kasirPos.x - 0.62, 1.38, kasirPos.z + 0.46, { metalness: 0.7 });
    this._addBox(this.warkopGroup, 0.06, 0.68, 0.06, 0x94a3b8, kasirPos.x + 0.62, 1.38, kasirPos.z + 0.46, { metalness: 0.7 });

    // Laci Uang Kasir (Cash Register)
    this._addBox(this.warkopGroup, 0.64, 0.16, 0.48, 0x0f172a, kasirPos.x + 0.35, 1.12, kasirPos.z - 0.06, {
      metalness: 0.45,
      roughness: 0.4,
    });
    this._addBox(this.warkopGroup, 0.56, 0.08, 0.04, 0x334155, kasirPos.x + 0.35, 1.11, kasirPos.z - 0.31);
    this._addBox(this.warkopGroup, 0.22, 0.03, 0.03, 0xe2e8f0, kasirPos.x + 0.35, 1.11, kasirPos.z - 0.335, {
      metalness: 0.85,
    });

    // Monitor POS Layar Sentuh menghadap Kasir (-Z)
    const posGroup = new THREE.Group();
    posGroup.position.set(kasirPos.x - 0.35, 1.04, kasirPos.z - 0.04);
    this._addBox(posGroup, 0.22, 0.04, 0.2, 0x334155, 0, 0.02, 0, { metalness: 0.5 });
    this._addBox(posGroup, 0.09, 0.22, 0.09, 0x475569, 0, 0.14, 0.02, { metalness: 0.5 });
    const monitorHead = new THREE.Group();
    monitorHead.position.set(0, 0.31, -0.02);
    monitorHead.rotation.x = 0.22;
    this._addBox(monitorHead, 0.66, 0.44, 0.05, 0x0f172a, 0, 0, 0);
    const posScreenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.38),
      new THREE.MeshStandardMaterial({
        map: getPosScreenTexture(),
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.28,
      })
    );
    posScreenMesh.position.set(0, 0, -0.028);
    posScreenMesh.rotation.y = Math.PI;
    monitorHead.add(posScreenMesh);
    posGroup.add(monitorHead);
    this.warkopGroup.add(posGroup);

    // Layar harga pelanggan menghadap pembeli (+Z)
    this._addCyl(this.warkopGroup, 0.028, 0.028, 0.42, 0x94a3b8, kasirPos.x + 0.35, 1.4, kasirPos.z + 0.05, 8);
    this._addBox(this.warkopGroup, 0.38, 0.16, 0.05, 0x0f172a, kasirPos.x + 0.35, 1.58, kasirPos.z + 0.05);
    this._addBox(this.warkopGroup, 0.32, 0.1, 0.02, 0x22c55e, kasirPos.x + 0.35, 1.58, kasirPos.z + 0.08, {
      emissive: 0x16a34a,
      emissiveIntensity: 0.72,
    });

    // Printer struk thermal + EDC + Stand QRIS
    this._addBox(this.warkopGroup, 0.22, 0.16, 0.24, 0x1e293b, kasirPos.x - 0.9, 1.12, kasirPos.z + 0.02);
    this._addBox(this.warkopGroup, 0.12, 0.14, 0.02, 0xf8fafc, kasirPos.x - 0.9, 1.25, kasirPos.z + 0.02, {
      rotX: -0.2,
    });
    this._addBox(this.warkopGroup, 0.28, 0.03, 0.2, 0x475569, kasirPos.x - 0.25, 1.055, kasirPos.z + 0.34);

    const qrisGroup = new THREE.Group();
    qrisGroup.position.set(kasirPos.x + 0.95, 1.2, kasirPos.z + 0.3);
    qrisGroup.rotation.x = -0.18;
    this._addBox(qrisGroup, 0.26, 0.34, 0.03, 0xf1f5f9, 0, 0, 0);
    const qrisFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.32),
      new THREE.MeshStandardMaterial({ map: getQrisStandTexture(), roughness: 0.45 })
    );
    qrisFace.position.set(0, 0, 0.018);
    qrisGroup.add(qrisFace);
    this.warkopGroup.add(qrisGroup);

    // Papan KASIR BAYAR menempel di depan meja kasir
    const kasirBadgeTex = createSignTexture('KASIR • ORDER & BAYAR', '#0f172a', '#fde047', '#38bdf8');
    const kasirBadge = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.5, 0.04),
      new THREE.MeshStandardMaterial({ map: kasirBadgeTex, emissive: 0x1e293b, emissiveIntensity: 0.18 })
    );
    kasirBadge.position.set(kasirPos.x, 0.54, kasirPos.z + 0.57);
    this.warkopGroup.add(kasirBadge);

    // Tiang pembatas antrean kasir (stanchion) + karpet antrean rapi di depan kasir
    for (const sz of [-2.45, -1.2, 0.05]) {
      this._addCyl(this.warkopGroup, 0.04, 0.11, 0.85, 0xd4af37, kasirPos.x + 0.85, 0.425, sz, 8, { metalness: 0.7 });
      this._addCyl(this.warkopGroup, 0.04, 0.11, 0.85, 0xd4af37, kasirPos.x - 0.85, 0.425, sz, 8, { metalness: 0.7 });
    }
    this._addBox(this.warkopGroup, 0.04, 0.04, 2.5, 0xdc2626, kasirPos.x + 0.85, 0.75, -1.2);
    this._addBox(this.warkopGroup, 0.04, 0.04, 2.5, 0xdc2626, kasirPos.x - 0.85, 0.75, -1.2);
    this._addBox(this.warkopGroup, 1.35, 0.02, 3.3, 0xf59e0b, kasirPos.x, 0.17, -1.3, {
      castShadow: false,
      transparent: true,
      opacity: 0.42,
    });

    this.colliders.push({ minX: kasirPos.x - 2.3, maxX: kasirPos.x + 2.3, minZ: kasirPos.z - 0.58, maxZ: kasirPos.z + 0.58, floor: 0 });
    this.stations.meja_kasir = {
      id: 'meja_kasir',
      label: 'Meja Kasir',
      pos: kasirPos,
      workPos: new THREE.Vector3(kasirPos.x, 0, kasirPos.z + 1.35),
      staffPos: new THREE.Vector3(kasirPos.x, 0, kasirPos.z - 0.98),
    };
  }

  getCashierQueueSlot(index) {
    // Antrean lurus berurutan di depan Meja Kasir (x = 2.8, z = -2.55 .. +0.15)
    if (index < 4) {
      return new THREE.Vector3(2.8, 0, -2.55 + index * 0.9);
    }
    const row2 = index - 4;
    return new THREE.Vector3(4.2, 0, 0.15 - (row2 % 4) * 0.9);
  }

  getCounterWaitSlot(index) {
    // Antrean tunggu tepat di depan Konter Kuota / Order (x = -0.8)
    return new THREE.Vector3(-0.8, 0, -2.55 + (index % 4) * 0.9);
  }

  _buildTables(width, vipLevel, floor2Level, yFloor2) {
    const maxTables = this.upgradeManager.getMaxTablesCount();
    const tier = this.upgradeManager.getLevel('building_tier');

    const groundSlots = [
      [-6.5, -1.2],
      [-3.1, -1.2],
      [-6.5, 2.0],
      [-3.1, 2.0],
      [0.4, 2.0],
      [-4.8, 0.4],
      [5.1, 2.2],
      [-4.8, 3.25],
      [0.4, 3.35],
    ];

    const vipSlots = vipLevel > 0 ? [[width / 2 + 2.4, -3.8], [width / 2 + 2.4, -0.5]] : [];
    const upperSlots =
      floor2Level > 0
        ? [
            [-6.0, -6.2, yFloor2],
            [-1.6, -6.2, yFloor2],
            [2.8, -6.2, yFloor2],
            [-6.0, -1.6, yFloor2],
            [-1.6, -1.6, yFloor2],
            [2.8, -1.6, yFloor2],
          ]
        : [];

    let tableIndex = 0;
    const addTableMesh = (x, z, y = 0, isVip = false, isUpper = false) => {
      if (tableIndex >= maxTables) return;
      tableIndex += 1;

      const g = new THREE.Group();
      g.position.set(x, y, z);

      const topColor = isVip ? 0x1e293b : tier === 1 ? 0x92400e : tier === 2 ? 0xd97706 : 0x57534e;
      const legColor = isVip ? 0xfbbf24 : 0x334155;

      // Meja
      this._addBox(g, 1.35, 0.09, 0.95, topColor, 0, 0.74, 0);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, -0.55, 0.36, -0.35);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, 0.55, 0.36, -0.35);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, -0.55, 0.36, 0.35);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, 0.55, 0.36, 0.35);

      // 2 Kursi
      const chairColor = isVip ? 0x7c2d12 : tier === 1 ? 0xef4444 : 0x44403c;
      this._addBox(g, 0.46, 0.45, 0.46, chairColor, -0.95, 0.225, 0);
      this._addBox(g, 0.46, 0.45, 0.46, chairColor, 0.95, 0.225, 0);

      // Piring kotor / makanan di meja (diatur dinamis)
      const propGroup = new THREE.Group();
      propGroup.position.set(0, 0.82, 0);
      g.add(propGroup);

      this.tablesGroup.add(g);

      this.colliders.push({
        minX: x - 0.75,
        maxX: x + 0.75,
        minZ: z - 0.55,
        maxZ: z + 0.55,
        floor: isUpper ? 1 : 0,
      });

      this.tables.push({
        id: `table_${tableIndex}`,
        index: tableIndex,
        pos: new THREE.Vector3(x, y, z),
        seatPos: new THREE.Vector3(x - 0.95, y, z),
        servePos: new THREE.Vector3(x, y, z + 0.88),
        isVip,
        isUpper,
        state: 'clean', // 'clean' | 'occupied' | 'dirty'
        occupiedBy: null,
        propGroup,
      });
    };

    for (const [x, z] of vipSlots) addTableMesh(x, z, 0, true, false);
    for (let i = 0; i < 4 && i < groundSlots.length; i++) {
      addTableMesh(groundSlots[i][0], groundSlots[i][1], 0, false, false);
    }
    for (const [x, z, y] of upperSlots) addTableMesh(x, z, y, false, true);
    for (let i = 4; i < groundSlots.length; i++) {
      addTableMesh(groundSlots[i][0], groundSlots[i][1], 0, false, false);
    }
  }

  setTableVisualState(table, state, itemColor = 0xd97706) {
    while (table.propGroup.children.length > 0) {
      table.propGroup.remove(table.propGroup.children[0]);
    }
    if (state === 'serving') {
      this._addCyl(table.propGroup, 0.22, 0.16, 0.08, 0xf8fafc, -0.18, 0.04, 0, 10);
      this._addCyl(table.propGroup, 0.1, 0.08, 0.22, itemColor, 0.22, 0.11, 0, 8);
    } else if (state === 'dirty') {
      this._addCyl(table.propGroup, 0.2, 0.15, 0.06, 0x94a3b8, 0, 0.03, 0.05, 8);
      this._addBox(table.propGroup, 0.16, 0.04, 0.16, 0x78350f, 0.18, 0.02, -0.06);
    }
  }

  getTimeLabel() {
    const h = Math.floor(this.timeOfDay);
    const m = Math.floor((this.timeOfDay - h) * 60);
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  getTimePhase() {
    if (this.timeOfDay < 10.5) return 'Pagi';
    if (this.timeOfDay < 15.0) return 'Siang';
    if (this.timeOfDay < 18.2) return 'Sore';
    return 'Malam';
  }

  update(dt, cameraPos, playerPos = null, cameraMode = 'third_person') {
    // Siklus waktu berhenti di jam 22:00 malam (waktunya istirahat & laporan harian)
    let restTimeReached = false;
    if (!this.isRestTime) {
      this.timeOfDay += dt / 32.0;
      if (this.timeOfDay >= 22.0) {
        this.timeOfDay = 22.0;
        this.isRestTime = true;
        restTimeReached = true;
      }
    }

    // Update cuaca dinamis
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weather = this.weather === 'cerah' ? 'hujan' : 'cerah';
      this.weatherTimer = this.weather === 'hujan' ? 38 + Math.random() * 20 : 65 + Math.random() * 35;
      this.rainGroup.visible = this.weather === 'hujan';
    }

    // Animasi hujan
    if (this.weather === 'hujan' && this.rainPositions) {
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= dt * 16;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 14;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Transparansi atap & lantai 2 otomatis di mode 3P:
    const insideX = playerPos && Math.abs(playerPos.x) < (this.frontWidth / 2 || 9.3);
    const playerInside =
      cameraMode === 'third_person' &&
      playerPos &&
      insideX &&
      playerPos.z < this.frontZ - 0.1 &&
      playerPos.z > -10.5;
    const targetRoofOpacity = playerInside ? 0.18 : 1.0;
    for (const mat of this.roofFadeMeshes) {
      mat.opacity += (targetRoofOpacity - mat.opacity) * Math.min(1, dt * 8);
      mat.depthWrite = mat.opacity > 0.7;
    }

    const onFloor1Inside = playerInside && playerPos.y < 1.1;
    const targetFloor2Opacity = onFloor1Inside ? 0.16 : 1.0;
    for (const mat of this.floor2FadeMeshes) {
      mat.opacity += (targetFloor2Opacity - mat.opacity) * Math.min(1, dt * 8);
      mat.depthWrite = mat.opacity > 0.7;
    }

    // Update pencahayaan & langit berdasarkan waktu dan cuaca
    this._updateLighting();

    // Putar kipas angin dekorasi
    for (const fan of this.ceilingFans) {
      fan.rotation.y += dt * 4.5;
    }

    // Animasi uap masakan di kompor
    for (const sp of this.steamPuffs) {
      sp.phase += dt * 1.45;
      const t = sp.phase % 1.0;
      sp.mesh.position.y = 1.45 + t * 0.9;
      sp.mesh.position.x = sp.baseX + Math.sin(sp.phase * 4.2) * 0.07;
      sp.mesh.scale.setScalar(0.75 + t * 0.9);
      sp.mat.opacity = (1 - t) * 0.48;
    }

    // Update kendaraan jalan raya
    let passedVehicleType = null;
    for (const v of this.vehicles) {
      const prevX = v.group.position.x;
      v.group.position.x += v.dir * v.speed * dt;
      if ((prevX < -1.5 && v.group.position.x >= -1.5) || (prevX > 1.5 && v.group.position.x <= 1.5)) {
        passedVehicleType = v.type;
      }
      if (v.dir === 1 && v.group.position.x > 42) v.group.position.x = -42;
      if (v.dir === -1 && v.group.position.x < -42) v.group.position.x = 42;
    }

    // Simple LOD jarak untuk gedung lingkungan
    if (cameraPos) {
      const lodMult = this.quality === 'low' ? 0.65 : this.quality === 'medium' ? 0.9 : 1.3;
      for (const obj of this.lodObjects) {
        const dist = obj.group.position.distanceTo(cameraPos);
        obj.group.visible = dist < obj.maxDist * lodMult;
      }
    }

    return { restTimeReached, passedVehicleType };
  }

  _updateLighting() {
    const t = this.timeOfDay;
    const isNight = t >= 18.2 || t < 6.0;
    const isDusk = t >= 16.5 && t < 18.2;
    const isMorning = t >= 6.0 && t < 9.5;
    const quantizedMinute = Math.floor(t * 20);
    const lightKey = `${isNight}|${isDusk}|${isMorning}|${this.weather}|${quantizedMinute}|${this.quality}`;
    if (lightKey === this._lastLightKey) return;
    this._lastLightKey = lightKey;

    let skyHex = 0x7ec8f2;
    let sunIntensity = 1.35;
    let sunColorHex = 0xfff3d6;
    let hemiIntensity = 0.9;

    if (isNight) {
      skyHex = 0x10182b;
      sunIntensity = 0.25;
      sunColorHex = 0x93c5fd;
      hemiIntensity = 0.38;
    } else if (isDusk) {
      skyHex = 0xe88a56;
      sunIntensity = 0.85;
      sunColorHex = 0xff9e5e;
      hemiIntensity = 0.65;
    } else if (isMorning) {
      skyHex = 0x9bd7f5;
      sunIntensity = 1.1;
      sunColorHex = 0xffe4b5;
      hemiIntensity = 0.82;
    }

    if (this.weather === 'hujan') {
      skyHex = isNight ? 0x0b1220 : 0x56687a;
      sunIntensity *= 0.55;
      hemiIntensity *= 0.78;
    }

    this._skyColor.setHex(skyHex);
    this.scene.background = this._skyColor;
    if (this.scene.fog) this.scene.fog.color.copy(this._skyColor);

    this.sunLight.intensity = sunIntensity;
    this.sunLight.color.setHex(sunColorHex);
    this.hemiLight.intensity = hemiIntensity;

    // Posisi matahari melengkung
    const angle = ((t - 6) / 12) * Math.PI;
    this.sunLight.position.set(Math.cos(angle) * 26, Math.max(6, Math.sin(angle) * 28), 16);

    // Lampu jalan & lampu warkop menyala saat sore/malam atau hujan
    const lampOn = isNight || isDusk || this.weather === 'hujan';
    for (const mat of this.streetLampBulbs) {
      mat.emissiveIntensity = lampOn ? 1.4 : 0.08;
    }
    for (const l of this.streetLampLights) {
      l.visible = lampOn && this.quality !== 'low';
      l.intensity = lampOn ? 1.5 : 0;
    }
    for (const wl of this.warkopLights) {
      wl.visible = this.quality !== 'low';
      wl.intensity = lampOn ? 1.35 : 0.55;
    }
  }
}
