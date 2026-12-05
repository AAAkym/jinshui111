import * as THREE from 'three';
import { STORES } from '../data/oilFactoryData';
import {
  createClockFaceTexture,
  createContactAOTexture,
  createCorrugatedRoofPBR,
  createFoliageCanopyTexture,
  createGrainSiloPBR,
  createIndustrialWindowTexture,
  createRustTankPBR,
  createSignTexture,
  createSovietBrickPBR,
  createUrbanGroundPBR,
  createWeatheredConcretePBR,
  createWoodPlanksPBR,
  createZhengzhouIvyWallTexture,
} from './textures';

export interface SolidBoxObstacle {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
}

export interface SolidCircleObstacle {
  cx: number;
  cz: number;
  r: number;
}

export interface BuiltWorldHandles {
  clickableMeshes: THREE.Object3D[];
  storeWindowMats: Record<string, THREE.MeshStandardMaterial>;
  storeHighlightRings: Record<string, THREE.Mesh>;
  storeQueueBars: Record<string, THREE.Mesh>;
  storeCongestionRings: Record<string, THREE.Mesh>;
  storeLabelAnchors: Record<string, THREE.Vector3>;
  nightGlowGroup: THREE.Group;
  chimneyBeaconMat: THREE.MeshBasicMaterial;
  chimneyUplights: THREE.PointLight[];
  chimneyWashMats: THREE.MeshBasicMaterial[];
  streetLampLights: THREE.PointLight[];
  redLanternMat: THREE.MeshStandardMaterial;
  neonSignMats: THREE.MeshStandardMaterial[];
  obstacleBoxes: SolidBoxObstacle[];
  obstacleCircles: SolidCircleObstacle[];
}

/** Helper to attach a black zig-zag exterior industrial steel staircase onto a building face */
function createExteriorStaircase(height: number, steelMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const flights = Math.max(2, Math.round(height / 3.2));
  const stepH = height / flights;
  for (let i = 0; i < flights; i++) {
    const y0 = i * stepH;
    const landing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 1.8), steelMat);
    landing.position.set(0, y0 + stepH, i % 2 === 0 ? 1.5 : -1.5);
    g.add(landing);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.85, 0.08), steelMat);
    rail.position.set(0, y0 + stepH + 0.45, i % 2 === 0 ? 2.35 : -2.35);
    g.add(rail);

    const runLen = Math.hypot(3.0, stepH);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, runLen), steelMat);
    ramp.position.set(0, y0 + stepH * 0.5, 0);
    ramp.rotation.x = (i % 2 === 0 ? -1 : 1) * Math.atan2(stepH, 3.0);
    g.add(ramp);
  }
  // Vertical support posts
  for (const z of [-2.3, 2.3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, height + 0.8, 0.14), steelMat);
    post.position.set(0.65, height / 2 + 0.3, z);
    g.add(post);
  }
  return g;
}

/**
 * Realistic branching mature sycamore / plane tree (法桐老树) with stone tree-pit curb,
 * forked woody limbs, and 14 intersecting alpha-cutout lacy leaf-cluster boughs (NO cartoon balls!).
 */
function createSycamoreTree(
  scale: number,
  seed: number,
  trunkMat: THREE.Material,
  curbMat: THREE.Material,
  leafBoughMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  // Square stone tree-pit curb + dark soil grate at base
  const curb = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 1.45), curbMat);
  curb.position.y = 0.11;
  curb.receiveShadow = true;
  g.add(curb);
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.24, 1.15),
    new THREE.MeshStandardMaterial({ color: '#292018', roughness: 0.98 })
  );
  soil.position.y = 0.12;
  g.add(soil);

  // Tapered main trunk
  const trunkH = 3.0 * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17 * scale, 0.34 * scale, trunkH, 8),
    trunkMat
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  g.add(trunk);

  // 4 forked main limbs reaching up into canopy
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + seed * 0.7;
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07 * scale, 0.14 * scale, 1.8 * scale, 6),
      trunkMat
    );
    limb.position.set(Math.cos(a) * 0.45 * scale, trunkH + 0.55 * scale, Math.sin(a) * 0.45 * scale);
    limb.rotation.z = -Math.cos(a) * 0.52;
    limb.rotation.x = Math.sin(a) * 0.52;
    limb.castShadow = true;
    g.add(limb);
  }

  // 14 intersecting angled alpha-cutout lacy leaf-cluster bough cards
  const boughGeo = new THREE.PlaneGeometry(3.3 * scale, 2.9 * scale);
  const boughOffsets: [number, number, number, number, number, number][] = [
    [0, trunkH + 1.9 * scale, 0, 0.35, 0.2, 0.1],
    [0, trunkH + 1.9 * scale, 0, -0.35, 1.25, -0.1],
    [0, trunkH + 2.1 * scale, 0, 1.15, 0.6, 0.3],
    [0.95 * scale, trunkH + 1.35 * scale, 0.6 * scale, 0.48, 0.8, -0.25],
    [0.95 * scale, trunkH + 1.35 * scale, 0.6 * scale, -0.42, 2.1, 0.2],
    [-0.95 * scale, trunkH + 1.4 * scale, 0.55 * scale, 0.5, -0.7, 0.22],
    [-0.95 * scale, trunkH + 1.4 * scale, 0.55 * scale, -0.45, 0.9, -0.2],
    [0.5 * scale, trunkH + 1.45 * scale, -0.95 * scale, -0.52, 1.5, 0.18],
    [0.5 * scale, trunkH + 1.45 * scale, -0.95 * scale, 0.42, 2.8, -0.2],
    [-0.65 * scale, trunkH + 1.5 * scale, -0.8 * scale, 0.46, 0.3, -0.28],
    [-0.65 * scale, trunkH + 1.5 * scale, -0.8 * scale, -0.38, 1.9, 0.25],
    [0.3 * scale, trunkH + 2.45 * scale, 0.2 * scale, 1.28, 1.4, 0],
    [-0.3 * scale, trunkH + 2.35 * scale, -0.2 * scale, 1.22, 2.7, 0],
    [0, trunkH + 1.15 * scale, 0, 1.35, 0.4, 0],
  ];

  boughOffsets.forEach(([px, py, pz, rx, ry, rz], idx) => {
    const card = new THREE.Mesh(boughGeo, leafBoughMat);
    card.position.set(px, py, pz);
    card.rotation.set(rx, ry + seed * 0.6 + idx * 0.15, rz);
    card.castShadow = true;
    card.receiveShadow = true;
    g.add(card);
  });

  return g;
}

/** Helper for outdoor café umbrella + table */
function createPatioUmbrella(colorHex: string, woodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), woodMat);
  pole.position.y = 1.15;
  g.add(pole);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 10), woodMat);
  table.position.y = 0.75;
  g.add(table);
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.35, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 })
  );
  canopy.position.y = 2.25;
  canopy.castShadow = true;
  g.add(canopy);
  return g;
}

