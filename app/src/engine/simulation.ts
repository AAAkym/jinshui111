import {
  HOURS,
  STORES,
  STORE_MAP,
  PARK_ENTRANCES,
  STREET_EDGES,
  STREET_WAYPOINTS,
  type ParkEntrance,
  type StoreNode,
} from '../data/oilFactoryData';
import { CORE_PARK_DAILY_REFERENCE, type ParkTour, type TrafficProfile } from '../data/parkPlanning';

export type PopupAnchorMode = 'none' | 'tanks' | 'north' | 'both';

export interface SimParams {
  /** 0..100: Neon signage, illuminated pipe corridors & ground guidance arrows */
  neonWayfinding: number;
  /** 0..100: Main-street queue-to-cold-zone voucher & stamp linkage */
  crossCoupon: number;
  /** Cold-zone pop-up micro-stage / night market anchor */
  popupAnchor: PopupAnchorMode;
  /** Synchronized evening extension (19:00-22:30) for cold-zone indie shops */
  nightExtension: boolean;
}

export const BASELINE_PARAMS: SimParams = {
  neonWayfinding: 0,
  crossCoupon: 0,
  popupAnchor: 'none',
  nightExtension: false,
};

export const RECOMMENDED_PARAMS: SimParams = {
  neonWayfinding: 75,
  crossCoupon: 70,
  popupAnchor: 'both',
  nightExtension: true,
};

export interface StoreHourlyMetrics {
  storeId: string;
  hour: number;
  isOpen: boolean;
  passersby: number;
  entries: number;
  entryRate: number; // 0..1
  queueCount: number;
  waitMins: number;
  queueDropRate: number; // 0..1
  revenue: number;
  loadRatio: number; // 0..1.6+
  status: 'overloaded' | 'busy' | 'healthy' | 'cold';
}

export interface StoreComparison {
  store: StoreNode;
  currentBaseline: StoreHourlyMetrics;
  currentSimulated: StoreHourlyMetrics;
  dailyBaselineEntries: number;
  dailySimulatedEntries: number;
  dailyBaselineRevenue: number;
  dailySimulatedRevenue: number;
  dailyBaselineEntryRate: number;
  dailySimulatedEntryRate: number;
}

export interface HourlyParkSummary {
  hour: number;
  label: string;
  baselineHotEntries: number;
  baselineColdEntries: number;
  simulatedHotEntries: number;
  simulatedColdEntries: number;
  baselineColdRate: number;
  simulatedColdRate: number;
  baselineQueueDrop: number;
  simulatedQueueDrop: number;
}

export interface ParkKPIs {
  /** Headline KPI: Cold-zone effective store entry conversion rate (%) */
  coldEntryRate: number;
  /** Secondary 1: Hot/Cold flow balance index (0-100, higher is more balanced) */
  balanceIndex: number;
  /** Secondary 2: Peak main-street queue abandonment rate (%) */
  mainQueueDropRate: number;
  /** Secondary 3: Cold-zone average daily revenue per store (CNY) */
  coldAvgDailyRevenue: number;
  /** Park total daily simulated revenue (CNY) */
  totalDailyRevenue: number;
  /** Total cold-zone daily entries */
  totalColdEntries: number;
  /** Active overloaded stores at selected hour */
  overloadedCountNow: number;
  /** Monthly estimated implementation & operating cost (CNY, simulated) */
  monthlyCost: number;
  /** Monthly incremental net-attribution park revenue (CNY, simulated) */
  monthlyGain: number;
  /** Estimated payback days */
  paybackDays: number;
}

export interface SimulationSnapshot {
  hour: number;
  trafficProfile: TrafficProfile;
  params: SimParams;
  baselineKPIs: ParkKPIs;
  simulatedKPIs: ParkKPIs;
  stores: StoreComparison[];
  hourlySeries: HourlyParkSummary[];
}

