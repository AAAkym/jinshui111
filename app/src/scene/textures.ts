import * as THREE from 'three';

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function makeTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Deterministic pseudo-random helper for repeatable weathering
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 1952 Soviet weathered red-brick PBR texture with authentic dark charcoal wainscot base,
 * peeling stucco patches, individual brick shading, recessed mortar bump, and optional climbing ivy.
 */
export function createSovietBrickPBR(opts: {
  baseHex?: string;
  wainscot?: boolean;
  ivy?: boolean;
  stuccoPatches?: boolean;
  repeatX?: number;
  repeatY?: number;
} = {}): PBRMapSet {
  const {
    baseHex = '#9b4432',
    wainscot = true,
    ivy = false,
    stuccoPatches = true,
    repeatX = 2,
    repeatY = 1,
  } = opts;

  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Mortar base
  ctx.fillStyle = '#5a4a42';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);

  const rows = 28;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  const baseCol = new THREE.Color(baseHex);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const rnd = hash(r * 37 + c * 19);
      const shade = 0.78 + rnd * 0.34;
      const col = baseCol.clone().multiplyScalar(shade);
      // Slight warm/ochre variation across bricks
      if (rnd > 0.82) col.lerp(new THREE.Color('#c26e45'), 0.35);
      if (rnd < 0.14) col.lerp(new THREE.Color('#5a2d24'), 0.4);

      const x = c * cw + offset + 1.5;
      const y = r * rh + 1.5;
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, y, cw - 3, rh - 2.8);

      const bVal = Math.round(165 + rnd * 75);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x, y, cw - 3, rh - 2.8);
    }
  }

  // Subtle vertical rain weathering & soot gradients
  const sootGrad = ctx.createLinearGradient(0, 0, 0, size);
  sootGrad.addColorStop(0, 'rgba(30,22,18,0.28)');
  sootGrad.addColorStop(0.25, 'rgba(0,0,0,0)');
  sootGrad.addColorStop(0.76, 'rgba(0,0,0,0)');
  sootGrad.addColorStop(1, 'rgba(20,18,18,0.35)');
  ctx.fillStyle = sootGrad;
  ctx.fillRect(0, 0, size, size);

  // Peeling vintage beige stucco patches
  if (stuccoPatches) {
    for (let i = 0; i < 9; i++) {
      const px = hash(i * 11.3) * size;
      const py = (0.12 + hash(i * 23.7) * 0.56) * size;
      const pw = 24 + hash(i * 7.1) * 58;
      const ph = 14 + hash(i * 17.9) * 34;
      ctx.fillStyle = 'rgba(218, 203, 180, 0.24)';
      ctx.fillRect(px, py, pw, ph);
    }
  }

  // Authentic dark charcoal painted wainscot base (~22% height) seen on real Oil Factory halls
  if (wainscot) {
    const wy = size * 0.78;
    ctx.fillStyle = 'rgba(36, 38, 44, 0.86)';
    ctx.fillRect(0, wy, size, size - wy);
    // Thin white/grey trim stripe at wainscot top
    ctx.fillStyle = 'rgba(180, 175, 165, 0.45)';
    ctx.fillRect(0, wy - 3, size, 3);
  }

  // Lush climbing Virginia creeper / ivy vines & subtle orange trumpet flowers
  if (ivy) {
    for (let v = 0; v < 5; v++) {
      const startX = (0.1 + v * 0.21 + hash(v * 9) * 0.08) * size;
      const maxLen = size * (0.38 + hash(v * 15) * 0.36);
      for (let step = 0; step < 36; step++) {
        const t = step / 36;
        const lx = startX + Math.sin(t * 9 + v) * 20 + (hash(step * 13 + v) - 0.5) * 26;
        const ly = t * maxLen;
        const rad = 5 + hash(step * 29 + v) * 9;
        ctx.fillStyle = hash(step + v * 5) > 0.45 ? 'rgba(42, 92, 46, 0.88)' : 'rgba(65, 122, 54, 0.85)';
        ctx.beginPath();
        ctx.arc(lx, ly, rad, 0, Math.PI * 2);
        ctx.fill();

        bctx.fillStyle = 'rgb(245,245,245)';
        bctx.beginPath();
        bctx.arc(lx, ly, rad, 0, Math.PI * 2);
        bctx.fill();

        // Occasional orange trumpet flower blossom
        if (hash(step * 43 + v) > 0.91) {
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(lx + 3, ly + 2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  return {
    map: makeTex(colCanvas, repeatX, repeatY, true),
    bumpMap: makeTex(bumpCanvas, repeatX, repeatY, false),
  };
}

/**
 * Corrugated industrial metal or terracotta clay tile roofing with crisp specular ribs.
 */
export function createCorrugatedRoofPBR(
  baseHex: string,
  ribHex: string,
  repeatX = 4,
  repeatY = 4
): PBRMapSet {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const strips = 16;
  const sw = size / strips;
  for (let i = 0; i < strips; i++) {
    const x = i * sw;
    const grad = ctx.createLinearGradient(x, 0, x + sw, 0);
    grad.addColorStop(0, ribHex);
    grad.addColorStop(0.35, baseHex);
    grad.addColorStop(0.65, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, ribHex);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, sw, size);

    const bgrad = bctx.createLinearGradient(x, 0, x + sw, 0);
    bgrad.addColorStop(0, '#303030');
    bgrad.addColorStop(0.5, '#f0f0f0');
    bgrad.addColorStop(1, '#303030');
    bctx.fillStyle = bgrad;
    bctx.fillRect(x, 0, sw, size);
  }

  // Subtle horizontal tile/panel seam lines
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  return {
    map: makeTex(colCanvas, repeatX, repeatY, true),
    bumpMap: makeTex(bumpCanvas, repeatX, repeatY, false),
  };
}

/**
 * 70-year-old weathered rust-brown steel tank PBR texture with bold vertical lettering
 * ("天荒地老" or "你烧我燎") for the iconic Twin Soap Storage Tanks.
 */
export function createRustTankPBR(verticalText: string): PBRMapSet {
  const w = 1024;
  const h = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  // Rich weathered Corten rust base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#6c3420');
  baseGrad.addColorStop(0.3, '#8b4225');
  baseGrad.addColorStop(0.7, '#793921');
  baseGrad.addColorStop(1, '#4c2418');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, w, h);

  // Welded steel plate grid & rust streaks
  for (let i = 0; i < 420; i++) {
    const rx = hash(i * 11.7) * w;
    const ry = hash(i * 29.3) * h;
    const rw = 8 + hash(i * 7.3) * 44;
    const rh = 18 + hash(i * 19.1) * 90;
    const colors = ['rgba(154, 72, 34, 0.35)', 'rgba(82, 34, 18, 0.32)', 'rgba(180, 95, 45, 0.22)', 'rgba(52, 42, 38, 0.28)'];
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(rx, ry, rw, rh);

    bctx.fillStyle = i % 2 === 0 ? 'rgba(210,210,210,0.22)' : 'rgba(55,55,55,0.25)';
    bctx.fillRect(rx, ry, rw, rh);
  }

  // Horizontal & vertical welded tank ring seams
  ctx.strokeStyle = 'rgba(32,16,10,0.52)';
  ctx.lineWidth = 3;
  bctx.strokeStyle = '#e8e8e8';
  bctx.lineWidth = 3;
  for (let y = 64; y < h; y += 85) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y);
    bctx.stroke();
  }
  for (let x = 0; x < w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Paint vertical weathered cream-white characters on BOTH front and side quadrants so visible from multiple angles
  const chars = Array.from(verticalText);
  for (const centerX of [w * 0.25, w * 0.75]) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 246, 232, 0.92)';
    ctx.shadowColor = 'rgba(35, 14, 8, 0.65)';
    ctx.shadowBlur = 10;
    ctx.font = '900 76px "Microsoft YaHei", "PingFang SC", serif';
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, centerX, 95 + idx * 96);
    });
    ctx.restore();
  }

  return {
    map: makeTex(colCanvas, 1, 1, true),
    bumpMap: makeTex(bumpCanvas, 1, 1, false),
  };
}

