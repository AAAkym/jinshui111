import * as THREE from 'three';
import wallSealUrl from './materials/wall-seal.webp?inline';
import { brickBox, planarUV, weatherPaving } from './siteSurfaces';

// Hand-drawn from the brush shapes on the photographed wall, including the
// tapered ends on 郑 and the three tall strokes of 州.
const ZHENG = [
  'M76 4 C96 0 133 17 151 36 C172 55 159 81 140 87 C119 94 100 84 100 64 C100 37 91 18 76 4 Z',
  'M182 19 C198 12 223 26 229 41 C210 59 202 79 175 106 L145 105 C162 77 174 41 182 19 Z',
  'M44 100 C68 93 171 98 192 96 L208 80 C219 82 237 101 246 113 L237 127 C183 126 119 127 53 122 Q36 121 44 100 Z',
  'M112 114 C129 111 154 113 174 124 C169 163 171 209 165 243 C150 319 102 404 21 431 C11 435 2 430 6 423 C53 396 94 320 105 248 C112 201 109 154 112 114 Z',
  'M18 192 C60 187 152 192 191 192 C199 188 211 177 219 172 C234 178 250 199 255 216 C241 229 226 224 208 223 L31 222 Q13 222 18 192 Z',
  'M145 232 C185 252 216 278 235 320 C251 356 228 382 210 378 C187 371 186 340 177 321 C165 280 152 262 138 246 Z',
  'M249 65 C260 62 287 74 296 86 C290 165 300 272 292 356 C288 390 283 420 261 430 C245 428 245 411 245 385 C250 290 244 165 249 65 Z',
  'M278 83 L333 88 L348 77 C363 83 377 96 380 108 C354 128 342 153 319 178 C346 206 370 242 372 284 C374 320 351 343 325 346 C308 345 311 328 301 320 L286 312 L290 299 C307 304 325 311 332 298 C345 269 336 230 300 192 C298 185 294 177 300 169 C320 140 329 117 333 106 L281 103 Z',
];

const ZHOU = [
  'M24 118 C33 109 40 114 42 128 C47 165 42 214 30 233 C14 256 -1 240 1 220 C4 197 20 178 24 118 Z',
  'M55 6 C67 2 86 12 89 22 C88 82 92 148 85 211 C80 285 53 350 15 373 C6 379 0 376 4 369 C31 339 45 295 49 233 C55 158 51 83 55 6 Z',
  'M83 163 C99 168 120 181 124 198 C130 219 114 230 105 214 C95 193 88 180 80 172 Z',
  'M103 40 C114 36 129 45 134 55 C131 91 136 128 136 191 C133 229 138 284 132 313 C130 330 112 333 105 326 C99 257 104 167 103 40 Z',
  'M132 163 C146 165 157 182 162 197 C168 213 157 225 150 215 C141 196 134 178 128 174 Z',
  'M155 47 C165 43 185 56 188 66 C186 130 191 185 190 250 C189 287 195 325 187 339 C180 351 163 354 158 343 C158 254 153 185 155 47 Z',
];

function wallPaintTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2560;
  canvas.height = 1152;
  const ctx = canvas.getContext('2d')!;
  const paintGlyph = (strokes: string[], left: number, top: number, sx: number, sy: number) => {
    ctx.save();
    ctx.translate(left, top);
    ctx.scale(sx, sy);
    ctx.fillStyle = '#f5f0e3';
    for (const stroke of strokes) ctx.fill(new Path2D(stroke));
    ctx.restore();
  };

  paintGlyph(ZHENG, 83, 43, 3.22, 2.40);
  paintGlyph(ZHOU, 1574, 92, 4.67, 2.58);

  ctx.globalCompositeOperation = 'destination-out';
  for (let y = 24; y < canvas.height; y += 18) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.105)';
    ctx.fillRect(0, y, canvas.width, 1.1);
  }
  // Paint misses a few pores and mortar recesses, keeping the strokes legible.
  let seed = 1952;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 6300; i++) {
    const x = next() * canvas.width;
    const y = next() * canvas.height;
    const wear = 0.12 + (y / canvas.height) * 0.38 + next() * 0.2;
    ctx.fillStyle = `rgba(0, 0, 0, ${wear})`;
    ctx.fillRect(x, y, 0.8 + next() * 4.2, 0.7 + next() * 2.1);
  }
  ctx.globalCompositeOperation = 'source-over';
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildZhengzhouWall(
  width: number, height: number,
  materials: { brick: THREE.MeshStandardMaterial; stone: THREE.Material; steel: THREE.Material; glass: THREE.Material; leaves: THREE.Material; paving: THREE.MeshStandardMaterial },
) {
  const group = new THREE.Group();
  const face = 0.8;
  const wall = new THREE.Mesh(brickBox(width, height, face * 2, 1.85, 1.87), materials.brick);
  wall.position.y = height / 2;
  wall.castShadow = wall.receiveShadow = true;
  group.add(wall);

  const pavement = materials.paving.clone();
  pavement.depthWrite = true;
  pavement.depthTest = true;
  pavement.color.set('#aab0b1');
  pavement.roughness = 0.79;
  weatherPaving(pavement);
  const forecourt = new THREE.PlaneGeometry(width + 0.25, 7.8);
  planarUV(forecourt, 1.55);
  const paving = new THREE.Mesh(forecourt, pavement);
  paving.rotation.x = -Math.PI / 2;
  paving.position.set(0, 0.109, 4.2);
  paving.receiveShadow = true;
  group.add(paving);

  const paintCenter = new THREE.Vector2(-0.22, 2.92);
  const paintGeometry = new THREE.PlaneGeometry(width * 0.795, 4.65);
  const paintPositions = paintGeometry.attributes.position;
  const mortarUV = [];
  for (let i = 0; i < paintPositions.count; i++) {
    mortarUV.push(
      (paintPositions.getX(i) + paintCenter.x + width / 2) / 1.85,
      (paintPositions.getY(i) + paintCenter.y) / 1.87,
    );
  }
  // Keep the brick relief on UV0 so the wall and the lettering share the
  // same asynchronously loaded normal texture, even on the first aerial frame.
  paintGeometry.setAttribute('uv1', paintGeometry.attributes.uv);
  paintGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(mortarUV, 2));
  const paintMap = wallPaintTexture();
  paintMap.channel = 1;
  const paint = new THREE.Mesh(paintGeometry, new THREE.MeshStandardMaterial({
    map: paintMap,
    normalMap: materials.brick.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    transparent: true,
    alphaTest: 0.28,
    depthWrite: false,
    color: '#f7f2e6',
    roughness: 0.94,
  }));
  paint.position.set(paintCenter.x, paintCenter.y, face + 0.011);
  paint.receiveShadow = true;
  group.add(paint);

  const loader = new THREE.TextureLoader();
  const seal = loader.load(wallSealUrl);
  seal.colorSpace = THREE.SRGBColorSpace;
  seal.anisotropy = 8;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.7), new THREE.MeshStandardMaterial({
    map: seal, alphaTest: 0.35, roughness: 0.94,
  }));
  plaque.position.set(0.48, 2.82, face + 0.02);
  plaque.receiveShadow = true;
  group.add(plaque);

  function box(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Concrete plinth, high steel casements and the old service conduit along the facade.
  box(width, 0.48, 0.11, 0, 0.24, face + 0.025, materials.stone);
  box(width, 0.035, 0.19, 0, 0.496, face + 0.06, materials.stone);
  box(width + 0.06, 0.16, 0.26, 0, height - 0.02, face + 0.02, materials.stone);
  for (const x of [-4.4, 0.68, 5.05]) {
    box(2.08, 0.8, 0.09, x, height - 0.52, face + 0.014, materials.steel);
    const window = new THREE.Mesh(new THREE.PlaneGeometry(1.93, 0.72), materials.glass);
    window.position.set(x, height - 0.52, face + 0.072);
    window.receiveShadow = true;
    group.add(window);
    for (const mullion of [-0.97, -0.326, 0.326, 0.97]) {
      box(0.037, 0.73, 0.055, x + mullion, height - 0.52, face + 0.077, materials.steel);
    }
    box(1.96, 0.042, 0.049, x, height - 0.55, face + 0.081, materials.steel);
    box(2.16, 0.125, 0.25, x, height - 0.955, face + 0.065, materials.stone);
  }

  const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.036, width - 0.22, 9), materials.steel);
  conduit.rotation.z = Math.PI / 2;
  conduit.position.set(0, 4.55, face + 0.05);
  conduit.castShadow = true;
  group.add(conduit);
  for (const x of [-6.7, -3.6, -0.34, 3.1, 6.48]) {
    box(0.095, 0.11, 0.09, x, 4.55, face + 0.042, materials.steel);
  }
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.067, height - 0.55, 10), materials.steel);
  drain.position.set(6.63, (height - 0.55) / 2, face + 0.087);
  drain.castShadow = true;
  group.add(drain);
  for (const y of [0.77, 2.62, 4.78]) box(0.153, 0.056, 0.16, 6.63, y, face + 0.078, materials.steel);

  // Brackets and a sheet-metal canopy at the edge of the photographed facade.
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.13, 0.075, 1.45), materials.steel);
  canopy.rotation.x = 0.08;
  canopy.position.set(5.95, height - 0.15, face + 0.68);
  canopy.castShadow = canopy.receiveShadow = true;
  group.add(canopy);
  for (const x of [5.05, 6.82]) {
    box(0.065, 0.62, 0.08, x, height - 0.46, face + 0.08, materials.steel);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.044, 1.2), materials.steel);
    brace.position.set(x, height - 0.46, face + 0.49);
    brace.rotation.x = -0.48;
    brace.castShadow = true;
    group.add(brace);
  }

  const benchFrame = new THREE.MeshStandardMaterial({ color: '#47383c', metalness: 0.47, roughness: 0.69 });
  const benchWood = new THREE.MeshStandardMaterial({ color: '#6d4650', roughness: 0.89 });
  const benchX = 0.67;
  const benchZ = 1.4;
  for (const x of [benchX - 0.79, benchX + 0.79]) {
    box(0.1, 0.48, 0.07, x, 0.24, benchZ + 0.22, benchFrame);
    box(0.085, 0.89, 0.075, x, 0.445, benchZ - 0.21, benchFrame);
    box(0.1, 0.087, 0.51, x, 0.43, benchZ, benchFrame);
  }
  for (const dz of [-0.145, 0, 0.145]) box(2.12, 0.043, 0.126, benchX, 0.49, benchZ + dz, benchWood);
  for (const y of [0.67, 0.81]) box(2.12, 0.105, 0.047, benchX, y, benchZ - 0.177, benchWood);

  const potMaterial = new THREE.MeshStandardMaterial({ color: '#513934', roughness: 0.88 });
  const soilMaterial = new THREE.MeshStandardMaterial({ color: '#312923', roughness: 1 });
  const props = [{ x: benchX, z: benchZ, r: 1.13 }];
  const leafGeometry = new THREE.PlaneGeometry(1.04, 0.92);
  for (const [x, z, size] of [[5.05, 1.35, 0.85], [5.82, 1.56, 1.14], [6.48, 1.32, 0.91]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.31 * size, 0.23 * size, 0.46 * size, 16), potMaterial);
    pot.position.set(x, 0.23 * size, z);
    pot.castShadow = pot.receiveShadow = true;
    group.add(pot);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.30 * size, 0.03 * size, 7, 24), potMaterial);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(x, 0.46 * size, z);
    group.add(lip);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.288 * size, 22), soilMaterial);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(x, 0.465 * size, z);
    group.add(soil);
    for (const angle of [0, Math.PI / 3, Math.PI * 2 / 3, Math.PI / 2]) {
      const leaves = new THREE.Mesh(leafGeometry, materials.leaves);
      leaves.position.set(x, 0.84 * size, z);
      leaves.scale.setScalar(size);
      leaves.rotation.set(Math.sin(angle * 2) * 0.43, angle, 0.1);
      leaves.castShadow = true;
      group.add(leaves);
    }
    props.push({ x, z, r: 0.31 * size });
  }

  return { group, wall, paint, plaque, props };
}
