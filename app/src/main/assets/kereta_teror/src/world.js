import * as THREE from '../vendor/three.module.min.js';

export function getTerrainHeight(x, z) {
  const gentle = Math.sin(x * 0.028) * Math.cos(z * 0.024) * 1.15;
  const ridge = Math.sin((x + z) * 0.016) * 0.7;
  const distCenter = Math.hypot(x, z);
  const centerFlat = distCenter < 22 ? 0.25 : 1.0;
  return (gentle + ridge) * centerFlat;
}

export function createHauntedWorld(scene, textures) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // Crisp eerie twilight-night fog (high visibility near player, atmospheric distance)
  scene.background = new THREE.Color(0x0b1018);
  scene.fog = new THREE.FogExp2(0x0c121b, 0.0095);

  const hemi = new THREE.HemisphereLight(0x6e8ab8, 0x1d1916, 0.92);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xb5cbff, 1.05);
  moonLight.position.set(60, 95, -50);
  scene.add(moonLight);

  const warmFill = new THREE.DirectionalLight(0x5c2e24, 0.38);
  warmFill.position.set(-55, 35, 60);
  scene.add(warmFill);

  // Moon + subtle clouds halo
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0xe6efff, fog: false })
  );
  moonMesh.position.set(115, 128, -125);
  worldGroup.add(moonMesh);

  // Textured Terrain (280x280m)
  const terrainGeo = new THREE.PlaneGeometry(280, 280, 80, 80);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, getTerrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: textures.groundTex,
      roughness: 0.94,
      metalness: 0.03,
    })
  );
  worldGroup.add(terrainMesh);

  // Closed-loop railway track spline around haunted town & woods
  const trackControlPts = [
    new THREE.Vector3(0, 0, -68),
    new THREE.Vector3(48, 0, -56),
    new THREE.Vector3(75, 0, -16),
    new THREE.Vector3(68, 0, 36),
    new THREE.Vector3(32, 0, 68),
    new THREE.Vector3(-20, 0, 72),
    new THREE.Vector3(-64, 0, 42),
    new THREE.Vector3(-76, 0, -6),
    new THREE.Vector3(-54, 0, -52),
  ].map((p) => {
    p.y = getTerrainHeight(p.x, p.z) + 0.14;
    return p;
  });

  const trackCurve = new THREE.CatmullRomCurve3(trackControlPts, true, 'catmullrom', 0.45);
  const trackLength = trackCurve.getLength();

  const tieCount = 260;
  const ties = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.9, 0.14, 0.36),
    new THREE.MeshStandardMaterial({ map: textures.woodTex, roughness: 0.9 }),
    tieCount
  );
  const railGeo = new THREE.BoxGeometry(0.12, 0.14, (trackLength / tieCount) * 1.07);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7c8694, metalness: 0.82, roughness: 0.3 });
  const leftRails = new THREE.InstancedMesh(railGeo, railMat, tieCount);
  const rightRails = new THREE.InstancedMesh(railGeo, railMat, tieCount);

  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < tieCount; i++) {
    const t = i / tieCount;
    const pt = trackCurve.getPointAt(t);
    const tan = trackCurve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();

    dummy.position.copy(pt);
    dummy.lookAt(pt.clone().add(tan));
    dummy.updateMatrix();
    ties.setMatrixAt(i, dummy.matrix);

    dummy.position.copy(pt).addScaledVector(right, -0.84);
    dummy.position.y += 0.11;
    dummy.lookAt(dummy.position.clone().add(tan));
    dummy.updateMatrix();
    leftRails.setMatrixAt(i, dummy.matrix);

    dummy.position.copy(pt).addScaledVector(right, 0.84);
    dummy.position.y += 0.11;
    dummy.lookAt(dummy.position.clone().add(tan));
    dummy.updateMatrix();
    rightRails.setMatrixAt(i, dummy.matrix);
  }
  worldGroup.add(ties, leftRails, rightRails);

  const trackSamples = [];
  for (let i = 0; i < 160; i++) trackSamples.push(trackCurve.getPointAt(i / 160));
  const distToTrack = (x, z) => {
    let minD = 999;
    for (let i = 0; i < trackSamples.length; i++) {
      const d = Math.hypot(x - trackSamples[i].x, z - trackSamples[i].z);
      if (d < minD) minD = d;
    }
    return minD;
  };

  // Starting Town Train Station Platform right next to t=0 (0, y, -68)
  const stationPos = new THREE.Vector3(0, getTerrainHeight(0, -61), -61);
  const stationGroup = new THREE.Group();
  stationGroup.position.copy(stationPos);
  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.65, 5.2),
    new THREE.MeshStandardMaterial({ map: textures.woodTex, roughness: 0.88 })
  );
  platform.position.y = 0.32;
  stationGroup.add(platform);

  // Station awning roof & pillars
  [-5.2, 5.2].forEach((px) => {
    [-1.8, 1.8].forEach((pz) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 3.6, 0.28),
        new THREE.MeshStandardMaterial({ map: textures.woodTex })
      );
      post.position.set(px, 2.2, pz);
      stationGroup.add(post);
    });
  });
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(12.6, 0.28, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x3b1f1b, roughness: 0.85 })
  );
  awning.position.y = 4.05;
  stationGroup.add(awning);

  const stationLight = new THREE.PointLight(0xffb454, 4.2, 30, 1.4);
  stationLight.position.set(0, 3.4, 0);
  stationGroup.add(stationLight);
  worldGroup.add(stationGroup);

  // Enterable Wooden Cabins / Houses with wide open doorways & interior loot spots
  const cabinConfigs = [
    { x: 35, z: -40, rot: -0.6, name: 'Pos Penjaga Utara' },
    { x: 52, z: 22, rot: -1.7, name: 'Gudang Kayu Timur' },
    { x: -34, z: 50, rot: 2.3, name: 'Rumah Tambang Selatan' },
    { x: -48, z: -24, rot: 0.5, name: 'Stasiun Tua Barat' },
  ];

  const lanternLights = [stationLight];
  const wallBoxes = []; // Axis-aligned or oriented bounding boxes for solid walls (leaving doorway open!)

  cabinConfigs.forEach((loc) => {
    const cy = getTerrainHeight(loc.x, loc.z);
    const cabin = new THREE.Group();
    cabin.position.set(loc.x, cy, loc.z);
    cabin.rotation.y = loc.rot;

    const wallMat = new THREE.MeshStandardMaterial({ map: textures.woodTex, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x241715, roughness: 0.88 });

    // Floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.3, 6.4), wallMat);
    floor.position.y = 0.15;
    cabin.add(floor);

    // Back wall, Left wall, Right wall, and Front wall with wide 2.4m doorway!
    const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 0.3), wallMat);
    back.position.set(0, 1.9, -3.05);
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.6, 6.4), wallMat);
    leftW.position.set(-3.45, 1.9, 0);
    const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.6, 6.4), wallMat);
    rightW.position.set(3.45, 1.9, 0);
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.6, 0.3), wallMat);
    frontL.position.set(-2.45, 1.9, 3.05);
    const frontR = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.6, 0.3), wallMat);
    frontR.position.set(2.45, 1.9, 3.05);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.3), wallMat);
    lintel.position.set(0, 3.3, 3.05);
    cabin.add(back, leftW, rightW, frontL, frontR, lintel);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.4, 4), roofMat);
    roof.position.y = 4.9;
    roof.rotation.y = Math.PI / 4;
    cabin.add(roof);

    // Interior table + glowing warm lantern
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 1.1), wallMat);
    table.position.set(0, 0.65, -1.6);
    cabin.add(table);

    const lantern = new THREE.PointLight(0xff9b3d, 3.2, 24, 1.4);
    lantern.position.set(0, 2.8, 0.6);
    cabin.add(lantern);
    lanternLights.push(lantern);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd07b })
    );
    bulb.position.copy(lantern.position);
    cabin.add(bulb);

    worldGroup.add(cabin);
    // Store cabin center & rotation for local-space wall collision (doorway stays walkable!)
    wallBoxes.push({ x: loc.x, z: loc.z, rot: loc.rot });
  });

  // Haunted Pine Forest (instanced)
  const treePositions = [];
  let seed = 4242;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 230; i++) {
    const x = (rand() - 0.5) * 235;
    const z = (rand() - 0.5) * 235;
    const dCenter = Math.hypot(x, z);
    if (dCenter < 16 || distToTrack(x, z) < 7.2) continue;
    if (Math.hypot(x - stationPos.x, z - stationPos.z) < 12) continue;
    if (cabinConfigs.some((c) => Math.hypot(x - c.x, z - c.z) < 8.5)) continue;
    treePositions.push({
      x,
      z,
      y: getTerrainHeight(x, z),
      s: 0.8 + rand() * 0.9,
      rot: rand() * Math.PI * 2,
    });
  }

  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.4, 3.4, 6),
    new THREE.MeshStandardMaterial({ color: 0x2c1d15, roughness: 0.95 }),
    treePositions.length
  );
  const crown1Mesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.15, 4.6, 7),
    new THREE.MeshStandardMaterial({ color: 0x112418, roughness: 0.9 }),
    treePositions.length
  );
  const crown2Mesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.55, 3.8, 7),
    new THREE.MeshStandardMaterial({ color: 0x173020, roughness: 0.88 }),
    treePositions.length
  );

  treePositions.forEach((tp, idx) => {
    dummy.rotation.set(0, tp.rot, 0);
    dummy.scale.setScalar(tp.s);
    dummy.position.set(tp.x, tp.y + 1.6 * tp.s, tp.z);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(tp.x, tp.y + 4.1 * tp.s, tp.z);
    dummy.updateMatrix();
    crown1Mesh.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(tp.x, tp.y + 6.3 * tp.s, tp.z);
    dummy.updateMatrix();
    crown2Mesh.setMatrixAt(idx, dummy.matrix);
  });
  worldGroup.add(trunkMesh, crown1Mesh, crown2Mesh);

  // Central Ritual Altar ("Kuil Pemanggil Bos")
  const altarY = getTerrainHeight(0, 0);
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, altarY, 0);

  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneTex, roughness: 0.9 });
  const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 0.9, 8), stoneMat);
  stoneBase.position.y = 0.45;
  altarGroup.add(stoneBase);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.4, 2.2, 6), stoneMat);
  pedestal.position.y = 1.6;
  altarGroup.add(pedestal);

  const altarOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.8, 0),
    new THREE.MeshBasicMaterial({ color: 0xff3b2f, wireframe: true })
  );
  altarOrb.position.y = 3.5;
  altarGroup.add(altarOrb);

  const altarLight = new THREE.PointLight(0xff3329, 3.6, 32, 1.4);
  altarLight.position.set(0, 3.6, 0);
  altarGroup.add(altarLight);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.8, 0.9), stoneMat);
    pil.position.set(Math.cos(a) * 3.5, 2.1, Math.sin(a) * 3.5);
    altarGroup.add(pil);
  }
  worldGroup.add(altarGroup);

  // 3 Relic Eggs ("Telur Terkutuk") placed inside/near landmarks
  const relicCoords = [
    { x: 35, z: -40, name: 'Telur Pos Utara' },
    { x: 52, z: 22, name: 'Telur Gudang Timur' },
    { x: -34, z: 50, name: 'Telur Tambang Selatan' },
  ];

  const relics = relicCoords.map((rc, index) => {
    const ry = getTerrainHeight(rc.x, rc.z);
    const group = new THREE.Group();
    group.position.set(rc.x, ry, rc.z);

    const egg = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 14, 14),
      new THREE.MeshStandardMaterial({
        color: 0xc240ff,
        emissive: 0x7b14bf,
        emissiveIntensity: 1.5,
        roughness: 0.22,
      })
    );
    egg.scale.set(0.85, 1.28, 0.85);
    egg.position.y = 1.65;
    group.add(egg);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 24, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xc85eff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 12;
    group.add(beam);

    const light = new THREE.PointLight(0xc85eff, 2.6, 18);
    light.position.y = 2.1;
    group.add(light);

    worldGroup.add(group);
    return { id: index, name: rc.name, x: rc.x, z: rc.z, y: ry, collected: false, group, egg };
  });

  // Scrap Crates scattered along rails, station, & cabins
  const scrapSpots = [
    { x: 6, z: -61 },
    { x: -7, z: -61 },
    { x: 56, z: -38 },
    { x: 66, z: 6 },
    { x: 42, z: 46 },
    { x: 4, z: 64 },
    { x: -46, z: 58 },
    { x: -66, z: 18 },
    { x: -48, z: -24 },
    { x: -24, z: -56 },
    { x: 24, z: -24 },
    { x: -22, z: 26 },
  ];

  const scrapCrates = scrapSpots.map((sp, idx) => {
    const sy = getTerrainHeight(sp.x, sp.z);
    const group = new THREE.Group();
    group.position.set(sp.x, sy, sp.z);

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.9, 1.1),
      new THREE.MeshStandardMaterial({
        color: 0xe3942b,
        emissive: 0x5c2f05,
        roughness: 0.48,
        metalness: 0.45,
      })
    );
    box.position.y = 0.65;
    group.add(box);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.16, 1.18),
      new THREE.MeshStandardMaterial({ color: 0xffd56b, emissive: 0x805300 })
    );
    band.position.y = 0.65;
    group.add(band);

    const glow = new THREE.PointLight(0xffb347, 1.4, 9);
    glow.position.y = 1.3;
    group.add(glow);

    worldGroup.add(group);
    return {
      id: idx,
      x: sp.x,
      z: sp.z,
      y: sy,
      amount: 10 + (idx % 3) * 4,
      active: true,
      respawnTimer: 0,
      group,
      box,
    };
  });

  return {
    trackCurve,
    trackLength,
    stationPos,
    altarPos: new THREE.Vector3(0, altarY, 0),
    altarOrb,
    relics,
    scrapCrates,
    wallBoxes,
    treePositions,
    update(dt, elapsed, altarReady) {
      for (let i = 0; i < lanternLights.length; i++) {
        lanternLights[i].intensity = 2.9 + Math.sin(elapsed * 7.2 + i * 2.1) * 0.4;
      }
      altarOrb.rotation.y += dt * (altarReady ? 3.2 : 1.1);
      altarOrb.position.y = 3.4 + Math.sin(elapsed * 2.6) * 0.25;
      altarLight.intensity = altarReady ? 4.8 + Math.sin(elapsed * 8) * 1.4 : 2.6;

      for (const r of relics) {
        if (!r.collected) {
          r.egg.rotation.y += dt * 1.8;
          r.egg.position.y = 1.65 + Math.sin(elapsed * 3.0 + r.id) * 0.18;
        }
      }

      for (const c of scrapCrates) {
        if (c.active) {
          c.group.rotation.y += dt * 1.2;
          c.box.position.y = 0.68 + Math.sin(elapsed * 3.4 + c.id) * 0.1;
        } else {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
            c.group.visible = true;
          }
        }
      }
    },
  };
}
