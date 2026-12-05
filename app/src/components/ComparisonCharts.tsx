import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { SimulationSnapshot } from '../engine/simulation';

echarts.use([
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CanvasRenderer,
]);

interface ComparisonChartsProps {
  snapshot: SimulationSnapshot;
}

export const ComparisonCharts: React.FC<ComparisonChartsProps> = ({ snapshot }) => {
  const hourlyRef = useRef<HTMLDivElement>(null);
  const storeRef = useRef<HTMLDivElement>(null);
  const hourlyChartRef = useRef<echarts.ECharts | null>(null);
  const storeChartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (hourlyRef.current && !hourlyChartRef.current) {
      hourlyChartRef.current = echarts.init(hourlyRef.current);
    }
    if (storeRef.current && !storeChartRef.current) {
      storeChartRef.current = echarts.init(storeRef.current);
    }

    const handleResize = () => {
      hourlyChartRef.current?.resize();
      storeChartRef.current?.resize();
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      hourlyChartRef.current?.dispose();
      hourlyChartRef.current = null;
      storeChartRef.current?.dispose();
      storeChartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const hChart = hourlyChartRef.current;
    if (hChart) {
      const labels = snapshot.hourlySeries.map((h) => h.label);
      const baseRates = snapshot.hourlySeries.map((h) => h.baselineColdRate);
      const simRates = snapshot.hourlySeries.map((h) => h.simulatedColdRate);

      hChart.setOption({
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          textStyle: { color: '#f1f5f9', fontSize: 11 },
          valueFormatter: (v: number) => `${v}%`,
        },
        legend: {
          top: 0,
          right: 4,
          textStyle: { color: '#94a3b8', fontSize: 10 },
          itemWidth: 12,
          itemHeight: 8,
        },
        grid: { top: 26, left: 34, right: 10, bottom: 22 },
        xAxis: {
          type: 'category',
          data: labels,
          axisLine: { lineStyle: { color: 'rgba(148,163,184,0.25)' } },
          axisLabel: { color: '#94a3b8', fontSize: 10, interval: 2 },
        },
        yAxis: {
          type: 'value',
          name: '%',
          nameTextStyle: { color: '#64748b', fontSize: 10, padding: [0, 20, 0, 0] },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.1)' } },
          axisLabel: { color: '#94a3b8', fontSize: 10 },
        },
        series: [
          {
            name: '改造前(现状)',
            type: 'line',
            smooth: true,
            symbol: 'none',
            lineStyle: { width: 2, type: 'dashed', color: '#64748b' },
            itemStyle: { color: '#64748b' },
            data: baseRates,
          },
          {
            name: '改造后(推演)',
            type: 'line',
            smooth: true,
            symbol: 'circle',
            symbolSize: 5,
            lineStyle: { width: 2.5, color: '#10b981' },
            itemStyle: { color: '#34d399' },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: 'rgba(16, 185, 129, 0.36)' },
                { offset: 1, color: 'rgba(16, 185, 129, 0.02)' },
              ]),
            },
            data: simRates,
          },
        ],
      });
    }

    const sChart = storeChartRef.current;
    if (sChart) {
      const coldStores = snapshot.stores.filter((s) => s.store.zone === 'cold');
      const names = coldStores.map((s) => s.store.shortName.replace('馆', '').replace('工坊', ''));
      const baseRevs = coldStores.map((s) => Math.round(s.dailyBaselineRevenue / 100) / 10);
      const simRevs = coldStores.map((s) => Math.round(s.dailySimulatedRevenue / 100) / 10);

      sChart.setOption({
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          borderColor: 'rgba(251, 146, 60, 0.35)',
          textStyle: { color: '#f1f5f9', fontSize: 11 },
          valueFormatter: (v: number) => `¥${(v * 1000).toLocaleString()}`,
        },
        legend: {
          top: 0,
          right: 4,
          textStyle: { color: '#94a3b8', fontSize: 10 },
          itemWidth: 10,
          itemHeight: 8,
        },
        grid: { top: 26, left: 36, right: 10, bottom: 26 },
        xAxis: {
          type: 'category',
          data: names,
          axisLine: { lineStyle: { color: 'rgba(148,163,184,0.25)' } },
          axisLabel: { color: '#94a3b8', fontSize: 9, interval: 0, rotate: 16 },
        },
        yAxis: {
          type: 'value',
          name: '千元',
          nameTextStyle: { color: '#64748b', fontSize: 10 },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.1)' } },
          axisLabel: { color: '#94a3b8', fontSize: 10 },
        },
        series: [
          {
            name: '现状日营收',
            type: 'bar',
            barGap: '12%',
            barWidth: 8,
            itemStyle: { color: '#475569', borderRadius: [3, 3, 0, 0] },
            data: baseRevs,
          },
          {
            name: '推演日营收',
            type: 'bar',
            barWidth: 8,
            itemStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: '#38bdf8' },
                { offset: 1, color: '#10b981' },
              ]),
              borderRadius: [3, 3, 0, 0],
            },
            data: simRevs,
          },
        ],
      });
    }
  }, [snapshot]);

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-700/60 bg-slate-900/70 p-2.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-200">
            分时段冷区有效进店转化率（10:00–23:00）
          </span>
          <span className="text-[10px] text-emerald-400">夜间增益显著</span>
        </div>
        <div ref={hourlyRef} className="h-36 w-full" />
      </div>

      <div className="rounded-lg border border-slate-700/60 bg-slate-900/70 p-2.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-200">
            6家背街冷区主理人店铺日均预估营收对比
          </span>
          <span className="text-[10px] text-sky-400">模拟测算</span>
        </div>
        <div ref={storeRef} className="h-36 w-full" />
      </div>
    </div>
  );
};
