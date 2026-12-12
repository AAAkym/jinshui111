import * as THREE from 'three';
import type { Shop } from '../market/catalog';
import { mountSign, shopPhotos } from './marketSigns';

// The repeated parts of a bay share geometry and materials, including the stocked shelves.
const unitBox = new THREE.BoxGeometry();
const round = new THREE.CylinderGeometry(0.46, 0.5, 1, 12);
const bulb = new THREE.SphereGeometry(0.5, 10, 6);
const metal = new THREE.MeshStandardMaterial({ metalness: 0.13, roughness: 0.69 });
const glass = new THREE.MeshStandardMaterial({
  color: '#c3e9ff', metalness: 0.45, roughness: 0.22, transparent: true, opacity: 0.19, depthWrite: false,
});
const lit = new THREE.MeshBasicMaterial({ toneMapped: false });
const iron = '#282828', brass = '#b18954', ivory = '#f8e6c6', walnut = '#88502e';
const products = ['#e6c684', '#b03c26', '#e8e2d5', '#4b999f', '#395268', '#d27d48', '#b8bd89'];

type Part = [THREE.Matrix4, THREE.Color];
class Bay {
  private parts = new Map<THREE.Material, Map<THREE.BufferGeometry, Part[]>>();
  private pose = new THREE.Object3D();

  add(color: string, w: number, h: number, d: number, x: number, y: number, z: number,
      shape: THREE.BufferGeometry = unitBox, surface: THREE.Material = metal, pitch = 0, roll = 0, yaw = 0) {
    this.pose.position.set(x, y, z);
    this.pose.scale.set(w, h, d);
    this.pose.rotation.set(pitch, yaw, roll);
    this.pose.updateMatrix();
    const batches = this.parts.get(surface) ?? new Map<THREE.BufferGeometry, Part[]>();
    const pieces = batches.get(shape) ?? [];
    pieces.push([this.pose.matrix.clone(), new THREE.Color(color)]);
    batches.set(shape, pieces);
    this.parts.set(surface, batches);
  }

  finish(front: THREE.Group) {
    for (const [surface, batches] of this.parts) {
      for (const [shape, pieces] of batches) {
        const batch = new THREE.InstancedMesh(shape, surface, pieces.length);
        pieces.forEach(([matrix, color], i) => {
          batch.setMatrixAt(i, matrix);
          batch.setColorAt(i, color);
        });
        batch.castShadow = batch.receiveShadow = surface === metal;
        front.add(batch);
      }
    }
  }
}

