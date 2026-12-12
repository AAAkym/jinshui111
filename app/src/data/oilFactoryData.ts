import { sitePosition, type SitePoint } from './parkSite';

export type StoreZone = 'hotspot' | 'warm' | 'cold';
export type StoreCategory = '餐饮夜市' | '酒饮演艺' | '文创手作' | '咖啡轻食' | '文化体验';
export type BuildingStyle =
  | 'zz_wall'
  | 'chimney_hall'
  | 'zhuque_market'
  | 'road_market'
  | 'silos_culvert'
  | 'dome_vault'
  | 'coffee_alley'
  | 'redbrick_tower'
  | 'long_terracotta'
  | 'twin_tanks'
  | 'craft_workshop'
  | 'rail_studio';

export interface StoreNode {
  id: string;
  code: string;
  name: string;
  shortName: string;
  zone: StoreZone;
  category: StoreCategory;
  /** Public attractions use visit counts and carry no commercial revenue or queue. */
  isLandmark?: boolean;
  /** Outdoor landmarks are viewed from the street, with no indoor shop scene. */
  isOutdoor?: boolean;
  style: BuildingStyle;
  /** Modeled world coordinates: x East(+), z South(+) */
  position: [number, number, number];
  /** Footprint width, height, depth */
  size: [number, number, number];
  /** Rotation of the model footprint around the vertical axis. */
  rotation?: number;
  /** Optional anchor offset [dx, dy, dz] to keep projected badges clear of landmarks */
  labelOffset?: [number, number, number];
  /** Nearest street graph waypoint for 3D navigation */
  waypointId: string;
  /** Safe street-side arrival spot outside the shop doorway (guaranteed obstacle-free!) */
  entrancePos: [number, number, number];
  openFrom: number;
  openTo: number;
  capacity: number;
  avgTicket: number;
  /** Hourly baseline passersby (10:00..23:00, length 14) */
  baselinePassersby: number[];
  /** Baseline entry conversion rate (0..1) */
  baseEntryRate: number;
  /** Sensitivity to interventions (0..1) */
  wayfindingLift: number;
  couponLift: number;
  popupZone: 'tanks' | 'north' | 'both' | 'none';
  delaySensitive: boolean;
  /** Whether this hot store generates queue spillover tickets */
  queueSpilloverSource?: boolean;
  /** Recommended cold-store partner for diversion voucher */
  diversionPartnerId?: string;
  accentColor: string;
  description: string;
  tag: string;
}

export interface StreetWaypoint {
  id: string;
  label: string;
  pos: [number, number, number];
  isColdCorridor?: boolean;
}

export interface StreetEdge {
  from: string;
  to: string;
  width?: number;
  isColdCorridor?: boolean;
}

export const HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] as const;

export const PARK_ENTRANCES = {
  GATE: { waypointId: 'W_GATE', label: '南入口' },
  WEST_GATE: { waypointId: 'W_GATE_W', label: '正西门' },
  NORTH_GATE: { waypointId: 'W_GATE_N', label: '北联通口' },
  EAST_GATE: { waypointId: 'W_GATE_E', label: '东联通口' },
  MIYOU_GATE: { waypointId: 'W_MIYOU_GATE', label: '蜜油西南门' },
  MIDEN_GATE: { waypointId: 'W_MIDEN_GATE', label: '密登堡南门' },
} as const;

export type ParkEntrance = keyof typeof PARK_ENTRANCES;

