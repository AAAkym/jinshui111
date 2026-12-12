import {
  BASELINE_PARAMS,
  findParkTour,
  runSimulation,
  type PopupAnchorMode,
  type SimParams,
  type SimulationSnapshot,
} from './simulation';
import { PARK_DISTRICTS, PARK_TOURS, TRAFFIC_PROFILE_LABELS, type TrafficProfile } from '../data/parkPlanning';

export type OptimizationGoal = 'balance_roi' | 'cold_growth' | 'decongestion';

export interface AIRecommendation {
  goal: OptimizationGoal;
  goalTitle: string;
  recommendedParams: SimParams;
  diagnosisPoints: string[];
  actionPlan: {
    target: string;
    action: string;
    expectedImpact: string;
  }[];
  replacedHumanJudgment: string;
  kpiPreview: {
    coldEntryRateBefore: number;
    coldEntryRateAfter: number;
    balanceBefore: number;
    balanceAfter: number;
    queueDropBefore: number;
    queueDropAfter: number;
    paybackDays: number;
    monthlyGain: number;
    monthlyCost: number;
  };
}

export interface ExternalLLMConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

const GOAL_LABELS: Record<OptimizationGoal, string> = {
  balance_roi: '综合 ROI 与冷热均衡最优（推荐）',
  cold_growth: '背街冷区转化率最大化',
  decongestion: '主街高峰疏堵与等位体验优先',
};

/**
 * Deterministic multi-objective optimizer over the simulation parameter space.
 * Runs 100% offline in milliseconds so judges can always reproduce AI recommendations.
 */
