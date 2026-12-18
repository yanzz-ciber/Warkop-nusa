import * as THREE from '../vendor/three.module.min.js';

function makeCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return { c, ctx: c.getContext('2d') };
}

export function createGameTextures() {
  // 1. Forest floor grass + mud texture
  const ground = makeCanvas(256);
  ground.ctx.fillStyle = '#1b2619';
  ground.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3;
    ground.ctx.fillStyle =
      Math.random() > 0.45
        ? 'rgba(38, 56, 31, 0.45)'
        : Math.random() > 0.5
        ? 'rgba(46, 34, 24, 0.45)'
        : 'rgba(12, 16, 12, 0.4)';
    ground.ctx.fillRect(x, y, r, r * 1.4);
  }
  const groundTex = new THREE.CanvasTexture(ground.c);
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(28, 28);

  // 2. Weathered wood planks for cabins, platforms & ties
  const wood = makeCanvas(256);
  wood.ctx.fillStyle = '#473021';
  wood.ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wood.ctx.fillStyle = y % 64 === 0 ? '#3d281b' : '#4f3626';
    wood.ctx.fillRect(0, y, 256, 30);
    wood.ctx.fillStyle = '#22140c';
    wood.ctx.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 18; g++) {
      wood.ctx.fillStyle = 'rgba(20, 10, 5, 0.22)';
      wood.ctx.fillRect(Math.random() * 256, y + Math.random() * 28, 25 + Math.random() * 55, 2);
    }
  }
  const woodTex = new THREE.CanvasTexture(wood.c);
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;

  // 3. Rusted industrial yellow train armor plate
  const yellowMetal = makeCanvas(256);
  yellowMetal.ctx.fillStyle = '#c98d1e';
  yellowMetal.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    yellowMetal.ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(90, 42, 18, 0.24)' : 'rgba(245, 200, 90, 0.14)';
    yellowMetal.ctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 3 + Math.random() * 10);
  }
  // Rivets & panel border
  yellowMetal.ctx.strokeStyle = 'rgba(40, 24, 12, 0.55)';
  yellowMetal.ctx.lineWidth = 6;
  yellowMetal.ctx.strokeRect(4, 4, 248, 248);
  yellowMetal.ctx.fillStyle = '#3c2e24';
  for (let r = 18; r <= 238; r += 36) {
    yellowMetal.ctx.fillRect(r, 12, 5, 5);
    yellowMetal.ctx.fillRect(r, 238, 5, 5);
  }
  const yellowMetalTex = new THREE.CanvasTexture(yellowMetal.c);
  yellowMetalTex.wrapS = yellowMetalTex.wrapT = THREE.RepeatWrapping;

  // 4. Dark iron / monster hull texture
  const darkIron = makeCanvas(256);
  darkIron.ctx.fillStyle = '#1b191d';
  darkIron.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    darkIron.ctx.fillStyle =
      Math.random() > 0.7 ? 'rgba(110, 24, 24, 0.22)' : 'rgba(65, 68, 76, 0.2)';
    darkIron.ctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 12, 2 + Math.random() * 8);
  }
  const darkIronTex = new THREE.CanvasTexture(darkIron.c);
  darkIronTex.wrapS = darkIronTex.wrapT = THREE.RepeatWrapping;

  // 5. Stone / ruined wall texture
  const stone = makeCanvas(256);
  stone.ctx.fillStyle = '#32343b';
  stone.ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const shade = 42 + Math.floor(Math.random() * 22);
      stone.ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
      stone.ctx.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
    }
  }
  const stoneTex = new THREE.CanvasTexture(stone.c);
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;

  return { groundTex, woodTex, yellowMetalTex, darkIronTex, stoneTex };
}