const streetPlan: [string, string, SitePoint, boolean?][] = [
  ['W_GATE', PARK_ENTRANCES.GATE.label, [619, 812]],
  ['W_ZHUQUE', '朱雀市集外侧', [610, 776]],
  ['W_MARKET_BEND', '南市集横街', [568, 766]],
  ['W_SOUTH_BEND', '南门步道转角', [553, 747]],
  ['W_SOAP_BEND', '制皂厂房南边巷', [524, 724]],
  ['W_SOAP', '制皂厂房外侧巷', [522, 700]],
  ['W_GATE_W', PARK_ENTRANCES.WEST_GATE.label, [302, 670]],
  ['W_VINTAGE', '复古市集外侧', [281, 668], true],
  ['W_WEST_PLAZA', '西侧前坪', [342, 662]],
  ['W_CROSS_W', '西侧厂房巷口', [384, 655], true],
  ['W_TANKS', '储皂罐前坪', [452, 647]],
  ['W_DOME', '穹庐南端', [496, 643]],
  ['W_DOME_W', '穹庐西侧步道南端', [468, 641]],
  ['W_DOME_LANE', '穹庐西侧步道', [466, 574]],
  ['W_DOME_N', '穹庐西侧步道北端', [466, 518]],
  ['W_CROSS_M', '中部横街交口', [524, 640]],
  ['W_WALL', '郑州墙步行支巷', [570, 635]],
  ['W_CHIMNEY', '红砖烟囱前坪', [610, 631]],
  ['W_CROSS_E', '东侧厂房交口', [685, 624]],
  ['W_GATE_E', PARK_ENTRANCES.EAST_GATE.label, [729, 619]],
  ['W_EAST_LANE', '东侧厂房巷', [722, 549]],
  ['W_EAST_N', '东侧北段巷口', [712, 461]],
  ['W_MUSIC', '市集前坪', [357, 696], true],
  ['W_COFFEE', '荒荒岛街口', [302, 630], true],
  ['W_COFFEE_TURN', '西门内侧转角', [316, 666], true],
  ['W_COFFEE_N', '西侧街转角', [297, 541], true],
  ['W_PHOTO', '打卡巷交口', [328, 636], true],
  ['W_CRAFT_LANE', '文创厂房步道', [380, 599], true],
  ['W_CRAFT_TURN', '文创巷北段', [375, 540], true],
  ['W_NORTH_W', '北侧横街西段', [373, 482]],
  ['W_NORTH_CROSS', '北侧横街中段', [468, 478]],
  ['W_HANDCRAFT', '工坊巷口', [518, 475], true],
  ['W_GATE_N', PARK_ENTRANCES.NORTH_GATE.label, [465, 458]],
  ['W_NORTH_WALK', '北侧园区步道转角', [465, 417]],
  ['W_MIYOU_COURT', '蜜油园内通道', [477, 383]],
  ['W_MIYOU_GATE', PARK_ENTRANCES.MIYOU_GATE.label, [183, 503]],
  ['W_MIYOU_W_WALK', '蜜油西侧步道', [226, 494]],
  ['W_MIYOU_CENTER', '蜜油西侧院落', [352, 461]],
  ['W_MIYOU_W_TURN', '蜜油院落转角', [414, 442]],
  ['W_MIDEN_COURT', '密登堡中庭', [808, 645]],
  ['W_MIDEN_TURN', '密登堡南侧步道', [760, 684]],
  ['W_MIDEN_GATE', PARK_ENTRANCES.MIDEN_GATE.label, [761, 760]],
];

export const STREET_WAYPOINTS: StreetWaypoint[] = streetPlan.map(([id, label, point, isColdCorridor]) => ({
  id,
  label,
  pos: sitePosition(point, 0.25),
  isColdCorridor,
}));