/**
 * Iconic weathered raw concrete 5-grain silo texture ("稷 / 黍 / 稻 / 麦 / 菽")
 * matching the real Douyin hero photograph!
 */
export function createGrainSiloPBR(
  char: string,
  englishLabel: string,
  charColor: string,
  plantColor: string
): PBRMapSet {
  const w = 512;
  const h = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  // Weathered pale concrete gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#c6cbd0');
  grad.addColorStop(0.5, '#d5d8dc');
  grad.addColorStop(1, '#9fa6ae');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, w, h);

  // Vertical concrete rain streaks & aged patina
  for (let i = 0; i < 160; i++) {
    const x = hash(i * 19.3) * w;
    const bw = 4 + hash(i * 7.7) * 18;
    const bh = 80 + hash(i * 13.1) * 320;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(110,120,130,0.14)' : 'rgba(245,248,252,0.16)';
    ctx.fillRect(x, hash(i * 3.1) * 90, bw, bh);
    bctx.fillStyle = i % 2 === 0 ? 'rgba(65,65,65,0.18)' : 'rgba(170,170,170,0.18)';
    bctx.fillRect(x, hash(i * 3.1) * 90, bw, bh);
  }

  // Horizontal concrete formwork bands
  ctx.strokeStyle = 'rgba(85, 92, 102, 0.28)';
  ctx.lineWidth = 2;
  for (let y = 48; y < h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Paint the signature grain mural on the front-facing cylinder arc (u around 0.25 & 0.75)
  for (const cx of [w * 0.25, w * 0.75]) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Small red/brown English grain word above character
    ctx.fillStyle = '#b91c1c';
    ctx.font = '700 22px "Inter", Arial, sans-serif';
    ctx.fillText(englishLabel, cx, 118);

    // Bold painted traditional character
    ctx.fillStyle = charColor;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 4;
    ctx.font = '900 108px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.strokeText(char, cx, 212);
    ctx.fillText(char, cx, 212);

    // Botanical grain stalk illustration beneath
    ctx.strokeStyle = plantColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, 445);
    ctx.quadraticCurveTo(cx - 10, 365, cx + 6, 295);
    ctx.stroke();

    ctx.fillStyle = plantColor;
    for (let k = 0; k < 7; k++) {
      const sy = 310 + k * 15;
      ctx.beginPath();
      ctx.ellipse(cx - 12, sy, 12, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 15, sy + 6, 12, 5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    map: makeTex(colCanvas, 1, 1, true),
    bumpMap: makeTex(bumpCanvas, 1, 1, false),
  };
}

