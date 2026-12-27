import type { PosePresetId } from './pose-editor';

export type VoyageId = 'beacon-bay' | 'aurora-peak' | 'cloud-teahouse' | 'windflower-isles';
export type MapId = 'park' | 'sakura-shrine' | 'cyber-rooftop' | 'forest-campsite' | 'hero-sanctuary' | VoyageId;

interface Destination {
  id: MapId;
  label: string;
  short: string;
  description: string;
  spot: [number, number];
  stamp: string;
  color: string;
  event: string;
  pose: PosePresetId;
}

// Landing coordinates are also the centres of the scenic photo compositions.
export const MAP_LIST: readonly Destination[] = [
  { id: 'park', label: '运动实验公园', short: '运动公园', description: '环形步道、林荫长椅与十个运动体验区', spot: [2.1, -1.6], stamp: '晨跑足迹', color: '#31815f', event: '彩蝶起舞', pose: 'wave' },
  { id: 'beacon-bay', label: '海风灯塔港', short: '灯塔港', description: '沿木栈桥听潮，等候白帆经过红顶灯塔', spot: [-1.34, -3.28], stamp: '海风来信', color: '#176f9f', event: '帆船巡游', pose: 'salute' },
  { id: 'aurora-peak', label: '极光观星台', short: '观星台', description: '雪松与暖灯之间，等一道流星划过极光', spot: [1.6, -3.1], stamp: '星光坐标', color: '#5256ab', event: '流星雨', pose: 'head-tilt' },
  { id: 'cloud-teahouse', label: '云涧茶庭', short: '云涧茶庭', description: '循水声走进银杏林，隔着云雾看茶楼飞檐', spot: [-1.6, -3.3], stamp: '山间茶笺', color: '#a94434', event: '放飞祈愿灯', pose: 'shy' },
  { id: 'windflower-isles', label: '风车花屿', short: '风车花屿', description: '踏上云海中的花径，迎着落日看气球启航', spot: [1.12, -2.55], stamp: '乘风花语', color: '#ad5a25', event: '热气球起飞', pose: 'cheer' },
  { id: 'sakura-shrine', label: '樱花神社庭院', short: '樱花神社', description: '朱红鸟居、樱花飘落、石灯笼参道与锦鲤池', spot: [1.1, -3.7], stamp: '樱吹雪', color: '#b34477', event: '花吹雪', pose: 'peace-idol' },
  { id: 'cyber-rooftop', label: '赛博霓虹天台', short: '霓虹天台', description: '雨夜金属天台、霓虹招牌、天桥与深夜拉面摊', spot: [-2.2, -3.6], stamp: '霓虹雨夜', color: '#6042b2', event: '霓虹列车', pose: 'arms-crossed' },
  { id: 'forest-campsite', label: '温馨森林露营地', short: '森林营地', description: '跃动篝火、圆木围坐、双帐篷与观星木台', spot: [3.5, -1.5], stamp: '松林营火', color: '#9b5526', event: '萤火聚会', pose: 'hips' },
  { id: 'hero-sanctuary', label: '勇者遗迹广场', short: '勇者遗迹', description: '古石符文阵、浮空水晶石碑、圣坛与宝箱', spot: [-1.25, -4.2], stamp: '古代星印', color: '#256493', event: '星环共鸣', pose: 'hero-ready' },
];

export const destination = (id: MapId) => MAP_LIST.find(map => map.id === id)!;

export function landing(id: MapId) {
  const camp = id === 'forest-campsite';
  return {
    x: camp ? .78 : id === 'hero-sanctuary' ? -.51 : 0,
    z: camp ? 1.53 : 1.2,
    // The portrait camera for four rows needs room behind the party.
    // Stay inside the torii's crossbeam and in front of the camp benches.
    groupZ: camp ? 5.05 : id === 'sakura-shrine' ? -2.2 : 1.2,
    cameraX: camp ? -.16 : id === 'hero-sanctuary' ? -.22 : 0,
  };
}