function displayWindow(bay: Bay, shop: Shop, x: number, w: number, style: number) {
  const book = shop.id === 'book', phone = shop.id === 'aura';
  const bar = shop.category === '茶饮' || shop.category === '餐饮' || shop.id === 'melody';
  const light = phone ? '#c9f1ff' : '#ffd399';
  bay.add(phone ? '#77909e' : '#925c2b', w - 0.06, 2.5, 0.12, x, 1.52, 0.44);
  for (const side of [-1, 1]) {
    bay.add(light, 0.017, 1.814, 0.03, x + side * (w / 2 - 0.128), 1.789, 0.827, unitBox, lit);
  }
  const levels = phone ? 5 : bar ? 2 : 3;
  for (let row = 0; row < levels; row++) {
    const y = 0.95 + row * (phone ? 0.329 : 0.53);
    bay.add(phone ? '#c9cdd6' : walnut, w - 0.12, 0.046, 0.48, x, y, 0.7);
    bay.add(light, w - 0.21, 0.019, 0.044, x, y - 0.036, 0.913, unitBox, lit);
    const n = Math.floor((w - 0.26) / (book ? 0.129 : phone ? 0.238 : 0.276));
    if (shop.id === 'flower') {
      for (let i = -1; i <= 1; i++) {
        const stem = x + i * (w * 0.285);
        bay.add('#467344', 0.169, 0.187, 0.176, stem, y + 0.109, 0.733, round);
        for (let j = 0; j < 4; j++) bay.add(['#ec8d6c', '#f9da99', '#e75a90'][row], 0.143, 0.132, 0.13,
          stem + Math.sin(j * 4) * 0.1, y + 0.251 + (j % 2) * 0.082, 0.75 + Math.cos(j * 5) * 0.079, bulb);
      }
      continue;
    }
    for (let i = 0; i < n; i++) {
      const j = i * 5 + row * 7 + Math.floor(i * row * 1.5) + style;
      const tint = products[(j + row) % products.length];
      const px = x + (i - n / 2 + 0.5) * (w - 0.27) / n;
      const h = (book ? 0.26 : phone ? 0.225 : 0.16) + (j % 5) * (phone ? 0.005 : 0.03);
      if (bar) {
        bay.add(tint, 0.138, h, 0.138, px, y + 0.022 + h / 2, 0.738, round);
        bay.add(cream(j), 0.143, 0.078, 0.143, px, y + 0.10, 0.738, round);
        bay.add('#45443b', 0.073, 0.072, 0.073, px, y + h + 0.052, 0.738, round);
      } else {
        const depth = phone ? 0.042 : book ? 0.235 : 0.144;
        bay.add(tint, book ? 0.103 : 0.164, h, depth, px, y + 0.023 + h / 2, 0.702);
        bay.add(phone ? iron : cream(j), phone ? 0.05 : 0.079, phone ? 0.05 : 0.032, 0.014,
          px - (phone ? 0.042 : 0), y + h - 0.04, 0.702 + depth / 2);
      }
    }
  }
  bay.add(phone ? '#abbcc9' : walnut, w, 0.7, 0.59, x, 0.565, 1.12);
  bay.add(phone ? '#f5f5f0' : brass, w + 0.055, 0.064, 0.69, x, 0.943, 1.12);
  bay.add('#f4f7fc', w - 0.04, 2.48, 0.018, x, 1.59, 1.494, unitBox, glass);
  for (const offset of [-0.21, 0.21]) {
    const px = x + offset * w;
    if (bar) {
      bay.add('#302520', 0.024, 0.49, 0.024, px, 2.701, 1.17);
      bay.add(brass, 0.32, 0.18, 0.32, px, 2.442, 1.17, round);
      bay.add(light, 0.174, 0.128, 0.174, px, 2.35, 1.17, bulb, lit);
      bay.add(cream(style), 0.136, 0.171, 0.136, px, 1.06, 1.19, round);
    } else if (phone || book) {
      bay.add(phone ? '#628498' : '#f3d19e', 0.26, 0.36, 0.048, px, 1.148, 1.28, unitBox, metal, -0.19);
      bay.add(iron, 0.24, 0.051, 0.22, px, 0.989, 1.28);
    }
  }
}

function cream(i: number) {
  return i % 3 ? ivory : '#e6a255';
}

function planter(bay: Bay, x: number, y: number, z: number, scale: number) {
  bay.add('#3c5346', 0.45 * scale, 0.44 * scale, 0.45 * scale, x, y + 0.22 * scale, z, round);
  for (let i = -3; i <= 3; i++) {
    bay.add(i % 2 ? '#728938' : '#49632d', 0.12 * scale, 0.65 * scale, 0.185 * scale,
      x + i * 0.074 * scale, y + (0.65 - Math.abs(i) * 0.037) * scale, z + 0.1 * scale * Math.cos(i * 4),
      bulb, metal, Math.cos(i * 5) * 0.53, -i * 0.3);
  }
}

