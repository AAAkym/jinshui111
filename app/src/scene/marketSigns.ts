import * as THREE from 'three';
import type { Shop } from '../market/catalog';
import aura from './materials/aura.jpg?inline';
import puzzle from './materials/puzzle.jpg?inline';
import book from './materials/book.jpg?inline';
import childhood from './materials/childhood.jpg?inline';

export const shopPhotos: Partial<Record<string, string>> = { aura, puzzle, book, childhood };

// Corners of the shop fascia, clockwise, in the four original 2000 × 1500 site photos.
// Only the lettering/lightbox goes on the sign. Windows, goods and doors have their own depth.
type Quad = [number, number, number, number, number, number, number, number];
const fascia: Record<string, Quad> = {
  aura: [601, 360, 1366, 375, 1364, 657, 605, 645],
  puzzle: [10, 452, 1541, 216, 1588, 660, 9, 788],
  book: [244, 677, 1768, 538, 1788, 860, 217, 954],
  childhood: [971, 311, 1812, 517, 1883, 852, 975, 631],
};

/** Sample a tilted, perspective-compressed rectangle on an evenly divided sign face. */
function signGeometry(w: number, h: number, quad: Quad) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = quad;
  const ax = x1 - x2, ay = y1 - y2, bx = x3 - x2, by = y3 - y2;
  const dx = x0 - x1 + x2 - x3, dy = y0 - y1 + y2 - y3;
  const det = ax * by - bx * ay;
  const p = (dx * by - bx * dy) / det, q = (ax * dy - dx * ay) / det;
  const face = new THREE.PlaneGeometry(w, h, 24, 8);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; ++i) {
    const u = uv.getX(i), v = 1 - uv.getY(i), d = 1 + p * u + q * v;
    const project = (a: number, b: number, c: number) =>
      (a + (b * (1 + p) - a) * u + (c * (1 + q) - a) * v) / d;
    uv.setXY(i, project(x0, x1, x3) / 2000, 1 - project(y0, y1, y3) / 1500);
  }
  return face;
}

function paintedSign(shop: Shop, style: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const light = style % 3 === 1;
  const ink = light ? '#25231d' : '#fff2d7';
  ctx.fillStyle = light ? '#f7edd4' : shop.color;
  ctx.fillRect(0, 0, 1024, 192);
  if (!light) {
    ctx.fillStyle = 'rgba(20,14,11,.36)';
    ctx.fillRect(0, 0, 1024, 192);
  }
  ctx.strokeStyle = light ? shop.color : '#e6bb81';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 1004, 172);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.font = style % 2 === 0 ? '900 96px "Noto Serif CJK SC", serif' : 'bold 94px sans-serif';
  ctx.fillText(shop.name, 512, 78, 920);
  ctx.font = '600 28px sans-serif';
  ctx.fillText(shop.zone + '     /     ' + shop.category, 512, 149, 860);
  return new THREE.CanvasTexture(canvas);
}

function doorPoster(shop: Shop) {
  const canvas = document.createElement('canvas');
  canvas.width = 344;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const tone = shop.color;
  ctx.fillStyle = '#ffefcc';
  ctx.fillRect(0, 0, 344, 512);
  ctx.fillStyle = tone;
  ctx.fillRect(16, 16, 312, 480);
  ctx.strokeStyle = '#ffefcc';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 296, 464);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffefcc';
  ctx.font = '600 23px sans-serif';
  ctx.fillText('Z H E N G Z H O U', 172, 78);
  ctx.beginPath();
  ctx.arc(172, 193, 76, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tone;
  ctx.font = '900 91px serif';
  ctx.fillText(shop.tags[0][0].toUpperCase(), 172, 225);
  ctx.fillStyle = '#ffefcc';
  ctx.font = 'bold 50px sans-serif';
  ctx.fillText(shop.tags[0], 172, 352, 269);
  ctx.font = '500 30px sans-serif';
  ctx.fillText(shop.tags.slice(1, 3).join(' / '), 172, 423, 262);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.817),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  return mesh;
}

// Recessed rear lightboxes, seen through the glass entry, sampled from merchandise in the same photo.
const display: Record<string, Quad> = {
  book: [840, 1012, 1304, 993, 1319, 1499, 831, 1499],
  aura: [756, 736, 1030, 733, 1035, 1010, 755, 1012],
  childhood: [745, 922, 1077, 927, 1076, 1328, 744, 1353],
  puzzle: [594, 963, 762, 942, 747, 1236, 583, 1238],
};

export function mountSign(front: THREE.Group, shop: Shop, style: number, width: number, height: number,
  z: number, doorX: number, door: number) {
  const image = shopPhotos[shop.id];
  const map = image ? new THREE.TextureLoader().load(image) : paintedSign(shop, style);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const sign = new THREE.Mesh(
    image ? signGeometry(width, height, fascia[shop.id]) : new THREE.PlaneGeometry(width, height), mat,
  );
  sign.position.set(0, 3.19 + height / 2, z);
  front.add(sign);
  const rear = image
    ? new THREE.Mesh(signGeometry(door - 0.076, 2.56, display[shop.id]), mat)
    : doorPoster(shop);
  rear.position.set(doorX, image ? 1.55 : 1.62, 0.48);
  front.add(rear);
  if (shop.id === 'childhood') {
    // Separate lit entrance marquee to the left of the broad green sign.
    const marquee = new THREE.Mesh(signGeometry(2.42, 0.9, [307, 350, 968, 457, 953, 676, 301, 590]), mat);
    marquee.position.set(-width / 2 + 0.02, 3.741, z + 0.55);
    front.add(marquee);
    sign.position.x = 1.25;
  }
}
