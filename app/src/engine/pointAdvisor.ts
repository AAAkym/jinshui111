import { HOURS, STORES, STORE_MAP, STREET_WAYPOINTS, type StoreNode, type StoreZone } from '../data/oilFactoryData';
import { POINT_OPERATIONS, type PointIntervention } from '../data/pointOperations';
import { BASELINE_PARAMS, RECOMMENDED_PARAMS, findParkRoute, runSimulation, type SimParams, type StoreHourlyMetrics } from './simulation';

const ZONE_LABELS: Record<StoreZone, string> = {
  hotspot: '主街热区',
  warm: '温区',
  cold: '背街冷区',
};

const INTERVENTION_LABELS: Record<PointIntervention, string> = {
  wayfinding: '分岔导视',
  diversion: '导视与商户联动',
  extension: '导视与延时开放',
  anchor: '导视与活动锚点',
};

export const POINT_REPORT_SCOPE = '客流、进店、排队、营业及改造结果来自模拟数据，距离来自园区 3D 路网。环境描述和痛点用于提出现场验证假设。';

interface MetricComparison {
  label: string;
  before: string;
  after: string;
}

export interface PointDiagnosis {
  store: StoreNode;
  hour: number;
  zone: string;
  summary: string;
  pain: string;
  dimensions: { label: string; detail: string }[];
  actions: [string, string];
  scenario: string;
  scenarioNote: string;
  metrics: MetricComparison[];
  validation: string;
}

function compare(label: string, before: number, after: number, unit: string): MetricComparison {
  return { label, before: `${before}${unit}`, after: `${after}${unit}` };
}

