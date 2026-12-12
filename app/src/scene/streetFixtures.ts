import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STORES, STREET_EDGES, STREET_WAYPOINTS } from '../data/oilFactoryData';
import { constrainToPark } from '../data/parkSite';
import type { SolidBoxObstacle, SolidCircleObstacle } from './buildOilFactoryWorld';

type Position = [number, number, number];
type GroundPoint = [number, number];

function distanceToSegment(x: number, z: number, a: Position, b: Position) {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const part = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - part * dx, z - a[2] - part * dz);
}

const ANNOTATED_EDGES = new Set([
  'W_GATE', 'W_GATE_W', 'W_CROSS_W', 'W_DOME', 'W_DOME_W', 'W_CROSS_M', 'W_WALL', 'W_CHIMNEY',
  'W_COFFEE', 'W_COFFEE_TURN', 'W_CRAFT_LANE', 'W_MIYOU_CENTER', 'W_MIYOU_W_WALK',
  'W_MIYOU_COURT', 'W_NORTH_WALK', 'W_MIDEN_COURT', 'W_MIDEN_TURN',
]);

export function buildStreetFixtures(
  scene: THREE.Scene,
  shared: { steel: THREE.Material; stone: THREE.Material; timber: THREE.Material; leaves: THREE.Material; rust: THREE.Material },
  boxes: SolidBoxObstacle[],
  circles: SolidCircleObstacle[],
) {
  const group = new THREE.Group();
  group.name = '路边设施';
  scene.add(group);

  const positions = new Map(STREET_WAYPOINTS.map(({ id, pos }) => [id, pos]));
  const edges = STREET_EDGES.map(({ from, to, width = 6 }) => ({
    from, width, a: positions.get(from)!, b: positions.get(to)!,
  }));
  const approaches = STORES.map((store) => [positions.get(store.waypointId)!, store.entrancePos] as const);
  function free(x: number, z: number, radius: number, cover = 0) {
    const [insideX, insideZ] = constrainToPark(x, z);
    if (Math.hypot(x - insideX, z - insideZ) > 0.08) return false;
    if (boxes.some(({ cx, cz, hw, hd }) => Math.abs(x - cx) <= hw + radius && Math.abs(z - cz) <= hd + radius)) return false;
    if (circles.some(({ cx, cz, r }) => Math.hypot(x - cx, z - cz) <= r + radius + 0.22)) return false;
    if (edges.some(({ a, b }) => distanceToSegment(x, z, a, b) < radius + cover)) return false;
    return !approaches.some(([a, b]) => distanceToSegment(x, z, a, b) < radius + cover);
  }
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const localPose = new THREE.Matrix4();
  function put(geometry: THREE.BufferGeometry, material: THREE.Material, [x, z]: GroundPoint, y: number, yaw: number) {
    geometry.applyMatrix4(localPose.makeRotationY(yaw).setPosition(x, y, z));
    const shapes = parts.get(material) ?? [];
    shapes.push(geometry);
    parts.set(material, shapes);
  }
  const leaf = new THREE.PlaneGeometry(1.1, 1.18);
  const plantSoil = new THREE.MeshStandardMaterial({ color: '#42352b', roughness: 1 });

  const apron = (point: GroundPoint, yaw: number) => {
    const [x, z] = point;
    put(new THREE.BoxGeometry(0.48, 0.07, 0.82), shared.stone, point, 0.116, yaw);
    put(new THREE.BoxGeometry(0.4, 0.024, 0.732), shared.steel, point, 0.154, yaw);
    const gap = 0.048;
    for (let i = 0; i < 11; i++) {
      const delta = (i - 5) * gap;
      put(new THREE.BoxGeometry(0.34, 0.014, 0.023), shared.rust,
        [x + Math.sin(yaw) * delta, z + Math.cos(yaw) * delta], 0.173, yaw);
    }
  };
  const bench = (point: GroundPoint, yaw: number) => {
    const [x, z] = point;
    for (const offset of [-0.68, 0.68]) {
      put(new THREE.BoxGeometry(0.1, 0.69, 0.485), shared.steel,
        [x + Math.cos(yaw) * offset, z - Math.sin(yaw) * offset], 0.44, yaw);
    }
    for (let s = 0; s < 3; s++) {
      const band = (s - 1) * 0.136;
      put(new THREE.BoxGeometry(1.65, 0.035, 0.112), shared.timber,
        [x + Math.sin(yaw) * band, z + Math.cos(yaw) * band], 0.52, yaw);
    }
  };
  const planter = (point: GroundPoint, yaw: number, width = 1) => {
    put(new THREE.BoxGeometry(0.81 * width, 0.42, 0.72), shared.stone, point, 0.24, yaw);
    put(new THREE.BoxGeometry(0.72 * width, 0.025, 0.63), plantSoil, point, 0.468, yaw);
    for (const turn of [0, 1.09, 2.13]) put(leaf.clone(), shared.leaves, point, 0.98, yaw + turn);
  };

  for (const [index, { from, a, b, width }] of edges.entries()) {
    if (!ANNOTATED_EDGES.has(from)) continue;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const run = Math.hypot(dx, dz);
    if (run < 11) continue;
    const yaw = Math.atan2(dx, dz);
    const side = index % 2 === 0 ? 1 : -1;
    for (let metre = 7 + index % 3; metre < run - 4; metre += 16) {
      const t = metre / run;
      const x = THREE.MathUtils.lerp(a[0], b[0], t);
      const z = THREE.MathUtils.lerp(a[2], b[2], t);
      const edgeDist = width * 0.5 - 0.29;
      const border: GroundPoint = [x + dz / run * side * edgeDist, z - dx / run * side * edgeDist];
      if (free(...border, 0.35, 0.45)) apron(border, yaw);

      const distance = width * 0.5 + 0.81;
      const searchSides = [side, -side];
      for (const sign of searchSides) {
        const point: GroundPoint = [x + dz / run * sign * distance, z - dx / run * sign * distance];
        if (!free(...point, 0.86, 1.22)) continue;
        if (index % 4 === 1) {
          put(new THREE.CylinderGeometry(0.102, 0.126, 0.88, 10), shared.steel, point, 0.51, yaw);
          put(new THREE.CylinderGeometry(0.168, 0.168, 0.09, 10), shared.stone, point, 0.12, yaw);
          circles.push({ cx: point[0], cz: point[1], r: 0.24 });
        } else if (index % 4 === 0) {
          bench(point, yaw + Math.PI / 2);
          circles.push({ cx: point[0], cz: point[1], r: 0.89 });
        } else {
          planter(point, yaw, index % 3 === 0 ? 1.24 : 1);
          circles.push({ cx: point[0], cz: point[1], r: 0.63 });
        }
        break;
      }
    }
  }
  for (const [material, geometries] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.castShadow = material !== shared.stone;
    mesh.receiveShadow = true;
    group.add(mesh);
    geometries.forEach((geometry) => geometry.dispose());
  }
  leaf.dispose();
}