const streetConnections: [string, string, number, boolean?][] = [
  ['W_GATE', 'W_ZHUQUE', 8],
  ['W_ZHUQUE', 'W_MARKET_BEND', 8],
  ['W_MARKET_BEND', 'W_SOUTH_BEND', 7],
  ['W_SOUTH_BEND', 'W_SOAP_BEND', 7],
  ['W_SOAP_BEND', 'W_SOAP', 7],
  ['W_SOAP', 'W_CROSS_M', 7],
  ['W_VINTAGE', 'W_GATE_W', 7],
  ['W_GATE_W', 'W_WEST_PLAZA', 8],
  ['W_WEST_PLAZA', 'W_CROSS_W', 9],
  ['W_CROSS_W', 'W_TANKS', 10],
  ['W_TANKS', 'W_DOME', 10],
  ['W_DOME', 'W_CROSS_M', 9],
  ['W_DOME', 'W_DOME_W', 7],
  ['W_DOME_W', 'W_DOME_LANE', 8],
  ['W_DOME_LANE', 'W_DOME_N', 8],
  ['W_DOME_N', 'W_NORTH_CROSS', 7],
  ['W_CROSS_M', 'W_WALL', 10],
  ['W_WALL', 'W_CHIMNEY', 9],
  ['W_CHIMNEY', 'W_CROSS_E', 9],
  ['W_CROSS_E', 'W_GATE_E', 9],
  ['W_GATE_E', 'W_EAST_LANE', 8],
  ['W_EAST_LANE', 'W_EAST_N', 8],
  ['W_EAST_N', 'W_HANDCRAFT', 7],
  ['W_WEST_PLAZA', 'W_MUSIC', 6],
  ['W_GATE_W', 'W_COFFEE_TURN', 5, true],
  ['W_COFFEE_TURN', 'W_COFFEE', 5, true],
  ['W_COFFEE', 'W_COFFEE_N', 5, true],
  ['W_COFFEE', 'W_PHOTO', 5, true],
  ['W_PHOTO', 'W_WEST_PLAZA', 5, true],
  ['W_CROSS_W', 'W_CRAFT_LANE', 7, true],
  ['W_CRAFT_LANE', 'W_CRAFT_TURN', 6, true],
  ['W_NORTH_W', 'W_NORTH_CROSS', 7],
  ['W_NORTH_CROSS', 'W_HANDCRAFT', 7],
  ['W_NORTH_CROSS', 'W_GATE_N', 7],
  ['W_GATE_N', 'W_NORTH_WALK', 7],
  ['W_NORTH_WALK', 'W_MIYOU_COURT', 7],
  ['W_MIYOU_GATE', 'W_MIYOU_W_WALK', 6],
  ['W_MIYOU_W_WALK', 'W_MIYOU_CENTER', 6],
  ['W_MIYOU_CENTER', 'W_MIYOU_W_TURN', 6],
  ['W_MIYOU_W_TURN', 'W_NORTH_WALK', 7],
  ['W_MIYOU_W_WALK', 'W_NORTH_W', 7],
  ['W_GATE_E', 'W_MIDEN_COURT', 7],
  ['W_MIDEN_COURT', 'W_MIDEN_TURN', 6],
  ['W_MIDEN_TURN', 'W_MIDEN_GATE', 7],
];

export const STREET_EDGES: StreetEdge[] = streetConnections.map(([from, to, width, isColdCorridor]) => ({
  from,
  to,
  width,
  isColdCorridor,
}));

/**
 * Public destinations and representative activity areas, with stable scenario IDs.
 * Opening windows, capacity, passersby and commercial inputs are model assumptions.
 */