export interface RouteResult {
  fromId: string;
  toId: string;
  fromLabel: string;
  toLabel: string;
  points: [number, number, number][];
  distanceMeters: number;
  walkMinutes: number;
  steps: string[];
  tour?: ParkTour;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

/** Diminishing marginal return curve: steep early gains, flattens above 80% */
function concave(pct: number): number {
  const x = clamp(pct / 100, 0, 1);
  return Math.pow(x, 0.72);
}

function evaluateStoreHour(
  store: StoreNode,
  hourIdx: number,
  params: SimParams,
  trafficMultiplier: number,
): StoreHourlyMetrics {
  const hour = HOURS[hourIdx];
  const isNight = hour >= 18;
  const isPeak = hour >= 18 && hour <= 22;
  const effectiveOpenTo =
    store.delaySensitive && params.nightExtension ? Math.max(store.openTo, 22.5) : store.openTo;
  const isOpen = hour >= store.openFrom && hour <= effectiveOpenTo;

  const wEff = concave(params.neonWayfinding);
  const cEff = concave(params.crossCoupon);

  // Popup anchor boost depends on spatial proximity
  let popupBoost = 0;
  if (params.popupAnchor === 'both') {
    popupBoost = store.popupZone === 'none' ? 0.04 : 0.36;
  } else if (params.popupAnchor === 'tanks') {
    popupBoost = store.popupZone === 'tanks' ? 0.32 : store.popupZone === 'north' ? 0.1 : 0.02;
  } else if (params.popupAnchor === 'north') {
    popupBoost = store.popupZone === 'north' ? 0.32 : store.popupZone === 'tanks' ? 0.1 : 0.02;
  }

  const basePass = store.baselinePassersby[hourIdx] * trafficMultiplier;
  let passersby = basePass;
  let entryRate = store.baseEntryRate;

  if (store.zone === 'cold') {
    const timeWeight = isNight ? 1.15 : 0.72;
    const delayMultiplier =
      store.delaySensitive && hour > store.openTo
        ? params.nightExtension
          ? 1.32
          : 0.45
        : 1.0;

    const passLift =
      1 +
      (wEff * 0.36 * store.wayfindingLift +
        cEff * 0.28 * store.couponLift +
        popupBoost * 0.44) *
        timeWeight;

    passersby = Math.round(basePass * passLift * delayMultiplier);

    const rateLift =
      wEff * 0.044 * store.wayfindingLift +
      cEff * 0.066 * store.couponLift +
      popupBoost * 0.044 +
      (store.delaySensitive && params.nightExtension && hour >= 19 ? 0.026 : 0);

    entryRate = isOpen ? clamp(store.baseEntryRate + rateLift, 0.05, 0.29) : 0.0;
  } else if (store.zone === 'warm') {
    const passLift = 1 + (wEff * 0.11 + cEff * 0.08 + popupBoost * 0.16);
    passersby = Math.round(basePass * passLift);
    entryRate = isOpen
      ? clamp(
          store.baseEntryRate +
            wEff * 0.015 +
            cEff * 0.02 +
            (store.delaySensitive && params.nightExtension && hour >= 20 ? 0.024 : 0),
          0.08,
          0.30
        )
      : 0.0;
  } else {
    // Hotspots: smart diversion gently relieves excessive peak congestion without hurting realization
    const relief = isPeak ? wEff * 0.10 + cEff * 0.14 + popupBoost * 0.07 : 0;
    passersby = Math.round(basePass * (1 - relief * 0.52));
    entryRate = isOpen ? clamp(store.baseEntryRate + cEff * 0.01, 0.12, 0.34) : 0.0;
  }

  const rawDemandEntries = Math.round(passersby * entryRate);

  // Commercial demand uses simulated service capacity. Public exhibits use visit counts.
  let queueCount = 0;
  let waitMins = 0;
  let queueDropRate = 0;
  let realizedEntries = rawDemandEntries;

  if (!isOpen) {
    realizedEntries = 0;
    queueCount = 0;
    waitMins = 0;
    queueDropRate = 0;
  } else if (store.isLandmark) {
    realizedEntries = Math.min(rawDemandEntries, store.capacity);
  } else if (rawDemandEntries > store.capacity * 0.85) {
    const overflow = rawDemandEntries - store.capacity * 0.85;
    const diversionRelief = store.queueSpilloverSource
      ? cEff * 0.56 + wEff * 0.18
      : cEff * 0.25;
    queueCount = Math.max(0, Math.round(overflow * (1 - diversionRelief * 0.48)));
    waitMins = clamp(Math.round((queueCount / Math.max(store.capacity, 25)) * 46), 0, 52);

    const baseDrop = clamp((waitMins - 8) / 78, 0, 0.44);
    queueDropRate = clamp(baseDrop * (1 - diversionRelief * 0.62), 0, 0.42);
    const lost = Math.round(queueCount * queueDropRate);
    realizedEntries = Math.max(
      Math.round(store.capacity * 0.88),
      Math.min(Math.round(store.capacity * 1.16), rawDemandEntries - lost)
    );
  }

  const effectiveEntryRate = passersby > 0 ? realizedEntries / passersby : 0;
  const loadRatio = store.capacity > 0 ? rawDemandEntries / store.capacity : 0;
  const revenue = Math.round(realizedEntries * store.avgTicket);

  let status: StoreHourlyMetrics['status'] = 'healthy';
  if (!isOpen || (store.zone === 'cold' && effectiveEntryRate < 0.135 && realizedEntries < 12)) {
    status = 'cold';
  } else if (loadRatio >= 1.18 || waitMins >= 22) {
    status = 'overloaded';
  } else if (loadRatio >= 0.86) {
    status = 'busy';
  }

  return {
    storeId: store.id,
    hour,
    isOpen,
    passersby,
    entries: realizedEntries,
    entryRate: effectiveEntryRate,
    queueCount,
    waitMins,
    queueDropRate,
    revenue,
    loadRatio,
    status,
  };
}

/**
 * Convex cost curve: pushing signage/coupons beyond 75-80% incurs sharply rising marginal cost
 * (extra fixtures, heavier voucher subsidies, overtime staffing).
 */
function estimateMonthlyCost(params: SimParams): number {
  const w = params.neonWayfinding / 100;
  const c = params.crossCoupon / 100;
  const neonCost = Math.round(15000 * w + 42000 * Math.pow(Math.max(0, w - 0.65), 2) * 6);
  const couponCost = Math.round(18000 * c + 52000 * Math.pow(Math.max(0, c - 0.65), 2) * 6);
  const popupCost =
    params.popupAnchor === 'both'
      ? 24000
      : params.popupAnchor === 'tanks' || params.popupAnchor === 'north'
      ? 12500
      : 0;
  const delayCost = params.nightExtension ? 9500 : 0;
  return neonCost + couponCost + popupCost + delayCost;
}

function computeKPIs(
  params: SimParams,
  allStoreHourly: Record<string, StoreHourlyMetrics[]>,
  selectedHourIdx: number,
  baselineDailyTotalRev?: number
): ParkKPIs {
  const coldStores = STORES.filter((s) => s.zone === 'cold');
  const hotStores = STORES.filter((s) => s.zone === 'hotspot' && !s.isLandmark);

  let coldPassTotal = 0;
  let coldEntryTotal = 0;
  let coldRevTotal = 0;
  let allRevTotal = 0;

  const storeDailyEntries: number[] = [];

  for (const store of STORES) {
    const series = allStoreHourly[store.id];
    const dPass = series.reduce((acc, m) => acc + m.passersby, 0);
    const dEnt = series.reduce((acc, m) => acc + m.entries, 0);
    const dRev = series.reduce((acc, m) => acc + m.revenue, 0);
    storeDailyEntries.push(dEnt);
    allRevTotal += dRev;
    if (store.zone === 'cold') {
      coldPassTotal += dPass;
      coldEntryTotal += dEnt;
      coldRevTotal += dRev;
    }
  }

  const coldEntryRate = coldPassTotal > 0 ? (coldEntryTotal / coldPassTotal) * 100 : 0;

  // Flow balance index (0-100): derived from inverse coefficient of variation across stores
  const meanEntries = storeDailyEntries.reduce((a, b) => a + b, 0) / storeDailyEntries.length;
  const variance =
    storeDailyEntries.reduce((acc, v) => acc + (v - meanEntries) ** 2, 0) / storeDailyEntries.length;
  const cv = meanEntries > 0 ? Math.sqrt(variance) / meanEntries : 1;
  const balanceIndex = clamp(Math.round((1 - cv / 1.48) * 100), 18, 95);

  // Peak main-street queue drop rate (18:00-22:00 weighted across hotspot queue sources)
  let peakQueueTotal = 0;
  let peakLostTotal = 0;
  for (const store of hotStores) {
    const series = allStoreHourly[store.id];
    for (let idx = 8; idx <= 12; idx++) {
      const m = series[idx];
      if (m.queueCount > 0) {
        peakQueueTotal += m.queueCount;
        peakLostTotal += m.queueCount * m.queueDropRate;
      }
    }
  }
  const mainQueueDropRate = peakQueueTotal > 0 ? (peakLostTotal / peakQueueTotal) * 100 : 0;

  const coldAvgDailyRevenue = Math.round(coldRevTotal / coldStores.length);

  let overloadedCountNow = 0;
  for (const store of STORES) {
    if (allStoreHourly[store.id][selectedHourIdx].status === 'overloaded') {
      overloadedCountNow++;
    }
  }

  const monthlyCost = estimateMonthlyCost(params);
  const dailyGain =
    baselineDailyTotalRev !== undefined ? Math.max(0, allRevTotal - baselineDailyTotalRev) : 0;
  // 18 effective blended operating days/month (weekend peak + weekday factor)
  const monthlyGain = Math.round(dailyGain * 18);
  // Assuming ~15% park-wide incremental net operating margin attribution for realistic payback
  const monthlyMarginGain = monthlyGain * 0.15;
  const paybackDays =
    monthlyMarginGain > 0 && monthlyCost > 0
      ? Math.max(18, Math.round((monthlyCost / monthlyMarginGain) * 30))
      : 0;

  return {
    coldEntryRate: Number(coldEntryRate.toFixed(1)),
    balanceIndex,
    mainQueueDropRate: Number(mainQueueDropRate.toFixed(1)),
    coldAvgDailyRevenue,
    totalDailyRevenue: allRevTotal,
    totalColdEntries: coldEntryTotal,
    overloadedCountNow,
    monthlyCost,
    monthlyGain,
    paybackDays,
  };
}

export function runSimulation(hour: number, params: SimParams, trafficProfile: TrafficProfile = 'regular'): SimulationSnapshot {
  const hourIdx = clamp(Math.round(hour) - HOURS[0], 0, HOURS.length - 1);
  const trafficMultiplier = CORE_PARK_DAILY_REFERENCE[trafficProfile] / CORE_PARK_DAILY_REFERENCE.regular;

  const baselineHourly: Record<string, StoreHourlyMetrics[]> = {};
  const simulatedHourly: Record<string, StoreHourlyMetrics[]> = {};

  for (const store of STORES) {
    baselineHourly[store.id] = HOURS.map((_, i) => evaluateStoreHour(store, i, BASELINE_PARAMS, trafficMultiplier));
    simulatedHourly[store.id] = HOURS.map((_, i) => evaluateStoreHour(store, i, params, trafficMultiplier));
  }

  const baselineKPIs = computeKPIs(BASELINE_PARAMS, baselineHourly, hourIdx);
  const simulatedKPIs = computeKPIs(params, simulatedHourly, hourIdx, baselineKPIs.totalDailyRevenue);

  const stores: StoreComparison[] = STORES.map((store) => {
    const bSeries = baselineHourly[store.id];
    const sSeries = simulatedHourly[store.id];
    const bPass = bSeries.reduce((a, m) => a + m.passersby, 0);
    const sPass = sSeries.reduce((a, m) => a + m.passersby, 0);
    const bEnt = bSeries.reduce((a, m) => a + m.entries, 0);
    const sEnt = sSeries.reduce((a, m) => a + m.entries, 0);

    return {
      store,
      currentBaseline: bSeries[hourIdx],
      currentSimulated: sSeries[hourIdx],
      dailyBaselineEntries: bEnt,
      dailySimulatedEntries: sEnt,
      dailyBaselineRevenue: bSeries.reduce((a, m) => a + m.revenue, 0),
      dailySimulatedRevenue: sSeries.reduce((a, m) => a + m.revenue, 0),
      dailyBaselineEntryRate: bPass > 0 ? Number(((bEnt / bPass) * 100).toFixed(1)) : 0,
      dailySimulatedEntryRate: sPass > 0 ? Number(((sEnt / sPass) * 100).toFixed(1)) : 0,
    };
  });

  const hourlySeries: HourlyParkSummary[] = HOURS.map((h, idx) => {
    let bHot = 0;
    let bCold = 0;
    let sHot = 0;
    let sCold = 0;
    let bColdPass = 0;
    let sColdPass = 0;
    let bQueueTotal = 0;
    let sQueueTotal = 0;
    let bLostTotal = 0;
    let sLostTotal = 0;

    for (const store of STORES) {
      const bm = baselineHourly[store.id][idx];
      const sm = simulatedHourly[store.id][idx];
      if (store.zone === 'cold') {
        bCold += bm.entries;
        sCold += sm.entries;
        bColdPass += bm.passersby;
        sColdPass += sm.passersby;
      } else if (store.zone === 'hotspot') {
        bHot += bm.entries;
        sHot += sm.entries;
        if (!store.isLandmark) {
          bQueueTotal += bm.queueCount;
          sQueueTotal += sm.queueCount;
          bLostTotal += bm.queueCount * bm.queueDropRate;
          sLostTotal += sm.queueCount * sm.queueDropRate;
        }
      }
    }

    return {
      hour: h,
      label: `${h}:00`,
      baselineHotEntries: bHot,
      baselineColdEntries: bCold,
      simulatedHotEntries: sHot,
      simulatedColdEntries: sCold,
      baselineColdRate: bColdPass > 0 ? Number(((bCold / bColdPass) * 100).toFixed(1)) : 0,
      simulatedColdRate: sColdPass > 0 ? Number(((sCold / sColdPass) * 100).toFixed(1)) : 0,
      baselineQueueDrop: bQueueTotal > 0 ? Number(((bLostTotal / bQueueTotal) * 100).toFixed(1)) : 0,
      simulatedQueueDrop: sQueueTotal > 0 ? Number(((sLostTotal / sQueueTotal) * 100).toFixed(1)) : 0,
    };
  });

  return {
    hour: HOURS[hourIdx],
    trafficProfile,
    params,
    baselineKPIs,
    simulatedKPIs,
    stores,
    hourlySeries,
  };
}

function resolveRouteStop(id: string) {
  const entrance = PARK_ENTRANCES[id as ParkEntrance];
  if (entrance?.waypointId) return { ...entrance, position: null };
  const waypoint = STREET_WAYPOINTS.find((point) => point.id === id);
  if (waypoint) return { waypointId: waypoint.id, label: waypoint.label, position: null };
  const store = STORE_MAP[id];
  return store?.waypointId
    ? { waypointId: store.waypointId, label: store.shortName, position: store.entrancePos }
    : null;
}

function routeDistance(points: RouteResult['points']) {
  let totalMeters = 0;
  for (let i = 1; i < points.length; i++) {
    totalMeters += Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]);
  }
  const distanceMeters = Math.round(totalMeters);
  return { distanceMeters, walkMinutes: Number((distanceMeters / 68).toFixed(1)) };
}

