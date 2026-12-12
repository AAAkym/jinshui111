import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ParkEntrance } from '../data/oilFactoryData';
import { brickBox, planarUV } from './siteSurfaces';
import { createSignTexture } from './textures';

type Material = THREE.Material;
type Point = [number, number, number];

class FacadeParts {
  private readonly byMaterial = new Map<Material, THREE.BufferGeometry[]>();

  add(material: Material, geometry: THREE.BufferGeometry) {
    const parts = this.byMaterial.get(material) ?? [];
    parts.push(geometry);
    this.byMaterial.set(material, parts);
  }

  box(material: Material, size: Point, point: Point) {
    this.add(material, new THREE.BoxGeometry(...size).translate(...point));
  }

  masonry(material: Material, size: Point, point: Point, tileWidth: number, tileHeight: number) {
    const geometry = brickBox(...size, tileWidth, tileHeight);
    const positions = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const facing = normal.getZ(i);
      if (Math.abs(facing) < 0.5) continue;
      uv.setXY(i, (positions.getX(i) + point[0]) * facing / tileWidth, (positions.getY(i) + point[1]) / tileHeight);
    }
    this.add(material, geometry.translate(...point));
  }

  plane(material: Material, width: number, height: number, point: Point) {
    this.add(material, new THREE.PlaneGeometry(width, height).translate(...point));
  }

  placeIn(target: FacadeParts, matrix: THREE.Matrix4) {
    for (const [material, geometries] of this.byMaterial) {
      for (const geometry of geometries) target.add(material, geometry.applyMatrix4(matrix));
    }
    this.byMaterial.clear();
  }

  meshInto(parent: THREE.Group) {
    for (const [material, parts] of this.byMaterial) {
      const geometry = mergeGeometries(parts);
      if (geometry) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        mesh.castShadow = material.transparent === false;
        parent.add(mesh);
      }
      for (const part of parts) part.dispose();
    }
  }
}

interface HallMaterials {
  brick: Material;
  stone: Material;
  steel: Material;
  glass: Material;
  plaster: Material;
}