/**
 * Multi-pane black-steel industrial window facade texture with realistic interior depth,
 * warm pendant lamp gradient, mullions, and diagonal glass sky reflection.
 */
export function createIndustrialWindowTexture(arched = false, warmHex = '#ffcf70'): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const size = 256;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const ctx = col.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = size;
  em.height = size;
  const ectx = em.getContext('2d')!;

  // Dark weathered iron frame surround + stone sill at bottom
  ctx.fillStyle = '#1e2229';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#68645e';
  ctx.fillRect(4, size - 16, size - 8, 12);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  const clipGlass = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    if (arched) {
      c.moveTo(16, size - 18);
      c.lineTo(16, size * 0.42);
      c.arc(size / 2, size * 0.42, size / 2 - 16, Math.PI, 0, false);
      c.lineTo(size - 16, size - 18);
      c.closePath();
    } else {
      c.rect(16, 16, size - 32, size - 34);
    }
    c.clip();
  };

  // Daytime realistic dark-tinted glass with warm room depth & subtle diagonal reflection
  ctx.save();
  clipGlass(ctx);
  const roomGrad = ctx.createLinearGradient(0, 16, 0, size - 18);
  roomGrad.addColorStop(0, '#1f2937');
  roomGrad.addColorStop(0.38, '#3b2f28');
  roomGrad.addColorStop(0.75, '#6b4c35');
  roomGrad.addColorStop(1, '#29221e');
  ctx.fillStyle = roomGrad;
  ctx.fillRect(0, 0, size, size);

  // Interior warm pendant lamp halo
  const lampHalo = ctx.createRadialGradient(size * 0.5, size * 0.42, 4, size * 0.5, size * 0.48, 88);
  lampHalo.addColorStop(0, 'rgba(255, 226, 160, 0.85)');
  lampHalo.addColorStop(0.45, 'rgba(234, 150, 70, 0.35)');
  lampHalo.addColorStop(1, 'rgba(20, 18, 22, 0)');
  ctx.fillStyle = lampHalo;
  ctx.fillRect(0, 0, size, size);

  // Diagonal exterior sky reflection streak on glass
  ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
  ctx.beginPath();
  ctx.moveTo(20, size);
  ctx.lineTo(95, 12);
  ctx.lineTo(132, 12);
  ctx.lineTo(56, size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Emissive interior glow (soft warm room glow, NOT flat solid yellow!)
  ectx.save();
  clipGlass(ectx);
  const glowGrad = ectx.createRadialGradient(size * 0.5, size * 0.45, 6, size * 0.5, size * 0.55, 115);
  glowGrad.addColorStop(0, '#ffe8b0');
  glowGrad.addColorStop(0.45, warmHex);
  glowGrad.addColorStop(0.85, '#7c3f18');
  glowGrad.addColorStop(1, '#1c120c');
  ectx.fillStyle = glowGrad;
  ectx.fillRect(0, 0, size, size);
  ectx.restore();

  // Crisp slim steel casement mullions (3x3 panes)
  const drawGrid = (c: CanvasRenderingContext2D) => {
    c.strokeStyle = '#15181e';
    c.lineWidth = 5;
    for (const x of [86, 170]) {
      c.beginPath();
      c.moveTo(x, 14);
      c.lineTo(x, size - 16);
      c.stroke();
    }
    for (const y of [92, 166]) {
      c.beginPath();
      c.moveTo(14, y);
      c.lineTo(size - 14, y);
      c.stroke();
    }
    c.lineWidth = 8;
    c.strokeRect(14, 14, size - 28, size - 30);
  };
  drawGrid(ctx);
  drawGrid(ectx);

  return {
    map: makeTex(col, 1, 1, true),
    emissiveMap: makeTex(em, 1, 1, true),
  };
}