/** Brand-specific structures beyond the common brick hall. Coordinates are metres from its outer wall. */
function fieldDetails(bay: Bay, id: string, w: number, top: number) {
  if (id === 'childhood') {
    bay.add('#2b4139', 2.52, 1.16, 0.61, -w / 2 + 1.25, 3.67, 2.15);
    // Incandescent trim, poster transoms and the string of cloth pennants.
    for (let j = 0; j < 28; j++) {
      const x = ((j + 0.5) / 28 - 0.5) * w;
      bay.add(j % 2 ? '#ffcd94' : '#f1765b', 0.089, 0.076, 0.035, x, top + 0.04, 1.99, unitBox, lit);
      const tint = products[j % products.length];
      bay.add(tint, w / 28 - 0.027, 0.266, 0.089, x, 2.79, 1.579, unitBox, lit);
      bay.add(iron, 0.105, 0.122, 0.04, x, 2.79, 1.637, bulb);
    }
    for (let j = -4; j <= 4; j++) {
      const y = top + 0.32 + j * j * 0.024;
      bay.add(j % 3 ? '#51302a' : '#7d2419', 0.48, 0.49, 0.024, j * 0.79, y, 1.91, unitBox, metal, 0.1, j * -0.036);
      bay.add('#e9c693', 0.2, 0.21, 0.021, j * 0.79, y, 1.932, unitBox, metal, 0.1, 0.65);
      bay.add(walnut, 0.87, 0.035, 0.038, j * 0.79, y + 0.259, 1.91, unitBox, metal, 0, 0.061 * j);
    }
    // Red concession cart with two wheels.
    const x = -w * 0.292;
    bay.add('#c32b1d', 1.01, 0.61, 0.46, x, 0.733, 1.9);
    bay.add('#eed7aa', 1.05, 0.095, 0.5, x, 1.08, 1.9);
    for (const end of [-0.37, 0.37]) {
      bay.add(iron, 0.38, 0.08, 0.38, x + end, 0.45, 2.14, round, metal, Math.PI / 2);
      bay.add(brass, 0.18, 0.02, 0.18, x + end, 0.45, 2.19, round, metal, Math.PI / 2);
      bay.add('#bc2f21', 0.045, 0.57, 0.045, x + end, 1.32, 1.85);
    }
    bay.add('#c53521', 1.06, 0.12, 0.53, x, 1.59, 1.85);
  } else if (id === 'book') {
    for (const side of [-1, 1]) {
      bay.add('#9c8057', 2.35, 0.074, 0.51, side * w * 0.302, 0.92, 1.77);
      for (const i of [-1, 0, 1]) planter(bay, side * w * 0.302 + i * 0.511, 0.96, 1.74, 0.52);
    }
    // Freestanding turquoise postcard rack and planter at the entry.
    for (const side of [-1, 1]) bay.add('#127693', 0.068, 1.55, 0.09, 1.34 + side * 0.43, 1.031, 2.175);
    for (let row = 0; row < 4; row++) {
      bay.add('#24849d', 0.93, 0.084, 0.18, 1.34, 0.59 + row * 0.33, 2.2);
      for (const j of [-1, 0, 1]) bay.add(products[row + j + 1], 0.205, 0.185, 0.025,
        1.34 + j * 0.248, 0.699 + row * 0.33, 2.21, unitBox, metal, -0.19, j * 0.118);
    }
  } else if (id === 'aura') {
    // The large free-standing phone case and pastel bow from the stall photograph.
    const x = -w * 0.475;
    bay.add('#dde5dc', 0.77, 1.75, 0.188, x, 1.205, 2.19);
    bay.add('#e3e2d7', 1.16, 0.13, 0.82, x, 0.321, 2.19, round);
    for (const [a, b] of [[-0.215, 1.933], [-0.215, 1.703], [0.005, 1.824]]) {
      bay.add(iron, 0.147, 0.121, 0.147, x + a, b, 2.296, round, metal, Math.PI / 2);
    }
    for (const dir of [-1, 1]) {
      bay.add(dir === 1 ? '#a2d9eb' : '#ebbda0', 0.71, 0.3, 0.17, x + dir * 0.312, 1.271, 2.369, bulb, metal, 0, dir * 0.45);
      bay.add('#ead4cb', 0.197, 0.656, 0.07, x + dir * 0.115, 0.899, 2.325, unitBox, metal, 0, dir * 0.36);
    }
  } else if (id === 'puzzle') {
    for (let row = 0; row < 7; row++) bay.add('#fff5c8', 4.66, 0.019, 0.06, 0.44, 3.017, 1.71 + row * 0.125, unitBox, lit);
    for (const end of [-1, 1]) {
      bay.add('#ffcb79', w - 0.12, 0.027, 0.065, 0, end < 0 ? 3.186 : top, 1.972, unitBox, lit);
      bay.add('#f4dcab', 0.021, 2.32, 0.081, end * (w / 2 - 0.35), 1.76, 1.617, unitBox, lit);
    }
    bay.add('#282420', 0.91, 1.41, 0.891, 2.49, 0.955, 2.164, round);
    // A miniature five-tier display model in its clear bell case.
    for (let i = 0; i < 5; i++) {
      bay.add('#f4b62d', 0.21 - i * 0.023, 0.106, 0.18, 2.49, 1.714 + i * 0.124, 2.164, unitBox, lit);
      bay.add('#7c3215', 0.5 - i * 0.066, 0.04, 0.47 - i * 0.068, 2.49, 1.759 + i * 0.124, 2.164);
    }
    bay.add('#fff7cb', 0.951, 1.156, 0.951, 2.49, 1.917, 2.164, bulb, glass);
  }
}