/** The floor plan sets the building limits. These are masonry panels around real window openings. */
export function buildFactoryExterior(
  building: THREE.Group,
  size: Point,
  district: 'core' | 'miyou' | 'miden',
  index: number,
  materials: HallMaterials,
) {
  const [width, height, depth] = size;
  const north = district === 'miyou';
  const east = district === 'miden';
  const tileWidth = north || east ? 1.85 : 1.25;
  const tileHeight = north || east ? 1.87 : 0.95;
  const wallDepth = 0.32;
  const base = 0.47 + (index % 3) * 0.12;
  const lintel = Math.min(height - 0.55, north ? 5 : 4.68);
  const envelope = new FacadeParts();
  for (const [side, span, offset, yaw] of [
    [0, width, depth / 2, 0],
    [1, width, depth / 2, Math.PI],
    [2, depth, width / 2, Math.PI / 2],
    [3, depth, width / 2, -Math.PI / 2],
  ] as const) {
    const elevationMatrix = new THREE.Matrix4().makeRotationY(yaw)
      .setPosition(Math.sin(yaw) * offset, 0, Math.cos(yaw) * offset);
    const batch = new FacadeParts();
    const bayCount = Math.max(1, Math.round(span / (north ? 6.8 : 5.35)));
    const bay = span / bayCount;
    const sill = (north ? 1.43 : 1.05) + (index % 3) * 0.14;
    const longSide = (side < 2 && width >= depth) || (side >= 2 && depth > width);
    const accessIndex = longSide ? Math.floor(bayCount / 2) : -1;
    const facadeWidth = span + 0.026;
    batch.masonry(materials.brick, [facadeWidth, height - lintel, wallDepth], [0, (height + lintel) / 2, -wallDepth / 2], tileWidth, tileHeight);
    batch.box(materials.stone, [facadeWidth + 0.06, 0.17, 0.16], [0, height - 0.14, 0.014]);
    batch.box(materials.steel, [facadeWidth + 0.2, 0.104, 0.14], [0, height - 0.31, 0.086]);

    for (let i = 0; i < bayCount; i++) {
      const middle = -span / 2 + (i + 0.5) * bay;
      const entrance = i === accessIndex && side !== 1;
      const door = entrance || (east && longSide && i % 3 === 1);
      const openingWidth = Math.min(door ? 3.13 : north ? 3.05 : 2.62, bay * (door ? 0.71 : 0.58));
      const pier = (bay - openingWidth) / 2;
      const openingBottom = door ? 0.13 : sill;
      const openingTop = door ? Math.min(3.05, lintel - 0.38) : lintel - 0.19;
      const openingH = openingTop - openingBottom;
      const centreY = (openingTop + openingBottom) / 2;
      for (const sign of [-1, 1]) {
        const pierX = middle + sign * (openingWidth + pier) / 2;
        batch.masonry(materials.brick, [pier + 0.02, lintel, wallDepth], [pierX, lintel / 2, -wallDepth / 2], tileWidth, tileHeight);
        batch.box(materials.stone, [pier + 0.024, base, 0.105], [pierX, base / 2, 0.006]);
      }
      batch.masonry(materials.brick, [openingWidth + 0.035, openingBottom, wallDepth],
        [middle, openingBottom / 2, -wallDepth / 2], tileWidth, tileHeight);
      batch.masonry(materials.brick, [openingWidth + 0.035, lintel - openingTop, wallDepth],
        [middle, (openingTop + lintel) / 2, -wallDepth / 2], tileWidth, tileHeight);
      const panelZ = -0.155;
      batch.box(materials.steel, [openingWidth, openingH, 0.07], [middle, centreY, panelZ - 0.04]);
      batch.plane(materials.glass, openingWidth - 0.09, openingH - 0.08, [middle, centreY, panelZ + 0.002]);
      const upper = centreY + openingH * 0.175;
      batch.box(materials.steel, [openingWidth, 0.038, 0.062], [middle, upper, panelZ + 0.058]);
      for (const x of [middle - openingWidth / 2, middle - openingWidth / 6, middle + openingWidth / 6, middle + openingWidth / 2]) {
        batch.box(materials.steel, [0.05, openingH, 0.075], [x, centreY, panelZ + 0.045]);
      }
      const belt = north && i % 2 === 0 ? materials.plaster : materials.stone;
      batch.box(belt, [openingWidth + 0.23, 0.13, 0.18], [middle, openingTop + 0.05, 0.055]);
      batch.box(materials.stone, [openingWidth + 0.19, door ? 0.15 : 0.125, 0.27], [middle, openingBottom - 0.045, 0.066]);
      if (!door && !north && i % 3 !== 2) {
        for (const end of [-1, 1]) {
          const x = middle + end * (openingWidth - 0.32) / 2;
          batch.box(materials.steel, [0.045, 0.09, 0.055], [x, upper - 0.012, panelZ + 0.108]);
          batch.box(materials.stone, [0.107, 0.24, 0.035], [x, openingBottom - 0.163, 0.007]);
        }
      }

      if (north && longSide && i % 2 === 0) {
        batch.box(materials.plaster, [0.23, height - 0.6, 0.115], [middle - bay / 2 + 0.14, (height - 0.6) / 2, 0.017]);
      }
      if (door) {
        batch.box(materials.steel, [openingWidth + 0.52, 0.095, 0.58], [middle, openingTop + 0.24, 0.246]);
        batch.box(materials.stone, [openingWidth + 0.46, 0.11, 0.45], [middle, 0.085, 0.238]);
      }
    }
    for (const x of [-span / 2 + 0.22, span / 2 - 0.23]) {
      batch.add(materials.steel, new THREE.CylinderGeometry(0.039, 0.043, height - 0.32, 8)
        .translate(x, (height - 0.32) / 2, 0.11));
      for (const y of [1.35, Math.min(3.72, height - 0.55)]) {
        batch.box(materials.stone, [0.124, 0.063, 0.132], [x, y, 0.091]);
      }
      batch.add(materials.steel, new THREE.CylinderGeometry(0.047, 0.047, 0.19, 8)
        .rotateX(Math.PI / 2).translate(x, 0.18, 0.183));
    }
    batch.placeIn(envelope, elevationMatrix);
  }
  envelope.meshInto(building);
}