/**
 * Vintage black-on-white analog clock face for the Twin White Silo Towers.
 */
export function createClockFaceTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  // Hour tick marks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = i % 3 === 0 ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }

  // Clock hands (~10:10 iconic pose)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(84, 92);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(180, 82);
  ctx.stroke();

  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();

  return makeTex(canvas, 1, 1, true);
}

/**
 * Iconic 2-story ivy-covered red-brick "郑 州" check-in wall texture with "山河祖国" seal.
 */
export function createZhengzhouIvyWallTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Brick background
  ctx.fillStyle = '#5a443b';
  ctx.fillRect(0, 0, w, h);
  for (let r = 0; r < 28; r++) {
    const off = (r % 2) * 24;
    for (let c = -1; c <= 11; c++) {
      const s = 0.8 + hash(r * 23 + c * 17) * 0.32;
      const col = new THREE.Color('#a44230').multiplyScalar(s);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(c * 48 + off + 1.5, r * 18.2 + 1.5, 45, 15.5);
    }
  }

  // Dark steel downpipe & cascading green ivy right down the middle
  ctx.fillStyle = '#27272a';
  ctx.fillRect(w / 2 - 4, 0, 8, h);
  for (let i = 0; i < 65; i++) {
    const y = (i / 65) * h * 0.88;
    const x = w / 2 + (hash(i * 19) - 0.5) * 44;
    ctx.fillStyle = i % 2 === 0 ? '#2f6d36' : '#4a8c44';
    ctx.beginPath();
    ctx.arc(x, y, 7 + hash(i * 7) * 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Giant bold "郑 州" painted characters
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#fff5e9';
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 8;
  ctx.font = '900 170px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
  ctx.strokeText('郑', w * 0.26, h * 0.42);
  ctx.fillText('郑', w * 0.26, h * 0.42);
  ctx.strokeText('州', w * 0.74, h * 0.42);
  ctx.fillText('州', w * 0.74, h * 0.42);

  // Red seal "山河祖国"
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(w * 0.84, h * 0.64, 52, 52);
  ctx.fillStyle = '#fff7ed';
  ctx.font = '700 18px "Microsoft YaHei", serif';
  ctx.fillText('山河', w * 0.84 + 26, h * 0.64 + 17);
  ctx.fillText('祖国', w * 0.84 + 26, h * 0.64 + 38);

  // Bottom dark wainscot + 1952 subtitle
  ctx.fillStyle = 'rgba(24,24,28,0.78)';
  ctx.fillRect(0, h * 0.82, w, h * 0.18);
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 28px "Inter", "Microsoft YaHei", sans-serif';
  ctx.fillText('ZHENGZHOU MEMORY · 1952', w / 2, h * 0.91);

  return makeTex(canvas, 1, 1, true);
}

/**
 * Clean sign / neon / wooden plaque texture generator.
 */
export function createSignTexture(
  text: string,
  opts: {
    width?: number;
    height?: number;
    bg?: string;
    border?: string;
    color?: string;
    glow?: string;
    vertical?: boolean;
    fontSize?: number;
    subtext?: string;
  } = {}
): THREE.CanvasTexture {
  const {
    width = 512,
    height = 192,
    bg = '#1c1917',
    border = 'rgba(251, 191, 36, 0.45)',
    color = '#fef3c7',
    glow = '#f97316',
    vertical = false,
    fontSize = 84,
    subtext,
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  if (bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, width - 12, height - 12);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.font = `900 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;

  if (vertical) {
    const chars = Array.from(text);
    const step = (height - 40) / chars.length;
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, width / 2, 20 + step * idx + step / 2);
    });
  } else {
    ctx.fillText(text, width / 2, subtext ? height * 0.42 : height / 2);
    if (subtext) {
      ctx.shadowBlur = 8;
      ctx.font = `700 ${Math.round(fontSize * 0.34)}px "Microsoft YaHei", sans-serif`;
      ctx.fillStyle = '#fde68a';
      ctx.fillText(subtext, width / 2, height * 0.78);
    }
  }

  return makeTex(canvas, 1, 1, true);
}

/**
 * Weathered asphalt / stone courtyard ground PBR texture with realistic subtle grit and paving tiles.
 */
export function createUrbanGroundPBR(): PBRMapSet {
  const size = 512;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const ctx = col.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bctx = bump.getContext('2d')!;

  ctx.fillStyle = '#474c54';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle stone paving slabs
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Asphalt / stone aggregate grain
  for (let i = 0; i < 3600; i++) {
    const x = hash(i * 17.3) * size;
    const y = hash(i * 31.7) * size;
    const v = Math.round(52 + hash(i * 9.1) * 44);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(x, y, 3, 3);

    const bv = Math.round(90 + hash(i * 23.1) * 90);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 3, 3);
  }

  return {
    map: makeTex(col, 16, 16, true),
    bumpMap: makeTex(bump, 16, 16, false),
  };
}

/**
 * Realistic weathered timber planks PBR texture (plank joints, wood grain fibers, nail heads).
 */
export function createWoodPlanksPBR(repeatX = 2, repeatY = 2): PBRMapSet {
  const size = 512;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const ctx = col.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bctx = bump.getContext('2d')!;

  ctx.fillStyle = '#5a3c28';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  const planks = 10;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const tone = 0.84 + hash(p * 19.7) * 0.3;
    const base = new THREE.Color('#6a462f').multiplyScalar(tone);
    ctx.fillStyle = `#${base.getHexString()}`;
    ctx.fillRect(0, y + 2, size, ph - 3);

    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y + 2, size, ph - 3);

    for (let g = 0; g < 22; g++) {
      const gy = y + 3 + hash(p * 41 + g) * (ph - 6);
      ctx.fillStyle = g % 2 === 0 ? 'rgba(35, 20, 10, 0.22)' : 'rgba(165, 118, 78, 0.14)';
      ctx.fillRect(0, gy, size, 1.5);
    }

    const jx = ((p * 173 + 80) % (size - 80)) + 40;
    ctx.fillStyle = '#24160e';
    ctx.fillRect(jx, y, 2.5, ph);

    ctx.fillStyle = '#22140c';
    ctx.fillRect(0, y, size, 2.2);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y, size, 2.5);
  }

  return {
    map: makeTex(col, repeatX, repeatY, true),
    bumpMap: makeTex(bump, repeatX, repeatY, false),
  };
}

