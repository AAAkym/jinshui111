// Guide coordinates use the original 1706 × 1279 photograph. These are schematic
// positions at the nearest walking frontage, not GPS coordinates or survey points.
export type Shop = {
  id: string; name: string; zone: string; number: string; category: '购物'|'体验'|'茶饮'|'餐饮';
  x: number; y: number; color: string; description: string; tags: string[];
  price: number; wait: number; capacity: number; photo?: string;
};

function stall(id: string, name: string, zone: string, number: string, category: Shop['category'],
  x: number, y: number, color: string, description: string, tags: string,
  price: number, wait: number, capacity: number, photographed = false): Shop {
  return { id, name, zone, number, category, x, y, color, description, tags: tags.split(' '),
    price, wait, capacity, photo: photographed ? '/photos/' + id + '.jpg' : undefined };
}

// Category, ticket size, wait and hourly throughput are demo inputs, never live merchant data.
export const shops: Shop[] = [
  stall('manner','Manner Coffee','上国区','03','茶饮',859,516,'#30413b','西二门进来，顺着中一路找一杯咖啡。','咖啡 美式 拿铁 外带',20,19,84),
  stall('seven','7-11便利店','上国区','13','购物',1012,516,'#137b62','从西侧逛到中一路，顺路补充水和零食。','便利店 饮料 零食 矿泉水',12,1,95),
  stall('photo','photozomo自拍馆','上国区','21','体验',889,455,'#b85d79','约上朋友，在北侧街巷拍一组纪念照。','大头贴 自拍 拍照 约会',39,4,25),
  stall('melody','Melody R&B Bar','上国区','27','体验',944,358,'#574470','沿北面横街寻找音乐和小酒馆。','酒吧 音乐 夜游 小酒馆',78,8,36),
  stall('flower','花礼','上国区','44','购物',823,262,'#ba4d64','在西北侧的小街挑选一份花礼。','礼物 鲜花 花店 约会',46,0,26),
  stall('shuyi','书亦烧仙草','崇山区','14','茶饮',1304,439,'#b33837','从主街向北绕一段，找一杯烧仙草。','奶茶 烧仙草 甜品 外带',15,3,72),
  stall('hotpot','万州小火锅','崇山区','17','餐饮',1303,334,'#9c3b22','导览牌上的万州小火锅，适合坐下来吃顿热饭。','火锅 正餐 晚餐 午餐 聚餐 辣',58,22,50),
  stall('yidian','一点点','崇山区','36','茶饮',1230,347,'#167458','北门沿着纵街往南，顺路带杯奶茶。','奶茶 果茶 饮品 外带',16,12,68),
  stall('book','猫的天空之城','崇山区','59','购物',1218,412,'#167e8a','红砖厂房里亮着暖灯的书店，认准门头的小蓝屋。','书店 文创 明信片 亲子 礼物 安静 阅读',35,0,66,true),
  stall('wish','wish today','崇山区','67','购物',1179,252,'#9b6442','北门附近的小店，适合顺路逛逛。','礼物 逛街 零售',42,2,28),
  stall('chicken','正新鸡排','风祖区','08','餐饮',1320,569,'#b23524','沿东南侧步行街找鸡排，适合边走边吃。','鸡排 炸鸡 小吃 快餐 外带',16,16,75),
  stall('azaz','AZAZ咖啡','风祖区','16','茶饮',1445,648,'#504339','在南侧街巷喝杯咖啡，歇歇脚再出发。','咖啡 拿铁 美式 下午茶',26,2,48),
  stall('xr','XR无限空间','风祖区','19','体验',1517,648,'#424486','东侧街巷的一站，适合喜欢沉浸式体验的朋友。','XR VR 游戏 娱乐 科技',59,6,30),
  stall('market','追风公路市集','风祖区','29','餐饮',1578,493,'#9b4935','沿中一路向东逛市集，摊位和开市时间以现场为准。','小吃 夜市 市集 夜游 美食',32,26,110),
  stall('noodle','山西面馆','风祖区','30','餐饮',1546,770,'#a44328','从南门转入东边小路，找一碗面当正餐。','面食 面条 主食 午餐 晚餐 快餐 正餐',22,4,55),
  stall('childhood','童年大风车','顺河区','12','购物',1004,535,'#136852','绿色招牌配红字，橱窗里有怀旧零食、文具和老汽水。','复古 零食 文具 亲子 打卡 汽水',24,5,80,true),
  stall('icons','ICONS','顺河区','24','购物',1220,581,'#48556a','南北主街的逛街停靠点，顺路看看新鲜小物。','逛街 零售 潮流',65,3,37),
  stall('miniso','名创优品','顺河区','38','购物',1220,744,'#c4423d','南侧街口，适合挑生活小物和随手礼。','礼物 日用百货 玩具 饰品 亲子',28,7,90),
  stall('aura','AURA悦尚壳膜社','顺河区','52','购物',937,573,'#526680','银色竖纹门头，橱窗里陈列手机壳、贴膜和数码配件。','手机壳 贴膜 数码 手机配件',49,0,25,true),
  stall('boom','boom cup','顺河区','60','茶饮',894,638,'#336962','西一门内的休息点，可顺路看看饮品。','饮品 休息 逛街',19,2,43),
  stall('puzzle','酷拼工坊','实拍补录','待核','体验',1083,535,'#885b20','黑金门头和拼酷模型展示柜。实拍可见，铺位暂按中一路示意，请现场确认。','拼装 模型 手作 亲子 礼物',68,0,28,true),
];