interface ShopMaterials {
  frame: Material;
  stone: Material;
  timber: Material;
  glass: Material;
  counter: Material;
}

export interface ShopFront {
  at: Point;
  yaw?: number;
  width: number;
  height?: number;
  name?: string;
  note?: string;
  tone?: string;
  awning?: boolean;
  openCounter?: boolean;
  showcase?: { pane: Material; wall: Material; pendant: Material; ceramics: Material };
}

/** One meter-scale frontage with separate door, casements, sill, fascia and canopy. */
export function addStreetShop(parent: THREE.Group, options: ShopFront, materials: ShopMaterials) {
  const { at, yaw = 0, width, height = 2.65, name, note, tone = '#263b39', awning = true, openCounter = false, showcase } = options;
  const front = new THREE.Group();
  front.position.set(...at);
  front.rotation.y = yaw;
  parent.add(front);
  const detail = new FacadeParts();
  const trim = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.71, metalness: 0.18 });
  const doorWidth = Math.min(width * 0.34, 1.31);
  const doorX = -width / 2 + doorWidth * 0.57;
  const displayWidth = width - doorWidth - 0.23;
  const displayX = width / 2 - displayWidth / 2 - 0.084;
  const frameZ = showcase ? 0.64 : 0.148;
  const glassZ = frameZ - 0.055;
  const windowHeight = height - (openCounter ? 1.44 : 0.93);
  const displayCentre = height * (openCounter ? 0.665 : 0.60);
  detail.box(materials.frame, [width, height, 0.115], [0, height / 2, 0.034]);
  detail.box(materials.stone, [width + 0.19, 0.145, 0.44 + frameZ], [0, 0.082, frameZ * 0.52]);
  detail.plane(showcase?.pane ?? materials.glass, doorWidth - 0.14, height - 0.23, [doorX, height / 2 + 0.015, glassZ]);
  if (!showcase || !openCounter) {
    detail.plane(showcase?.pane ?? materials.glass, displayWidth, windowHeight, [displayX, displayCentre, glassZ]);
  }
  detail.box(materials.timber, [displayWidth + 0.093, openCounter ? 0.89 : 0.62, 0.075],
    [displayX, openCounter ? 0.54 : 0.4, frameZ - 0.02]);
  if (showcase) {
    detail.box(showcase.wall, [displayWidth, windowHeight, 0.065], [displayX, displayCentre, 0.113]);
    detail.box(materials.timber, [doorWidth - 0.13, 0.28, 0.035], [doorX, 0.33, glassZ + 0.024]);
    for (const y of [1.0, 1.45, 1.91]) {
      detail.box(materials.timber, [displayWidth - 0.23, 0.049, 0.31], [displayX, y, 0.28]);
    }
    for (let i = 0; i < 9; i++) {
      const x = displayX + displayWidth * ((i % 5) / 6 - 0.33);
      const y = i < 5 ? 1.46 : 1.92;
      const height = 0.115 + (i % 3) * 0.038;
      detail.add(i % 3 === 1 ? materials.timber : showcase.ceramics,
        new THREE.CylinderGeometry(0.06, 0.043, height, 10).translate(x, y + height / 2, 0.35));
    }
    for (const x of [-0.35, -0.22, 0.27, 0.38]) {
      const packet = new THREE.BoxGeometry(0.145, 0.22, 0.055);
      packet.rotateY(x * 0.45);
      detail.add(materials.timber, packet.translate(displayX + x * displayWidth, 1.14, 0.43));
    }
    detail.box(materials.frame, [0.49, 0.27, 0.23], [displayX - 0.28, 1.16, 0.306]);
    detail.box(trim, [0.45, 0.066, 0.25], [displayX - 0.28, 1.325, 0.31]);
    for (const x of [-width / 2 + 0.07, width / 2 - 0.07]) {
      detail.box(trim, [0.13, height - 0.14, frameZ], [x, height / 2, frameZ / 2]);
    }
    for (const offset of [-0.23, 0.23]) {
      const x = displayX + offset * displayWidth;
      detail.add(materials.frame, new THREE.CylinderGeometry(0.013, 0.013, 0.31, 8)
        .translate(x, height - 0.17, 0.34));
      detail.add(trim, new THREE.CylinderGeometry(0.045, 0.14, 0.11, 10)
        .translate(x, height - 0.31, 0.34));
      detail.add(showcase.pendant, new THREE.SphereGeometry(0.067, 10, 6)
        .translate(x, height - 0.374, 0.34));
    }
  }
  if (openCounter) {
    detail.box(materials.counter, [displayWidth + 0.14, 0.07, 0.39], [displayX, 1.02, frameZ + 0.03]);
    for (const [i, x] of [-0.54, -0.18, 0.16, 0.46].entries()) {
      detail.box(i % 2 ? materials.timber : materials.counter,
        [0.105, 0.12 + i * 0.018, 0.105], [displayX + x * displayWidth * 0.7, 1.13, frameZ + 0.09]);
    }
  }
  for (const x of [-width / 2 + 0.035, doorX + doorWidth / 2, displayX, width / 2 - 0.039]) {
    detail.box(trim, [0.052, height - 0.08, 0.11], [x, height / 2, frameZ]);
  }
  for (const y of [0.13, height * 0.77, height - 0.03]) detail.box(trim, [width, 0.056, 0.115], [0, y, frameZ]);
  detail.add(materials.frame, new THREE.CylinderGeometry(0.015, 0.015, 0.29, 8)
    .translate(doorX + doorWidth * 0.28, 1.12, frameZ + 0.077));

  if (awning) {
    const nose = new THREE.BoxGeometry(width + 0.28, 0.105, 0.74 + frameZ);
    nose.rotateX(-0.14);
    detail.add(trim, nose.translate(0, height + 0.19, 0.34 + frameZ / 2));
    for (const x of [-width * 0.42, width * 0.42]) {
      const brace = new THREE.BoxGeometry(0.039, 0.045, 0.52);
      brace.rotateX(-0.47);
      detail.add(materials.frame, brace.translate(x, height - 0.015, 0.36));
    }
  }
  if (name) {
    for (const x of [-width / 2 + 0.22, width / 2 - 0.22]) {
      detail.box(materials.frame, [0.095, 0.125, 0.15], [x, height - 0.38, 0.198]);
      detail.add(materials.frame, new THREE.CylinderGeometry(0.048, 0.12, 0.10, 10)
        .translate(x, height - 0.37, 0.31));
      detail.add(materials.counter, new THREE.SphereGeometry(0.044, 8, 6)
        .translate(x, height - 0.42, 0.31));
    }
  }
  detail.meshInto(front);
  if (name) {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(width, 0.51, 0.13), trim);
    sign.position.set(0, height + 0.47, 0.16);
    sign.castShadow = true;
    front.add(sign);
    const signMap = createSignTexture(name, {
      width: 896, height: 160, bg: tone, border: '#aca495', color: '#f0e8d9',
      glow: 'transparent', fontSize: note ? 72 : 84, subtext: note,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.1, 0.42), new THREE.MeshStandardMaterial({
      map: signMap, emissiveMap: signMap, emissive: '#ffeac9', emissiveIntensity: 0.24, roughness: 0.76,
    }));
    face.position.set(0, height + 0.47, 0.23);
    front.add(face);
  }
  return front;
}

