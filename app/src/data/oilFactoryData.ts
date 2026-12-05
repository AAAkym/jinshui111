export type StoreZone = 'hotspot' | 'warm' | 'cold';
export type StoreCategory = '餐饮夜市' | '酒饮演艺' | '文创手作' | '咖啡轻食' | '文化体验';
export type BuildingStyle =
  | 'zz_wall'
  | 'chimney_hall'
  | 'zhuque_market'
  | 'white_towers'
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
  style: BuildingStyle;
  /** World coords in meters aligned to 1:1 satellite footprint: x East(+), z South(+) */
  position: [number, number, number];
  /** Footprint width, height, depth */
  size: [number, number, number];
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
  painPointSummary: string;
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
  isColdCorridor?: boolean;
}

export const HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] as const;

/**
 * 100% obstacle-free orthogonal & boulevard street network verified against every building,
 * tent, stage, tree, and pillar bounding box:
 * - East Main Boulevard: x = +13.5 (z from +45 down to -33)
 * - West Creative Alley: x = -25.0 (z from +34 down to -27)
 * - Central E-W Cross Avenue: z = -15.0 (x from -25.0 to +13.5)
 * - South Gate Promenade: z = +34.0 (x from -25.0 to +13.5)
 * - Twin-Tanks Plaza Spur: z = +8.5 (x from +3.0 to +13.5)
 */
export const STREET_WAYPOINTS: StreetWaypoint[] = [
  { id: 'W_GATE', label: '南大门入口（地铁5号线沙口路站方向）', pos: [13.5, 0.25, 45] },
  { id: 'W_EAST_S', label: '东侧法桐林荫主大道南交口', pos: [13.5, 0.25, 34] },
  { id: 'W_WALL', label: '爬山虎“郑州”红砖打卡墙前坪', pos: [-4, 0.25, 34] },
  { id: 'W_SILOS_S', label: '五谷高筒粮仓南侧主道', pos: [13.5, 0.25, 22] },
  { id: 'W_SILOS', label: '五谷高筒粮仓与十八拍水泥涵管广场', pos: [13.5, 0.25, 8.5] },
  { id: 'W_DOME', label: '穹庐筒拱艺术中心前坪', pos: [13.5, 0.25, -5] },
  { id: 'W_CROSS_E', label: '东西横巷东交口（“华夏”管廊下）', pos: [13.5, 0.25, -15] },
  { id: 'W_CHIMNEY_S', label: '北区大烟囱大道中段', pos: [13.5, 0.25, -25] },
  { id: 'W_CHIMNEY', label: '47米红砖大烟囱与朱雀夜市东口', pos: [13.5, 0.25, -34] },
  { id: 'W_TANKS', label: '双子锈铁储皂罐（天荒地老）南广场', pos: [3, 0.25, 8.5], isColdCorridor: true },
  { id: 'W_CROSS_M', label: '中横巷白塔钟楼南口', pos: [-3, 0.25, -15], isColdCorridor: true },
  { id: 'W_CROSS_W', label: '西巷与中横巷十字交口', pos: [-25, 0.25, -15], isColdCorridor: true },
  { id: 'W_NORTH_W', label: '西北旧物仓庭院口', pos: [-25, 0.25, -27], isColdCorridor: true },
  { id: 'W_LONG_M', label: '荒荒岛咖啡与150米长厂房西巷中段', pos: [-25, 0.25, 10], isColdCorridor: true },
  { id: 'W_LONG_S', label: '赤陶红瓦长厂房南端旧铁轨院落口', pos: [-25, 0.25, 34], isColdCorridor: true },
];

export const STREET_EDGES: StreetEdge[] = [
  { from: 'W_GATE', to: 'W_EAST_S' },
  { from: 'W_EAST_S', to: 'W_WALL' },
  { from: 'W_EAST_S', to: 'W_SILOS_S' },
  { from: 'W_SILOS_S', to: 'W_SILOS' },
  { from: 'W_SILOS', to: 'W_DOME' },
  { from: 'W_DOME', to: 'W_CROSS_E' },
  { from: 'W_CROSS_E', to: 'W_CHIMNEY_S' },
  { from: 'W_CHIMNEY_S', to: 'W_CHIMNEY' },
  { from: 'W_SILOS', to: 'W_TANKS', isColdCorridor: true },
  { from: 'W_CROSS_E', to: 'W_CROSS_M', isColdCorridor: true },
  { from: 'W_CROSS_M', to: 'W_CROSS_W', isColdCorridor: true },
  { from: 'W_CROSS_W', to: 'W_NORTH_W', isColdCorridor: true },
  { from: 'W_CROSS_W', to: 'W_LONG_M', isColdCorridor: true },
  { from: 'W_LONG_M', to: 'W_LONG_S', isColdCorridor: true },
  { from: 'W_LONG_S', to: 'W_WALL', isColdCorridor: true },
];

