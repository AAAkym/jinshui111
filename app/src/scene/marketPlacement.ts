import * as THREE from 'three';
import { shops } from '../market/catalog';
import { FACTORY_ROOFS } from '../data/parkSite';
import type { SolidBoxObstacle } from './buildOilFactoryWorld';
import { assembleFront } from './marketFronts';

// The guide is schematic. Snap each sample to a free bay on its part of the
// model without applying the distorted photograph as a geospatial transform.
// One additional strip south of the main walk represents the 顺河区 shop row.
export const streetRoofs: typeof FACTORY_ROOFS = [...FACTORY_ROOFS, [467, 678, 58, 10, 7, -0.077]];
const southRow = streetRoofs.length - 1;
type Bay = [hall: number, offset: number, width: number, north?: boolean];
const bays: Record<string, Bay> = {
  flower: [0, -31, 6.45], melody: [0, 13, 7.5], photo: [1, 7.2, 7.1],
  manner: [2, -8.6, 7.3], seven: [5, -9.5, 7.2],
  wish: [6, 8.8, 6.85, true], yidian: [6, -11.9, 7.3], hotpot: [6, 10.4, 8.12],
  book: [6, -1, 8.92], shuyi: [7, 3.2, 7.26],
  chicken: [10, -9, 6.6, true], azaz: [8, -9.3, 7.41, true],
  xr: [8, 10.8, 7.4, true], noodle: [8, 10, 7.7],
  boom: [southRow, -24.4, 7.23, true], aura: [southRow, -15.74, 6.04, true],
  childhood: [southRow, -6.19, 10.62, true], puzzle: [southRow, 4.29, 8, true],
  icons: [southRow, 13.72, 7.25, true], miniso: [southRow, 23.52, 8, true],
};

export interface MarketFront {
  object: THREE.Group;
  width: number;
  yaw: number;
}

export function placeMarketShops(
  halls: THREE.Group[], market: THREE.Group, obstacles: SolidBoxObstacle[], clickable: THREE.Object3D[],
) {
  const fronts = new Map<string, MarketFront>();
  shops.forEach((shop, index) => {
    // 追风公路市集 is also the existing S04 simulation point; reuse its centre booth.
    const isMarket = shop.id === 'market';
    const [hall, offset, width, north] = isMarket ? [-1, 0, 5.85, false] as const : bays[shop.id];
    const parent = isMarket ? market : halls[hall];
    const front = assembleFront(shop, width, index);
    const face = north ? -1 : 1;
    const depth = isMarket ? -2.75 : streetRoofs[hall][3] * 0.5 * face;
    front.position.set(offset, 0, depth);
    front.rotation.y = north ? Math.PI : 0;
    parent.add(front);
    front.updateWorldMatrix(true, false);
    const yaw = parent.rotation.y + front.rotation.y;
    fronts.set(shop.id, { object: front, width, yaw });
    const frame = new THREE.Box3(new THREE.Vector3(-width / 2, 0, 0), new THREE.Vector3(width / 2, 3, 2.13))
      .applyMatrix4(front.matrixWorld);
    obstacles.push({
      cx: (frame.min.x + frame.max.x) / 2, cz: (frame.min.z + frame.max.z) / 2,
      hw: (frame.max.x - frame.min.x) / 2, hd: (frame.max.z - frame.min.z) / 2,
    });
    // Only hit-test a front when its named face is visible, not every individual product.
    for (const part of front.children) {
      if (part instanceof THREE.Mesh && !(part instanceof THREE.InstancedMesh)) {
        part.userData.marketId = shop.id;
        clickable.push(part);
      }
    }
  });
  return fronts;
}