export function generateAIRecommendation(
  hour: number,
  goal: OptimizationGoal,
  trafficProfile: TrafficProfile = 'regular',
): AIRecommendation {
  const baseline = runSimulation(hour, BASELINE_PARAMS, trafficProfile);

  const neonOptions = [35, 55, 70, 75, 85, 95];
  const couponOptions = [30, 50, 65, 70, 85, 95];
  const popupOptions: PopupAnchorMode[] = ['none', 'tanks', 'north', 'both'];
  const delayOptions = [false, true];

  let bestParams: SimParams = {
    neonWayfinding: 75,
    crossCoupon: 70,
    popupAnchor: 'both',
    nightExtension: true,
  };
  let bestScore = -Infinity;
  let bestSnap: SimulationSnapshot = runSimulation(hour, bestParams, trafficProfile);

  for (const neonWayfinding of neonOptions) {
    for (const crossCoupon of couponOptions) {
      for (const popupAnchor of popupOptions) {
        for (const nightExtension of delayOptions) {
          const candidate: SimParams = {
            neonWayfinding,
            crossCoupon,
            popupAnchor,
            nightExtension,
          };
          const snap = runSimulation(hour, candidate, trafficProfile);
          const k = snap.simulatedKPIs;
          const b = snap.baselineKPIs;

          const coldLift = k.coldEntryRate - b.coldEntryRate;
          const balanceLift = k.balanceIndex - b.balanceIndex;
          const dropReduction = b.mainQueueDropRate - k.mainQueueDropRate;
          const netMarginMonthly = k.monthlyGain * 0.15 - k.monthlyCost;

          let score = 0;
          if (goal === 'balance_roi') {
            score =
              coldLift * 1.45 +
              balanceLift * 0.35 +
              dropReduction * 0.55 +
              netMarginMonthly / 2200 -
              k.paybackDays * 0.35;
          } else if (goal === 'cold_growth') {
            score = coldLift * 6.0 + k.coldAvgDailyRevenue / 260 + balanceLift * 0.5;
          } else {
            score =
              dropReduction * 5.2 +
              balanceLift * 0.45 -
              k.monthlyCost / 3200 -
              Math.max(0, k.overloadedCountNow - b.overloadedCountNow) * 8 -
              (neonWayfinding > 70 ? 2.8 : 0);
          }

          if (score > bestScore) {
            bestScore = score;
            bestParams = candidate;
            bestSnap = snap;
          }
        }
      }
    }
  }

  // Automatic spatial diagnosis from current baseline snapshot
  const overloadedStores = baseline.stores
    .filter((s) => !s.store.isLandmark && s.store.zone === 'hotspot' && (s.currentBaseline.waitMins >= 18 || s.currentBaseline.loadRatio >= 1.05))
    .sort((a, b) => b.currentBaseline.waitMins - a.currentBaseline.waitMins);

  const coldestStores = baseline.stores
    .filter((s) => s.store.zone === 'cold')
    .sort((a, b) => a.dailyBaselineEntryRate - b.dailyBaselineEntryRate)
    .slice(0, 3);

  const diagnosisPoints: string[] = [
    `【客流分布】${TRAFFIC_PROFILE_LABELS[trafficProfile]}基准的冷热均衡指数为 ${baseline.baselineKPIs.balanceIndex}/100，低到访业态样本的综合进店转化率为 ${baseline.baselineKPIs.coldEntryRate}%。`,
    overloadedStores.length > 0
      ? `【过载溢流】当前 ${hour}:00 时段 ${overloadedStores
          .slice(0, 2)
          .map((s) => `${s.store.shortName}(等位约${s.currentBaseline.waitMins}分钟)`)
          .join('、')} 处于高峰拥堵，晚高峰主街排队流失率达 ${baseline.baselineKPIs.mainQueueDropRate}%。`
      : `【晚间客流】模型将 18:00–22:00 作为餐饮和音乐市集的重点观察窗口，样本峰段排队流失率为 ${baseline.baselineKPIs.mainQueueDropRate}%。`,
    `【高潜冷区识别】AI 扫描发现 ${coldestStores
      .map((s) => `${s.store.shortName}(${s.dailyBaselineEntryRate}%)`)
      .join('、')}。厂房遮挡和营业时间错配可作为现场核查假设。`,
  ];
  if (trafficProfile === 'holiday' || bestSnap.simulatedKPIs.overloadedCountNow > baseline.baselineKPIs.overloadedCountNow) {
    const before = baseline.baselineKPIs.overloadedCountNow;
    const after = bestSnap.simulatedKPIs.overloadedCountNow;
    diagnosisPoints.push(
      `【承接压力】${hour}:00 模型过载样本 ${before} → ${after}。建议错开导览、市集散场和体验场次，按实际排队和承接余量决定发券范围。`,
    );
  }

  const popupLabel =
    bestParams.popupAnchor === 'both'
      ? '储皂罐外侧讲解与非遗微市集'
      : bestParams.popupAnchor === 'tanks'
      ? '储皂罐外侧工业故事讲解'
      : bestParams.popupAnchor === 'north'
      ? '厂房非遗微市集'
      : '保持现有静态展陈（低成本模式）';

  const actionPlan = [
    {
      target: '主要出入口、咖啡街与厂房文创交口',
      action: `按 ${bestParams.neonWayfinding}% 强度推演分岔导视。优先用可移动路牌分别指向工业展陈、咖啡手作和夜间市集。`,
      expectedImpact: `整套方案的模型冷热均衡指数为 ${baseline.baselineKPIs.balanceIndex} → ${bestSnap.simulatedKPIs.balanceIndex}。`,
    },
    {
      target: '朱雀市集与追风公路市集',
      action: `按 ${bestParams.crossCoupon}% 强度推演市集等位联动。仅在非遗手作或复古市集有可接待场次，且等待能覆盖往返、体验和缓冲时安排分流。`,
      expectedImpact: `主街排队流失率由 ${baseline.baselineKPIs.mainQueueDropRate}% 降至 ${bestSnap.simulatedKPIs.mainQueueDropRate}%。`,
    },
    {
      target: '储皂罐外侧空地与厂房活动点',
      action: `试点【${popupLabel}】${bestParams.nightExtension ? "，并对有场次和接待人手的点位试行延时，最晚至 22:30" : ""}。`,
      expectedImpact: `整套方案的背街样本进店率为 ${baseline.baselineKPIs.coldEntryRate}% → ${bestSnap.simulatedKPIs.coldEntryRate}%。`,
    },
  ];

  return {
    goal,
    goalTitle: GOAL_LABELS[goal],
    recommendedParams: bestParams,
    diagnosisPoints,
    actionPlan,
    replacedHumanJudgment:
      '替代园区运营方“靠人工巡园凭经验判断冷热、盲目撒补贴券、无法预估改造ROI”的拍脑袋决策；通过多目标参数寻优，自动平衡导视投入、联动券力度与冷区延时排班。',
    kpiPreview: {
      coldEntryRateBefore: baseline.baselineKPIs.coldEntryRate,
      coldEntryRateAfter: bestSnap.simulatedKPIs.coldEntryRate,
      balanceBefore: baseline.baselineKPIs.balanceIndex,
      balanceAfter: bestSnap.simulatedKPIs.balanceIndex,
      queueDropBefore: baseline.baselineKPIs.mainQueueDropRate,
      queueDropAfter: bestSnap.simulatedKPIs.mainQueueDropRate,
      paybackDays: bestSnap.simulatedKPIs.paybackDays,
      monthlyGain: bestSnap.simulatedKPIs.monthlyGain,
      monthlyCost: bestSnap.simulatedKPIs.monthlyCost,
    },
  };
}

/**
 * Optional live OpenAI-compatible LLM Q&A call (gracefully falls back to offline local diagnosis).
 */
