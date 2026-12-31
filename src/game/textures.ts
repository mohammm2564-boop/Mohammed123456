import * as THREE from 'three';

function finishTex(c: HTMLCanvasElement, maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = Math.min(8, Math.max(1, maxAniso));
  t.needsUpdate = true;
  return t;
}

export function makeHighwayAsphalt(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#31333a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4800; i++) {
    const v = 36 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Dusty gravel edge blends
  ctx.fillStyle = '#6c5a46';
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);

  // White shoulder stripes
  ctx.fillStyle = 'rgba(245, 238, 224, 0.72)';
  ctx.fillRect(24, 0, 8, 512);
  ctx.fillRect(480, 0, 8, 512);

  // Double amber center dashed divider
  ctx.fillStyle = '#f2b838';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(248, y + 6, 6, 36);
    ctx.fillRect(258, y + 6, 6, 36);
  }

  return finishTex(c, maxAniso, 1, 3);
}

export function makeStoneHouseFacade(maxAniso: number, baseHex: string, trimHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Stone masonry courses
  ctx.strokeStyle = 'rgba(40,26,16,0.28)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    for (let x = (y / 22) % 2 === 0 ? 0 : 16; x < 256; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 22);
      ctx.stroke();
    }
  }

  // White gypsum parapet band (قضاض صنعاني/ذماري)
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 8, 256, 12);
  ctx.fillRect(0, 124, 256, 6);

  // Windows with Qamariya half-circle arches
  for (let r = 0; r < 2; r++) {
    for (let col = 0; col < 3; col++) {
      const wx = 28 + col * 80;
      const wy = 48 + r * 108;
      ctx.fillStyle = trimHex;
      ctx.fillRect(wx - 4, wy - 4, 48, 56);
      ctx.beginPath();
      ctx.arc(wx + 20, wy - 4, 24, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#1d2432';
      ctx.fillRect(wx, wy, 40, 48);
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.arc(wx + 20, wy - 2, 16, Math.PI, 0);
      ctx.fill();
    }
  }

  return finishTex(c, maxAniso, 1, 1);
}

export function makeArabicSignTex(maxAniso: number, mainText: string, subText: string, bg: string, border: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px Cairo, sans-serif';
  ctx.fillText(mainText, 256, 74);
  ctx.fillStyle = border;
  ctx.font = 'bold 34px Cairo, sans-serif';
  ctx.fillText(subText, 256, 136);
  return finishTex(c, maxAniso, 1, 1);
}

export function makeSkyTex(top: string, mid: string, horizon: string, low: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top);
  g.addColorStop(0.4, mid);
  g.addColorStop(0.56, horizon);
  g.addColorStop(1, low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