/** Helper for a pitched gable roof prism spanning along Z */
function createGableRoof(
  width: number,
  ridgeHeight: number,
  length: number,
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, ridgeHeight);
  shape.lineTo(width / 2, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -length / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildOilFactoryWorld(scene: THREE.Scene): BuiltWorldHandles {
  const clickableMeshes: THREE.Object3D[] = [];
  const storeWindowMats: Record<string, THREE.MeshStandardMaterial> = {};
  const storeHighlightRings: Record<string, THREE.Mesh> = {};
  const storeQueueBars: Record<string, THREE.Mesh> = {};
  const storeCongestionRings: Record<string, THREE.Mesh> = {};
  const storeLabelAnchors: Record<string, THREE.Vector3> = {};
  const nightGlowGroup = new THREE.Group();
  const chimneyUplights: THREE.PointLight[] = [];
  const chimneyWashMats: THREE.MeshBasicMaterial[] = [];
  const streetLampLights: THREE.PointLight[] = [];
  const neonSignMats: THREE.MeshStandardMaterial[] = [];
  const obstacleBoxes: SolidBoxObstacle[] = [];
  const obstacleCircles: SolidCircleObstacle[] = [];

  scene.add(nightGlowGroup);

  // ==================== SHARED PBR MATERIALS ====================
  const groundPBR = createUrbanGroundPBR();
  const brickClassic = createSovietBrickPBR({ baseHex: '#9d4330', wainscot: true, ivy: false, repeatX: 2, repeatY: 1 });
  const brickIvy = createSovietBrickPBR({ baseHex: '#96402e', wainscot: true, ivy: true, repeatX: 2, repeatY: 1 });
  const brickTall = createSovietBrickPBR({ baseHex: '#8d3a2c', wainscot: true, ivy: true, repeatX: 2, repeatY: 2 });
  const brickChimney = createSovietBrickPBR({ baseHex: '#9e4431', wainscot: false, ivy: false, stuccoPatches: false, repeatX: 3, repeatY: 5 });

  const roofGreyPBR = createCorrugatedRoofPBR('#4c5563', '#2e3540', 6, 8);
  const roofTerraPBR = createCorrugatedRoofPBR('#c75233', '#8c311c', 4, 4);
  const roofSkyBluePBR = createCorrugatedRoofPBR('#7fb7df', '#4d87b3', 6, 5);

  const winRectTex = createIndustrialWindowTexture(false, '#ffd479');
  const winArchTex = createIndustrialWindowTexture(true, '#ffc864');
  const woodPlanksPBR = createWoodPlanksPBR(3, 3);
  const concreteGreyPBR = createWeatheredConcretePBR('#9aa1aa', 2, 2);
  const concreteWhitePBR = createWeatheredConcretePBR('#dfe3e8', 2, 2);
  const foliageTex = createFoliageCanopyTexture();
  const contactAOTex = createContactAOTexture();

  const matContactAO = new THREE.MeshBasicMaterial({
    map: contactAOTex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const matLeafBough = new THREE.MeshStandardMaterial({
    map: foliageTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.02,
  });

  const matGround = new THREE.MeshStandardMaterial({
    map: groundPBR.map,
    bumpMap: groundPBR.bumpMap,
    bumpScale: 0.14,
    roughness: 0.88,
    metalness: 0.06,
  });
  const matAsphaltRoad = new THREE.MeshStandardMaterial({
    map: groundPBR.map,
    color: '#7c828d',
    bumpMap: groundPBR.bumpMap,
    bumpScale: 0.12,
    roughness: 0.74,
    metalness: 0.12,
  });
  const matBrickWalk = new THREE.MeshStandardMaterial({
    map: brickClassic.map,
    color: '#c98e7b',
    bumpMap: brickClassic.bumpMap,
    bumpScale: 0.08,
    roughness: 0.86,
  });
  const matTimberDeck = new THREE.MeshStandardMaterial({
    map: woodPlanksPBR.map,
    bumpMap: woodPlanksPBR.bumpMap,
    bumpScale: 0.14,
    roughness: 0.85,
    metalness: 0.04,
  });
  const matBrickClassic = new THREE.MeshStandardMaterial({
    map: brickClassic.map,
    bumpMap: brickClassic.bumpMap,
    bumpScale: 0.16,
    roughness: 0.86,
    metalness: 0.04,
  });
  const matBrickIvy = new THREE.MeshStandardMaterial({
    map: brickIvy.map,
    bumpMap: brickIvy.bumpMap,
    bumpScale: 0.18,
    roughness: 0.85,
    metalness: 0.04,
  });
  const matBrickTall = new THREE.MeshStandardMaterial({
    map: brickTall.map,
    bumpMap: brickTall.bumpMap,
    bumpScale: 0.16,
    roughness: 0.85,
  });
  const matBrickChimney = new THREE.MeshStandardMaterial({
    map: brickChimney.map,
    bumpMap: brickChimney.bumpMap,
    bumpScale: 0.18,
    roughness: 0.84,
  });
  const matWhiteStucco = new THREE.MeshStandardMaterial({
    map: concreteWhitePBR.map,
    bumpMap: concreteWhitePBR.bumpMap,
    bumpScale: 0.1,
    roughness: 0.8,
  });
  const matRawConcrete = new THREE.MeshStandardMaterial({
    map: concreteGreyPBR.map,
    bumpMap: concreteGreyPBR.bumpMap,
    bumpScale: 0.14,
    roughness: 0.86,
  });
  const matRoofGrey = new THREE.MeshStandardMaterial({
    map: roofGreyPBR.map,
    bumpMap: roofGreyPBR.bumpMap,
    bumpScale: 0.15,
    roughness: 0.62,
    metalness: 0.35,
  });
  const matRoofTerra = new THREE.MeshStandardMaterial({
    map: roofTerraPBR.map,
    bumpMap: roofTerraPBR.bumpMap,
    bumpScale: 0.18,
    roughness: 0.68,
    metalness: 0.12,
  });
  const matRoofSkyBlue = new THREE.MeshStandardMaterial({
    map: roofSkyBluePBR.map,
    bumpMap: roofSkyBluePBR.bumpMap,
    bumpScale: 0.2,
    roughness: 0.34,
    metalness: 0.62,
  });
  const matBlackSteel = new THREE.MeshStandardMaterial({
    color: '#1f242c',
    roughness: 0.42,
    metalness: 0.78,
  });
  const matRustSteel = new THREE.MeshStandardMaterial({
    color: '#7c3f26',
    bumpMap: groundPBR.bumpMap,
    bumpScale: 0.12,
    roughness: 0.62,
    metalness: 0.58,
  });
  const matOrangeSteel = new THREE.MeshStandardMaterial({
    color: '#ea580c',
    roughness: 0.4,
    metalness: 0.55,
  });
  const matGoldCrown = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.28,
    metalness: 0.85,
  });
  const matRedTent = new THREE.MeshStandardMaterial({
    color: '#c81e1e',
    roughness: 0.75,
    metalness: 0.05,
  });
  const matTrunk = new THREE.MeshStandardMaterial({ color: '#4c382a', roughness: 0.94 });
  const matFoliageA = new THREE.MeshStandardMaterial({ color: '#396b3d', roughness: 0.88 });
  const matFoliageB = new THREE.MeshStandardMaterial({ color: '#4d7f46', roughness: 0.86 });

  const redLanternMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: new THREE.Color('#ff2e17'),
    emissiveIntensity: 0.8,
    roughness: 0.4,
  });

  // ==================== GROUND, ROADS & 1:1 URBAN CONTEXT ====================
  const worldGround = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), matGround);
  worldGround.rotation.x = -Math.PI / 2;
  worldGround.receiveShadow = true;
  scene.add(worldGround);

  // Main Park Paved Compound Base (98m x 106m)
  const parkPad = new THREE.Mesh(
    new THREE.BoxGeometry(92, 0.16, 102),
    new THREE.MeshStandardMaterial({
      color: '#3f444d',
      bumpMap: groundPBR.bumpMap,
      bumpScale: 0.06,
      roughness: 0.82,
      metalness: 0.08,
    })
  );
  parkPad.position.set(0, 0.01, 2);
  parkPad.receiveShadow = true;
  scene.add(parkPad);

  // Primary East Main Tree-Lined Avenue (NNW-SSE spine from South Gate past Silos & Dome to Chimney)
  const eastAve = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 100), matAsphaltRoad);
  eastAve.rotation.x = -Math.PI / 2;
  eastAve.position.set(13.5, 0.11, 2);
  eastAve.receiveShadow = true;
  scene.add(eastAve);

  // Terracotta brick pedestrian promenades flanking the East Main Avenue & Central Plaza
  for (const px of [8.2, 18.8]) {
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 92), matBrickWalk);
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(px, 0.12, 2);
    walk.receiveShadow = true;
    scene.add(walk);
  }

  // Internal E-W Cross Lane (z = -15), South Promenade (z = 34) & Western Alleys (x = -25)
  const roadRects: [number, number, number, number][] = [
    [-6, -15, 48, 6.4], // Clean E-W Cross Lane
    [-25, 4, 6.8, 66], // Clean Western Coffee & Long Hall Alley
    [-6, 34, 46, 7.2], // Clean South Gate & ZZ Wall Promenade
    [4, 6, 22, 14], // Central Soap Tanks Plaza
    [5, -34, 28, 12], // North Chimney & Zhuque Night Market Plaza
  ];
  for (const [rx, rz, rw, rd] of roadRects) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), matAsphaltRoad);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.105, rz);
    r.receiveShadow = true;
    scene.add(r);
  }

  // ---------- West Boundary: Diagonal Jingguang Railway (京广铁路) + Curved Spur ----------
  const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.28 });
  const ballastMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.96 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#452b1d', roughness: 0.95 });

  const jingguangGroup = new THREE.Group();
  jingguangGroup.position.set(-54, 0, 0);
  jingguangGroup.rotation.y = 0.16; // Authentic NNW–SSE railway angle!
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(11, 0.25, 220), ballastMat);
  ballast.position.y = 0.12;
  ballast.receiveShadow = true;
  jingguangGroup.add(ballast);
  for (const trackX of [-3.4, -1.2, 1.2, 3.4]) {
    for (const off of [-0.45, 0.45]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 220), railMat);
      r.position.set(trackX + off, 0.3, 0);
      jingguangGroup.add(r);
    }
  }
  // Elevated Jingguang Expressway Viaduct (京广快速路) west of tracks
  const viaductDeck = new THREE.Mesh(
    new THREE.BoxGeometry(14, 1.4, 240),
    new THREE.MeshStandardMaterial({ color: '#525866', roughness: 0.85 })
  );
  viaductDeck.position.set(-16, 11.5, 0);
  viaductDeck.castShadow = true;
  jingguangGroup.add(viaductDeck);
  for (let z = -100; z <= 100; z += 22) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 11.5, 2.4), matRawConcrete);
    pier.position.set(-16, 5.75, z);
    jingguangGroup.add(pier);
  }
  scene.add(jingguangGroup);

  // Curved Former Rail Spur entering Southwest corner & curving along South edge
  const spurCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-48, 0.16, 20),
    new THREE.Vector3(-39, 0.16, 33),
    new THREE.Vector3(-24, 0.16, 40),
    new THREE.Vector3(-8, 0.16, 46),
    new THREE.Vector3(12, 0.16, 50),
  ]);
  for (const side of [-0.65, 0.65]) {
    const pts = spurCurve.getPoints(36).map((p, i, arr) => {
      const next = arr[Math.min(i + 1, arr.length - 1)];
      const tang = next.clone().sub(p).normalize();
      const perp = new THREE.Vector3(-tang.z, 0, tang.x);
      return p.clone().addScaledVector(perp, side);
    });
    const railTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 42, 0.08, 6, false),
      railMat
    );
    scene.add(railTube);
  }
  for (let i = 0; i <= 42; i++) {
    const u = i / 42;
    const pt = spurCurve.getPointAt(u);
    const tang = spurCurve.getTangentAt(u);
    const sl = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.3), sleeperMat);
    sl.position.set(pt.x, 0.12, pt.z);
    sl.rotation.y = Math.atan2(tang.x, tang.z);
    scene.add(sl);
  }

  // ---------- Surrounding 1950s Residential Dormitories (East) & Zhengzhou City Skyline ----------
  const contextMatA = new THREE.MeshStandardMaterial({ color: '#6b6f78', roughness: 0.88 });
  const contextMatB = new THREE.MeshStandardMaterial({ color: '#7b5c52', roughness: 0.88 });
  const contextRoofBlue = new THREE.MeshStandardMaterial({ color: '#587da3', roughness: 0.72 });
  const contextRoofGrey = new THREE.MeshStandardMaterial({ color: '#474e59', roughness: 0.82 });

  // East parallel rows of residential apartment blocks (matching satellite right side!)
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 2; col++) {
      const bx = 56 + col * 26;
      const bz = -36 + row * 17;
      const bh = 13 + ((row + col) % 2) * 3;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(20, bh, 9.5),
        (row + col) % 2 === 0 ? contextMatA : contextMatB
      );
      block.position.set(bx, bh / 2, bz);
      block.receiveShadow = true;
      scene.add(block);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(20.4, 0.6, 9.9),
        row % 3 === 0 ? contextRoofBlue : contextRoofGrey
      );
      cap.position.set(bx, bh + 0.3, bz);
      scene.add(cap);
    }
  }

  // Distant low-contrast Zhengzhou urban skyline silhouettes on North/East/West horizons
  const skylineMat = new THREE.MeshStandardMaterial({ color: '#394252', roughness: 0.9 });
  const skylineCoords: [number, number, number, number, number][] = [
    [-95, -92, 24, 42, 18], [-60, -100, 20, 56, 20], [-20, -108, 28, 38, 18],
    [22, -106, 22, 64, 22], [65, -98, 26, 48, 20], [112, -55, 22, 52, 24],
    [116, 0, 24, 44, 24], [114, 52, 26, 58, 22], [-102, -32, 22, 46, 22],
    [-105, 24, 24, 38, 24], [-96, 86, 26, 48, 20], [15, 104, 32, 40, 18],
    [68, 98, 24, 54, 22],
  ];
  for (const [sx, sz, sw, sh, sd] of skylineCoords) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), skylineMat);
    tower.position.set(sx, sh / 2, sz);
    scene.add(tower);
  }

  // ==================== SOUTH GATE & OVERHEAD "华夏" PIPE GANTRY ====================
  // South Gate Archway centered cleanly over East Main Boulevard (13.5, 0, 49)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(13.5, 0, 49);
  for (const gx of [-6.8, 6.8]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(2.0, 6.8, 2.0), matBrickClassic);
    pil.position.set(gx, 3.4, 0);
    pil.castShadow = true;
    gateGroup.add(pil);
    obstacleBoxes.push({ cx: 13.5 + gx, cz: 49, hw: 1.2, hd: 1.2 });
  }
  const gateTruss = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 1.3), matBlackSteel);
  gateTruss.position.set(0, 6.6, 0);
  gateTruss.castShadow = true;
  gateGroup.add(gateTruss);
  const gateTex = createSignTexture('郑州记忆 · 1952油化厂', {
    width: 640,
    height: 128,
    bg: '#1c1412',
    color: '#fef08a',
    glow: '#f97316',
    fontSize: 44,
  });
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: gateTex,
    emissiveMap: gateTex,
    emissive: new THREE.Color('#ff9d3b'),
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  neonSignMats.push(gateSignMat);
  const gateFront = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 1.5), gateSignMat);
  gateFront.position.set(0, 6.6, 0.68);
  gateGroup.add(gateFront);
  const gateBack = gateFront.clone();
  gateBack.rotation.y = Math.PI;
  gateBack.position.z = -0.68;
  gateGroup.add(gateBack);
  scene.add(gateGroup);

  // Overhead Pipe Bridge & Retro "华夏" Gantry Sign across East Main Avenue (z = -18.5, columns clear of roads)
  const pipeGantry = new THREE.Group();
  for (const py of [6.8, 7.6]) {
    const span = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 46, 12), matRustSteel);
    span.rotation.z = Math.PI / 2;
    span.position.set(-2, py, -18.5);
    span.castShadow = true;
    pipeGantry.add(span);
  }
  for (const tx of [-20, -9.5, 9.2, 18.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.8, 0.42), matBlackSteel);
    col.position.set(tx, 3.9, -18.5);
    col.castShadow = true;
    pipeGantry.add(col);
    obstacleCircles.push({ cx: tx, cz: -18.5, r: 0.5 });
  }
  const hxTex = createSignTexture('华 夏', {
    width: 256,
    height: 128,
    bg: '#991b1b',
    border: '#fbbf24',
    color: '#fef3c7',
    glow: '#f59e0b',
    fontSize: 78,
  });
  const hxMat = new THREE.MeshStandardMaterial({
    map: hxTex,
    emissiveMap: hxTex,
    emissive: new THREE.Color('#ff8c2b'),
    emissiveIntensity: 0.6,
  });
  neonSignMats.push(hxMat);
  const hxBoard = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.2, 0.35), hxMat);
  hxBoard.position.set(13.5, 8.8, -18.5);
  pipeGantry.add(hxBoard);
  scene.add(pipeGantry);

  // ==================== HERO LANDMARK: 47M "郑州记忆" RED-BRICK CHIMNEY & NORTH BOILER HALL ====================
  const chimneyComplex = new THREE.Group();
  // Iconic light-blue rectangular boiler hall north-east of East Boulevard (clear of x = 13.5!)
  const boilerHall = new THREE.Mesh(new THREE.BoxGeometry(15, 9.5, 12), matBrickClassic);
  boilerHall.position.set(25.5, 4.75, -42);
  boilerHall.castShadow = true;
  boilerHall.receiveShadow = true;
  chimneyComplex.add(boilerHall);
  obstacleBoxes.push({ cx: 25.5, cz: -42, hw: 7.8, hd: 6.3 });

  const boilerRoof = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.9, 12.6), matRoofSkyBlue);
  boilerRoof.position.set(25.5, 9.8, -42);
  boilerRoof.castShadow = true;
  chimneyComplex.add(boilerRoof);

  // 47m Tapered Red-Brick Smokestack standing cleanly east of the main avenue (x = 22.5, z = -33)
  const chimney = new THREE.Group();
  chimney.position.set(22.5, 0, -33);
  obstacleCircles.push({ cx: 22.5, cz: -33, r: 4.4 });

  const chPlinth = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.2, 5.2, 16), matBrickChimney);
  chPlinth.position.y = 2.6;
  chPlinth.castShadow = true;
  chimney.add(chPlinth);

  const chShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 3.25, 33, 24), matBrickChimney);
  chShaft.position.y = 21.7;
  chShaft.castShadow = true;
  chimney.add(chShaft);

  const chCrown = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.72, 1.6, 20), matBlackSteel);
  chCrown.position.y = 38.6;
  chimney.add(chCrown);

  // Steel reinforcement hoops
  for (const hy of [9, 15, 21, 27, 33, 37]) {
    const rad = THREE.MathUtils.lerp(3.12, 1.58, (hy - 5.2) / 33);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.08, 0.11, 8, 24), matBlackSteel);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    chimney.add(hoop);
  }

  // Vertical bold red "郑州记忆" signage on South & West faces
  const chSignTex = createSignTexture('郑州记忆', {
    width: 160,
    height: 540,
    bg: 'rgba(130, 32, 24, 0.92)',
    border: 'rgba(253, 224, 71, 0.35)',
    color: '#fff7ed',
    glow: '#ff3b30',
    vertical: true,
    fontSize: 94,
  });
  const chSignMat = new THREE.MeshStandardMaterial({
    map: chSignTex,
    emissiveMap: chSignTex,
    emissive: new THREE.Color('#ff453a'),
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });
  neonSignMats.push(chSignMat);

  const chSignS = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 13.5), chSignMat);
  chSignS.position.set(0, 24, 2.52);
  chimney.add(chSignS);

  const chSignW = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 13.5), chSignMat);
  chSignW.rotation.y = -Math.PI / 2;
  chSignW.position.set(-2.52, 24, 0);
  chimney.add(chSignW);

  // Warm red/orange architectural uplight glow cones along chimney shaft (seen in Douyin Link 2!)
  const washMat = new THREE.MeshBasicMaterial({
    color: '#ff5226',
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  chimneyWashMats.push(washMat);
  const washCone = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 4.3, 26, 20, 1, true), washMat);
  washCone.position.y = 14;
  chimney.add(washCone);

  const chLight1 = new THREE.PointLight('#ff5a2a', 0, 48, 1.4);
  chLight1.position.set(0, 14, 5.5);
  chimney.add(chLight1);
  chimneyUplights.push(chLight1);

  const chLight2 = new THREE.PointLight('#ff7a33', 0, 48, 1.4);
  chLight2.position.set(-5.5, 22, 0);
  chimney.add(chLight2);
  chimneyUplights.push(chLight2);

  const chimneyBeaconMat = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 12), chimneyBeaconMat);
  beacon.position.y = 39.8;
  chimney.add(beacon);

  chimneyComplex.add(chimney);
  scene.add(chimneyComplex);

  // ==================== BUILD ALL 12 INTERACTIVE LANDMARK STORES ====================
  for (const store of STORES) {
    const [sx, , sz] = store.position;
    const [sw, sh, sd] = store.size;
    const group = new THREE.Group();
    group.position.set(sx, 0, sz);

    const winTex = store.style === 'dome_vault' || store.style === 'craft_workshop' || store.style === 'redbrick_tower'
      ? winArchTex
      : winRectTex;

    const winMat = new THREE.MeshStandardMaterial({
      map: winTex.map,
      emissiveMap: winTex.emissiveMap,
      emissive: new THREE.Color('#ffbd59'),
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.35,
    });
    storeWindowMats[store.id] = winMat;

    const registerClick = (obj: THREE.Object3D) => {
      obj.userData = { storeId: store.id };
      clickableMeshes.push(obj);
    };

    if (store.style === 'zz_wall') {
      // S01: Iconic 2-story ivy-covered red-brick "郑 州" wall + Rusted Corten "方圆百里我最大"
      const wallBody = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 1.6), matBrickIvy);
      wallBody.position.set(0, sh / 2, 0.5);
      wallBody.castShadow = true;
      wallBody.receiveShadow = true;
      registerClick(wallBody);
      group.add(wallBody);

      const zzTex = createZhengzhouIvyWallTexture();
      const zzFace = new THREE.Mesh(
        new THREE.PlaneGeometry(sw * 0.96, sh * 0.94),
        new THREE.MeshStandardMaterial({ map: zzTex, roughness: 0.85 })
      );
      zzFace.position.set(0, sh / 2, 1.33);
      registerClick(zzFace);
      group.add(zzFace);

      // Rusted Corten steel standee beside the wall ("郑州 · 方圆百里我最大")
      const cortenTex = createSignTexture('郑 州', {
        width: 256,
        height: 256,
        bg: '#7c361d',
        border: '#451a03',
        color: '#fef3c7',
        glow: '#ea580c',
        fontSize: 76,
        subtext: '方圆百里我最大',
      });
      const cortenPanel = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 3.2, 0.28),
        new THREE.MeshStandardMaterial({ map: cortenTex, roughness: 0.72, metalness: 0.45 })
      );
      cortenPanel.position.set(sw / 2 + 2.6, 1.6, 1.2);
      cortenPanel.rotation.y = -0.22;
      cortenPanel.castShadow = true;
      registerClick(cortenPanel);
      group.add(cortenPanel);

      // Warm boutique kiosk behind the wall
      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 3.8), matBrickClassic);
      kiosk.position.set(-1.5, 1.8, -2.0);
      kiosk.castShadow = true;
      registerClick(kiosk);
      group.add(kiosk);
      const kWin = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.9), winMat);
      kWin.position.set(-1.5, 1.8, -3.93);
      kWin.rotation.y = Math.PI;
      group.add(kWin);
    } else if (store.style === 'silos_culvert') {
      // S05: ICONIC 5-Cylinder Concrete Grain Silos ("稷 黍 稻 麦 菽") + Red Lanterns + Blue-Rimmed Culvert Pipes + Wooden Deck + Orange Catwalk!
      const grainSpecs: [string, string, string, string][] = [
        ['稷', 'foxtail millet', '#2563eb', '#ca8a04'],
        ['黍', 'millet', '#1e3a5f', '#15803d'],
        ['稻', 'rice', '#b91c1c', '#65a30d'],
        ['麦', 'wheat', '#d97706', '#eab308'],
        ['菽', 'soybean', '#1d4ed8', '#16a34a'],
      ];
      const siloRadius = 2.05;
      const siloH = 16.5;
      const spacing = 3.85;

      // Raised top parapet cornice housing the silos
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, spacing * 5 + 0.6), matRawConcrete);
      cornice.position.set(3.2, siloH + 0.6, 0);
      cornice.castShadow = true;
      group.add(cornice);

      // Continuous row of glowing RED LANTERNS along top cornice!
      for (let i = 0; i < 18; i++) {
        const lz = -spacing * 2.3 + (i / 17) * spacing * 4.6;
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), redLanternMat);
        lantern.scale.set(1, 0.82, 1);
        lantern.position.set(0.9, siloH + 0.15, lz);
        group.add(lantern);
      }

      grainSpecs.forEach(([char, eng, cCol, pCol], idx) => {
        const tz = -spacing * 2 + idx * spacing;
        const siloPBR = createGrainSiloPBR(char, eng, cCol, pCol);
        const siloMat = new THREE.MeshStandardMaterial({
          map: siloPBR.map,
          bumpMap: siloPBR.bumpMap,
          bumpScale: 0.12,
          roughness: 0.84,
        });
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(siloRadius, siloRadius, siloH, 24), siloMat);
        barrel.position.set(3.2, siloH / 2, tz);
        barrel.rotation.y = Math.PI; // Face mural cleanly toward West plaza!
        barrel.castShadow = true;
        barrel.receiveShadow = true;
        registerClick(barrel);
        group.add(barrel);

        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(siloRadius + 0.12, siloRadius + 0.12, 0.35, 20),
          matRawConcrete
        );
        cap.position.set(3.2, siloH + 0.1, tz);
        group.add(cap);
      });

      // Bright ORANGE 2F steel catwalk & curved exterior stair on north flank (seen in Douyin slide 7!)
      const catwalk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 16), matOrangeSteel);
      catwalk.position.set(0.1, 4.4, 0);
      catwalk.castShadow = true;
      group.add(catwalk);
      const catRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 16), matOrangeSteel);
      catRail.position.set(-0.95, 5.0, 0);
      group.add(catRail);

      // Raised dark weathered timber deck in front of silos
      const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 18.5), matTimberDeck);
      deck.position.set(-3.4, 0.32, 0);
      deck.receiveShadow = true;
      registerClick(deck);
      group.add(deck);

      // DOUBLE-TIER BLUE-RIMMED HORIZONTAL CONCRETE CULVERT PIPES (十八拍音乐市集!)
      const pipeOuterMat = new THREE.MeshStandardMaterial({ color: '#d1d5db', roughness: 0.86 });
      const pipeRimBlueMat = new THREE.MeshStandardMaterial({
        color: '#2563eb',
        emissive: new THREE.Color('#0ea5e9'),
        emissiveIntensity: 0.25,
        roughness: 0.45,
      });
      const pipeInnerWarmMat = new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 0.55,
        side: THREE.BackSide,
      });

      const addCulvertPipe = (px: number, py: number, pz: number) => {
        const pg = new THREE.Group();
        pg.position.set(px, py, pz);
        const outer = new THREE.Mesh(
          new THREE.CylinderGeometry(1.45, 1.45, 2.8, 22, 1, true),
          pipeOuterMat
        );
        outer.rotation.z = Math.PI / 2;
        outer.castShadow = true;
        registerClick(outer);
        pg.add(outer);

        const inner = new THREE.Mesh(
          new THREE.CylinderGeometry(1.24, 1.24, 2.75, 20, 1, true),
          pipeInnerWarmMat
        );
        inner.rotation.z = Math.PI / 2;
        pg.add(inner);

        // Signature bright sky-blue painted concrete rim ring!
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.16, 10, 24), pipeRimBlueMat);
        rim.rotation.y = Math.PI / 2;
        rim.position.x = -1.42;
        pg.add(rim);
        group.add(pg);
      };

      // Bottom tier (5 pipes) + Upper tier (4 stacked pipes)
      for (let i = 0; i < 5; i++) addCulvertPipe(-1.3, 2.05, -6.2 + i * 3.1);
      for (let i = 0; i < 4; i++) addCulvertPipe(-1.3, 4.55, -4.65 + i * 3.1);

      // Conical thatched / straw umbrellas on wooden deck
      for (const uz of [-5.2, 0, 5.2]) {
        const umb = createPatioUmbrella('#b48a54', matTimberDeck);
        umb.position.set(-5.2, 0.65, uz);
        group.add(umb);
      }
    } else if (store.style === 'dome_vault') {
      // S06: ICONIC 18m-Span Sky-Blue Corrugated Barrel-Vault "穹庐艺术中心"
      const wallH = 4.0;
      const base = new THREE.Mesh(new THREE.BoxGeometry(sw, wallH, sd), matBrickClassic);
      base.position.y = wallH / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      registerClick(base);
      group.add(base);

      // True semi-cylindrical vaulted roof running N-S along Z!
      const vaultRadius = sw * 0.51;
      const vaultGeo = new THREE.CylinderGeometry(
        vaultRadius,
        vaultRadius,
        sd + 0.8,
        28,
        1,
        false,
        0,
        Math.PI
      );
      vaultGeo.rotateZ(Math.PI / 2);
      vaultGeo.rotateY(Math.PI / 2);
      const vault = new THREE.Mesh(vaultGeo, matRoofSkyBlue);
      vault.position.y = wallH;
      vault.scale.set(1, 0.72, 1);
      vault.castShadow = true;
      vault.receiveShadow = true;
      registerClick(vault);
      group.add(vault);

      // Structural arched roof ribs along vault length
      for (let rz = -sd * 0.45; rz <= sd * 0.45; rz += 3.8) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(vaultRadius + 0.08, 0.14, 8, 28, Math.PI),
          matBlackSteel
        );
        rib.position.set(0, wallH, rz);
        rib.scale.set(1, 0.72, 1);
        group.add(rib);
      }

      // Arched multi-pane windows along West entrance facade + "展厅入口" plaque
      for (const wz of [-6.5, 0, 6.5]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.8), winMat);
        win.rotation.y = -Math.PI / 2;
        win.position.set(-sw / 2 - 0.06, 2.0, wz);
        group.add(win);
      }
      const domeSignTex = createSignTexture('穹庐艺术中心 · 展厅入口', {
        width: 512,
        height: 112,
        bg: '#2b1f1a',
        border: '#d97706',
        color: '#fef3c7',
        glow: '#f59e0b',
        fontSize: 38,
      });
      const domeSign = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 1.25),
        new THREE.MeshStandardMaterial({ map: domeSignTex, roughness: 0.6 })
      );
      domeSign.rotation.y = -Math.PI / 2;
      domeSign.position.set(-sw / 2 - 0.12, 4.1, 0);
      group.add(domeSign);
    } else if (store.style === 'twin_tanks') {
      // S10: ICONIC Twin 70-Year Rusted Soap Tanks ("天荒地老" & "你烧我燎") + Golden Crown + Surrounding Tank Array!
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(sw + 1, 0.45, sd + 1), matRawConcrete);
      plinth.position.y = 0.22;
      plinth.receiveShadow = true;
      registerClick(plinth);
      group.add(plinth);

      const t1PBR = createRustTankPBR('天荒地老');
      const t2PBR = createRustTankPBR('你烧我燎');
      const t1Mat = new THREE.MeshStandardMaterial({
        map: t1PBR.map,
        bumpMap: t1PBR.bumpMap,
        bumpScale: 0.14,
        roughness: 0.56,
        metalness: 0.58,
      });
      const t2Mat = new THREE.MeshStandardMaterial({
        map: t2PBR.map,
        bumpMap: t2PBR.bumpMap,
        bumpScale: 0.14,
        roughness: 0.56,
        metalness: 0.58,
      });

      const twinSpecs: [number, number, number, THREE.Material][] = [
        [-3.2, 11.2, 1.8, t1Mat],
        [3.0, 11.8, -1.6, t2Mat],
      ];
      twinSpecs.forEach(([tx, th, tz, mat]) => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, th, 28), mat);
        tank.position.set(tx, th / 2 + 0.4, tz);
        tank.rotation.y = Math.PI * 0.25;
        tank.castShadow = true;
        tank.receiveShadow = true;
        registerClick(tank);
        group.add(tank);

        // Conical weathered roof cap
        const cap = new THREE.Mesh(new THREE.ConeGeometry(3.15, 1.5, 24), matRustSteel);
        cap.position.set(tx, th + 1.1, tz);
        cap.castShadow = true;
        group.add(cap);

        // Golden openwork mesh crown collar (布兰兔 twin tank signature!)
        const crown = new THREE.Mesh(
          new THREE.CylinderGeometry(3.22, 3.12, 1.35, 16, 1, true),
          new THREE.MeshStandardMaterial({
            color: '#facc15',
            metalness: 0.85,
            roughness: 0.25,
            wireframe: true,
          })
        );
        crown.position.set(tx, th + 0.3, tz);
        group.add(crown);

        // Ground-floor warm illuminated glass display vitrine wrap
        const glassWrap = new THREE.Mesh(
          new THREE.CylinderGeometry(3.25, 3.25, 2.6, 20, 1, true),
          winMat
        );
        glassWrap.position.set(tx, 1.7, tz);
        group.add(glassWrap);
      });

      // Connecting overhead pipe bridge between twin tanks
      const linkPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 7.6, 10), matGoldCrown);
      linkPipe.position.set(0, 9.6, 0.1);
      linkPipe.rotation.z = Math.PI / 2;
      linkPipe.rotation.y = -0.45;
      group.add(linkPipe);

      // Authentic smaller industrial soap tank grid immediately west/south (seen on Google Satellite!)
      const smallTankMat = new THREE.MeshStandardMaterial({
        color: '#6b7280',
        roughness: 0.48,
        metalness: 0.65,
      });
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 4.4, 14), smallTankMat);
          st.position.set(-5.8 + c * 2.2, 2.5, -5.8 - r * 2.2);
          st.castShadow = true;
          group.add(st);
        }
      }
    } else if (store.style === 'white_towers') {
      // S04: Twin White Cylindrical Silo Clock Towers ("难得民谣 / 大橙堡")
      const clockTex = createClockFaceTexture();
      const clockMat = new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.35 });
      const orangeGlowMat = new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: new THREE.Color('#f97316'),
        emissiveIntensity: 0.85,
      });
      neonSignMats.push(orangeGlowMat);

      for (const [tx, th] of [
        [-2.8, 12.6],
        [2.8, 11.4],
      ]) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, th, 24), matWhiteStucco);
        cyl.position.set(tx, th / 2, 0);
        cyl.castShadow = true;
        cyl.receiveShadow = true;
        registerClick(cyl);
        group.add(cyl);

        const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.65, 0.45, 24), matBlackSteel);
        roof.position.set(tx, th + 0.2, 0);
        group.add(roof);

        // Round porthole windows
        for (const wy of [3.5, 6.8]) {
          const port = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.22, 16), winMat);
          port.rotation.x = Math.PI / 2;
          port.position.set(tx, wy, 2.48);
          group.add(port);
        }
      }

      // Giant analog clock face on left white tower!
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.2, 24), clockMat);
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(-2.8, 10.2, 2.52);
      group.add(clockFace);

      // Glowing vertical orange circle lightboxes
      for (let i = 0; i < 3; i++) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.22, 16), orangeGlowMat);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(2.8, 8.8 - i * 1.15, 2.54);
        group.add(disc);
      }

      // Connecting skybridge & exterior black steel stair
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 1.8), matBlackSteel);
      bridge.position.set(0, 6.2, 0);
      group.add(bridge);
      const stair = createExteriorStaircase(10.5, matBlackSteel);
      stair.position.set(-5.8, 0, 0);
      group.add(stair);
    } else if (store.style === 'long_terracotta') {
      // S08: ICONIC 150m Soviet Pitched-Roof Long Factory Hall (Grey Tile North + Bright Terracotta Red South Roof!)
      const wallH = 4.6;
      const body = new THREE.Mesh(new THREE.BoxGeometry(sw, wallH, sd), matBrickIvy);
      body.position.y = wallH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      // North 2/3 dark-grey corrugated pitched roof
      const greyLen = sd * 0.68;
      const greyRoof = createGableRoof(sw + 0.9, 3.0, greyLen, matRoofGrey);
      greyRoof.position.set(0, wallH, -(sd - greyLen) / 2);
      registerClick(greyRoof);
      group.add(greyRoof);

      // South 1/3 iconic bright TERRACOTTA / ORANGE-RED pitched roof (unmistakable on satellite!)
      const terraLen = sd * 0.33;
      const terraRoof = createGableRoof(sw + 0.95, 3.05, terraLen, matRoofTerra);
      terraRoof.position.set(0, wallH, (sd - terraLen) / 2);
      registerClick(terraRoof);
      group.add(terraRoof);

      // Ridge ventilation monitor along roof peak
      const ridgeVent = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, sd * 0.82), matBlackSteel);
      ridgeVent.position.set(0, wallH + 3.05, 0);
      group.add(ridgeVent);

      // Row of warm industrial storefront windows & awnings along both West & East sides
      for (let wz = -sd * 0.4; wz <= sd * 0.4; wz += 4.6) {
        for (const side of [-1, 1]) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), winMat);
          w.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
          w.position.set(side * (sw / 2 + 0.06), 2.1, wz);
          group.add(w);

          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.14, 3.4),
            side === -1 ? matRedTent : matBlackSteel
          );
          awning.position.set(side * (sw / 2 + 0.55), 3.35, wz);
          awning.rotation.z = side * -0.25;
          group.add(awning);
        }
      }
    } else if (store.style === 'zhuque_market') {
      // S03: 朱雀红篷夜市广场 (Rows of red-canopy food tents + warm glowing counters + string bulbs)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.3, sd), matTimberDeck);
      deck.position.y = 0.15;
      deck.receiveShadow = true;
      registerClick(deck);
      group.add(deck);

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const tx = -sw * 0.36 + c * (sw * 0.24);
          const tz = -sd * 0.25 + r * (sd * 0.5);
          const tent = new THREE.Group();
          tent.position.set(tx, 0.3, tz);

          for (const px of [-1.3, 1.3]) {
            for (const pz of [-1.2, 1.2]) {
              const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), matBlackSteel);
              pole.position.set(px, 1.25, pz);
              tent.add(pole);
            }
          }
          const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.0, 4), matRedTent);
          roof.rotation.y = Math.PI / 4;
          roof.position.y = 2.95;
          roof.castShadow = true;
          registerClick(roof);
          tent.add(roof);

          const counter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 0.9), winMat);
          counter.position.set(0, 0.55, 0);
          registerClick(counter);
          tent.add(counter);

          group.add(tent);
        }
      }

      // Glowing night market neon sign
      const nmTex = createSignTexture('朱雀市集 · 烟囱烤场', {
        width: 512,
        height: 112,
        bg: '#7f1d1d',
        border: '#fbbf24',
        color: '#fef08a',
        glow: '#f97316',
        fontSize: 42,
      });
      const nmMat = new THREE.MeshStandardMaterial({
        map: nmTex,
        emissiveMap: nmTex,
        emissive: new THREE.Color('#ff7a1a'),
        emissiveIntensity: 0.75,
      });
      neonSignMats.push(nmMat);
      const nmBoard = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.35, 0.25), nmMat);
      nmBoard.position.set(0, 4.6, sd / 2 - 0.5);
      group.add(nmBoard);
    } else if (store.style === 'redbrick_tower') {
      // S02: 4-Story Red-Brick Soviet Building + Adjacent 4-Tier Open Raw-Concrete Process Tower ("山7/山8")!
      const mainH = sh;
      const body = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.72, mainH, sd), matBrickTall);
      body.position.set(sw * 0.14, mainH / 2, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.76, 0.55, sd + 0.5), matBlackSteel);
      roofCap.position.set(sw * 0.14, mainH + 0.25, 0);
      group.add(roofCap);

      // Multi-story arched windows
      for (const wy of [2.5, 6.5]) {
        for (const wz of [-3.2, 0, 3.2]) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), winMat);
          w.rotation.y = -Math.PI / 2;
          w.position.set(-sw * 0.22 - 0.06, wy, wz);
          group.add(w);
        }
      }

      // Adjacent 4-tier open raw-concrete process tower on west side!
      const towerX = -sw * 0.36;
      for (let tier = 0; tier < 4; tier++) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 5.2), matRawConcrete);
        slab.position.set(towerX, tier * 2.4 + 2.4, 0);
        slab.castShadow = true;
        registerClick(slab);
        group.add(slab);
      }
      for (const cx of [-1.7, 1.7]) {
        for (const cz of [-2.4, 2.4]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, mainH + 0.6, 0.32), matRawConcrete);
          col.position.set(towerX + cx, mainH / 2 + 0.2, cz);
          group.add(col);
        }
      }
      const stair = createExteriorStaircase(mainH - 0.8, matBlackSteel);
      stair.position.set(sw * 0.55, 0, 0);
      group.add(stair);
    } else if (store.style === 'coffee_alley') {
      // S07: 荒荒岛咖啡红砖小店排 + 彩色门头 + "酒馆/茶/禅"木质挂牌 + 外摆伞桌!
      const body = new THREE.Mesh(new THREE.BoxGeometry(sw, sh * 0.72, sd), matBrickIvy);
      body.position.y = (sh * 0.72) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      const roof = createGableRoof(sw + 0.8, sh * 0.42, sd + 0.6, matRoofTerra);
      roof.position.y = sh * 0.72;
      group.add(roof);

      // Colorful pop-in boutique facades along East alley-facing front
      const shopPalette = ['#0f766e', '#b45309', '#be123c'];
      const plaques = ['咖 啡', '茶', '酒 馆'];
      for (let i = 0; i < 3; i++) {
        const pz = -sd * 0.32 + i * (sd * 0.32);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 3.1, 3.8),
          new THREE.MeshStandardMaterial({ color: shopPalette[i], roughness: 0.65 })
        );
        frame.position.set(sw / 2 + 0.12, 1.65, pz);
        group.add(frame);

        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.1), winMat);
        win.rotation.y = Math.PI / 2;
        win.position.set(sw / 2 + 0.32, 1.65, pz);
        group.add(win);

        // Wooden hanging sign plaque
        const pTex = createSignTexture(plaques[i], {
          width: 192,
          height: 96,
          bg: '#451a03',
          border: '#d97706',
          color: '#fef3c7',
          glow: '#f59e0b',
          fontSize: 48,
        });
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.72, 1.35),
          new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.65 })
        );
        sign.position.set(sw / 2 + 0.85, 3.3, pz);
        group.add(sign);

        // Patio umbrella & table outside shopfront (kept cozy against facade, clear of alley!)
        const umb = createPatioUmbrella(i === 1 ? '#dc2626' : '#d97706', matTimberDeck);
        umb.position.set(sw / 2 + 1.65, 0, pz);
        group.add(umb);
        obstacleCircles.push({ cx: sx + sw / 2 + 1.65, cz: sz + pz, r: 0.72 });
      }
    } else if (store.style === 'craft_workshop') {
      // S09: Soviet Sawtooth Red-Brick Craft Workshop with Arched Windows + Black Steel Exterior Stair!
      const wallH = sh * 0.74;
      const body = new THREE.Mesh(new THREE.BoxGeometry(sw, wallH, sd), matBrickIvy);
      body.position.y = wallH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      // 3 parallel Soviet sawtooth roof ridges
      const toothLen = sd / 3;
      for (let i = 0; i < 3; i++) {
        const gRoof = createGableRoof(toothLen, sh * 0.36, sw + 0.5, matRoofGrey);
        gRoof.rotation.y = Math.PI / 2;
        gRoof.position.set(0, wallH, -sd / 2 + toothLen * (i + 0.5));
        registerClick(gRoof);
        group.add(gRoof);
      }

      for (const wz of [-4.4, 0, 4.4]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.8), winMat);
        w.rotation.y = Math.PI / 2;
        w.position.set(sw / 2 + 0.06, 2.4, wz);
        group.add(w);
      }

      const stair = createExteriorStaircase(wallH, matBlackSteel);
      stair.position.set(0, 0, sd / 2 + 1.1);
      stair.rotation.y = Math.PI / 2;
      group.add(stair);
    } else if (store.style === 'chimney_hall') {
      // S11: 4-Story White-Painted Concrete Industrial Building ("大白鹅" style) with Black Exterior Switchback Stairs!
      const body = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), matWhiteStucco);
      body.position.y = sh / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.4, 0.5, sd + 0.4), matBlackSteel);
      roofTrim.position.y = sh + 0.25;
      group.add(roofTrim);

      // Blue-framed ground-floor arched windows & upper bays
      for (const wx of [-4.5, 0, 4.5]) {
        for (const wy of [2.1, 5.2]) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.1), winMat);
          w.position.set(wx, wy, sd / 2 + 0.06);
          group.add(w);
        }
      }
      const stair = createExteriorStaircase(sh - 0.5, matBlackSteel);
      stair.position.set(sw / 2 + 0.85, 0, 0);
      group.add(stair);
    } else {
      // S12: Rail-side Soviet Red-Brick Photo & Heritage Studio
      const wallH = sh * 0.72;
      const body = new THREE.Mesh(new THREE.BoxGeometry(sw, wallH, sd), matBrickClassic);
      body.position.y = wallH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      const roof = createGableRoof(sw + 0.7, sh * 0.42, sd + 0.6, matRoofTerra);
      roof.position.y = wallH;
      group.add(roof);

      const wFront = new THREE.Mesh(new THREE.PlaneGeometry(sw * 0.68, 2.2), winMat);
      wFront.position.set(0, 1.9, sd / 2 + 0.06);
      group.add(wFront);
      const wEast = new THREE.Mesh(new THREE.PlaneGeometry(sd * 0.6, 2.2), winMat);
      wEast.rotation.y = Math.PI / 2;
      wEast.position.set(sw / 2 + 0.06, 1.9, 0);
      group.add(wEast);
    }

    // ---------- Per-Store Interactive Selection, Congestion Ring & Queue Bar ----------
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(sw, sd) * 0.52, Math.max(sw, sd) * 0.6, 36),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.24;
    group.add(selRing);
    storeHighlightRings[store.id] = selRing;

    const congRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 3.1, 28),
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    congRing.rotation.x = -Math.PI / 2;
    congRing.position.set(store.entrancePos[0] - sx, 0.28, store.entrancePos[2] - sz);
    group.add(congRing);
    storeCongestionRings[store.id] = congRing;

    const qBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 1, 12),
      new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.88 })
    );
    qBar.position.set(store.entrancePos[0] - sx, 0.5, store.entrancePos[2] - sz);
    qBar.visible = false;
    group.add(qBar);
    storeQueueBars[store.id] = qBar;

    // Soft Ambient Occlusion (AO) contact shadow apron beneath building footprint
    const aoShadow = new THREE.Mesh(new THREE.PlaneGeometry(sw + 4.5, sd + 4.5), matContactAO);
    aoShadow.rotation.x = -Math.PI / 2;
    aoShadow.position.y = 0.13;
    group.add(aoShadow);

    // Register exact solid building, deck, tent, staircase & tank-array collision boxes
    if (store.style === 'zz_wall') {
      obstacleBoxes.push({ cx: sx - 0.8, cz: sz - 0.9, hw: 7.4, hd: 3.1 });
    } else if (store.style === 'silos_culvert') {
      obstacleBoxes.push({ cx: sx - 0.9, cz: sz, hw: 6.2, hd: 9.6 });
    } else if (store.style === 'redbrick_tower') {
      obstacleBoxes.push({ cx: sx + 0.8, cz: sz, hw: 7.8, hd: 5.6 });
    } else if (store.style === 'white_towers') {
      obstacleBoxes.push({ cx: sx - 0.6, cz: sz, hw: 6.1, hd: 3.2 });
    } else if (store.style === 'long_terracotta') {
      obstacleBoxes.push({ cx: sx, cz: sz, hw: sw * 0.5 + 0.6, hd: sd * 0.5 + 0.2 });
    } else if (store.style === 'craft_workshop') {
      obstacleBoxes.push({ cx: sx, cz: sz, hw: sw * 0.5 + 0.1, hd: sd * 0.5 + 0.1 });
      obstacleBoxes.push({ cx: sx, cz: sz + sd * 0.5 + 1.1, hw: 2.5, hd: 1.1 });
    } else if (store.style === 'twin_tanks') {
      obstacleBoxes.push({ cx: sx, cz: sz, hw: sw * 0.5 + 0.5, hd: sd * 0.5 + 0.5 });
      obstacleBoxes.push({ cx: sx - 2.5, cz: sz - 6.9, hw: 4.3, hd: 2.0 });
    } else if (store.style === 'chimney_hall') {
      obstacleBoxes.push({ cx: sx, cz: sz, hw: sw * 0.5 + 0.1, hd: sd * 0.5 + 0.1 });
      obstacleBoxes.push({ cx: sx + sw * 0.5 + 0.85, cz: sz, hw: 1.0, hd: 2.5 });
    } else {
      obstacleBoxes.push({ cx: sx, cz: sz, hw: sw * 0.5 + 0.1, hd: sd * 0.5 + 0.1 });
    }

    scene.add(group);
    const [ox, oy, oz] = store.labelOffset ?? [0, 0, 0];
    storeLabelAnchors[store.id] = new THREE.Vector3(sx + ox, sh + 2.2 + oy, sz + oz);
  }

  // ==================== LUSH SYCAMORE TREES (STRICTLY ON SIDEWALK CURBS), PRAYER FLAGS & STREETLAMPS ====================
  const treeCoords: [number, number, number][] = [
    // East Main Boulevard sidewalk curb (x = 9.0 & 18.2 -> 4.5m clear of x = 13.5 center!)
    [9.0, 41, 1.05], [18.2, 40, 1.02], [9.0, 26, 1.0], [9.0, 18, 1.02],
    [9.0, 1, 1.0], [9.0, -9, 0.98], [18.2, -23, 1.02], [9.0, -25, 0.96],
    // West Alley sidewalk curb (x = -28.8 -> 3.8m clear of x = -25.0 center & clear of all doorways!)
    [-28.8, 23, 1.05], [-28.8, 3, 1.02], [-28.8, -4, 1.0], [-28.8, -23, 1.02],
    // Railway Tree Buffer & Outer Perimeter
    [-43, 18, 1.18], [-44, 4, 1.15], [-44, -12, 1.18], [-45, -28, 1.15],
    [-16, 43, 1.05], [24, 40, 1.08], [36, 24, 1.05], [36, -22, 1.05], [-10, -43, 1.08],
  ];
  treeCoords.forEach(([tx, tz, sc], idx) => {
    const tree = createSycamoreTree(sc, idx, matTrunk, matRawConcrete, matLeafBough);
    tree.position.set(tx, 0, tz);
    scene.add(tree);
    obstacleCircles.push({ cx: tx, cz: tz, r: 0.95 });
  });

  // Colorful Tibetan-style Prayer Flags / Bunting Strings across alleys (seen in Douyin slide 12!)
  const flagColors = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#f8fafc'];
  const flagSpans: [[number, number, number], [number, number, number]][] = [
    [[-29, 5.2, 18], [-21, 5.2, 12]],
    [[-29, 5.2, 10], [-21, 5.2, 4]],
    [[-29, 5.2, 2], [-21, 5.2, -4]],
    [[8, 5.8, 22], [19, 5.8, 18]],
    [[8, 5.8, 8], [19, 5.8, 4]],
  ];
  for (const [p1, p2] of flagSpans) {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    for (let i = 1; i <= 11; i++) {
      const t = i / 12;
      const pos = v1.clone().lerp(v2, t);
      pos.y -= Math.sin(t * Math.PI) * 0.65; // Natural catenary sag
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.45, 0.52),
        new THREE.MeshStandardMaterial({
          color: flagColors[i % flagColors.length],
          side: THREE.DoubleSide,
          roughness: 0.75,
        })
      );
      flag.position.copy(pos);
      flag.rotation.y = Math.atan2(v2.x - v1.x, v2.z - v1.z);
      scene.add(flag);
    }
  }

  // Warm Festoon Fairy-Light Garlands & Vintage Streetlamps (active at dusk & night)
  const fairyBulbMat = new THREE.MeshBasicMaterial({ color: '#ffdf85' });
  for (let z = -34; z <= 42; z += 5.5) {
    for (let x = 9.5; x <= 17.5; x += 2.0) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), fairyBulbMat);
      b.position.set(x, 5.5 - Math.abs(x - 13.5) * 0.08, z);
      nightGlowGroup.add(b);
    }
  }
  // Vintage warm glowing streetlamp globes strictly on sidewalk curbs
  const lampPositions: [number, number][] = [
    [9.4, 30], [18.0, 20], [9.4, 4], [18.0, -12], [9.4, -29], [-12, -18.2], [-28.4, 17], [-28.4, -8],
  ];
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: '#ffe49e' });
  for (const [lx, lz] of lampPositions) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8), matBlackSteel);
    pole.position.set(lx, 2.7, lz);
    scene.add(pole);
    obstacleCircles.push({ cx: lx, cz: lz, r: 0.35 });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), lampHeadMat);
    globe.position.set(lx, 5.55, lz);
    nightGlowGroup.add(globe);
  }
  // 4 strategic warm area point lights along key plazas for soft evening pools (GPU friendly!)
  const poolCoords: [number, number, number][] = [
    [14, 8, 16], // Five Silos & Culvert Plaza
    [2, 8, -32], // Zhuque Night Market
    [2, 9, -4],  // Twin Soap Tanks
    [-25, 7, 6], // Coffee Alley
  ];
  for (const [px, py, pz] of poolCoords) {
    const pl = new THREE.PointLight('#ffaa4c', 0, 36, 1.5);
    pl.position.set(px, py, pz);
    scene.add(pl);
    streetLampLights.push(pl);
  }

  return {
    clickableMeshes,
    storeWindowMats,
    storeHighlightRings,
    storeQueueBars,
    storeCongestionRings,
    storeLabelAnchors,
    nightGlowGroup,
    chimneyBeaconMat,
    chimneyUplights,
    chimneyWashMats,
    streetLampLights,
    redLanternMat,
    neonSignMats,
    obstacleBoxes,
    obstacleCircles,
  };
}
