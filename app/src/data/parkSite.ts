/** North-up draft traced against the public imagery frame described in the research notes. */
export type SitePoint = [number, number];

export function sitePosition([east, south]: SitePoint, y = 0): [number, number, number] {
  const metresPerPixel = 0.647;
  return [(east - 500) * metresPerPixel, y, (south - 640) * metresPerPixel];
}

export const PARK_OUTLINES: Record<'core' | 'miyou' | 'miden', SitePoint[]> = {
  core: [[169, 502], [714, 453], [744, 753], [457, 889], [412, 881]],
  miyou: [[91, 345], [356, 227], [427, 205], [471, 175], [734, 168], [844, 438], [714, 453], [169, 502]],
  miden: [[714, 453], [844, 438], [881, 465], [939, 562], [993, 621], [908, 663], [831, 711], [744, 753]],
};

// The parks have visible street-side openings and shared internal circulation.
// The resulting footage-based outlines are approximate operating grounds.
export const SITE_STREETS: { points: SitePoint[]; width: number }[] = [
  { points: [[9, 248], [145, 501], [260, 705], [423, 963], [604, 1208]], width: 22 }, // 沙口路
  { points: [[346, 988], [444, 936], [749, 814], [1035, 688], [1283, 577]], width: 24 }, // 黄河路
];

export const RAIL_CENTERLINE: [SitePoint, SitePoint] = [[638, -54], [1242, 929]];
export const CHIMNEY_POSITION = sitePosition([605, 609]);

export const PUBLIC_PLAZAS: SitePoint[][] = [
  [[291, 661], [472, 647], [482, 736], [415, 756], [337, 735]], // 西门停车与步行前坪
  [[417, 515], [466, 505], [479, 642], [443, 648]], // 穹庐西侧开敞面
  [[588, 768], [610, 739], [680, 734], [720, 769], [696, 791], [623, 824]], // 南门与市集外侧
  [[744, 617], [818, 611], [863, 634], [867, 662], [751, 678]], // 密登堡中庭
  [[272, 464], [392, 417], [462, 432], [464, 470], [288, 494]], // 北侧旧物料区公共铺地
];

type ContextBuilding = [x: number, z: number, width: number, depth: number, height: number, angle?: number];

/** Approximate building masses from visible roof rows. Named landmarks are rendered separately. */
export const FACTORY_ROOFS: ContextBuilding[] = [
  [328, 513, 115, 13, 8, -0.09],
  [339, 558, 40, 14, 8, -0.08],
  [340, 596, 43, 15, 8, -0.08],
  [411, 531, 43, 14, 8, -0.08],
  [415, 560, 36, 12, 8, -0.08],
  [429, 603, 34, 13, 7, -0.09],
  [565, 527, 37, 19, 10, -0.08],
  [625, 576, 43, 14, 7, -0.08],
  [686, 684, 48, 14, 9, -0.11],
  [580, 732, 28, 14, 6, -0.1],
  [634, 701, 39, 13, 7, -0.08],
  [350, 421, 45, 19, 10, -0.28],
  [536, 233, 59, 19, 12, -0.08],
  [667, 222, 56, 19, 11, -0.13],
  [634, 366, 48, 33, 13, -0.13],
  [752, 340, 27, 12, 8, -0.12],
  [761, 371, 29, 13, 8, -0.12],
  [771, 403, 32, 12, 8, -0.12],
  [770, 513, 20, 60, 11, -0.13],
  [821, 493, 51, 34, 13, -0.12],
  [779, 563, 23, 11, 8, -0.25],
  [865, 567, 30, 10, 7, -0.25],
  [905, 591, 42, 12, 8, -0.34],
  [936, 638, 39, 11, 7, -0.34],
  [802, 712, 36, 12, 8, -0.33],
];

const VISITOR_PERIMETER: SitePoint[] = [
  [91, 345], [356, 227], [427, 205], [471, 175], [734, 168], [844, 438],
  [881, 465], [939, 562], [993, 621], [908, 663], [831, 711],
  [784, 756], [760, 774], [744, 762], [457, 889], [412, 881], [169, 502],
];
const walkingOutline = VISITOR_PERIMETER.map((point) => {
  const [x, , z] = sitePosition(point);
  return [x, z] as const;
});

/** Keep free roaming inside the modelled public grounds and entrance forecourts. */
export function constrainToPark(x: number, z: number): [number, number] {
  let inside = false;
  let bestDistance = Infinity;
  let closest: [number, number] = [x, z];
  for (let i = 0; i < walkingOutline.length; i++) {
    const [ax, az] = walkingOutline[i];
    const [bx, bz] = walkingOutline[(i + 1) % walkingOutline.length];
    if ((az > z) !== (bz > z) && x < ax + ((bx - ax) * (z - az)) / (bz - az)) inside = !inside;
    const dx = bx - ax;
    const dz = bz - az;
    const portion = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + portion * dx;
    const pz = az + portion * dz;
    const distance = (px - x) ** 2 + (pz - z) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      closest = [px, pz];
    }
  }
  return inside ? [x, z] : closest;
}
