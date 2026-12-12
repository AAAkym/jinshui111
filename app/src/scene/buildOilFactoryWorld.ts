import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PARK_ENTRANCES, STORES, STREET_EDGES, STREET_WAYPOINTS, type ParkEntrance } from '../data/oilFactoryData';
import { PARK_DISTRICTS } from '../data/parkPlanning';
import { addBrickWalkway, addStreetShop, buildFactoryExterior, buildParkEntrance } from './streetArchitecture';
import { buildStreetFixtures } from './streetFixtures';
import { CHIMNEY_POSITION, PARK_OUTLINES, PUBLIC_PLAZAS, RAIL_CENTERLINE, SITE_STREETS, sitePosition, type SitePoint } from '../data/parkSite';
import {
  createContactAOTexture,
  createCorrugatedRoofPBR,
  createIndustrialWindowTexture,
  createPaintedLettering,
  createResidentialFacadeTexture,
  createSignTexture,
  createWeatheredConcretePBR,
  createWoodPlanksPBR,
} from './textures';
import { brickBox, loadSiteSurfaces, planarUV, scaleUV, weatherPaving } from './siteSurfaces';
import { placeMarketShops, streetRoofs, type MarketFront } from './marketPlacement';
import { buildZhengzhouWall } from './zhengzhouWall';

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
  marketFronts: Map<string, MarketFront>;
  showShopPaving: (show: boolean) => void;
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
  const curb = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.11, 1.32), curbMat);
  curb.position.y = 0.055;
  curb.receiveShadow = true;
  g.add(curb);
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.118, 1.15),
    new THREE.MeshStandardMaterial({ color: '#292018', roughness: 0.98 })
  );
  soil.position.y = 0.059;
  g.add(soil);

  // Tapered main trunk
  const trunkH = 3.15 * scale;
  const trunk = new THREE.Mesh(
    scaleUV(new THREE.CylinderGeometry(0.14 * scale, 0.31 * scale, trunkH, 12), 2, 2.1),
    trunkMat
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const limbDirection = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  function branch(from: THREE.Vector3, to: THREE.Vector3, radius: number, tip: number) {
    const length = from.distanceTo(to);
    const wood = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(tip, radius, length, 8), 1, length), trunkMat);
    wood.position.copy(from).lerp(to, 0.5);
    wood.quaternion.setFromUnitVectors(up, limbDirection.subVectors(to, from).normalize());
    wood.castShadow = wood.receiveShadow = true;
    g.add(wood);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996 + seed * 0.7;
    const spread = (0.79 + (i % 3) * 0.18) * scale;
    const root = new THREE.Vector3(0, trunkH - (0.21 + i % 3 * 0.16) * scale, 0);
    const joint = new THREE.Vector3(Math.cos(a) * spread * 0.55, trunkH + 0.45 * scale, Math.sin(a) * spread * 0.55);
    branch(root, joint, 0.117 * scale, 0.074 * scale);
    branch(joint, new THREE.Vector3(Math.cos(a) * spread, trunkH + (1.3 + (i % 3) * 0.32) * scale, Math.sin(a) * spread), 0.07 * scale, 0.025 * scale);
    branch(joint, new THREE.Vector3(Math.cos(a + 0.51) * spread * 1.55, trunkH + 1.05 * scale, Math.sin(a + 0.51) * spread * 1.55), 0.055 * scale, 0.018 * scale);
  }

  const boughGeo = new THREE.PlaneGeometry(4.0 * scale, 3.55 * scale, 4, 3);
  const leafVerts = boughGeo.attributes.position;
  for (let i = 0; i < leafVerts.count; i++) leafVerts.setZ(i, Math.cos(leafVerts.getX(i) / scale) * 0.29 * scale);
  boughGeo.computeVertexNormals();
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
  mat: THREE.Material,
  gableMat: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, ridgeHeight);
  shape.lineTo(width / 2, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    UVGenerator: {
      generateTopUV: (_geometry, vertices, a, b, c) => [a, b, c].map((i) =>
        new THREE.Vector2(vertices[i * 3] / 1.25, vertices[i * 3 + 1] / 0.95)),
      generateSideWallUV: (_geometry, vertices, a, b, c, d) => [a, b, c, d].map((i) =>
        new THREE.Vector2(vertices[i * 3 + 2] / 2, vertices[i * 3] / 1.8)),
    },
  });
  geo.translate(0, 0, -length / 2);
  const mesh = new THREE.Mesh(geo, [gableMat, mat]);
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
  const surfaces = loadSiteSurfaces();
  const roofVaultPBR = createCorrugatedRoofPBR('#5c5f56', '#4d5048', 1, 1);

  const winRectTex = createIndustrialWindowTexture(false, '#ffd479', false);
  const winArchTex = createIndustrialWindowTexture(true, '#ffc864', false);
  const woodPlanksPBR = createWoodPlanksPBR(3, 3);
  const concreteGreyPBR = createWeatheredConcretePBR('#9aa1aa', 2, 2);
  const concreteWhitePBR = createWeatheredConcretePBR('#dfe3e8', 2, 2);
  const contactAOTex = createContactAOTexture();

  const matContactAO = new THREE.MeshBasicMaterial({
    map: contactAOTex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const matLeafBough = surfaces.leaves;

  const matGround = surfaces.aggregate.clone();
  matGround.color.set('#bac1b2');
  weatherPaving(matGround);
  const matAsphaltRoad = surfaces.aggregate;
  const matBrickWalk = new THREE.MeshStandardMaterial({
    map: surfaces.paving.map,
    normalMap: surfaces.paving.normalMap,
    color: '#9b8a7b',
    roughness: 0.86,
  });
  const matTimberDeck = new THREE.MeshStandardMaterial({
    map: woodPlanksPBR.map,
    bumpMap: woodPlanksPBR.bumpMap,
    bumpScale: 0.14,
    roughness: 0.85,
    metalness: 0.04,
  });
  const matBrickClassic = surfaces.brick;
  const matBrickDark = matBrickClassic.clone();
  matBrickDark.color.set('#c5b9a7');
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
  const matRoofGrey = surfaces.greyTile;
  const matRoofTerra = surfaces.tile;
  matRoofGrey.color.set('#b0b2aa');
  matRoofTerra.color.set('#c18d76');
  const matRoofVault = new THREE.MeshStandardMaterial({
    map: roofVaultPBR.map,
    bumpMap: roofVaultPBR.bumpMap,
    bumpScale: 0.06,
    roughness: 0.77,
    metalness: 0.13,
  });
  const matBlackSteel = new THREE.MeshStandardMaterial({
    color: '#1f242c',
    roughness: 0.42,
    metalness: 0.78,
  });
  const matRustSteel = surfaces.rust;
  const hallWindowMat = new THREE.MeshStandardMaterial({
    map: winRectTex.map, color: '#babbb3', roughness: 0.62, metalness: 0.12,
  });
  const facadeGlass = new THREE.MeshStandardMaterial({
    map: winRectTex.map, color: '#c7d7db', roughness: 0.31, metalness: 0.12, envMapIntensity: 0.75,
  });
  const shopShowcase = {
    pane: new THREE.MeshPhysicalMaterial({
      color: '#c8d3cf', roughness: 0.19, reflectivity: 0.53, metalness: 0.14,
      transparent: true, opacity: 0.18, depthWrite: false, envMapIntensity: 0.84,
    }),
    wall: new THREE.MeshStandardMaterial({
      color: '#9d7157', map: concreteGreyPBR.map, bumpMap: concreteGreyPBR.bumpMap,
      bumpScale: 0.09, emissive: '#ad632f', emissiveIntensity: 0.35, roughness: 0.89,
    }),
    pendant: new THREE.MeshStandardMaterial({
      color: '#ffe6be', emissive: '#ffc585', emissiveIntensity: 0.62, roughness: 0.48,
    }),
    ceramics: new THREE.MeshStandardMaterial({
      color: '#e8d3b5', emissive: '#715137', emissiveIntensity: 0.19, roughness: 0.56,
    }),
  };
  const matStoneTrim = new THREE.MeshStandardMaterial({ color: '#8b8277', roughness: 0.92 });
  const matOrangeSteel = new THREE.MeshStandardMaterial({
    color: '#ea580c',
    roughness: 0.4,
    metalness: 0.55,
  });
  const pipeOuterMat = new THREE.MeshStandardMaterial({ color: '#a1a29f', roughness: 0.92, side: THREE.DoubleSide });
  const pipeInnerWarmMat = new THREE.MeshStandardMaterial({ color: '#6e665d', roughness: 0.92, side: THREE.DoubleSide });
  const pipeRimBlueMat = new THREE.MeshStandardMaterial({ color: '#4886bd', roughness: 0.72 });
  const matRedTent = new THREE.MeshStandardMaterial({
    color: '#c81e1e',
    roughness: 0.75,
    metalness: 0.05,
  });
  const matTrunk = surfaces.bark;

  const redLanternMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: new THREE.Color('#ff2e17'),
    emissiveIntensity: 0.8,
    roughness: 0.4,
  });

  // All surfaces and routes share the north-up site coordinates.
  const groundGeometry = new THREE.PlaneGeometry(2700, 2700);
  planarUV(groundGeometry, 7.6);
  const worldGround = new THREE.Mesh(groundGeometry, matGround);
  worldGround.rotation.x = -Math.PI / 2;
  worldGround.renderOrder = -5;
  worldGround.receiveShadow = true;
  scene.add(worldGround);

  function layGround(perimeter: SitePoint[], material: THREE.Material, y: number, renderOrder: number) {
    const shape = new THREE.Shape(perimeter.map((point) => {
      const [x, , z] = sitePosition(point);
      return new THREE.Vector2(x, -z);
    }));
    const geometry = new THREE.ShapeGeometry(shape);
    planarUV(geometry, 1.8);
    const ground = new THREE.Mesh(geometry, material);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = y;
    ground.renderOrder = renderOrder;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  function layPath(a: number[], b: number[], width: number, material: THREE.Material, y: number, renderOrder: number) {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const geometry = new THREE.PlaneGeometry(width, Math.hypot(dx, dz) + width * 0.32);
    planarUV(geometry, material === siteRoadMat ? 3.25 : 1.8);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(dx, dz), 'YXZ');
    mesh.position.set((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2);
    mesh.renderOrder = renderOrder;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const pavement = {
    core: surfaces.paving.clone(),
    miyou: surfaces.paving.clone(),
    miden: surfaces.paving.clone(),
  };
  pavement.core.color.set('#b9bebf');
  pavement.miyou.color.set('#acb2ac');
  pavement.miden.color.set('#c6beb3');
  const plazaMat = surfaces.paving;
  const siteRoadMat = matAsphaltRoad.clone();
  const pathMat = surfaces.paving.clone();
  pathMat.color.set('#a6aaac');
  // The frontages get a continuous warm-grey forecourt and lightly tinted walkways.
  // Preserve the original simulation palette when leaving the storefront view.
  const shopPaving: [THREE.MeshStandardMaterial, string][] = [
    [pavement.core, '#e1e0da'], [pavement.miyou, '#dcddd5'], [pavement.miden, '#e3dcd4'],
    [plazaMat, '#e1e0da'], [pathMat, '#f2eee2'], [matBrickWalk, '#efdfcd'],
  ];
  const original = shopPaving.map(([m]) => m.color.clone());
  function showShopPaving(show: boolean) {
    shopPaving.forEach(([material, tint], index) => material.color.set(show ? tint : original[index]));
  }
  // Paint coplanar ground overlays in order before rendering the above-ground objects.
  for (const material of [...Object.values(pavement), plazaMat, siteRoadMat, pathMat, matBrickWalk]) {
    material.depthWrite = false;
    material.depthTest = false;
    weatherPaving(material);
  }
  for (const district of PARK_DISTRICTS) {
    layGround(PARK_OUTLINES[district.id], pavement[district.id], 0.035, -4);
  }
  for (const plaza of PUBLIC_PLAZAS) layGround(plaza, plazaMat, 0.056, -3);

  for (const street of SITE_STREETS) {
    for (let i = 1; i < street.points.length; i++) {
      layPath(sitePosition(street.points[i - 1]), sitePosition(street.points[i]), street.width, siteRoadMat, 0.072, -2);
    }
  }
  const lanePaint = new THREE.MeshStandardMaterial({ color: '#ada69a', roughness: 0.93 });
  const laneDashes: THREE.BufferGeometry[] = [];
  for (const street of SITE_STREETS) {
    for (let i = 1; i < street.points.length; i++) {
      const [ax, , az] = sitePosition(street.points[i - 1]);
      const [bx, , bz] = sitePosition(street.points[i]);
      const length = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / length;
      const uz = (bz - az) / length;
      for (const offset of [-6.8, -3.4, 3.4, 6.8]) {
        for (let distance = 4; distance < length - 4; distance += 10) {
          laneDashes.push(new THREE.PlaneGeometry(0.14, 3.2)
            .rotateX(-Math.PI / 2).rotateY(Math.atan2(ux, uz))
            .translate(ax + ux * distance + uz * offset, 0.12, az + uz * distance - ux * offset));
        }
      }
    }
  }
  const markings = new THREE.Mesh(mergeGeometries(laneDashes), lanePaint);
  markings.receiveShadow = true;
  scene.add(markings);
  laneDashes.forEach((dash) => dash.dispose());

  const waypoints = new Map(STREET_WAYPOINTS.map((point) => [point.id, point.pos]));
  for (const edge of STREET_EDGES) {
    const a = waypoints.get(edge.from)!;
    const b = waypoints.get(edge.to)!;
    layPath(a, b, edge.width ?? 6, edge.isColdCorridor ? matBrickWalk : pathMat, 0.098, edge.isColdCorridor ? -0.5 : -1);
  }

  // The east railway corridor stays outside the pedestrian network.
  const railStart = sitePosition(RAIL_CENTERLINE[0]);
  const railEnd = sitePosition(RAIL_CENTERLINE[1]);
  const railDx = railEnd[0] - railStart[0];
  const railDz = railEnd[2] - railStart[2];
  const railLength = Math.hypot(railDx, railDz);
  const railway = new THREE.Group();
  railway.position.set((railStart[0] + railEnd[0]) / 2, 0, (railStart[2] + railEnd[2]) / 2);
  railway.rotation.y = Math.atan2(railDx, railDz);
  const ballastMat = matAsphaltRoad.clone();
  ballastMat.color.set('#938671');
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(21, 0.2, railLength), ballastMat);
  railway.add(ballast);
  const rails = new THREE.MeshStandardMaterial({ color: '#99928a', metalness: 0.55, roughness: 0.62 });
  for (const centre of [-8, -4, 0, 4, 8]) {
    for (const offset of [-0.7, 0.7]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, railLength), rails);
      rail.position.set(centre + offset, 0.19, 0);
      railway.add(rail);
    }
  }
  scene.add(railway);

  // Simplified residential massing beyond the park edge frames the retained low factory halls.
  const contextMasses: [SitePoint, number, number, number, number][] = [
    [[100, 179], 58, 17, 46, -0.31], [[196, 152], 66, 18, 52, -0.32],
    [[269, 116], 63, 16, 57, -0.32], [[330, 178], 57, 15, 42, -0.33],
    [[123, 255], 59, 14, 28, -0.29], [[228, 236], 60, 15, 29, -0.29],
    [[1104, 216], 58, 17, 52, -0.45], [[1031, 159], 55, 17, 61, -0.46],
    [[1210, 211], 63, 17, 68, -0.44], [[1163, 327], 58, 15, 57, -0.42],
    [[1208, 411], 56, 18, 65, -0.42], [[1266, 503], 58, 16, 52, -0.42],
    [[618, 985], 60, 14, 18, -0.39], [[730, 941], 62, 14, 19, -0.39],
    [[844, 895], 71, 15, 21, -0.42], [[967, 842], 69, 16, 16, -0.39],
    [[717, 1044], 61, 15, 17, -0.40], [[827, 997], 58, 14, 21, -0.38],
    [[948, 953], 69, 16, 19, -0.40], [[1070, 902], 65, 16, 20, -0.39],
  ];
  const facade = new THREE.MeshStandardMaterial({ map: createResidentialFacadeTexture(), color: '#d0cdc0', roughness: 0.89 });
  const contextRoof = new THREE.MeshStandardMaterial({ color: '#626867', roughness: 0.91 });
  for (const [point, width, depth, height, angle] of contextMasses) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * Math.round((i < 8 ? depth : width) / 7), uv.getY(i) * Math.round(height / 6));
    }
    const building = new THREE.Mesh(geometry, [facade, facade, contextRoof, contextRoof, facade, facade]);
    building.position.set(...sitePosition(point, height / 2));
    building.rotation.y = -angle;
    building.receiveShadow = true;
    scene.add(building);
  }

  const halls: THREE.Group[] = [];
  const roadMarket = new THREE.Group();
  for (const [index, [east, south, width, depth, height, angle = 0]] of streetRoofs.entries()) {
    const building = new THREE.Group();
    halls.push(building);
    building.position.set(...sitePosition([east, south]));
    building.rotation.y = -angle;
    const district = east > 744 && south > 440 ? 'miden' : south < 465 ? 'miyou' : 'core';
    const wallMat = district === 'core' ? (index % 3 === 0 ? matBrickDark : matBrickClassic) : surfaces.facadeBrick;
    buildFactoryExterior(building, [width, height, depth], district, index, {
      brick: wallMat, steel: matBlackSteel, stone: matStoneTrim, glass: facadeGlass, plaster: matRawConcrete,
    });
    if (index === 11 || index === 20 || index === 21) {
      for (const [bay, x] of [-width * 0.23, 0, width * 0.23].entries()) {
        addStreetShop(building, {
          at: [x, 0, depth / 2 + 0.012], width: Math.min(5.5, width * 0.195), height: 2.8,
          tone: district === 'miyou' ? ['#574338', '#46625b', '#3c4946'][bay] : ['#394745', '#45382e', '#574a3e'][bay],
          awning: bay !== 0,
        }, { frame: matBlackSteel, stone: matStoneTrim, timber: matTimberDeck, glass: facadeGlass, counter: matRawConcrete });
      }
    }
    const alongX = width >= depth;
    const span = Math.min(width, depth);
    const length = Math.max(width, depth);
    const roofMat = [1, 2, 3, 5, 10, 18, 22].includes(index) ? matRoofTerra : matRoofGrey;
    const roof = createGableRoof(span + 0.65, Math.min(4.5, span * 0.24), length + 0.65, roofMat, wallMat);
    if (alongX) roof.rotation.y = Math.PI / 2;
    roof.position.y = height;
    building.add(roof);
    scene.add(building);
    building.updateMatrixWorld(true);
    const bounds = new THREE.Box3(
      new THREE.Vector3(-width / 2, 0, -depth / 2),
      new THREE.Vector3(width / 2, height, depth / 2),
    ).applyMatrix4(building.matrixWorld);
    obstacleBoxes.push({
      cx: (bounds.min.x + bounds.max.x) / 2,
      cz: (bounds.min.z + bounds.max.z) / 2,
      hw: (bounds.max.x - bounds.min.x) / 2,
      hd: (bounds.max.z - bounds.min.z) / 2,
    });
  }

  for (const id of Object.keys(PARK_ENTRANCES) as ParkEntrance[]) {
    const position = waypoints.get(PARK_ENTRANCES[id].waypointId)!;
    const yaw = id === 'WEST_GATE' || id === 'MIYOU_GATE' || id === 'EAST_GATE' ? Math.PI / 2 : 0;
    const { group, obstacles } = buildParkEntrance(id, {
      brick: surfaces.facadeBrick, steel: matBlackSteel, stone: matStoneTrim, timber: matTimberDeck,
    });
    group.position.set(position[0], 0, position[2]);
    group.rotation.y = yaw;
    scene.add(group);
    const cx = Math.cos(yaw);
    const sx = Math.sin(yaw);
    for (const item of obstacles) {
      obstacleCircles.push({
        cx: position[0] + item.x * cx + item.z * sx,
        cz: position[2] - item.x * sx + item.z * cx,
        r: item.r,
      });
    }
  }

  // Retained round utility base in the west of the former materials branch.
  const [basinX, , basinZ] = sitePosition([208, 465]);
  const basin = new THREE.Group();
  basin.name = '蜜油旧圆池基座';
  basin.position.set(basinX, 0, basinZ);
  const formerBase = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.17, 0.62, 48), matRawConcrete);
  formerBase.position.y = 0.33;
  formerBase.castShadow = formerBase.receiveShadow = true;
  basin.add(formerBase);
  const infill = new THREE.Mesh(new THREE.CylinderGeometry(4.61, 4.61, 0.032, 48), matAsphaltRoad);
  infill.position.y = 0.66;
  basin.add(infill);
  const circularRim = new THREE.Mesh(new THREE.TorusGeometry(4.87, 0.21, 7, 52), matRawConcrete);
  circularRim.rotation.x = Math.PI / 2;
  circularRim.position.y = 0.68;
  basin.add(circularRim);
  scene.add(basin);
  obstacleCircles.push({ cx: basinX, cz: basinZ, r: 5.17 });

  const porcelain = new THREE.MeshStandardMaterial({ color: '#e6dfc8', roughness: 0.24, metalness: 0.02 });
  const glazedBlue = new THREE.MeshStandardMaterial({ color: '#355e67', roughness: 0.29 });
  const displayShape = new THREE.LatheGeometry(
    [[0, 0], [0.13, 0], [0.19, 0.12], [0.21, 0.28], [0.16, 0.37], [0.092, 0.44], [0.10, 0.49]]
      .map(([x, y]) => new THREE.Vector2(x, y)), 24,
  );
  // Open courtyard displays refer to the documented ceramics programme.
  for (const point of [[824, 628], [831, 629], [836, 631]] as SitePoint[]) {
    const [x, , z] = sitePosition(point);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(1.21, 0.79, 0.81), matTimberDeck);
    podium.position.set(x, 0.45, z);
    podium.castShadow = podium.receiveShadow = true;
    scene.add(podium);
    const vase = new THREE.Mesh(displayShape, point[0] === 831 ? glazedBlue : porcelain);
    vase.scale.setScalar(point[0] === 836 ? 1.12 : 0.88);
    vase.position.set(x, 0.864, z);
    vase.castShadow = true;
    scene.add(vase);
    obstacleCircles.push({ cx: x, cz: z, r: 0.69 });
  }

  // The chimney is offset from the long retained factory roofs.
  const chimney = new THREE.Group();
  chimney.position.set(...CHIMNEY_POSITION);
  chimney.scale.y = 47 / 40.3;
  obstacleCircles.push({ cx: CHIMNEY_POSITION[0], cz: CHIMNEY_POSITION[2], r: 4.4 });

  for (const [top, bottom, height, y, material] of [
    [3.2, 3.75, 5.2, 2.6, matBrickClassic],
    [1.9, 3.2, 33, 21.7, matBrickClassic],
    [2.16, 1.9, 0.75, 38.58, matBrickDark],
    [2.19, 2.16, 0.58, 39.24, matBrickClassic],
    [2.15, 2.15, 0.77, 39.915, matRawConcrete],
  ] as const) {
    const geometry = scaleUV(new THREE.CylinderGeometry(top, bottom, height, 44), Math.round(Math.PI * (top + bottom) / 1.25), height / 0.95);
    const element = new THREE.Mesh(geometry, material);
    element.position.y = y;
    element.castShadow = element.receiveShadow = true;
    chimney.add(element);
  }

  for (const hy of [8, 15, 22, 29, 35, 37.7]) {
    const rad = THREE.MathUtils.lerp(3.2, 1.9, (hy - 5.2) / 33);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.035, 6, 44), matBrickDark);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    chimney.add(hoop);
  }

  const shaftRadiusAt = (height: number) => THREE.MathUtils.lerp(3.2, 1.9, (height - 5.2) / 33);
  for (const [i, glyph] of Array.from('郑州记忆').entries()) {
    const height = 2.63;
    const y = 33.15 - i * 3.14;
    const span = 2 * Math.asin(1.52 / shaftRadiusAt(y));
    const glyphMap = createPaintedLettering([glyph], '#a62732');
    const material = new THREE.MeshStandardMaterial({
      map: glyphMap, emissiveMap: glyphMap, emissive: '#f74b48', emissiveIntensity: 0.1,
      transparent: true, alphaTest: 0.32, roughness: 0.72,
    });
    neonSignMats.push(material);
    for (const angle of [-0.45, 1.78]) {
      const top = shaftRadiusAt(y + height / 2) + 0.03;
      const bottom = shaftRadiusAt(y - height / 2) + 0.03;
      const lettering = new THREE.Mesh(
        new THREE.CylinderGeometry(top, bottom, height, 24, 1, true, angle - span / 2, span),
        material,
      );
      lettering.position.y = y;
      chimney.add(lettering);
    }
  }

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

  scene.add(chimney);

  // ==================== BUILD ALL 12 INTERACTIVE LANDMARK STORES ====================
  for (const store of STORES) {
    const [sx, , sz] = store.position;
    const [sw, sh, sd] = store.size;
    const group = new THREE.Group();
    group.position.set(sx, 0, sz);
    group.rotation.y = store.rotation ?? 0;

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
    const frontageMaterials = {
      frame: matBlackSteel, stone: matStoneTrim, timber: matTimberDeck,
      glass: winMat, counter: matRawConcrete,
    };


    const registerClick = (obj: THREE.Object3D) => {
      obj.userData = { storeId: store.id };
      clickableMeshes.push(obj);
    };

    const solidFootprint = (x: number, z: number, width: number, depth: number, yaw = 0) => {
      const angle = group.rotation.y + yaw;
      const local = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), group.rotation.y);
      const cos = Math.abs(Math.cos(angle));
      const sin = Math.abs(Math.sin(angle));
      obstacleBoxes.push({
        cx: sx + local.x, cz: sz + local.z,
        hw: (width * cos + depth * sin) / 2, hd: (width * sin + depth * cos) / 2,
      });
    };

    if (store.style === 'zz_wall') {
      const facade = buildZhengzhouWall(sw, sh, {
        brick: surfaces.facadeBrick, stone: matStoneTrim, steel: matBlackSteel,
        glass: facadeGlass, leaves: matLeafBough, paving: surfaces.paving,
      });
      group.add(facade.group);
      registerClick(facade.wall);
      registerClick(facade.paint);
      registerClick(facade.plaque);
      const verticalAxis = new THREE.Vector3(0, 1, 0);
      for (const { x, z, r } of facade.props) {
        const prop = new THREE.Vector3(x, 0, z).applyAxisAngle(verticalAxis, group.rotation.y);
        obstacleCircles.push({ cx: sx + prop.x, cz: sz + prop.z, r });
      }
    } else if (store.style === 'silos_culvert') {
      // The double-height concrete pipe booths are visible in field photos.
      const deck = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.42, sd), matTimberDeck);
      deck.position.y = 0.21;
      deck.receiveShadow = true;
      registerClick(deck);
      group.add(deck);
      const stage = new THREE.Mesh(new THREE.BoxGeometry(7, 0.55, 5.5), matTimberDeck);
      stage.position.set(6.2, 0.47, 0);
      registerClick(stage);
      group.add(stage);
      solidFootprint(6.2, 0, 7.0, 5.5);
      addStreetShop(group, {
        at: [-8.9, 0.42, -3.68], yaw: -Math.PI / 2, width: 4.25, height: 2.35,
        name: '十八拍音乐市集', tone: '#3c4141',
      }, frontageMaterials);
      solidFootprint(-8.9, -3.68, 0.56, 4.3);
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
      solidFootprint(-1.3, 0, 2.92, 14.9);

      // Conical thatched / straw umbrellas on wooden deck
      for (const uz of [-5.2, 0, 5.2]) {
        const umb = createPatioUmbrella('#b48a54', matTimberDeck);
        umb.position.set(-5.2, 0.65, uz);
        group.add(umb);
        solidFootprint(-5.2, uz, 1.22, 1.22);
      }
    } else if (store.style === 'dome_vault') {
      // The long barrel-vaulted workshop forms the central landmark.
      const wallH = 4.0;
      const base = new THREE.Mesh(brickBox(sw, wallH, sd), matBrickClassic);
      base.position.y = wallH / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      registerClick(base);
      group.add(base);

      // The vault shell meets brick gables on both ends.
      const vaultRadius = sw * 0.51;
      const vaultGeo = new THREE.CylinderGeometry(
        vaultRadius,
        vaultRadius,
        sd + 0.8,
        28,
        1,
        true,
        0,
        Math.PI
      );
      vaultGeo.rotateZ(Math.PI / 2);
      vaultGeo.rotateY(Math.PI / 2);
      scaleUV(vaultGeo, 3, 10);
      const vault = new THREE.Mesh(vaultGeo, matRoofVault);
      vault.position.y = wallH;
      vault.scale.set(1, 0.72, 1);
      vault.castShadow = true;
      vault.receiveShadow = true;
      registerClick(vault);
      group.add(vault);

      const gableOutline = new THREE.Shape();
      gableOutline.moveTo(-vaultRadius, 0);
      for (let i = 36; i >= 0; i--) {
        const angle = i * Math.PI / 36;
        gableOutline.lineTo(Math.cos(angle) * vaultRadius, Math.sin(angle) * vaultRadius * 0.72);
      }
      gableOutline.closePath();
      const gableGeometry = new THREE.ShapeGeometry(gableOutline);
      planarUV(gableGeometry, 1.12);
      for (const end of [-1, 1]) {
        const gable = new THREE.Mesh(gableGeometry, matBrickClassic);
        gable.position.set(0, wallH, end * (sd / 2 - 0.03));
        if (end < 0) gable.rotation.y = Math.PI;
        gable.castShadow = gable.receiveShadow = true;
        registerClick(gable);
        group.add(gable);
      }

      for (let rz = -sd * 0.45; rz <= sd * 0.45; rz += 3.8) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(vaultRadius + 0.026, 0.05, 6, 36, Math.PI),
          matRoofVault
        );
        rib.position.set(0, wallH, rz);
        rib.scale.set(1, 0.72, 1);
        group.add(rib);
      }

      for (const x of [-5.8, 5.8]) {
        const window = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.1), winMat);
        window.position.set(x, 2.24, sd / 2 + 0.07);
        group.add(window);
      }

      for (const [i, wz] of [-22.2, -12.5, -2.8, 6.9, 16.6, 26.3].entries()) {
        const westBay = addStreetShop(group, {
          at: [-sw / 2 - 0.016, 0, wz], yaw: -Math.PI / 2,
          width: i === 3 ? 5.15 : 4.55, height: 2.72,
          tone: i === 3 ? '#493a31' : '#302c29', awning: i === 3,
        }, frontageMaterials);
        if (i === 3) westBay.traverse((mesh) => { if (mesh instanceof THREE.Mesh) registerClick(mesh); });
      }
      const domeEntrance = addStreetShop(group, {
        at: [0, 0, sd / 2 + 0.012], width: 5.45, height: 3.32,
        tone: '#39312d', name: '穹庐艺术中心', awning: false,
      }, frontageMaterials);
      domeEntrance.traverse((mesh) => { if (mesh instanceof THREE.Mesh) registerClick(mesh); });
    } else if (store.style === 'twin_tanks') {
      // The painted pair and the two tanks behind it make up the four-tank group.
      for (const [index, tier] of [0, 0.32, 0.62].entries()) {
        const plinth = new THREE.Mesh(brickBox(sw + 1 - tier, 0.151, sd + 1 - tier, 1.55, 1.55), index === 2 ? matBrickWalk : matStoneTrim);
        plinth.position.y = 0.075 + index * 0.147;
        plinth.receiveShadow = true;
        registerClick(plinth);
        group.add(plinth);
      }

      const twinSpecs = [
        [-3.2, 10.5, 1, ['天荒', '地老']],
        [3, 11, 1, ['你烧', '我燎']],
      ] as const;
      const tankSteel = matRustSteel.clone();
      tankSteel.color.setRGB(1.46, 1.26, 1.15);
      tankSteel.envMapIntensity = 0.69;
      const displayBacking = new THREE.MeshStandardMaterial({ color: '#443930', roughness: 0.88 });
      const displayGlass = new THREE.MeshPhysicalMaterial({
        color: '#b9c9c9', roughness: 0.18, metalness: 0.48,
        transparent: true, opacity: 0.23, depthWrite: false, envMapIntensity: 0.62,
      });
      const displayCeramics = ['#ae7e80', '#d3b7a0', '#7a885e', '#ad613f', '#bbb4a8'].map((color) =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.03 }),
      );
      twinSpecs.forEach(([tx, th, tz, words]) => {
        const tank = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(3, 3, th, 48), 2, 1.15), tankSteel);
        tank.position.set(tx, th / 2 + 0.4, tz);
        tank.castShadow = true;
        tank.receiveShadow = true;
        registerClick(tank);
        group.add(tank);

        for (const level of [3.1, 5.1, 7.25, 9.35]) {
          const seam = new THREE.Mesh(new THREE.TorusGeometry(3.005, 0.011, 5, 48), tankSteel);
          seam.rotation.x = Math.PI / 2;
          seam.position.set(tx, level, tz);
          seam.receiveShadow = true;
          group.add(seam);
        }

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.07, 3.07, 0.18, 28), matRustSteel);
        cap.position.set(tx, th + 0.44, tz);
        cap.castShadow = true;
        group.add(cap);

        for (const offset of [0.74, 1.02, 1.3, 1.58]) {
          const rail = new THREE.Mesh(new THREE.TorusGeometry(3.07, 0.035, 6, 32), matBlackSteel);
          rail.rotation.x = Math.PI / 2;
          rail.position.set(tx, th + offset, tz);
          group.add(rail);
        }
        for (let i = 0; i < 16; i++) {
          const angle = i * Math.PI / 8;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 0.06), matBlackSteel);
          post.position.set(tx + Math.cos(angle) * 3.07, th + 1.02, tz + Math.sin(angle) * 3.07);
          group.add(post);
        }

        const painted = new THREE.Mesh(
          new THREE.CylinderGeometry(3.025, 3.025, 5.7, 32, 1, true, -1, 2),
          new THREE.MeshStandardMaterial({
            map: createPaintedLettering([...words], '#e9e2d3', 1024, 1024), alphaTest: 0.36, roughness: 0.88,
            transparent: true, depthWrite: false,
          }),
        );
        painted.position.set(tx, th * 0.62, tz);
        painted.receiveShadow = true;
        group.add(painted);

        const display = new THREE.Group();
        display.position.set(tx, 2.04, tz + 3.075);
        group.add(display);
        const displayPart = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
          const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          part.position.set(x, y, z);
          part.receiveShadow = true;
          display.add(part);
        };
        displayPart(3.19, 1.43, 0.12, 0, 0, -0.58, displayBacking);
        for (const y of [-0.721, 0.7]) displayPart(3.24, 0.068, 0.8, 0, y, -0.21, matBlackSteel);
        for (const x of [-1.57, 1.57]) displayPart(0.089, 1.48, 0.8, x, 0, -0.21, matBlackSteel);
        displayPart(0.045, 1.42, 0.05, 0.18, 0, 0.193, matBlackSteel);
        displayPart(3.08, 0.045, 0.56, 0, -0.14, -0.19, matStoneTrim);
        for (let i = 0; i < 12; i++) {
          const x = (i % 6 - 2.5) * 0.46;
          const y = i < 6 ? -0.64 : -0.115;
          const height = 0.13 + (i * 3 % 7) * 0.035;
          displayPart(0.15 + i % 3 * 0.045, height, 0.16 + i % 2 * 0.06, x, y + height / 2, -0.06 - i % 2 * 0.17, displayCeramics[i % displayCeramics.length]);
        }
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.07, 1.39), displayGlass);
        pane.position.z = 0.19;
        display.add(pane);
      });

      const doorway = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.45, 0.35), matBlackSteel);
      doorway.position.set(-0.1, 2.15, 2.24);
      group.add(doorway);
      const glassDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.58), winMat);
      glassDoor.position.set(-0.1, 1.9, 2.43);
      group.add(glassDoor);
      for (const x of [-0.72, -0.11, 0.51]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.047, 2.63, 0.062), matBlackSteel);
        frame.position.set(x, 1.91, 2.447);
        group.add(frame);
      }
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), matStoneTrim);
      handle.position.set(-0.26, 1.23, 2.511);
      group.add(handle);
      const redPlaque = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.07, 36), matRedTent);
      redPlaque.rotation.x = Math.PI / 2;
      redPlaque.scale.set(1.42, 1, 0.87);
      redPlaque.position.set(-0.17, 5.33, 3.43);
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.088, 1.1), matBlackSteel);
      bracket.position.set(-0.17, 5.33, 2.89);
      group.add(bracket);
      group.add(redPlaque);
      const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.43), new THREE.MeshStandardMaterial({
        map: createSignTexture('郑在爱', { width: 320, height: 132, bg: 'transparent', border: 'transparent', color: '#f5e8da', glow: 'transparent', fontSize: 78 }),
        alphaTest: 0.32, roughness: 0.77,
      }));
      plaqueFace.position.set(-0.17, 5.33, 3.474);
      group.add(plaqueFace);
      const centralPanel = new THREE.Mesh(new THREE.BoxGeometry(1.73, 6.65, 0.35), matBlackSteel);
      centralPanel.position.set(-0.1, 6.35, 2.21);
      group.add(centralPanel);
      const shopSign = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.62), new THREE.MeshStandardMaterial({
        map: createSignTexture('布兰兔', {
          width: 320, height: 128, bg: '#24201c', border: 'transparent', color: '#f0dbb2',
          glow: 'transparent', fontSize: 70,
        }),
        roughness: 0.75,
      }));
      shopSign.position.set(-0.1, 4.22, 2.416);
      group.add(shopSign);
      const rabbitMat = new THREE.MeshStandardMaterial({ color: '#bd6938', roughness: 0.53 });
      const sculpture = new THREE.Group();
      sculpture.position.set(-0.12, 8.4, 2.54);
      const sculptedParts = [
        [0, 0.91, 0.05, 0.76, 1.1, 0.53, -0.1],
        [0.07, -0.18, 0.54, 0.62, 0.59, 0.49, 0.19],
        [0.41, 0.48, 0.43, 0.18, 0.78, 0.15, -0.32],
        [-0.26, 0.47, 0.5, 0.16, 0.89, 0.16, 0.36],
        [0.32, -0.98, 0.46, 0.17, 0.64, 0.16, 0.22],
        [-0.38, -0.59, 0.30, 0.15, 0.54, 0.16, -0.59],
      ];
      const sculptureGeometries = sculptedParts.map(([x, y, z, sx, sy, sz, rotation]) =>
        new THREE.SphereGeometry(1, 16, 12).scale(sx, sy, sz).rotateZ(rotation).translate(x, y, z),
      );
      const rabbit = new THREE.Mesh(mergeGeometries(sculptureGeometries), rabbitMat);
      rabbit.castShadow = true;
      registerClick(rabbit);
      sculpture.add(rabbit);
      const faceMark = new THREE.MeshStandardMaterial({ color: '#6a3a29', roughness: 0.54 });
      for (const x of [-0.13, 0.26]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.051, 12, 8), faceMark);
        eye.scale.set(0.8, 1.45, 0.54);
        eye.position.set(x, -0.077, 0.99);
        sculpture.add(eye);
      }
      group.add(sculpture);
      sculptureGeometries.forEach((geometry) => geometry.dispose());

      // The remaining pair forms a smaller row behind the two painted tanks.
      for (const x of [-3.3, 3.2]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 7.2, 20), matRustSteel);
        tank.position.set(x, 3.6, -6);
        tank.castShadow = true;
        registerClick(tank);
        group.add(tank);
      }
    } else if (store.style === 'road_market') {
      group.add(roadMarket);
      const asphalt = addBrickWalkway(group, [0, 0.122, 0], 0, sw, sd, matAsphaltRoad);
      registerClick(asphalt);
      for (const [i, x] of [-8.5, 0, 8.5].entries()) {
        const booth = new THREE.Mesh(new THREE.BoxGeometry(5.75, 3.07, 3.05), matBrickDark);
        booth.position.set(x, 1.54, -4.3);
        booth.castShadow = booth.receiveShadow = true;
        group.add(booth);
        registerClick(booth);
        if (i !== 1) addStreetShop(group, {
          at: [x, 0, -2.766], width: 5.28, height: 2.6, tone: ['#51433a', '#454b44', '#535555'][i],
          openCounter: true,
        }, frontageMaterials);
        solidFootprint(x, -4.15, 5.75, 3.42);
      }
    } else if (store.style === 'long_terracotta') {
      // S08: ICONIC 150m Soviet Pitched-Roof Long Factory Hall (Grey Tile North + Bright Terracotta Red South Roof!)
      const wallH = 4.6;
      const body = new THREE.Mesh(brickBox(sw, wallH, sd), matBrickDark);
      body.position.y = wallH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      // North 2/3 dark-grey corrugated pitched roof
      const greyLen = sd * 0.68;
      const greyRoof = createGableRoof(sw + 0.9, 3.0, greyLen, matRoofGrey, matBrickDark);
      greyRoof.position.set(0, wallH, -(sd - greyLen) / 2);
      registerClick(greyRoof);
      group.add(greyRoof);

      // South 1/3 iconic bright TERRACOTTA / ORANGE-RED pitched roof (unmistakable on satellite!)
      const terraLen = sd * 0.33;
      const terraRoof = createGableRoof(sw + 0.95, 3.05, terraLen, matRoofTerra, matBrickDark);
      terraRoof.position.set(0, wallH, (sd - terraLen) / 2);
      registerClick(terraRoof);
      group.add(terraRoof);

      // Ridge ventilation monitor along roof peak
      const ridgeVent = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, sd * 0.82), matBlackSteel);
      ridgeVent.position.set(0, wallH + 3.05, 0);
      group.add(ridgeVent);

      for (const [i, wz] of [-5.3, 0.0, 5.25].entries()) {
        addStreetShop(group, {
          at: [-sw / 2 - 0.014, 0, wz], yaw: -Math.PI / 2, width: 4.31,
          height: i === 1 ? 2.95 : 2.68, tone: ['#414644', '#4a382e', '#575954'][i],
          awning: i !== 0,
        }, frontageMaterials);
      }
      for (const wz of [-5, 0, 5]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2.87, 2.0), winMat);
        w.rotation.y = Math.PI / 2;
        w.position.set(sw / 2 + 0.064, 2.65, wz);
        group.add(w);
      }
    } else if (store.style === 'zhuque_market') {
      const marketPalette = ['#d0c8b6', '#907f6a', '#c9c2ae', '#b8a592'];
      const deck = addBrickWalkway(group, [0, 0.129, 0], 0, sw, sd, matRawConcrete);
      registerClick(deck);
      const fabric = marketPalette.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
      const foodLamps = new THREE.MeshStandardMaterial({
        color: '#f5e8b4', emissive: '#ffb56a', emissiveIntensity: 0.23, roughness: 0.52,
      });
      neonSignMats.push(foodLamps);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 5; col++) {
          const tx = -sw * 0.36 + col * (sw * 0.18);
          const tz = row === 0 ? -4.6 : 4.6;
          const shade = fabric[(row * 2 + col) % fabric.length];
          const stall = new THREE.Group();
          stall.position.set(tx, 0.135, tz);
          stall.rotation.y = row === 0 ? 0 : Math.PI;
          group.add(stall);

          const roof = createGableRoof(3.62, 0.43, 2.78, shade, shade);
          roof.position.y = 2.46;
          registerClick(roof);
          stall.add(roof);
          for (const x of [-1.6, 1.6]) {
            for (const z of [-1.27, 1.22]) {
              const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.55, 8), matBlackSteel);
              pole.position.set(x, 1.275, z);
              stall.add(pole);
            }
          }
          const counter = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.02, 0.7), col % 2 === 0 ? matTimberDeck : matBlackSteel);
          counter.position.set(0, 0.51, 0.5);
          counter.castShadow = true;
          registerClick(counter);
          stall.add(counter);

          const surface = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.055, 0.89), matRawConcrete);
          surface.position.set(0, 1.04, 0.5);
          stall.add(surface);
          for (const x of [-0.75, -0.26, 0.24, 0.79]) {
            const tray = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.24), matBlackSteel);
            tray.position.set(x, 1.094, 0.65);
            stall.add(tray);
          }
          const lip = new THREE.Mesh(new THREE.BoxGeometry(3.53, 0.21, 0.052), shade);
          lip.position.set(0, 2.34, 1.368);
          stall.add(lip);
          const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.037, 0.048), foodLamps);
          lightBar.position.set(0, 2.365, 0.93);
          stall.add(lightBar);
          solidFootprint(tx, tz + (row === 0 ? 0.5 : -0.5), 2.85, 0.73);
        }
      }

      const banner = createSignTexture('朱雀市集', {
        width: 630, height: 206, bg: '#473230', border: '#a77c59', color: '#ffe1a4',
        glow: 'transparent', fontSize: 100, subtext: 'PHOENIX MARKET',
      });
      const bannerMat = new THREE.MeshStandardMaterial({
        map: banner, emissiveMap: banner, emissive: '#de9c66', emissiveIntensity: 0.25,
      });
      neonSignMats.push(bannerMat);
      const bannerBoard = new THREE.Mesh(new THREE.PlaneGeometry(4.18, 1.31), bannerMat);
      bannerBoard.position.set(-8.98, 2.52, 8.32);
      const bannerStand = new THREE.Mesh(new THREE.BoxGeometry(4.3, 1.39, 0.12), matBlackSteel);
      bannerStand.position.set(-8.98, 2.52, 8.249);
      registerClick(bannerBoard);
      group.add(bannerStand, bannerBoard);
      for (const x of [-10.97, -6.99]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.084, 3.31, 9), matBlackSteel);
        post.position.set(x, 1.655, 8.25);
        group.add(post);
        solidFootprint(x, 8.25, 0.25, 0.25);
      }

      const cable = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-11, 4.17, -5.4), new THREE.Vector3(-5.5, 3.74, 0),
        new THREE.Vector3(0.0, 4.05, 4.3), new THREE.Vector3(5.9, 3.75, 0),
        new THREE.Vector3(11.3, 4.17, -5.2),
      ]);
      const strand = new THREE.Mesh(new THREE.TubeGeometry(cable, 34, 0.014, 5, false), matBlackSteel);
      group.add(strand);
      for (let i = 1; i < 27; i++) {
        const glassBulb = new THREE.Mesh(new THREE.SphereGeometry(0.043, 8, 6), foodLamps);
        glassBulb.position.copy(cable.getPointAt(i / 27));
        glassBulb.position.y -= 0.064;
        group.add(glassBulb);
      }
    } else if (store.style === 'redbrick_tower') {
      // S02: 4-Story Red-Brick Soviet Building + Adjacent 4-Tier Open Raw-Concrete Process Tower ("山7/山8")!
      const mainH = sh;
      const body = new THREE.Mesh(brickBox(sw * 0.72, mainH, sd), matBrickDark);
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

      const museumEntrance = addStreetShop(group, {
        at: [-sw * 0.22 - 0.013, 0, 4.75], yaw: -Math.PI / 2, width: 4.6, height: 2.78,
        name: '香皂博物馆', tone: '#483732', awning: true,
      }, frontageMaterials);
      museumEntrance.traverse((mesh) => { if (mesh instanceof THREE.Mesh) registerClick(mesh); });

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
      // Coffee storefronts meet the retained brick hall at the east eave.
      const body = new THREE.Mesh(brickBox(sw, sh * 0.72, sd), matBrickDark);
      body.position.y = (sh * 0.72) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      const roof = createGableRoof(sw + 0.8, sh * 0.42, sd + 0.6, matRoofTerra, matBrickDark);
      roof.position.y = sh * 0.72;
      group.add(roof);
      const eave = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.128, sd + 0.55), matBlackSteel);
      eave.position.set(sw / 2 + 0.32, sh * 0.72 - 0.01, 0);
      eave.castShadow = true;
      group.add(eave);
      for (const z of [-sd / 2 + 0.17, sd / 2 - 0.17]) {
        const downpipe = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.062, sh * 0.69, 8), matBlackSteel);
        downpipe.position.set(sw / 2 + 0.11, sh * 0.36, z);
        group.add(downpipe);
      }

      // Coffee frontage, with the documented street name kept on its main bay.
      for (const [i, pz] of [-9.6, -0.5, 8.7].entries()) {
        const shop = addStreetShop(group, {
          at: [sw / 2 + 0.015, 0, pz], yaw: Math.PI / 2, width: i === 2 ? 6.15 : 5.55,
          height: 2.65, tone: ['#4c4c42', '#305047', '#263e3b'][i],
          name: i === 2 ? '荒荒岛咖啡街' : undefined,
          openCounter: i === 1, awning: i !== 0, showcase: shopShowcase,
        }, frontageMaterials);
        shop.traverse((mesh) => { if (mesh instanceof THREE.Mesh) registerClick(mesh); });
      }
      const terrace = addBrickWalkway(group, [sw / 2 + 0.80, 0.137, -4], Math.PI / 2, 19.5, 1.6, matTimberDeck);
      terrace.name = '咖啡街门口铺地';
      const chalkboard = new THREE.Group();
      chalkboard.position.set(sw / 2 + 1.11, 0.14, 13.3);
      chalkboard.rotation.y = Math.PI / 2 + 0.19;
      const menuFace = new THREE.MeshStandardMaterial({
        map: createSignTexture('咖啡', { width: 288, height: 400, bg: '#263129', border: '#c49865', color: '#e8dfc7', glow: 'transparent', subtext: 'COFFEE', fontSize: 74 }),
        roughness: 0.91,
      });
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.76, 0.036), matTimberDeck);
        leg.rotation.x = -side * 0.245;
        leg.position.set(0, 0.38, side * 0.091);
        leg.castShadow = true;
        chalkboard.add(leg);
        const label = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.61), menuFace);
        label.rotation.set(-0.245, side < 0 ? Math.PI : 0, 0, 'YXZ');
        label.position.set(0, 0.41, side * 0.109);
        chalkboard.add(label);
      }
      group.add(chalkboard);
      obstacleCircles.push({ cx: sx + sw / 2 + 1.11, cz: sz + 13.3, r: 0.3 });
      for (const [i, pz] of [-10.7, -2.8].entries()) {
        const umbrella = createPatioUmbrella(i === 0 ? '#84745b' : '#988972', matTimberDeck);
        umbrella.position.set(sw / 2 + 1.53, 0.12, pz);
        group.add(umbrella);
        obstacleCircles.push({ cx: sx + sw / 2 + 1.53, cz: sz + pz, r: 0.66 });
      }
      for (const z of [-14.0, 3.1, 12.18]) {
        const planters = new THREE.Group();
        planters.position.set(sw / 2 + 1.16, 0.12, z);
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.286, 0.21, 0.41, 14), matStoneTrim);
        pot.position.y = 0.205;
        pot.castShadow = true;
        planters.add(pot);
        for (const angle of [0, 1.08, 2.16]) {
          const leaves = new THREE.Mesh(new THREE.PlaneGeometry(0.93, 0.72), matLeafBough);
          leaves.rotation.y = angle;
          leaves.position.y = 0.64;
          planters.add(leaves);
        }
        group.add(planters);
        obstacleCircles.push({ cx: sx + sw / 2 + 1.16, cz: sz + z, r: 0.3 });
      }
    } else if (store.style === 'craft_workshop') {
      // S09: Soviet Sawtooth Red-Brick Craft Workshop with Arched Windows + Black Steel Exterior Stair!
      const wallH = sh * 0.74;
      const body = new THREE.Mesh(brickBox(sw, wallH, sd), matBrickDark);
      body.position.y = wallH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      // 3 parallel Soviet sawtooth roof ridges
      const toothLen = sd / 3;
      for (let i = 0; i < 3; i++) {
        const gRoof = createGableRoof(toothLen, sh * 0.36, sw + 0.5, matRoofGrey, matBrickDark);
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

      addStreetShop(group, {
        at: [-sw / 2 - 0.014, 0, 0], yaw: -Math.PI / 2, width: 4.45,
        height: 2.66, tone: '#39372e', awning: true,
      }, frontageMaterials);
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

      addStreetShop(group, {
        at: [sw / 2 + 0.014, 0, 3.9], yaw: Math.PI / 2, width: 4.36,
        height: 2.53, tone: '#494e4d', awning: false,
      }, frontageMaterials);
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
      const body = new THREE.Mesh(brickBox(sw, wallH, sd), matBrickClassic);
      body.position.y = wallH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      registerClick(body);
      group.add(body);

      const roof = createGableRoof(sw + 0.7, sh * 0.42, sd + 0.6, matRoofTerra, matBrickDark);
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
    const entranceOffset = new THREE.Vector3(store.entrancePos[0] - sx, 0, store.entrancePos[2] - sz);
    entranceOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), -group.rotation.y);
    congRing.position.set(entranceOffset.x, 0.28, entranceOffset.z);
    group.add(congRing);
    storeCongestionRings[store.id] = congRing;

    const qBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 1, 12),
      new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.88 })
    );
    qBar.position.set(entranceOffset.x, 0.5, entranceOffset.z);
    qBar.visible = false;
    group.add(qBar);
    storeQueueBars[store.id] = qBar;

    // Soft Ambient Occlusion (AO) contact shadow apron beneath building footprint
    const aoShadow = new THREE.Mesh(new THREE.PlaneGeometry(sw + 4.5, sd + 4.5), matContactAO);
    aoShadow.rotation.x = -Math.PI / 2;
    aoShadow.position.y = 0.13;
    group.add(aoShadow);

    if (store.style === 'zz_wall') solidFootprint(0, 0, sw, 1.8);
    else if (store.style !== 'zhuque_market' && store.style !== 'road_market' && store.style !== 'silos_culvert') {
      solidFootprint(0, 0, sw + 0.3, sd + 0.3);
    }
    if (store.style === 'twin_tanks') {
      obstacleBoxes.push({ cx: sx, cz: sz - 6, hw: 5.8, hd: 2.5 });
    }
    scene.add(group);
    const [ox, oy, oz] = store.labelOffset ?? [0, 0, 0];
    storeLabelAnchors[store.id] = new THREE.Vector3(sx + ox, sh + 2.2 + oy, sz + oz);
  }

  const marketFronts = placeMarketShops(halls, roadMarket, obstacleBoxes, clickableMeshes);

  const treeCoords: SitePoint[] = [
    [313, 606], [318, 576], [318, 547], [329, 676], [413, 677], [471, 702],
    [548, 626], [563, 617], [585, 618], [628, 614], [656, 610], [668, 606],
    [719, 594], [702, 582], [592, 780], [641, 785],
    [435, 460], [450, 440], [478, 437], [695, 472], [757, 657], [835, 655],
  ];
  const pedestrianSegments: [number[], number[]][] = STREET_EDGES.map(({ from, to }) => [waypoints.get(from)!, waypoints.get(to)!]);
  for (const store of STORES) {
    const access = waypoints.get(store.waypointId);
    if (access) pedestrianSegments.push([access, store.entrancePos]);
  }
  // Keep the open sightline from each entrance to its street-side camera.
  const frontClearances = [...marketFronts.values()].map(({ width, object }) =>
    new THREE.Box3(new THREE.Vector3(-width / 2 - 0.5, 0, 0), new THREE.Vector3(width / 2 + 0.5, 6, 12.8))
      .applyMatrix4(object.matrixWorld));
  const vegetationBands: [SitePoint, SitePoint, number][] = [
    [[249, 510], [337, 516], 6], [[522, 552], [524, 624], 6],
    [[547, 591], [707, 604], 14], [[500, 685], [589, 753], 10],
    [[426, 746], [483, 855], 9], [[684, 735], [727, 763], 6],
    [[181, 361], [270, 474], 10], [[468, 267], [469, 422], 12],
    [[721, 233], [773, 409], 12], [[856, 457], [941, 600], 10],
    [[701, 25], [1257, 930], 67], [[6, 484], [338, 1025], 39],
    [[597, 935], [1182, 679], 36],
  ];
  for (const [band, [[east, south], [endEast, endSouth], count]] of vegetationBands.entries()) {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const scatter = Math.sin(i * 2.49 + band * 1.71);
      const point: SitePoint = [
        THREE.MathUtils.lerp(east, endEast, t) + scatter * 9,
        THREE.MathUtils.lerp(south, endSouth, t) + Math.cos(i * 2.3 + band) * 9,
      ];
      const [x, , z] = sitePosition(point);
      if (frontClearances.some(b => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z)) continue;
      if (band === 10 && Math.abs((x - railStart[0]) * railDz - (z - railStart[2]) * railDx) / railLength < 13) continue;
      if (obstacleBoxes.some((box) => Math.abs(x - box.cx) < box.hw + 2.2 && Math.abs(z - box.cz) < box.hd + 2.2)) continue;
      if (obstacleCircles.some((circle) => Math.hypot(x - circle.cx, z - circle.cz) < circle.r + 2.2)) continue;
      if (treeCoords.some(([px, pz]) => Math.hypot(point[0] - px, point[1] - pz) < 6.7)) continue;
      const tooClose = pedestrianSegments.some(([a, b]) => {
        const dx = b[0] - a[0];
        const dz = b[2] - a[2];
        const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        return Math.hypot(x - a[0] - t * dx, z - a[2] - t * dz) < 3.3;
      });
      if (!tooClose) treeCoords.push(point);
    }
  }

  const prototypeTree = createSycamoreTree(1, 0, matTrunk, matStoneTrim, matLeafBough);
  prototypeTree.updateMatrixWorld(true);
  const placement = new THREE.Object3D();
  const treeMatrices = treeCoords.map((point, index) => {
    const [x, y, z] = sitePosition(point);
    const size = 1.55 + (index % 9) * 0.126;
    placement.position.set(x, y, z);
    placement.rotation.y = index * 2.39996;
    placement.scale.set(size, size * (0.92 + (index % 5) * 0.055), size);
    placement.updateMatrix();
    obstacleCircles.push({ cx: x, cz: z, r: 1 });
    return placement.matrix.clone();
  });
  for (const part of prototypeTree.children) {
    if (!(part instanceof THREE.Mesh)) continue;
    const batch = new THREE.InstancedMesh(part.geometry, part.material, treeMatrices.length);
    batch.castShadow = part.castShadow;
    batch.receiveShadow = part.receiveShadow;
    const matrix = new THREE.Matrix4();
    const shade = new THREE.Color();
    treeMatrices.forEach((tree, index) => {
      batch.setMatrixAt(index, matrix.multiplyMatrices(tree, part.matrixWorld));
      if (part.material === matLeafBough) batch.setColorAt(index, shade.setScalar(0.72 + (index % 7) * 0.075));
    });
    scene.add(batch);
  }

  buildStreetFixtures(scene, {
    steel: matBlackSteel, stone: matStoneTrim, timber: matTimberDeck, leaves: matLeafBough, rust: matRustSteel,
  }, obstacleBoxes, obstacleCircles);

  const lampHeadMat = new THREE.MeshBasicMaterial({ color: '#ffe49e' });
  const lampPositions: SitePoint[] = [
    [321, 678], [375, 671], [412, 659], [513, 653], [548, 646], [594, 641],
    [659, 636], [711, 634], [605, 788], [553, 729], [787, 648], [447, 486],
  ];
  for (const point of lampPositions) {
    const [x, , z] = sitePosition(point);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.8, 8), matBlackSteel);
    pole.position.set(x, 2.4, z);
    scene.add(pole);
    obstacleCircles.push({ cx: x, cz: z, r: 0.22 });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 10), lampHeadMat);
    globe.position.set(x, 4.95, z);
    nightGlowGroup.add(globe);
  }

  for (const point of [[391, 703], [653, 752], [450, 625], [279, 619], [801, 645]] as SitePoint[]) {
    const light = new THREE.PointLight('#ffaa4c', 0, 38, 1.5);
    light.position.set(...sitePosition(point, 8));
    scene.add(light);
    streetLampLights.push(light);
  }

  return {
    marketFronts,
    showShopPaving,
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