export function addBrickWalkway(parent: THREE.Group, at: Point, yaw: number, width: number, depth: number, material: Material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  planarUV(mesh.geometry, 1.8);
  mesh.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
  mesh.position.set(...at);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildParkEntrance(
  id: ParkEntrance,
  materials: { brick: Material; steel: Material; stone: Material; timber: Material },
) {
  const group = new THREE.Group();
  group.name = id;
  const parts = new FacadeParts();
  const obstacles: { x: number; z: number; r: number }[] = [];
  function sign(name: string, width: number, height: number, x: number, y: number, z: number, bg: string, txt: string, subtext?: string, doubleSided = false) {
    const texture = createSignTexture(name, {
      width: 896, height: subtext ? 245 : 155, bg, border: 'transparent',
      color: txt, glow: 'transparent', fontSize: subtext ? 132 : 93, subtext,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.81, alphaTest: bg === 'transparent' ? 0.28 : 0 }));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
    if (doubleSided) {
      const reverse = mesh.clone();
      reverse.rotation.y = Math.PI;
      reverse.position.z = -z;
      group.add(reverse);
    }
  }

  if (id === 'MIYOU_GATE') {
    // The timber-slatted 蜜油里 entrance shown in the 2024 walk-up photograph.
    const copperTimber = new THREE.MeshStandardMaterial({ color: '#a85831', roughness: 0.83 });
    const orangeLetters = new THREE.MeshStandardMaterial({
      color: '#f64b1e', roughness: 0.45, emissive: '#e23e17', emissiveIntensity: 0.19,
    });
    for (const x of [-3.93, 3.93]) {
      parts.box(copperTimber, [0.57, 4.62, 0.71], [x, 2.31, 0]);
      parts.box(materials.stone, [0.69, 0.2, 0.78], [x, 0.1, 0]);
      for (const offset of [-0.16, 0, 0.16]) {
        for (const z of [-0.374, 0.374]) {
          parts.box(materials.timber, [0.104, 4.25, 0.074], [x + offset, 2.29, z]);
        }
      }
      obstacles.push({ x, z: 0, r: 0.46 });
    }
    parts.box(copperTimber, [8.45, 1.11, 0.69], [0, 4.55, 0]);
    for (const y of [4.0, 5.105]) parts.box(materials.timber, [8.48, 0.075, 0.8], [0, y, 0]);
    for (let i = 0; i < 54; i++) {
      const x = -4.1 + i * 0.154;
      const slat = i % 4 === 1 ? copperTimber : materials.timber;
      parts.box(slat, [0.098, 1.10, 0.06], [x, 4.55, 0.38]);
      parts.box(slat, [0.098, 1.10, 0.06], [x, 4.55, -0.38]);
    }
    const mark = new THREE.Shape();
    mark.moveTo(-0.93, -0.35);
    mark.quadraticCurveTo(-0.91, -0.46, -0.78, -0.47);
    mark.quadraticCurveTo(-0.64, -0.48, -0.55, -0.31);
    mark.lineTo(-0.33, 0.13);
    mark.lineTo(-0.05, -0.25);
    mark.quadraticCurveTo(0.08, -0.47, 0.22, -0.33);
    mark.lineTo(0.43, 0.01);
    mark.lineTo(0.59, -0.45);
    mark.quadraticCurveTo(0.66, -0.61, 0.78, -0.56);
    mark.quadraticCurveTo(0.9, -0.51, 0.83, -0.32);
    mark.lineTo(0.57, 0.52);
    mark.quadraticCurveTo(0.5, 0.73, 0.32, 0.62);
    mark.lineTo(0.05, 0.23);
    mark.lineTo(-0.24, 0.64);
    mark.quadraticCurveTo(-0.45, 0.83, -0.57, 0.55);
    mark.closePath();
    const extrusion = new THREE.ExtrudeGeometry(mark, {
      depth: 0.073, bevelEnabled: true, bevelSize: 0.024, bevelThickness: 0.024, bevelSegments: 2, curveSegments: 12,
    });
    const shape = mergeVertices(extrusion);
    extrusion.dispose();
    const markDot = new THREE.SphereGeometry(0.102, 14, 8).scale(1, 1, 0.34);
    for (const side of [-1, 1]) {
      const facing = new THREE.Matrix4().makeRotationY(side < 0 ? Math.PI : 0);
      parts.add(orangeLetters, shape.clone().translate(-1.86, 4.54, 0.414).applyMatrix4(facing));
      parts.add(orangeLetters, markDot.clone().translate(-0.79, 4.87, 0.462).applyMatrix4(facing));
      parts.box(orangeLetters, [0.145, 0.56, 0.09], [-0.79 * side, 4.46, 0.469 * side]);
    }
    shape.dispose();
    markDot.dispose();
    sign('蜜油里', 4.08, 0.62, 1.07, 4.64, 0.426, 'transparent', '#ff5629');
    sign('MIYOULI', 2.37, 0.19, 1.07, 4.29, 0.43, 'transparent', '#63b9ca');
    const reverse = group.children.slice(-2);
    for (const face of reverse) {
      const back = face.clone();
      back.position.z *= -1;
      back.position.x *= -1;
      back.rotation.y = Math.PI;
      group.add(back);
    }
    const copperRing = new THREE.MeshStandardMaterial({ color: '#c28753', metalness: 0.57, roughness: 0.56 });
    const disc = new THREE.MeshStandardMaterial({ color: '#b7441c', roughness: 0.68 });
    const ringX = 5.54;
    for (const radius of [0.92, 1.08]) {
      parts.add(copperRing, new THREE.TorusGeometry(radius, 0.026, 8, 43).translate(ringX, 1.22, 0.04));
    }
    for (const offset of [-0.42, 0.42]) {
      parts.box(copperRing, [0.052, 0.31, 0.064], [ringX + offset, 0.157, 0.04]);
      parts.box(materials.stone, [0.39, 0.09, 0.36], [ringX + offset, 0.045, 0.04]);
    }
    parts.add(disc, new THREE.CylinderGeometry(0.78, 0.78, 0.07, 40)
      .rotateX(Math.PI / 2).translate(ringX, 1.22, 0.04));
    sign('LIVEHOUSE', 1.20, 0.26, ringX, 1.13, 0.088, 'transparent', '#f7e1bb', undefined, true);
    obstacles.push({ x: ringX, z: 0.04, r: 0.78 });
  } else if (id === 'WEST_GATE') {
    // Offset retained masonry and a timber-clad face at the forecourt edge.
    const x = -6.85;
    parts.masonry(materials.brick, [3.32, 6.84, 2], [x, 3.42, 0], 1.85, 1.87);
    parts.box(materials.timber, [3.37, 4.7, 0.31], [x, 4.25, 1.011]);
    parts.box(materials.steel, [3.53, 0.17, 2.2], [x, 6.89, 0.08]);
    parts.box(materials.timber, [3.59, 0.18, 0.76], [x, 3.59, 0.98]);
    for (let i = 0; i < 17; i++) {
      parts.box(materials.timber, [0.075, 4.63, 0.12], [x + (i - 8) * 0.181, 4.25, 1.211]);
    }
    sign('郑州记忆', 2.8, 0.90, x, 5.36, 1.277, '#6e4c38', '#e9c68c', '1952');
    sign('郑州记忆', 2.8, 0.90, x, 5.36, 1.015, '#6e4c38', '#e9c68c', '1952', true);
    obstacles.push({ x, z: 0, r: 1.97 });
  } else {
    const south = id === 'GATE';
    const pottery = id === 'MIDEN_GATE';
    const x = south ? 5.02 : pottery ? -4.62 : -5.03;
    const h = south ? 3.48 : pottery ? 2.87 : 2.52;
    const w = south ? 2.08 : pottery ? 1.62 : 0.64;
    const column = south || pottery ? materials.brick : materials.steel;
    parts.box(materials.stone, [w + 0.19, 0.24, 0.83], [x, 0.12, 0]);
    parts.masonry(column, [w, h - 0.24, 0.65], [x, (h + 0.24) / 2, 0], 1.85, 1.87);
    parts.box(materials.steel, [w + 0.12, 0.11, 0.75], [x, h + 0.03, 0]);
    if (south) sign('郑州记忆', 1.83, 0.68, x, h - 0.77, 0.382, '#754737', '#f1d7a0', '1952', true);
    if (pottery) sign('密登堡文化园', 1.49, 0.55, x, h - 0.71, 0.382, '#524842', '#efe3ca', undefined, true);
    obstacles.push({ x, z: 0, r: Math.hypot(w * 0.5 + 0.08, 0.4) });
  }
  parts.meshInto(group);
  return { group, obstacles };
}