/** Dijkstra on the schematic walking network between any two entrances or destinations. */
export function findParkRoute(fromId: string, toId: string): RouteResult | null {
  const from = resolveRouteStop(fromId);
  const to = resolveRouteStop(toId);
  if (!from || !to) return null;
  const wpMap = Object.fromEntries(STREET_WAYPOINTS.map((w) => [w.id, w]));
  const startWpId = from.waypointId;
  const endWpId = to.waypointId;
  if (!wpMap[startWpId] || !wpMap[endWpId]) return null;

  const adj: Record<string, { to: string; dist: number }[]> = {};
  for (const w of STREET_WAYPOINTS) adj[w.id] = [];

  for (const edge of STREET_EDGES) {
    const a = wpMap[edge.from];
    const b = wpMap[edge.to];
    if (!a || !b) continue;
    const d = Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]);
    adj[edge.from].push({ to: edge.to, dist: d });
    adj[edge.to].push({ to: edge.from, dist: d });
  }

  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const unvisited = new Set<string>(STREET_WAYPOINTS.map((w) => w.id));

  for (const id of unvisited) {
    dist[id] = Infinity;
    prev[id] = null;
  }
  dist[startWpId] = 0;

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      if (dist[id] < best) {
        best = dist[id];
        curr = id;
      }
    }
    if (!curr || best === Infinity) break;
    unvisited.delete(curr);
    if (curr === endWpId) break;

    for (const edge of adj[curr]) {
      if (!unvisited.has(edge.to)) continue;
      const alt = dist[curr] + edge.dist;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
        prev[edge.to] = curr;
      }
    }
  }

  if (!Number.isFinite(dist[endWpId])) return null;
  const pathIds: string[] = [];
  let trace: string | null = endWpId;
  while (trace) {
    pathIds.unshift(trace);
    trace = prev[trace];
  }

  const points: [number, number, number][] = [];
  if (from.position) {
    points.push([from.position[0], 0.45, from.position[2]]);
  }
  for (const id of pathIds) {
    const p = wpMap[id].pos;
    points.push([p[0], 0.45, p[2]]);
  }
  if (to.position) {
    points.push([to.position[0], 0.45, to.position[2]]);
  }

  const steps = pathIds.map((id, idx) => `${idx + 1}. 经 ${wpMap[id].label}`);
  if (to.position) steps.push(String(pathIds.length + 1) + '. 抵达 ' + to.label);

  return {
    fromId,
    toId,
    fromLabel: from.label,
    toLabel: to.label,
    points,
    ...routeDistance(points),
    steps,
  };
}

export function findParkTour(tour: ParkTour): RouteResult | null {
  const stops = [tour.start, ...tour.stops, tour.end];
  const points: RouteResult['points'] = [];
  for (let i = 1; i < stops.length; i++) {
    const leg = findParkRoute(stops[i - 1], stops[i]);
    if (!leg) return null;
    points.push(...(i === 1 ? leg.points : leg.points.slice(1)));
  }
  return {
    tour,
    fromId: tour.start,
    toId: tour.end,
    fromLabel: PARK_ENTRANCES[tour.start].label,
    toLabel: PARK_ENTRANCES[tour.end].label,
    points,
    ...routeDistance(points),
    steps: stops.map((stop) => resolveRouteStop(stop)?.label ?? stop),
  };
}
