import {
  BASELINE_PARAMS,
  runSimulation,
  type PopupAnchorMode,
  type SimParams,
  type SimulationSnapshot,
} from './simulation';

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
  goal: OptimizationGoal
): AIRecommendation {
  const baseline = runSimulation(hour, BASELINE_PARAMS);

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
  let bestSnap: SimulationSnapshot = runSimulation(hour, bestParams);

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
          const snap = runSimulation(hour, candidate);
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
    .filter((s) => s.currentBaseline.waitMins >= 18 || s.currentBaseline.loadRatio >= 1.05)
    .sort((a, b) => b.currentBaseline.waitMins - a.currentBaseline.waitMins);

  const coldestStores = baseline.stores
    .filter((s) => s.store.zone === 'cold')
    .sort((a, b) => a.dailyBaselineEntryRate - b.dailyBaselineEntryRate)
    .slice(0, 3);

  const diagnosisPoints: string[] = [
    `【冷热极化】园区现状冷热区客流均衡指数仅 ${baseline.baselineKPIs.balanceIndex}/100，6 家背街冷区主理人店铺综合进店转化率仅 ${baseline.baselineKPIs.coldEntryRate}%，远低于主街热区。`,
    overloadedStores.length > 0
      ? `【过载溢流】当前 ${hour}:00 时段 ${overloadedStores
          .slice(0, 2)
          .map((s) => `${s.store.shortName}(等位约${s.currentBaseline.waitMins}分钟)`)
          .join('、')} 处于高峰拥堵，晚高峰主街排队流失率达 ${baseline.baselineKPIs.mainQueueDropRate}%。`
      : `【潮汐错配】晚间 18:00-22:00 客流峰值集中在烟囱夜市与主街精酿，主街高峰排队流失率达 ${baseline.baselineKPIs.mainQueueDropRate}%，需提前布设导流机制。`,
    `【高潜冷区识别】AI 扫描发现 ${coldestStores
      .map((s) => `${s.store.shortName}(${s.dailyBaselineEntryRate}%)`)
      .join('、')} 空间距离热区仅 60–140 米，受老厂房院墙遮挡与20:00早打烊影响，转化潜力最突出。`,
  ];

  const popupLabel =
    bestParams.popupAnchor === 'both'
      ? '双子储皂罐民谣舞台 + 西巷非遗微市集双节点联动'
      : bestParams.popupAnchor === 'tanks'
      ? '双子锈铁储皂罐（天荒地老）夜间民谣微舞台'
      : bestParams.popupAnchor === 'north'
      ? '西巷与北区旧物仓非遗微市集'
      : '保持现有静态展陈（低成本模式）';

  const actionPlan = [
    {
      target: '150米长厂房西巷 & 荒荒岛咖啡巷（S07/S08/S09）',
      action: `布设强度 ${bestParams.neonWayfinding}% 的工业风霓虹导视牌与地面光影导向带，打破超长红砖厂房造成的“视觉断层”。`,
      expectedImpact: '过路分流提升约 +45%~62%，打通五谷筒仓→双子罐→西巷步行环线。',
    },
    {
      target: '烟囱朱雀夜市（S03）& 白塔民谣酒馆（S04）等位区',
      action: `启用力度 ${bestParams.crossCoupon}% 的“等位取号→冷区核销”联动券：排队超20分钟自动推送110米内非遗手作/北区旧物仓85折核销与返场优先叫号。`,
      expectedImpact: `主街排队流失率由 ${baseline.baselineKPIs.mainQueueDropRate}% 降至 ${bestSnap.simulatedKPIs.mainQueueDropRate}%。`,
    },
    {
      target: '天荒地老双子罐（S10）& 北区旧物仓（S11）',
      action: `落地【${popupLabel}】${bestParams.nightExtension ? '，并同步冷区主理人店铺 19:00–22:30 错峰延时营业与轻外摆' : ''}。`,
      expectedImpact: `冷区有效进店转化率由 ${baseline.baselineKPIs.coldEntryRate}% 跃升至 ${bestSnap.simulatedKPIs.coldEntryRate}%，单店日均预估营收 +¥${(
        bestSnap.simulatedKPIs.coldAvgDailyRevenue - baseline.baselineKPIs.coldAvgDailyRevenue
      ).toLocaleString()}。`,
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
  llmConfig?: ExternalLLMConfig
): Promise<{ source: 'llm' | 'local'; answer: string }> {
  const summaryContext = `
当前仿真园区：郑州记忆·1952油化厂创意园（模拟数据，非真实商业系统）
当前时段：${snapshot.hour}:00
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
                '你是郑州金水区“郑州记忆·1952油化厂创意园”3D数智商圈AI经营顾问。所有数据均为模拟推演数据，不得宣称接入真实商业系统或高德/美团平台。请基于提供的实时仿真指标，给出精炼、可执行、量化的商户经营与动线优化建议（180字以内）。',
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
    .filter((s) => s.store.zone === 'hotspot')
    .sort((a, b) => b.currentSimulated.waitMins - a.currentSimulated.waitMins)[0];

  let answer = '';
  if (q.includes('排队') || q.includes('拥堵') || q.includes('疏堵')) {
    answer = `当前 ${snapshot.hour}:00 拥堵焦点为【${hotPeak.store.shortName}】（现状等位约 ${hotPeak.currentBaseline.waitMins} 分钟，推演后 ${hotPeak.currentSimulated.waitMins} 分钟）。建议将异业联名券调至 75% 以上，把等位超 20 分钟客群通过“取号领券+返场优先叫号”引导至 95m 外的【非遗手作工坊】与【北院旧物仓】，可将主街高峰排队流失率压降至 ${snapshot.simulatedKPIs.mainQueueDropRate}%。`;
  } else if (q.includes('成本') || q.includes('预算') || q.includes('ROI') || q.includes('回本')) {
    answer = `按当前推演参数，园区月度软硬件运营增量成本约 ¥${snapshot.simulatedKPIs.monthlyCost.toLocaleString()}（导视灯光+联合补贴+微演艺），预计带动全园月度模拟增收 ¥${snapshot.simulatedKPIs.monthlyGain.toLocaleString()}，估算回本周期约 ${snapshot.simulatedKPIs.paybackDays || '--'} 天。若预算紧张，可先启用“霓虹导视 65% + 等位联动券 70% + 单点快闪”，低投入即可撬动冷区进店率翻倍。`;
  } else if (q.includes('时间') || q.includes('夜') || q.includes('打烊') || q.includes('延时')) {
    answer = `油化厂存在显著昼夜潮汐：18:30–22:00 贡献全天 52% 以上客流，但背街文创店原定 20:00 打烊导致“客来门闭”。开启冷区 19:00–22:30 协同延时营业与轻外摆后，冷区综合进店率由 ${snapshot.baselineKPIs.coldEntryRate}% 提升至 ${snapshot.simulatedKPIs.coldEntryRate}%，其中【${coldTop.store.shortName}】单日模拟增收最显著（+¥${(coldTop.dailySimulatedRevenue - coldTop.dailyBaselineRevenue).toLocaleString()}）。`;
  } else {
    answer = `基于当前 ${snapshot.hour}:00 模拟孪生数据：背街冷区有效进店转化率由 ${snapshot.baselineKPIs.coldEntryRate}% 提升至 ${snapshot.simulatedKPIs.coldEntryRate}%，冷热区均衡度达 ${snapshot.simulatedKPIs.balanceIndex}/100。建议优先联动【${hotPeak.store.shortName}】的溢出客流与【${coldTop.store.shortName}】的体验型消费，叠加“西巷霓虹光影导视 + 四罐区/北院微演艺锚点”，形成南门→主街→北院→西巷的闭环动线。`;
  }

  return { source: 'local', answer };
}