export async function queryAIAdvisor(
  question: string,
  snapshot: SimulationSnapshot,
  llmConfig?: ExternalLLMConfig,
  signal?: AbortSignal
): Promise<{ source: 'llm' | 'local'; answer: string }> {
  const summaryContext = `
当前仿真园区：郑州记忆·1952油化厂创意园（模拟数据，非真实商业系统）
当前时段：${snapshot.hour}:00 · ${TRAFFIC_PROFILE_LABELS[snapshot.trafficProfile]}客流情景
公开业态与游览范围：${PARK_DISTRICTS.map(({ name, plan }) => [name, plan].join("，")).join("。")}。
改造前冷区有效进店转化率：${snapshot.baselineKPIs.coldEntryRate}%，改造后：${snapshot.simulatedKPIs.coldEntryRate}%
冷热均衡指数：${snapshot.baselineKPIs.balanceIndex} -> ${snapshot.simulatedKPIs.balanceIndex}
主街高峰排队流失率：${snapshot.baselineKPIs.mainQueueDropRate}% -> ${snapshot.simulatedKPIs.mainQueueDropRate}%
冷区单店日均预估营收：¥${snapshot.baselineKPIs.coldAvgDailyRevenue} -> ¥${snapshot.simulatedKPIs.coldAvgDailyRevenue}
当前推演参数：霓虹导视${snapshot.params.neonWayfinding}%、异业联名券${snapshot.params.crossCoupon}%、快闪锚点=${snapshot.params.popupAnchor}、夜间延时=${snapshot.params.nightExtension ? '开启' : '关闭'}
`.trim();

  if (llmConfig && llmConfig.apiKey.trim() && llmConfig.endpoint.trim()) {
    try {
      const resp = await fetch(llmConfig.endpoint.trim(), {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llmConfig.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: llmConfig.model.trim() || 'gpt-4o-mini',
          temperature: 0.4,
          messages: [
            {
              role: 'system',
              content:
                '你是郑州金水区“郑州记忆·1952油化厂创意园”3D数智商圈AI经营顾问。业态和片区来自公开资料，客流指标、等位、营收和模型步行距离是模拟推演。请依据提供的范围回答，勿编造实际经营数据、当前营业时间或具体跨园路径。建议控制在180字以内。',
            },
            {
              role: 'user',
              content: `${summaryContext}\n\n运营方提问：${question}`,
            },
          ],
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text === 'string' && text.trim()) {
          return { source: 'llm', answer: text.trim() };
        }
      }
    } catch {
      // Fallback seamlessly to local deterministic advisor
    }
  }

  // Local deterministic intelligent response grounded in current live simulation numbers
  const q = question.trim();
  const coldTop = [...snapshot.stores]
    .filter((s) => s.store.zone === 'cold')
    .sort(
      (a, b) =>
        b.dailySimulatedRevenue -
        b.dailyBaselineRevenue -
        (a.dailySimulatedRevenue - a.dailyBaselineRevenue)
    )[0];

  const hotPeak = [...snapshot.stores]
    .filter((s) => s.store.zone === 'hotspot' && !s.store.isLandmark)
    .sort((a, b) => b.currentSimulated.waitMins - a.currentSimulated.waitMins)[0];

  let answer = '';
  if (q.includes('排队') || q.includes('拥堵') || q.includes('疏堵')) {
    answer = `当前 ${snapshot.hour}:00，模型中【${hotPeak.store.shortName}】的基准等位为 ${hotPeak.currentBaseline.waitMins} 分钟，当前推演为 ${hotPeak.currentSimulated.waitMins} 分钟。建议为等待窗口足够的顾客试行取号、领券和返场导航，按对应门店的路网往返时间估算可用窗口。当前方案的主街高峰排队流失率为 ${snapshot.simulatedKPIs.mainQueueDropRate}%（模拟）。`;
  } else if (/三园|亲子|研学|怎么逛|规划|路线|动线/.test(q)) {
    const tours = PARK_TOURS.flatMap((tour) => {
      const route = findParkTour(tour);
      return route ? [`${tour.period}${tour.name} ${route.steps.join(" → ")}`] : [];
    });
    answer = `${tours.join("。")}。跨园可在白天搭配蜜油亲子潮玩与密登堡瓷器展陈，按现场指引接续。`;
  } else if (/成本|预算|roi|回本/i.test(q)) {
    const kpis = snapshot.simulatedKPIs;
    answer = `按当前情景折算，样本方案月投入约 ¥${kpis.monthlyCost.toLocaleString()}，样本模拟增收约 ¥${kpis.monthlyGain.toLocaleString()}。回本估算 ${kpis.paybackDays ? kpis.paybackDays + " 天" : "暂无"}。可先在入口分岔和单个活动节点小范围试点，记录人员工时与实际新增消费。`;
  } else if (q.includes('时间') || q.includes('夜') || q.includes('打烊') || q.includes('延时')) {
    answer = `模型将部分延时敏感点位的基准营业结束时段设为 20:00 或 21:00，可试算延时后的变化。当前参数下冷区综合进店率为 ${snapshot.baselineKPIs.coldEntryRate}% → ${snapshot.simulatedKPIs.coldEntryRate}%，【${coldTop.store.shortName}】的单日模拟营收变化为 ¥${(coldTop.dailySimulatedRevenue - coldTop.dailyBaselineRevenue).toLocaleString()}。用现场分时计数和排班成本核查这个假设。`;
  } else {
    answer = `${snapshot.hour}:00 ${TRAFFIC_PROFILE_LABELS[snapshot.trafficProfile]}情景中，背街样本有效进店率为 ${snapshot.baselineKPIs.coldEntryRate}% → ${snapshot.simulatedKPIs.coldEntryRate}%。可先以咖啡街连接厂房文创和手作点位，再为有活动场次和充足返场时间的市集等待者安排短程分流。`;
  }

  return { source: 'local', answer };
}