export const STORES: StoreNode[] = [
  {
    id: 'S01',
    code: 'S01',
    name: '“郑州”红砖打卡墙',
    shortName: '郑州打卡墙',
    zone: 'hotspot',
    category: '文化体验',
    isLandmark: true,
    isOutdoor: true,
    style: 'zz_wall',
    position: sitePosition([574, 663]),
    size: [15, 6.2, 5],
    rotation: Math.PI,
    labelOffset: [0, 0.8, 0],
    waypointId: 'W_WALL',
    entrancePos: sitePosition([574, 648]),
    openFrom: 10,
    openTo: 23,
    capacity: 115,
    avgTicket: 0,
    baselinePassersby: [120, 175, 220, 260, 310, 360, 420, 510, 610, 680, 640, 520, 350, 190],
    baseEntryRate: 0.21,
    wayfindingLift: 0.05,
    couponLift: 0.08,
    popupZone: 'none',
    delaySensitive: false,
    accentColor: '#ef4444',
    description: '“郑州”字样与红砖厂房构成园区打卡点。游览可与旧机器、肥皂模具和工业装置串联。',
    tag: '工业记忆 · 摄影打卡',
  },
  {
    id: 'S02',
    code: 'S02',
    name: '香皂博物馆',
    shortName: '香皂博物馆',
    zone: 'warm',
    category: '文化体验',
    isLandmark: true,
    style: 'redbrick_tower',
    position: sitePosition([548, 702]),
    size: [23, 10, 18],
    labelOffset: [0, 0.5, 0],
    waypointId: 'W_SOAP',
    entrancePos: sitePosition([527, 701]),
    openFrom: 10,
    openTo: 21,
    capacity: 75,
    avgTicket: 0,
    baselinePassersby: [95, 140, 175, 210, 250, 285, 310, 330, 340, 310, 260, 180, 80, 35],
    baseEntryRate: 0.17,
    wayfindingLift: 0.14,
    couponLift: 0.15,
    popupZone: 'none',
    delaySensitive: false,
    accentColor: '#f59e0b',
    description: '从中州皂实物了解郑州油脂化学厂的日化生产与工人生活，并串联保留下来的储皂罐等工业遗存。',
    tag: '工业展陈 · 研学起点',
  },
  {
    id: 'S03',
    code: 'S03',
    name: '朱雀市集',
    shortName: '朱雀市集',
    zone: 'hotspot',
    category: '餐饮夜市',
    style: 'zhuque_market',
    position: sitePosition([650, 751]),
    size: [26, 4.2, 15],
    labelOffset: [4.5, 3.8, -1.5],
    waypointId: 'W_ZHUQUE',
    entrancePos: sitePosition([631, 772]),
    openFrom: 11,
    openTo: 23,
    capacity: 82,
    avgTicket: 62,
    baselinePassersby: [65, 140, 210, 185, 210, 280, 390, 540, 680, 740, 710, 590, 420, 240],
    baseEntryRate: 0.22,
    wayfindingLift: 0.02,
    couponLift: 0.05,
    popupZone: 'none',
    delaySensitive: false,
    queueSpilloverSource: true,
    diversionPartnerId: 'S09',
    accentColor: '#f97316',
    description: '园区餐饮市集，可与工业烟囱、街头活动一起体验。节庆场次可试行排号与短程返场。',
    tag: '餐饮市集 · 节庆夜游',
  },
  {
    id: 'S04',
    code: 'S04',
    name: '追风公路市集',
    shortName: '追风公路市集',
    zone: 'hotspot',
    category: '酒饮演艺',
    style: 'road_market',
    position: sitePosition([682, 551]),
    size: [27, 5.6, 16],
    labelOffset: [-4.2, -1.8, 3.2],
    waypointId: 'W_EAST_LANE',
    entrancePos: sitePosition([706, 549]),
    openFrom: 13,
    openTo: 23,
    capacity: 68,
    avgTicket: 78,
    baselinePassersby: [45, 58, 85, 130, 180, 240, 340, 480, 610, 690, 710, 620, 470, 310],
    baseEntryRate: 0.20,
    wayfindingLift: 0.03,
    couponLift: 0.06,
    popupZone: 'none',
    delaySensitive: false,
    queueSpilloverSource: true,
    diversionPartnerId: 'S11',
    accentColor: '#fb7185',
    description: '园区公开活动中的机车文化与潮玩市集。可与音乐市集搭配夜游，并试行向复古市集的分时导流。',
    tag: '机车文化 · 潮玩夜游',
  },
  {
    id: 'S05',
    code: 'S05',
    name: '十八拍音乐市集',
    shortName: '十八拍音乐市集',
    zone: 'hotspot',
    category: '酒饮演艺',
    style: 'silos_culvert',
    position: sitePosition([396, 711]),
    size: [25, 5, 18],
    labelOffset: [1, 1.4, 2],
    waypointId: 'W_MUSIC',
    entrancePos: sitePosition([371, 699]),
    openFrom: 14,
    openTo: 23,
    capacity: 115,
    avgTicket: 38,
    baselinePassersby: [55, 72, 95, 125, 195, 280, 370, 500, 610, 660, 630, 530, 380, 220],
    baseEntryRate: 0.21,
    wayfindingLift: 0.06,
    couponLift: 0.10,
    popupZone: 'none',
    delaySensitive: false,
    accentColor: '#f43f5e',
    description: '以现场音乐和夜间休闲为特色，可与追风公路市集和朱雀市集组成夜游路线。',
    tag: '音乐市集 · 夜间停留',
  },
  {
    id: 'S06',
    code: 'S06',
    name: '穹庐艺术中心',
    shortName: '穹庐艺术中心',
    zone: 'warm',
    category: '文化体验',
    isLandmark: true,
    style: 'dome_vault',
    position: sitePosition([496, 575]),
    size: [20, 10, 72],
    labelOffset: [2, 1.0, 0],
    waypointId: 'W_DOME',
    entrancePos: sitePosition([496, 639]),
    openFrom: 10,
    openTo: 21,
    capacity: 105,
    avgTicket: 0,
    baselinePassersby: [80, 125, 155, 190, 235, 270, 290, 300, 295, 260, 210, 145, 72, 30],
    baseEntryRate: 0.16,
    wayfindingLift: 0.22,
    couponLift: 0.18,
    popupZone: 'north',
    delaySensitive: true,
    accentColor: '#eab308',
    description: '园内由旧厂房改造的艺术空间，可串联工业展陈与当期文化活动。',
    tag: '厂房活化 · 艺术展陈',
  },
  {
    id: 'S07',
    code: 'S07',
    name: '荒荒岛咖啡街',
    shortName: '荒荒岛咖啡街',
    zone: 'warm',
    category: '咖啡轻食',
    style: 'coffee_alley',
    position: sitePosition([275, 615]),
    size: [17, 6, 32],
    labelOffset: [1, 0.5, 0],
    waypointId: 'W_COFFEE',
    entrancePos: sitePosition([293, 628]),
    openFrom: 10,
    openTo: 20,
    capacity: 32,
    avgTicket: 38,
    baselinePassersby: [42, 64, 85, 115, 155, 188, 179, 150, 126, 105, 83, 60, 35, 18],
    baseEntryRate: 0.16,
    wayfindingLift: 0.42,
    couponLift: 0.30,
    popupZone: 'tanks',
    delaySensitive: false,
    accentColor: '#38bdf8',
    description: '由独立咖啡主理人和主题活动构成的咖啡街，适合作为午后停留点和文创巷分流起点。',
    tag: '午后咖啡 · 慢游节点',
  },
  {
    id: 'S08',
    code: 'S08',
    name: '红砖厂房文创区',
    shortName: '厂房文创',
    zone: 'cold',
    category: '文创手作',
    style: 'long_terracotta',
    position: sitePosition([415, 587]),
    size: [32, 8, 16],
    rotation: 0.07,
    labelOffset: [-1, 0.8, 4],
    waypointId: 'W_CRAFT_LANE',
    entrancePos: sitePosition([386, 592]),
    openFrom: 11,
    openTo: 20,
    capacity: 36,
    avgTicket: 56,
    baselinePassersby: [12, 19, 26, 33, 41, 46, 48, 44, 38, 32, 24, 16, 8, 5],
    baseEntryRate: 0.086,
    wayfindingLift: 0.85,
    couponLift: 0.82,
    popupZone: 'tanks',
    delaySensitive: true,
    accentColor: '#0ea5e9',
    description: '以旧厂房内的创意工作室、原创文创与买手业态为原型，可与咖啡街形成连续的午后游线。',
    tag: '创意工作室 · 原创文创',
  },
  {
    id: 'S09',
    code: 'S09',
    name: '非遗手作体验',
    shortName: '非遗手作',
    zone: 'cold',
    category: '文创手作',
    style: 'craft_workshop',
    position: sitePosition([537, 493]),
    size: [18, 8.2, 13],
    labelOffset: [1, 0.6, 0],
    waypointId: 'W_HANDCRAFT',
    entrancePos: sitePosition([535, 479]),
    openFrom: 11,
    openTo: 20,
    capacity: 34,
    avgTicket: 72,
    baselinePassersby: [11, 17, 23, 30, 36, 41, 42, 38, 32, 28, 21, 14, 7, 4],
    baseEntryRate: 0.082,
    wayfindingLift: 0.88,
    couponLift: 0.92,
    popupZone: 'tanks',
    delaySensitive: true,
    accentColor: '#22d3ee',
    description: '承接园区已经举办过的非遗市集和工业主题手作。可设置限定时长的分批体验。',
    tag: '非遗体验 · 分批手作',
  },
  {
    id: 'S10',
    code: 'S10',
    name: '储皂罐·天荒地老',
    shortName: '储皂罐',
    zone: 'warm',
    category: '文化体验',
    isLandmark: true,
    isOutdoor: true,
    style: 'twin_tanks',
    position: sitePosition([450, 627]),
    size: [14, 11.5, 12],
    labelOffset: [0, 0.8, 0],
    waypointId: 'W_TANKS',
    entrancePos: sitePosition([452, 641]),
    openFrom: 10,
    openTo: 23,
    capacity: 54,
    avgTicket: 0,
    baselinePassersby: [34, 48, 67, 81, 100, 125, 142, 156, 170, 165, 138, 102, 67, 33],
    baseEntryRate: 0.18,
    wayfindingLift: 0.82,
    couponLift: 0.78,
    popupZone: 'tanks',
    delaySensitive: false,
    accentColor: '#6366f1',
    description: '老厂保留的储皂罐与“天荒地老”艺术装置，是了解制皂历史的户外地标。停留和活动布置优先使用外侧空地。',
    tag: '工业遗存 · 户外参观',
  },
  {
    id: 'S11',
    code: 'S11',
    name: '复古市集',
    shortName: '复古市集',
    zone: 'cold',
    category: '文创手作',
    style: 'chimney_hall',
    position: sitePosition([274, 651]),
    size: [14, 4.5, 11],
    labelOffset: [0, 0.6, 0],
    waypointId: 'W_VINTAGE',
    entrancePos: sitePosition([278, 665]),
    openFrom: 11,
    openTo: 20,
    capacity: 44,
    avgTicket: 66,
    baselinePassersby: [12, 18, 25, 32, 39, 44, 46, 42, 35, 30, 23, 15, 8, 5],
    baseEntryRate: 0.090,
    wayfindingLift: 0.86,
    couponLift: 0.90,
    popupZone: 'north',
    delaySensitive: true,
    accentColor: '#818cf8',
    description: '以公开活动中的复古市集为原型，可安排旧物和原创设计主题摊位。运营时段随活动安排。',
    tag: '节庆市集 · 复古文创',
  },
  {
    id: 'S12',
    code: 'S12',
    name: '工业风摄影体验',
    shortName: '工业风摄影',
    zone: 'cold',
    category: '文化体验',
    style: 'rail_studio',
    position: sitePosition([351, 635]),
    size: [15, 6, 13],
    labelOffset: [2, 0.5, 0],
    waypointId: 'W_PHOTO',
    entrancePos: sitePosition([333, 636]),
    openFrom: 10,
    openTo: 21,
    capacity: 36,
    avgTicket: 98,
    baselinePassersby: [17, 25, 33, 42, 52, 58, 56, 50, 42, 36, 28, 19, 10, 6],
    baseEntryRate: 0.098,
    wayfindingLift: 0.65,
    couponLift: 0.68,
    popupZone: 'north',
    delaySensitive: true,
    accentColor: '#38bdf8',
    description: '以园区公开介绍中的摄影业态为原型，利用红砖厂房和可安全停留的工业街景组织摄影体验。',
    tag: '摄影业态 · 红砖街景',
  },
];

export const STORE_MAP: Record<string, StoreNode> = Object.fromEntries(
  STORES.map((s) => [s.id, s])
);