export function assembleFront(shop: Shop, width: number, style: number) {
  const front = new THREE.Group();
  front.name = shop.zone + ' · ' + shop.name;
  const bay = new Bay();
  const tint = shop.color;
  const phone = shop.id === 'aura';
  const trim = phone ? '#c7d2d9' : shop.id === 'book' ? '#85482a' : shop.id === 'childhood' ? '#28564c' : iron;
  const height = ({ aura: 1.824, book: 1.64, childhood: 1.99, puzzle: 1.941 } as Record<string, number>)[shop.id] ?? (width - 0.11) * 0.19;
  const top = 3.19 + height;
  const w = width;
  const half = width / 2;
  const door = phone ? 1.61 : 1.878;
  const doorX = shop.id === 'childhood' ? -0.574 : shop.id === 'puzzle' ? 0.467 : (style % 3 - 1) * 0.42;
  const warm = phone ? '#cef2ff' : '#ffcf82';
  bay.add('#675c52', w + 0.44, 0.17, 2.81, 0, 0.087, 1.405);
  bay.add('#a59584', w + 0.21, 0.096, 2.354, 0, 0.209, 1.18);
  bay.add(trim, w, top, 0.28, 0, top / 2, 0.181);
  bay.add(trim, w + 0.08, height + 0.12, 1.863, 0, (top + 3.19) / 2, 1.0);
  bay.add(trim, w + 0.16, 0.08, 2.045, 0, top + 0.091, 1.03);
  bay.add(iron, w + 0.08, 0.107, 2.41, 0, 3.093, 1.221);
  bay.add(warm, w - 0.076, 0.031, 0.048, 0, 3.039, 2.392, unitBox, lit);
  bay.add(trim, w, 0.189, 0.59, 0, 2.94, 1.297);
  // Keep the entry set back behind the lit showcases. The glass door sections sit at different depths.
  bay.add(phone ? '#587382' : '#774626', door, 2.809, 0.068, doorX, 1.614, 0.351);
  for (let j = 0; j < 11; j++) bay.add(phone ? '#a3b5bf' : '#ac7945', 0.047, 2.578, 0.041, doorX + (j - 5) * 0.166, 1.556, 0.419);
  for (const s of [-1, 1]) {
    bay.add(trim, 0.21, 3.1, 1.61, s * (half - 0.096), 1.56, 0.81);
    bay.add(trim, 0.114, 2.761, 1.191, doorX + s * door / 2, 1.587, 0.978);
    bay.add(brass, 0.039, 2.56, 0.069, s * (half - 0.091), 1.597, 1.637);
    const inner = doorX + s * (door / 2 + 0.06);
    const windowWidth = half - 0.21 - Math.abs(inner);
    const center = inner + s * windowWidth / 2;
    displayWindow(bay, shop, center, windowWidth, style);
    bay.add(trim, 0.063, 2.663, 0.083, center, 1.562, 1.543);
    bay.add(trim, windowWidth, 0.069, 0.075, center, 2.621, 1.544);
    const doorDepth = s === 1 ? 1.131 : 0.91;
    bay.add('#b9dded', door / 2 - 0.056, 2.539, 0.035, doorX + s * door / 4, 1.54, doorDepth, unitBox, glass);
    bay.add(trim, 0.058, 2.588, 0.073, doorX + s * 0.034, 1.55, doorDepth);
    bay.add(brass, 0.04, 0.64, 0.041, doorX + s * 0.106, 1.321, doorDepth + 0.063, round);
    bay.add(warm, windowWidth - 0.043, 0.054, 0.078, center, 2.85, 1.154, unitBox, lit);
  }
  for (let i = -3; i <= 3; i++) bay.add(warm, 0.173, 0.035, 0.173, i * w * 0.147, 3.026, 1.922, round, lit);

  mountSign(front, shop, style, shop.id === 'childhood' ? w - 2.53 : w - 0.09, height, 1.948, doorX, door);
  if (shop.id === 'seven') {
    for (const [i, shade] of ['#ff7521', '#157e59', '#db3031'].entries()) {
      bay.add(shade, w, 0.076, 0.045, 0, 2.98 - i * 0.084, 1.66, unitBox, lit);
    }
  }
  if (shop.id === 'melody' || shop.id === 'xr') {
    for (const s of [-1, 1]) {
      const x = s * (half - 0.747);
      bay.add('#1f1b24', 0.702, 1.27, 0.547, x, 0.907, 1.924);
      for (const y of [0.636, 1.262]) {
        bay.add(shop.id === 'xr' ? '#22e6f0' : '#fb82ff', 0.517, 0.041, 0.517, x, y, 2.208, round, lit, Math.PI / 2);
        bay.add('#302a3e', 0.453, 0.051, 0.453, x, y, 2.241, round, metal, Math.PI / 2);
      }
    }
  }
  if (shop.id === 'noodle' || shop.id === 'hotpot') {
    for (const s of [-1, 1]) {
      for (const step of [0, 1]) {
        const x = s * (half - 0.49 - 0.577 * step);
        bay.add('#d5290a', 0.518, 0.621, 0.518, x, 2.176, 2.083, bulb, lit);
        for (const side of [-1, 1]) bay.add(brass, 0.26, 0.113, 0.26, x, 2.176 + side * 0.309, 2.083, round);
        bay.add('#edac1a', 0.065, 0.213, 0.065, x, 1.719, 2.083, round);
      }
    }
  }
  if (shopPhotos[shop.id]) {
    fieldDetails(bay, shop.id, w, top);
  } else if (style % 3 !== 1) {
    const count = style % 3 ? 13 : 2;
    for (let j = 0; j < count; j++) {
      const x = ((j + 0.5) / count - 0.5) * w;
      const fabric = count === 2 || j % 2 === 0 ? tint : ivory;
      bay.add(fabric, w / count + 0.001, 0.042, 1.281, x, 2.90, 2.204, unitBox, metal, 0.289);
      bay.add(fabric, w / count + 0.001, 0.149, 0.049, x, 2.644, 2.803);
    }
    for (const s of [-1, 1]) planter(bay, s * (half - 0.24), 0.256, 2.014, 1);
  } else {
    for (const s of [-1, 1]) {
      bay.add(iron, 0.049, 2.87, 0.064, s * (half - 0.234), 1.627, 2.216);
      bay.add(tint, 0.406, 0.617, 0.414, s * (half - 0.234), 2.42, 2.221, bulb, lit);
      bay.add(brass, 0.191, 0.07, 0.191, s * (half - 0.234), 2.111, 2.222, round);
    }
  }
  bay.finish(front);
  return front;
}