export function diagnosePoint(
  store: StoreNode,
  hour: number,
  visible?: { metrics: StoreHourlyMetrics; label: string },
): PointDiagnosis | null {
  const profile = POINT_OPERATIONS[store.id];
  if (!profile) return null;

  const storeIndex = STORES.findIndex((point) => point.id === store.id);
  if (storeIndex < 0) return null;

  const baseline = runSimulation(hour, BASELINE_PARAMS).stores[storeIndex];
  const now = baseline.currentBaseline;
  const current = visible?.metrics ?? now;
  const peakIndex = store.baselinePassersby.indexOf(Math.max(...store.baselinePassersby));
  const peakHour = HOURS[peakIndex];
  const peakBase = hour === peakHour ? now : runSimulation(peakHour, BASELINE_PARAMS).stores[storeIndex].currentBaseline;

  const isQueueSource = Boolean(store.queueSpilloverSource);
  const isHotspot = store.zone === 'hotspot';
  const intervention = profile.intervention;
  const candidates = [0.7, 1].map((scale) => {
    const params: SimParams = {
      ...BASELINE_PARAMS,
      neonWayfinding: Math.round(RECOMMENDED_PARAMS.neonWayfinding * scale),
      crossCoupon: intervention === 'diversion' ? Math.round(RECOMMENDED_PARAMS.crossCoupon * scale) : 0,
      nightExtension: intervention === 'extension',
      popupAnchor: intervention === 'anchor' ? store.popupZone : 'none',
    };
    const comparison = runSimulation(hour, params).stores[storeIndex];
    const peak = hour === peakHour ? comparison.currentSimulated : runSimulation(peakHour, params).stores[storeIndex].currentSimulated;
    const entryLoss = Math.max(0, baseline.dailyBaselineEntries - comparison.dailySimulatedEntries);
    const score = isQueueSource
      ? (peakBase.waitMins - peak.waitMins) * 4 - entryLoss * 0.1
      : isHotspot
        ? (peakBase.passersby - peak.passersby) * 0.4 - entryLoss * 0.15
        : comparison.dailySimulatedEntries - baseline.dailyBaselineEntries;
    return { params, comparison, peak, score };
  });
  const [pilot, expanded] = candidates;
  const recommendation = expanded.score > pilot.score ? expanded : pilot;
  const { params, comparison, peak } = recommendation;

  const gate = findParkRoute('GATE', store.id);
  const waypoint = STREET_WAYPOINTS.find((point) => point.id === store.waypointId);
  const neighbors = STORES.flatMap((other) => {
    if (other.id === store.id) return [];
    const route = findParkRoute(store.id, other.id);
    return route ? [{ name: other.shortName, distance: route.distanceMeters }] : [];
  }).sort((a, b) => a.distance - b.distance).slice(0, 2);
  const source = STORES.find((other) => other.diversionPartnerId === store.id);
  const target = store.diversionPartnerId ? STORE_MAP[store.diversionPartnerId] : undefined;

  const metrics = [
    compare(`${hour}:00 过店客流`, now.passersby, comparison.currentSimulated.passersby, ' 人/小时'),
    compare('全天模拟进店', baseline.dailyBaselineEntries, comparison.dailySimulatedEntries, ' 人次'),
    compare('全天有效进店率', baseline.dailyBaselineEntryRate, comparison.dailySimulatedEntryRate, '%'),
  ];
  if (isHotspot || peakBase.waitMins > 0) {
    metrics.push(compare(`${peakHour}:00 等位`, peakBase.waitMins, peak.waitMins, ' 分钟'));
  }

  const scenarioOptions = [`导视 ${params.neonWayfinding}%`];
  if (params.crossCoupon) scenarioOptions.push(`联动 ${params.crossCoupon}%`);
  if (params.nightExtension) scenarioOptions.push('开启延时');
  if (params.popupAnchor !== 'none') scenarioOptions.push('开启活动锚点');

  const access = gate ? `南门步行约 ${gate.distanceMeters} 米 / ${gate.walkMinutes} 分钟。` : '';
  const nearby = neighbors.length ? ` 邻近点位 ${neighbors.map((item) => `${item.name}（${item.distance} 米）`).join('、')}。` : '';
  const collaboration = source
    ? `承接 ${source.shortName} 等位分流。核对目标店开门时间与顾客返场窗口。`
    : target
      ? `可向 ${target.shortName} 分流。发券前检查往返时间、等位进度和目标店承载。`
      : `可与 ${neighbors.map((item) => item.name).join('、')} 串联；观察相邻点位的实际到达与停留。`;
  const priority = isQueueSource ? '峰时等位与进店留存' : isHotspot ? '峰时疏流与进店留存' : '全天有效进店人次';
  const scenarioNote = `离线引擎按${priority}比较两档试点强度。表中结果仅对应已建模的改造参数。`;
  const summary = `${hour}:00 ${visible?.label ?? '基准'} · 过店 ${current.passersby} 人/小时 · ${current.isOpen ? `有效进店 ${current.entries} 人${current.waitMins ? ` · 等位约 ${current.waitMins} 分钟` : ''}` : '当前未营业'}`;

  return {
    store,
    hour,
    zone: ZONE_LABELS[store.zone],
    summary,
    pain: profile.pain,
    dimensions: [
      { label: '客流与峰谷', detail: `基准全天有效进店率 ${baseline.dailyBaselineEntryRate}%。过店峰值在 ${peakHour}:00，约 ${peakBase.passersby} 人/小时。` },
      { label: '区位与可达性', detail: `${ZONE_LABELS[store.zone]}，接入${waypoint?.label ?? '园区步行路网'}。${access}${nearby}` },
      { label: '周边环境', detail: profile.environment },
      { label: '营业与承载', detail: `模型营业区间 ${store.openFrom}:00–${store.openTo}:00，设置承载 ${store.capacity} 人/小时，客单假设 ¥${store.avgTicket}。${hour}:00 ${now.isOpen ? `模拟等位约 ${now.waitMins} 分钟。` : '点位未营业。'}` },
      { label: '邻店与联动', detail: collaboration },
    ],
    actions: profile.actions,
    scenario: `${INTERVENTION_LABELS[intervention]}（${scenarioOptions.join(' · ')}）`,
    scenarioNote,
    metrics,
    validation: profile.validation,
  };
}

export function pointAdvisorBrief(report: PointDiagnosis) {
  return [
    `仅分析 ${report.store.code} ${report.store.name}（${report.hour}:00），用中文补充一个优先行动和验收方法。全为模拟数据或待验证假设，勿编造实测数据或提及其他点位的整体 KPI。`,
    report.summary,
    ...report.dimensions.map(({ label, detail }) => `${label}：${detail}`),
    `痛点假设：${report.pain}`,
    `现有方案：${report.actions.join('；')}`,
    `仿真方案：${report.scenario}。${report.metrics.map(({ label, before, after }) => `${label} ${before} → ${after}`).join('；')}`,
    `现场验证：${report.validation}`,
  ].join('\n');
}