/**
 * Weathered stained architectural concrete PBR texture (expansion seams, aggregate, aged patina).
 */
export function createWeatheredConcretePBR(baseHex = '#9aa1aa', repeatX = 2, repeatY = 2): PBRMapSet {
  const size = 512;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const ctx = col.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bctx = bump.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = hash(i * 13.7) * size;
    const y = hash(i * 27.9) * size;
    const r = 10 + hash(i * 7.1) * 42;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(60, 65, 72, 0.13)' : 'rgba(230, 234, 238, 0.1)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = i % 2 === 0 ? 'rgba(60,60,60,0.22)' : 'rgba(180,180,180,0.22)';
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  ctx.strokeStyle = 'rgba(40, 44, 52, 0.48)';
  ctx.lineWidth = 2.5;
  bctx.strokeStyle = '#242424';
  bctx.lineWidth = 3;
  for (let i = 0; i <= size; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i, size);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, i);
    bctx.lineTo(size, i);
    bctx.stroke();
  }

  return {
    map: makeTex(col, repeatX, repeatY, true),
    bumpMap: makeTex(bump, repeatX, repeatY, false),
  };
}

/**
 * High-detail alpha-cutout sycamore / plane-tree leaf cluster bough texture!
 */
export function createFoliageCanopyTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = '#3e2d20';
  ctx.lineWidth = 5;
  for (let b = 0; b < 6; b++) {
    const angle = (b / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(size / 2, size / 2);
    ctx.lineTo(size / 2 + Math.cos(angle) * 165, size / 2 + Math.sin(angle) * 165);
    ctx.stroke();
  }

  const leafPalette = [
    '#2d5a30',
    '#386c38',
    '#477d40',
    '#558b46',
    '#67994c',
    '#7c9440',
    '#244827',
  ];

  for (let i = 0; i < 360; i++) {
    const rDist = Math.pow(hash(i * 11.3), 0.62) * 222;
    const theta = hash(i * 27.1) * Math.PI * 2;
    const lx = size / 2 + Math.cos(theta) * rDist;
    const ly = size / 2 + Math.sin(theta) * rDist;
    const rot = hash(i * 41.7) * Math.PI * 2;
    const lw = 18 + hash(i * 19.9) * 20;
    const lh = 14 + hash(i * 31.3) * 16;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = leafPalette[i % leafPalette.length];
    ctx.strokeStyle = 'rgba(20, 38, 20, 0.45)';
    ctx.lineWidth = 1.2;

    ctx.beginPath();
    ctx.moveTo(0, -lh);
    ctx.lineTo(lw * 0.45, -lh * 0.35);
    ctx.lineTo(lw, -lh * 0.2);
    ctx.lineTo(lw * 0.55, lh * 0.35);
    ctx.lineTo(lw * 0.35, lh);
    ctx.lineTo(0, lh * 0.65);
    ctx.lineTo(-lw * 0.35, lh);
    ctx.lineTo(-lw * 0.55, lh * 0.35);
    ctx.lineTo(-lw, -lh * 0.2);
    ctx.lineTo(-lw * 0.45, -lh * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Soft radial fake Ambient Occlusion (AO) contact shadow decal placed beneath buildings & stages.
 */
export function createContactAOTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 64);
  grad.addColorStop(0, 'rgba(6, 8, 14, 0.72)');
  grad.addColorStop(0.65, 'rgba(6, 8, 14, 0.36)');
  grad.addColorStop(1, 'rgba(6, 8, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