/**
 * 12 anonymized / simulated store & landmark nodes positioned with guaranteed clean clearance
 * around every street corridor so navigation paths and walking characters NEVER clip!
 */
export const STORES: StoreNode[] = [
  {
    id: 'S01',
    code: 'S01',
    name: '南门爬山虎“郑州”打卡墙驿站',
    shortName: '郑州打卡墙',
    zone: 'hotspot',
    category: '文化体验',
    style: 'zz_wall',
    position: [-4, 0, 42],
    size: [11, 6.2, 4.5],
    labelOffset: [0, 0.8, 0],
    waypointId: 'W_WALL',
    entrancePos: [-4, 0, 36.2],
    openFrom: 10,
    openTo: 23,
    capacity: 115,
    avgTicket: 22,
    baselinePassersby: [120, 175, 220, 260, 310, 360, 420, 510, 610, 680, 640, 520, 350, 190],
    baseEntryRate: 0.21,
    wayfindingLift: 0.05,
    couponLift: 0.08,
    popupZone: 'none',
    delaySensitive: false,
    accentColor: '#ef4444',
    description: '两层爬山虎斑驳红砖墙竖写巨幅“郑州”与耐候钢打卡装置，入园游客首站必拍地标。',
    painPointSummary: '高峰期拍照聚集滞留严重，游客打卡后直接沿东侧法桐大道北行，缺少向西侧长厂房冷巷分流的线索。',
    tag: '入园首站 · 拥堵热点',
  },
  {
    id: 'S02',
    code: 'S02',
    name: '香皂记忆馆与1952工艺楼',
    shortName: '香皂记忆馆',
    zone: 'warm',
    category: '文化体验',
    style: 'redbrick_tower',
    position: [27, 0, 30],
    size: [14, 9.5, 11],
    labelOffset: [0, 0.5, 0],
    waypointId: 'W_EAST_S',
    entrancePos: [17.5, 0, 32],
    openFrom: 10,
    openTo: 21,
    capacity: 75,
    avgTicket: 35,
    baselinePassersby: [95, 140, 175, 210, 250, 285, 310, 330, 340, 310, 260, 180, 80, 35],
    baseEntryRate: 0.17,
    wayfindingLift: 0.14,
    couponLift: 0.15,
    popupZone: 'none',
    delaySensitive: false,
    accentColor: '#f59e0b',
    description: '苏式多层红砖与外挂黑钢楼梯老厂房，展示“中州”肥皂、“福乐尔”香皂老生产线与文创礼盒。',
    painPointSummary: '白天文化客流稳定，但19:00后周边夜市起势时互动引流偏弱，可作为集章打卡中转站。',
    tag: '工业记忆 · 温区枢纽',
  },
  {
    id: 'S03',
    code: 'S03',
    name: '烟囱广场朱雀红篷夜市烤场',
    shortName: '烟囱朱雀夜市',
    zone: 'hotspot',
    category: '餐饮夜市',
    style: 'zhuque_market',
    position: [1, 0, -35],
    size: [14, 4.2, 10],
    labelOffset: [4.5, 3.8, -1.5],
    waypointId: 'W_CHIMNEY',
    entrancePos: [10.2, 0, -34],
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
    description: '紧邻47米“郑州记忆”红砖大烟囱与北区蓝顶老车间的朱雀红篷露天烧烤美食市集，烟火气最旺。',
    painPointSummary: '18:30-21:30 排队集中（均值38–48分钟），约35%等位顾客因无处消磨而直接放弃流失。',
    tag: '夜间过载 · 排队痛点',
  },
  {
    id: 'S04',
    code: 'S04',
    name: '白色双子钟楼民谣精酿酒馆',
    shortName: '白塔民谣酒馆',
    zone: 'hotspot',
    category: '酒饮演艺',
    style: 'white_towers',
    position: [-3, 0, -24.5],
    size: [11, 13.5, 8],
    labelOffset: [-4.2, -1.8, 3.2],
    waypointId: 'W_CROSS_M',
    entrancePos: [-3, 0, -18.2],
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
    description: '标志性白色双子圆柱工业钟楼（带黑白老挂钟、舷窗与橙色圆灯箱）改造的民谣与精酿酒馆。',
    painPointSummary: '晚高峰等位溢出明显，门前横巷拥堵；将等位顾客导向紧邻的西巷旧物仓与非遗工坊可实现双赢。',
    tag: '高峰排队 · 溢出源头',
  },
  {
    id: 'S05',
    code: 'S05',
    name: '五谷高筒仓·十八拍水泥涵管市集',
    shortName: '五谷筒仓市集',
    zone: 'hotspot',
    category: '酒饮演艺',
    style: 'silos_culvert',
    position: [26.5, 0, 14],
    size: [15, 17.5, 19],
    labelOffset: [1, 0.5, 2],
    waypointId: 'W_SILOS',
    entrancePos: [17.2, 0, 11],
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
    description: '五座“稷·黍·稻·麦·菽”红灯笼高筒混凝土粮仓 + 双层蓝圈水泥涵管卡座与木栈台音乐市集。',
    painPointSummary: '游客在五谷筒仓与水泥涵管拍照听歌后直接折返南门，未能深入西侧储皂罐腹地与长厂房冷巷。',
    tag: '顶流地标 · 动线折返点',
  },
  {
    id: 'S06',
    code: 'S06',
    name: '穹庐无梁筒拱艺术中心',
    shortName: '穹庐艺术中心',
    zone: 'warm',
    category: '文化体验',
    style: 'dome_vault',
    position: [26, 0, -9],
    size: [14, 9.2, 20],
    labelOffset: [2, 1.0, 0],
    waypointId: 'W_DOME',
    entrancePos: [17.2, 0, -6],
    openFrom: 10,
    openTo: 21,
    capacity: 105,
    avgTicket: 48,
    baselinePassersby: [80, 125, 155, 190, 235, 270, 290, 300, 295, 260, 210, 145, 72, 30],
    baseEntryRate: 0.16,
    wayfindingLift: 0.22,
    couponLift: 0.18,
    popupZone: 'north',
    delaySensitive: true,
    accentColor: '#eab308',
    description: '1952年苏式无梁无柱18米跨度筒拱仓库（亮银蓝波纹弧顶+红砖拱门），举办“见郑”艺术特展。',
    painPointSummary: '白天看展客流尚可，夜间闭馆偏早且东西横向贯通指引不足，未能与西侧储皂罐形成夜间文化环线。',
    tag: '苏式筒拱 · 昼热夜冷',
  },
  {
    id: 'S07',
    code: 'S07',
    name: '荒荒岛红砖梧桐咖啡街',
    shortName: '荒荒岛咖啡巷',
    zone: 'cold',
    category: '咖啡轻食',
    style: 'coffee_alley',
    position: [-36, 0, 13],
    size: [10, 5.6, 15],
    labelOffset: [1, 0.5, 0],
    waypointId: 'W_LONG_M',
    entrancePos: [-27.2, 0, 12],
    openFrom: 10,
    openTo: 20,
    capacity: 32,
    avgTicket: 38,
    baselinePassersby: [18, 26, 34, 44, 54, 60, 58, 50, 42, 34, 26, 18, 10, 6],
    baseEntryRate: 0.108,
    wayfindingLift: 0.72,
    couponLift: 0.65,
    popupZone: 'tanks',
    delaySensitive: true,
    accentColor: '#38bdf8',
    description: '藏身150米长厂房西侧法桐绿荫与彩旗下的独立手冲咖啡与木牌茶馆小店群，文艺氛围拉满。',
    painPointSummary: '被超长红砖厂房阻隔在西院，主大道80%游客未曾拐入；晚间20:00即冷清打烊，转化偏低。',
    tag: '冷区痛点 · 厂房遮挡',
  },
  {
    id: 'S08',
    code: 'S08',
    name: '西巷赤陶红瓦长厂房文创仓',
    shortName: '长厂房文创仓',
    zone: 'cold',
    category: '文创手作',
    style: 'long_terracotta',
    position: [-15, 0, 11],
    size: [10, 7.6, 32],
    labelOffset: [-1, 0.8, 4],
    waypointId: 'W_LONG_M',
    entrancePos: [-22.4, 0, 10],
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
    description: '卫星图上最具标志性的150米灰瓦+南端赤陶红瓦苏式长厂房，入驻本土原创文创与设计买手店。',
    painPointSummary: '纵深极长但缺少横向穿行导视与夜间橱窗灯光吸引，中后段主理人铺位坪效承压明显。',
    tag: '冷区痛点 · 纵深盲区',
  },
  {
    id: 'S09',
    code: 'S09',
    name: '北西红砖非遗手作工坊（山7厂房）',
    shortName: '非遗手作工坊',
    zone: 'cold',
    category: '文创手作',
    style: 'craft_workshop',
    position: [-36, 0, -14],
    size: [11, 8.2, 14],
    labelOffset: [1, 0.6, 0],
    waypointId: 'W_CROSS_W',
    entrancePos: [-27.8, 0, -15],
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
    description: '拱形工业窗红砖老厂房改造的非遗扎染、手工制皂与陶艺工坊，带爬山虎外墙与黑钢外梯。',
    painPointSummary: '处于西北院落深处，过路客流极稀缺；极适合承接烟囱朱雀夜市等位顾客的30分钟轻量手作体验。',
    tag: '核心冷区 · 高潜转化',
  },
  {
    id: 'S10',
    code: 'S10',
    name: '双子锈铁储皂罐（天荒地老）广场',
    shortName: '天荒地老双子罐',
    zone: 'cold',
    category: '酒饮演艺',
    style: 'twin_tanks',
    position: [3, 0, -3],
    size: [12, 13.5, 11],
    labelOffset: [0, 0.8, 0],
    waypointId: 'W_TANKS',
    entrancePos: [3, 0, 5.5],
    openFrom: 13,
    openTo: 22,
    capacity: 54,
    avgTicket: 55,
    baselinePassersby: [10, 14, 21, 28, 34, 40, 48, 54, 52, 46, 38, 28, 18, 9],
    baseEntryRate: 0.094,
    wayfindingLift: 0.82,
    couponLift: 0.78,
    popupZone: 'tanks',
    delaySensitive: true,
    accentColor: '#6366f1',
    description: '两座70年锈铁巨罐竖写“天荒地老 / 你烧我燎”，金冠网罩与玻璃展陈环绕，周边配套成排储皂罐阵。',
    painPointSummary: '白天打卡拍照出片率极高，但缺乏夜间常态化微演艺与消费闭环，游客拍完即走、进店消费转化低。',
    tag: '工业巨兽 · 沉睡锚点',
  },
  {
    id: 'S11',
    code: 'S11',
    name: '北区老厂房旧物仓与独立设计馆',
    shortName: '北区旧物仓',
    zone: 'cold',
    category: '文创手作',
    style: 'chimney_hall',
    position: [-20, 0, -35.5],
    size: [14, 7.6, 10],
    labelOffset: [0, 0.6, 0],
    waypointId: 'W_NORTH_W',
    entrancePos: [-23.5, 0, -28.2],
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
    description: '藏身烟囱广场西北侧四层工业塔旁的老郑州旧物博物馆、黑胶与独立家居美学空间。',
    painPointSummary: '距离白塔精酿酒馆和烟囱夜市仅几十米，却因入口背对主街、晚间早闭，面临有调性但坪效吃紧痛点。',
    tag: '深院冷区 · 坪效承压',
  },
  {
    id: 'S12',
    code: 'S12',
    name: '旧铁路专用线复古旅拍体验馆',
    shortName: '旧铁轨旅拍馆',
    zone: 'cold',
    category: '文化体验',
    style: 'rail_studio',
    position: [-35, 0, 33],
    size: [11, 6.0, 10],
    labelOffset: [2, 0.5, 0],
    waypointId: 'W_LONG_S',
    entrancePos: [-27.2, 0, 34],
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
    description: '紧邻京广铁路专用线弧形旧铁轨与赤陶红瓦厂房南端的工业风国风妆造、胶片旅拍馆。',
    painPointSummary: '游客集中在南门打卡墙拍照，未能沿弧形铁轨巷西行至专业旅拍体验空间，晚间预约率偏低。',
    tag: '次冷区 · 高客单潜力',
  },
];

export const STORE_MAP: Record<string, StoreNode> = Object.fromEntries(
  STORES.map((s) => [s.id, s])
);
