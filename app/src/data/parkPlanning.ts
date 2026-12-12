import type { ParkEntrance } from './oilFactoryData';

// 郑州市政府园区介绍内同口径的常态与节假日量级。
export const CORE_PARK_DAILY_REFERENCE = { regular: 25_000, holiday: 50_000 } as const;
export type TrafficProfile = keyof typeof CORE_PARK_DAILY_REFERENCE;

export const TRAFFIC_PROFILE_LABELS: Record<TrafficProfile, string> = {
  regular: '常态',
  holiday: '节假日',
};

export interface ParkTour {
  id: string;
  name: string;
  period: string;
  start: ParkEntrance;
  end: ParkEntrance;
  stops: readonly string[];
}

export const PARK_TOURS: readonly ParkTour[] = [
  { id: 'heritage', name: '工业遗存', period: '白天', start: 'GATE', end: 'MIDEN_GATE', stops: ['S02', 'S06', 'S10', 'W_CHIMNEY', 'W_GATE_E', 'W_MIDEN_COURT'] },
  { id: 'craft', name: '咖啡手作', period: '午后', start: 'WEST_GATE', end: 'MIYOU_GATE', stops: ['S11', 'S07', 'S08', 'S09', 'W_GATE_N', 'W_MIYOU_COURT'] },
  { id: 'night', name: '市集夜游', period: '傍晚', start: 'WEST_GATE', end: 'GATE', stops: ['S05', 'S01', 'S03'] },
];

export const PARK_DISTRICTS = [
  { id: 'core', name: '郑州记忆·1952创意园', plan: '香皂博物馆与工业遗存、午后咖啡手作、傍晚音乐和餐饮市集' },
  { id: 'miyou', name: '蜜油创意园', plan: '位于核心园与密登堡以北，沿沙口路有园门' },
  { id: 'miden', name: '密登堡文化园', plan: '位于核心园以东、黄河路以北，白天安排瓷器展陈与文化休憩' },
] as const;
