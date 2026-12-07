import * as THREE from 'three';
import type { CharacterController } from './character-controller';
import type { LocomotionStyle } from './locomotion';
import type { BenchSpot } from './nature-scene';
import type { PosePresetId } from './pose-editor';

export type MiniGameId =
  | 'none'
  | 'red-light'
  | 'wacky-race'
  | 'star-hunt'
  | 'musical-chairs'
  | 'hot-potato'
  | 'mini-soccer'
  | 'hide-seek'
  | 'eagle-chicks'
  | 'meteor-dodge'
  | 'dance-floor'
  | 'laser-derby'
  | 'guard-stealth'
  | 'slime-bop'
  | 'simon-says';

export interface MiniGameSpec {
  id: Exclude<MiniGameId, 'none'>;
  label: string;
  description: string;
}

export const MINI_GAMES: readonly MiniGameSpec[] = [
  { id: 'red-light', label: '01 · 一二三木头人', description: '绿灯悄悄靠近镜头，红灯瞬间全员定格！' },
  { id: 'wacky-race', label: '02 · 离谱运动会', description: '不同步态全员起跑绕圈竞速，看谁最先冲线！' },
  { id: 'star-hunt', label: '03 · 公园集星探索', description: '收集散落在地图各处的 8 颗旋转金星。' },
  { id: 'musical-chairs', label: '04 · 抢椅子大作战', description: '绕广场转圈，哨声一响全员冲刺抢占长椅！' },
  { id: 'hot-potato', label: '05 · 烫手山芋传球', description: '带发光火焰环的角色追人传球，倒计时归零爆炸！' },
  { id: 'mini-soccer', label: '06 · 草地足球射门赛', description: '广场两侧架起发光球门，全员抢球射门计分！' },
  { id: 'hide-seek', label: '07 · 捉迷藏大作战', description: '角色四散蹲下躲藏，移动镜头靠近就能把大家找出来！' },
  { id: 'eagle-chicks', label: '08 · 老鹰捉小鸡长龙', description: '所有角色排成小鸡长龙紧跟领头人狂奔甩尾！' },
  { id: 'meteor-dodge', label: '09 · 躲避流星雨', description: '地面亮起红圈预警，角色自动闪避天降流星撑过 20 秒！' },
  { id: 'dance-floor', label: '10 · 荧光舞池色块赛', description: '广场亮起四色舞池，快跑进高亮色块里得分！' },
  { id: 'laser-derby', label: '11 · 逗猫激光竞速', description: '自动乱窜的红点激光满场飞，看谁 25 秒内扑中最多！' },
  { id: 'guard-stealth', label: '12 · 巡逻哨兵潜行', description: '避开哨兵的视线扇区，潜行摸到后方发光终点！' },
  { id: 'slime-bop', label: '13 · 勇者打史莱姆', description: '弹跳史莱姆入侵广场！全员冲上去把史莱姆拍成星光！' },
  { id: 'simon-says', label: '14 · 步态模仿大师', description: '每 4 秒随机发号施令，全员立刻切换搞笑步态和姿势！' },
];

export interface MiniGameContext {
  characters: CharacterController[];
  activeCharacter: CharacterController;
  camera: THREE.Camera;
  benches: readonly BenchSpot[];
  getBallPositions: () => THREE.Vector3[];
  resetBalls: () => void;
  applyPose: (charId: string, pose: PosePresetId) => void;
}

export interface MiniGameCallbacks {
  onStatus: (text: string) => void;
  onBubble: (characterId: string, text: string, duration?: number) => void;
  onStarCollect: (pos: THREE.Vector3) => void;
  onWhistle: () => void;
  onCelebrate: (pos: THREE.Vector3) => void;
}

const STAR_LOCATIONS: readonly THREE.Vector3[] = [
  new THREE.Vector3(0, 0.9, 0),
  new THREE.Vector3(4.5, 0.9, -4.5),
  new THREE.Vector3(-4.5, 0.9, -4.5),
  new THREE.Vector3(5.2, 0.9, 4.2),
  new THREE.Vector3(-5.2, 0.9, 4.2),
  new THREE.Vector3(0, 0.9, -7.5),
  new THREE.Vector3(0, 0.9, 7.5),
  new THREE.Vector3(-8.5, 0.9, 0),
];

const WACKY_GAITS: readonly LocomotionStyle[] = ['sprint', 'skate', 'skip', 'hop', 'swagger', 'crawl', 'catwalk', 'hero-stride'];
const SIMON_COMMANDS: ReadonlyArray<{ label: string; gait: LocomotionStyle; pose: PosePresetId }> = [
  { label: '全员雀跃蹦跳！', gait: 'skip', pose: 'none' },
  { label: '全员勇者大步！', gait: 'hero-stride', pose: 'hero-ready' },
  { label: '全员优雅走猫步！', gait: 'catwalk', pose: 'hips' },
  { label: '全员迷糊梦游步！', gait: 'drowsy', pose: 'shy' },
  { label: '全员举手应援舞！', gait: 'dance', pose: 'cheer' },
  { label: '全员整活摇摆步！', gait: 'swagger', pose: 'arms-crossed' },
  { label: '全员轻盈小碎步！', gait: 'float-gliding', pose: 'head-tilt' },
  { label: '全员高抬腿正步！', gait: 'march', pose: 'salute' },
];

interface RaceEntry {
  character: CharacterController;
  waypoints: THREE.Vector3[];
  finished: boolean;
  finishTime: number;
}

interface SlimeEntity {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  phase: number;
  alive: boolean;
}

interface MeteorEntity {
  ring: THREE.Mesh;
  rock: THREE.Mesh;
  x: number;
  z: number;
  timer: number;
  hit: boolean;
}

const scratchToChar = new THREE.Vector3();

export class MiniGameManager {
  active: MiniGameId = 'none';
  statusText = '未开启小游戏';
  private readonly propsGroup = new THREE.Group();

  // Shared game timers & scores
  private elapsed = 0;
  private timer = 0;
  private score = 0;
  private scoreMap = new Map<string, number>();

  // Per-game state
  private stars: Array<{ mesh: THREE.Mesh; collected: boolean; baseY: number }> = [];
  private rlPhase: 'green' | 'red' = 'green';
  private rlStartPositions = new Map<string, THREE.Vector3>();
  private rlCaughtCooldown = new Map<string, number>();
  private raceCountdown = 0;
  private raceRunning = false;
  private raceEntries: RaceEntry[] = [];
  private raceFinishedCount = 0;

  private mcPhase: 'orbit' | 'grab' = 'orbit';
  private potatoHolderId: string | null = null;
  private potatoAura: THREE.Mesh | null = null;
  private potatoPassCd = 0;

  private soccerGoals = { left: 0, right: 0 };
  private foundIds = new Set<string>();

  private meteors: MeteorEntity[] = [];
  private meteorSpawnTimer = 0;

  private dancePads: Array<{ mesh: THREE.Mesh; pos: THREE.Vector3; colorName: string }> = [];
  private activePadIdx = 0;

  private derbyDot: THREE.Mesh | null = null;
  private derbyTarget = new THREE.Vector3();

  private guardCone: THREE.Mesh | null = null;
  private guardGoal: THREE.Mesh | null = null;
  private guardAngle = 0;

  private slimes: SlimeEntity[] = [];
  private simonIndex = 0;

  constructor(scene: THREE.Scene) {
    this.propsGroup.name = 'MiniGame Visuals';
    scene.add(this.propsGroup);
  }

  private clearProps(): void {
    this.propsGroup.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material?.dispose();
      }
    });
    this.propsGroup.clear();
    this.stars = [];
    this.potatoAura = null;
    this.meteors = [];
    this.dancePads = [];
    this.derbyDot = null;
    this.guardCone = null;
    this.guardGoal = null;
    this.slimes = [];
  }

  stop(characters: CharacterController[], applyPose?: (charId: string, pose: PosePresetId) => void): void {
    this.active = 'none';
    this.statusText = '未开启小游戏';
    this.clearProps();
    this.raceEntries = [];
    this.raceRunning = false;
    this.scoreMap.clear();
    this.foundIds.clear();
    for (const c of characters) {
      c.frozen = false;
      c.externalGoal = null;
      c.externalActivity = null;
      if (c.sitting) c.standUp();
      applyPose?.(c.id, 'none');
    }
  }

  start(id: Exclude<MiniGameId, 'none'>, ctx: MiniGameContext, cb: MiniGameCallbacks): boolean {
    const loaded = ctx.characters.filter(c => c.loaded);
    if (!loaded.length) return false;
    this.stop(ctx.characters, ctx.applyPose);
    this.active = id;
    this.elapsed = 0;
    this.timer = 0;
    this.score = 0;
    this.scoreMap.clear();

    if (id === 'red-light') return this.initRedLight(loaded, ctx.camera, cb);
    if (id === 'wacky-race') return this.initWackyRace(loaded, cb);
    if (id === 'star-hunt') return this.initStarHunt(cb);
    if (id === 'musical-chairs') return this.initMusicalChairs(loaded, ctx.benches, cb);
    if (id === 'hot-potato') return this.initHotPotato(loaded, cb);
    if (id === 'mini-soccer') return this.initMiniSoccer(loaded, ctx, cb);
    if (id === 'hide-seek') return this.initHideSeek(loaded, cb);
    if (id === 'eagle-chicks') return this.initEagleChicks(loaded, ctx.activeCharacter, cb);
    if (id === 'meteor-dodge') return this.initMeteorDodge(loaded, cb);
    if (id === 'dance-floor') return this.initDanceFloor(loaded, cb);
    if (id === 'laser-derby') return this.initLaserDerby(loaded, cb);
    if (id === 'guard-stealth') return this.initGuardStealth(loaded, cb);
    if (id === 'slime-bop') return this.initSlimeBop(loaded, cb);
    if (id === 'simon-says') return this.initSimonSays(loaded, ctx.applyPose, cb);
    return false;
  }

  private initRedLight(loaded: CharacterController[], camera: THREE.Camera, cb: MiniGameCallbacks): boolean {
    this.rlPhase = 'green';
    this.timer = 3.0;
    this.rlStartPositions.clear();
    this.rlCaughtCooldown.clear();
    const camPos = camera.getWorldPosition(new THREE.Vector3());
    const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0);
    if (fwd.lengthSq() < 0.01) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    loaded.forEach((c, idx) => {
      const offset = (idx - (loaded.length - 1) / 2) * 1.4;
      const start = new THREE.Vector3(
        THREE.MathUtils.clamp(camPos.x + fwd.x * 8.0 + right.x * offset, -14, 14),
        0,
        THREE.MathUtils.clamp(camPos.z + fwd.z * 8.0 + right.z * offset, -14, 14),
      );
      c.place(start);
      c.setMode('manual', null);
      c.setLocomotion(idx % 2 === 0 ? 'sneak' : 'run');
      this.rlStartPositions.set(c.id, start.clone());
      cb.onBubble(c.id, '趁你没注意偷偷溜过来~', 2.2);
    });
    this.statusText = '🟢 绿灯！角色正在悄悄靠近镜头…';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initWackyRace(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    this.raceCountdown = 3.0;
    this.raceRunning = false;
    this.raceFinishedCount = 0;
    this.raceEntries = [];
    loaded.forEach((c, idx) => {
      const r = 4.0 + (idx % 4) * 0.65;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 24; s += 1) {
        const a = (s / 24) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      }
      const gait = WACKY_GAITS[idx % WACKY_GAITS.length];
      c.place(pts[0]);
      c.setLocomotion(gait);
      c.frozen = true;
      this.raceEntries.push({ character: c, waypoints: pts, finished: false, finishTime: 0 });
      cb.onBubble(c.id, `本场步态：${gait}！冲！`, 2.4);
    });
    this.statusText = '🏁 离谱运动会：3 秒后发令起跑…';
    cb.onStatus(this.statusText);
    return true;
  }

  private initStarHunt(cb: MiniGameCallbacks): boolean {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffe46b, emissive: 0xffb72b, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.4 });
    const geo = new THREE.OctahedronGeometry(0.28, 0);
    for (const loc of STAR_LOCATIONS) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(loc);
      this.propsGroup.add(mesh);
      this.stars.push({ mesh, collected: false, baseY: loc.y });
    }
    this.statusText = `⭐ 公园集星：0 / ${this.stars.length}`;
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initMusicalChairs(loaded: CharacterController[], benches: readonly BenchSpot[], cb: MiniGameCallbacks): boolean {
    if (!benches.length) {
      this.statusText = '当前地图没有长椅，请先切到带长椅的地图';
      cb.onStatus(this.statusText);
      return false;
    }
    this.mcPhase = 'orbit';
    this.timer = 4.5 + Math.random() * 2.5;
    loaded.forEach((c, i) => {
      const a = (i / Math.max(1, loaded.length)) * Math.PI * 2;
      c.place(new THREE.Vector3(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4));
      c.setLocomotion('skip');
      cb.onBubble(c.id, '音乐响起！先转圈圈~ 🎵', 2.2);
    });
    this.statusText = '🎵 抢椅子：音乐播放中…听到哨声立刻抢长椅！';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initHotPotato(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    this.potatoHolderId = loaded[0].id;
    this.timer = 12.0;
    this.potatoPassCd = 0;
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.08, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0xff5522 }),
    );
    aura.rotation.x = Math.PI / 2;
    this.propsGroup.add(aura);
    this.potatoAura = aura;
    loaded.forEach((c, i) => {
      const a = (i / Math.max(1, loaded.length)) * Math.PI * 2;
      c.place(new THREE.Vector3(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2));
      c.setLocomotion('sprint');
    });
    cb.onBubble(loaded[0].id, '烫烫烫！快帮我接住山芋！🔥', 2.4);
    this.statusText = '🔥 烫手山芋：12.0s！快把火焰环传给别人！';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initMiniSoccer(loaded: CharacterController[], ctx: MiniGameContext, cb: MiniGameCallbacks): boolean {
    this.soccerGoals = { left: 0, right: 0 };
    ctx.resetBalls();
    const makeGoal = (x: number, color: number) => {
      const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 });
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14), mat);
      postL.position.set(x, 0.9, -1.6);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14), mat);
      postR.position.set(x, 0.9, 1.6);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.34), mat);
      bar.position.set(x, 1.8, 0);
      this.propsGroup.add(postL, postR, bar);
    };
    makeGoal(-5.8, 0x45f2b3);
    makeGoal(5.8, 0xff7b63);
    loaded.forEach((c, i) => {
      c.place(new THREE.Vector3(i % 2 === 0 ? -2.2 : 2.2, 0, (i - 0.5) * 1.1));
      c.setLocomotion('run');
      cb.onBubble(c.id, '球门架好了！看我射门！⚽', 2.2);
    });
    this.statusText = '⚽ 草地足球赛：青队 0 : 0 橙队';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initHideSeek(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    this.foundIds.clear();
    const spots = [
      new THREE.Vector3(-4.2, 0, -6.5), new THREE.Vector3(4.2, 0, -6.5),
      new THREE.Vector3(8.5, 0, 2.2), new THREE.Vector3(-7.5, 0, 5.2),
      new THREE.Vector3(0.2, 0, 10.5), new THREE.Vector3(-8.5, 0, -6.0),
    ];
    loaded.forEach((c, i) => {
      const sp = spots[i % spots.length];
      c.place(sp);
      c.setLocomotion('crouch');
      c.externalGoal = null;
      cb.onBubble(c.id, '躲好啦，快用镜头来找我！🫣', 2.6);
    });
    this.statusText = `🫣 捉迷藏：已找到 0 / ${loaded.length}（移动镜头靠近躲藏的角色！）`;
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initEagleChicks(loaded: CharacterController[], leader: CharacterController, cb: MiniGameCallbacks): boolean {
    loaded.forEach((c, i) => {
      if (c === leader) {
        c.setLocomotion('run');
        cb.onBubble(c.id, '小鸡们跟紧我！开始甩尾！🐥', 2.4);
      } else {
        c.place(leader.position.clone().add(new THREE.Vector3(0, 0, -i * 1.1)));
        c.setLocomotion('sprint');
        cb.onBubble(c.id, '别跑太快，等等我！', 2.2);
      }
    });
    this.statusText = '🐥 老鹰捉小鸡：控制焦点角色带队狂奔甩尾！';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initMeteorDodge(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    this.timer = 20.0;
    this.meteorSpawnTimer = 0.5;
    loaded.forEach((c, i) => {
      c.place(new THREE.Vector3((i - (loaded.length - 1) / 2) * 1.8, 0, 0));
      c.setLocomotion('sprint');
      cb.onBubble(c.id, '流星雨来了！快躲红圈！☄️', 2.4);
    });
    this.statusText = '☄️ 躲避流星雨：剩余 20.0s';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initDanceFloor(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    const specs: Array<[number, number, number, string]> = [
      [-2.2, -2.2, 0x45f2b3, '薄荷绿'],
      [2.2, -2.2, 0xff7597, '樱花粉'],
      [-2.2, 2.2, 0xffe26a, '星光黄'],
      [2.2, 2.2, 0x6ac8ff, '赛博蓝'],
    ];
    for (const [x, z, col, name] of specs) {
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.04, z);
      this.propsGroup.add(mesh);
      this.dancePads.push({ mesh, pos: new THREE.Vector3(x, 0, z), colorName: name });
    }
    this.activePadIdx = Math.floor(Math.random() * this.dancePads.length);
    this.timer = 4.5;
    loaded.forEach(c => {
      c.setLocomotion('dance');
      cb.onBubble(c.id, '冲进高亮舞池色块！🕺', 2.2);
    });
    this.highlightDancePad();
    cb.onStatus(`🕺 荧光舞池：快站到【${this.dancePads[this.activePadIdx].colorName}】色块！得分 0`);
    cb.onWhistle();
    return true;
  }

  private highlightDancePad(): void {
    this.dancePads.forEach((p, idx) => {
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = idx === this.activePadIdx ? 0.85 : 0.22;
    });
  }

  private initLaserDerby(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff3055 }));
    dot.position.set(2.5, 0.14, 0);
    this.propsGroup.add(dot);
    this.derbyDot = dot;
    this.derbyTarget.set(-3, 0, 2);
    this.timer = 25.0;
    loaded.forEach(c => {
      c.setLocomotion('sprint');
      cb.onBubble(c.id, '小红点别跑！看我扑中你！🔴', 2.2);
    });
    this.statusText = '🔴 逗猫激光竞速：25.0s · 抢扑小红点！';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initGuardStealth(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    const cone = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 24, -0.45, 0.9),
      new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.38, side: THREE.DoubleSide }),
    );
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(0, 0.05, 0);
    const goal = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.95, 24),
      new THREE.MeshBasicMaterial({ color: 0x52ffbb, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    goal.rotation.x = -Math.PI / 2;
    goal.position.set(0, 0.06, -5.5);
    this.propsGroup.add(cone, goal);
    this.guardCone = cone;
    this.guardGoal = goal;
    this.guardAngle = 0;

    loaded.forEach((c, i) => {
      c.place(new THREE.Vector3((i - (loaded.length - 1) / 2) * 1.4, 0, 5.2));
      c.setLocomotion('sneak');
      cb.onBubble(c.id, '避开红色扇区，潜行摸到后方绿圈！🥷', 2.6);
    });
    this.statusText = '🥷 巡逻哨兵潜行：避开红色视线区到达后方绿圈！';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initSlimeBop(loaded: CharacterController[], cb: MiniGameCallbacks): boolean {
    const colors = [0x63f2c4, 0x7ac7ff, 0xff9ad5, 0xffe47a];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        emissive: colors[i % colors.length],
        emissiveIntensity: 0.35,
        roughness: 0.2,
        transparent: true,
        opacity: 0.88,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), mat);
      mesh.scale.set(1.15, 0.82, 1.15);
      mesh.position.set(Math.cos(a) * 4.2, 0.3, Math.sin(a) * 4.2);
      mesh.castShadow = true;
      this.propsGroup.add(mesh);
      this.slimes.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6),
        phase: Math.random() * Math.PI * 2,
        alive: true,
      });
    }
    loaded.forEach(c => {
      c.setLocomotion('hero-stride');
      cb.onBubble(c.id, '史莱姆入侵啦！小勇者出击！⚔️', 2.4);
    });
    this.statusText = `⚔️ 勇者打史莱姆：已击破 0 / ${this.slimes.length}`;
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private initSimonSays(loaded: CharacterController[], applyPose: (charId: string, pose: PosePresetId) => void, cb: MiniGameCallbacks): boolean {
    this.simonIndex = -1;
    this.timer = 0.1;
    this.applyNextSimon(loaded, applyPose, cb);
    cb.onWhistle();
    return true;
  }

  private applyNextSimon(loaded: CharacterController[], applyPose: (charId: string, pose: PosePresetId) => void, cb: MiniGameCallbacks): void {
    this.simonIndex = (this.simonIndex + 1) % SIMON_COMMANDS.length;
    const cmd = SIMON_COMMANDS[this.simonIndex];
    this.timer = 4.2;
    loaded.forEach((c, i) => {
      c.setLocomotion(cmd.gait);
      applyPose(c.id, cmd.pose);
      const a = (i / Math.max(1, loaded.length)) * Math.PI * 2 + this.simonIndex;
      c.externalGoal = new THREE.Vector3(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2);
      c.externalStopDistance = 0.35;
      c.externalActivity = cmd.label;
      cb.onBubble(c.id, cmd.label, 2.0);
    });
    this.statusText = `🎭 步态模仿大师：${cmd.label}`;
    cb.onStatus(this.statusText);
  }

  update(delta: number, time: number, ctx: MiniGameContext, cb: MiniGameCallbacks): void {
    if (this.active === 'none') return;
    const dt = Math.min(delta, 0.05);
    this.elapsed += dt;
    const loaded = ctx.characters.filter(c => c.loaded);
    if (!loaded.length) return;

    if (this.active === 'star-hunt') {
      for (const s of this.stars) {
        if (s.collected) continue;
        s.mesh.rotation.y = time * 2.6;
        s.mesh.position.y = s.baseY + Math.sin(time * 3.5 + s.mesh.position.x) * 0.14;
        for (const c of loaded) {
          if (Math.hypot(c.position.x - s.mesh.position.x, c.position.z - s.mesh.position.z) < 0.9) {
            s.collected = true;
            s.mesh.visible = false;
            this.score += 1;
            cb.onStarCollect(s.mesh.position);
            c.triggerReaction('happy', 1.4);
            cb.onBubble(c.id, `拿到第 ${this.score} 颗星！✨`, 1.8);
            if (this.score >= this.stars.length) {
              this.statusText = `🏆 全部 ${this.stars.length} 颗星收集完成！用时 ${this.elapsed.toFixed(1)}s！`;
              cb.onStatus(this.statusText);
              cb.onCelebrate(c.position);
              this.active = 'none';
              return;
            }
            this.statusText = `⭐ 公园集星：${this.score} / ${this.stars.length} · ${this.elapsed.toFixed(1)}s`;
            cb.onStatus(this.statusText);
            break;
          }
        }
      }
      return;
    }

    if (this.active === 'red-light') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.rlPhase = this.rlPhase === 'green' ? 'red' : 'green';
        this.timer = this.rlPhase === 'green' ? 2.5 + Math.random() * 1.8 : 2.0 + Math.random() * 1.4;
        this.statusText = this.rlPhase === 'red' ? '🔴 一二三木头人！全员定格！' : '🟢 绿灯！角色继续悄悄逼近…';
        if (this.rlPhase === 'red') cb.onWhistle();
        cb.onStatus(this.statusText);
      }
      const camPos = ctx.camera.getWorldPosition(new THREE.Vector3());
      for (const c of loaded) {
        const cd = (this.rlCaughtCooldown.get(c.id) ?? 0) - dt;
        this.rlCaughtCooldown.set(c.id, Math.max(0, cd));
        if (this.rlPhase === 'red') {
          if (cd <= 0 && !c.frozen && Math.random() < 0.16) {
            this.rlCaughtCooldown.set(c.id, 5.0);
            c.triggerReaction('surprised', 2.0);
            cb.onBubble(c.id, '呜哇没刹住！被抓到了！', 2.2);
            const start = this.rlStartPositions.get(c.id);
            if (start) c.place(start);
          }
          c.frozen = true;
          c.externalGoal = null;
        } else {
          c.frozen = false;
          scratchToChar.subVectors(c.position, camPos).setY(0);
          if (scratchToChar.length() < 1.55) {
            this.statusText = `🎉 ${c.displayName} 悄悄摸到镜头背后赢了！`;
            cb.onStatus(this.statusText);
            cb.onBubble(c.id, '抓到你啦！耶！✌️', 3.0);
            cb.onCelebrate(c.position);
            this.stop(ctx.characters, ctx.applyPose);
            return;
          }
          c.externalGoal = new THREE.Vector3(camPos.x, 0, camPos.z);
          c.externalStopDistance = 1.2;
          c.externalActivity = '木头人潜行中';
        }
      }
      return;
    }

    if (this.active === 'wacky-race') {
      if (!this.raceRunning) {
        this.raceCountdown -= dt;
        const sec = Math.ceil(this.raceCountdown);
        this.statusText = sec > 0 ? `🏁 离谱运动会倒计时：${sec}…` : '🏁 砰！开跑！！';
        cb.onStatus(this.statusText);
        if (this.raceCountdown <= 0) {
          this.raceRunning = true;
          cb.onWhistle();
          for (const e of this.raceEntries) { e.character.frozen = false; e.character.startRoute(e.waypoints, 'ground'); }
        }
        return;
      }
      for (const e of this.raceEntries) {
        if (!e.finished && !e.character.routeActive) {
          e.finished = true;
          e.finishTime = this.elapsed;
          this.raceFinishedCount += 1;
          e.character.triggerReaction('happy', 3.0);
          if (this.raceFinishedCount === 1) {
            cb.onBubble(e.character.id, `🥇 冠军是我！用时 ${e.finishTime.toFixed(1)}s！`, 3.5);
            cb.onCelebrate(e.character.position);
          } else {
            cb.onBubble(e.character.id, `第 ${this.raceFinishedCount} 名冲线！`, 2.6);
          }
        }
      }
      if (this.raceFinishedCount >= this.raceEntries.length) {
        const sorted = [...this.raceEntries].sort((a, b) => a.finishTime - b.finishTime);
        this.statusText = `🏆 完赛！${sorted.map((e, i) => `${i + 1}.${e.character.displayName}`).join(' · ')}`;
        cb.onStatus(this.statusText);
        this.active = 'none';
      }
      return;
    }

    if (this.active === 'musical-chairs') {
      this.timer -= dt;
      if (this.mcPhase === 'orbit') {
        loaded.forEach((c, i) => {
          const a = time * 1.1 + (i / Math.max(1, loaded.length)) * Math.PI * 2;
          c.externalGoal = new THREE.Vector3(Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8);
          c.externalStopDistance = 0.25;
          c.externalActivity = '抢椅子转圈中 🎵';
        });
        if (this.timer <= 0) {
          this.mcPhase = 'grab';
          this.timer = 6.5;
          cb.onWhistle();
          this.statusText = '🚨 音乐停了！全员冲刺抢长椅！！';
          cb.onStatus(this.statusText);
          loaded.forEach((c, i) => {
            const bench = ctx.benches[i % ctx.benches.length];
            c.setLocomotion('sprint');
            c.externalGoal = bench.position.clone();
            c.externalStopDistance = 0.45;
            cb.onBubble(c.id, '冲呀抢椅子！', 1.8);
          });
        }
      } else {
        let seated = 0;
        for (const c of loaded) {
          if (c.sitting) { seated += 1; continue; }
          for (const b of ctx.benches) {
            if (Math.hypot(c.position.x - b.position.x, c.position.z - b.position.z) < 0.85) {
              c.sitAt(b.position, b.yaw);
              cb.onBubble(c.id, '抢到座位啦！耶！🪑', 2.2);
              cb.onStarCollect(b.position);
              seated += 1;
              break;
            }
          }
        }
        if (seated >= loaded.length || this.timer <= 0) {
          this.statusText = `🪑 抢椅子结束！${seated}/${loaded.length} 位成功坐下！`;
          cb.onStatus(this.statusText);
          this.active = 'none';
        }
      }
      return;
    }

    if (this.active === 'hot-potato') {
      this.timer -= dt;
      this.potatoPassCd = Math.max(0, this.potatoPassCd - dt);
      const holder = loaded.find(c => c.id === this.potatoHolderId) ?? loaded[0];
      this.potatoHolderId = holder.id;
      if (this.potatoAura) {
        this.potatoAura.position.set(holder.position.x, holder.position.y + 0.15, holder.position.z);
        this.potatoAura.scale.setScalar(1 + Math.sin(time * 16) * 0.18);
      }
      const others = loaded.filter(c => c.id !== holder.id);
      if (others.length) {
        let nearest = others[0];
        let minD = holder.position.distanceToSquared(nearest.position);
        for (const o of others) {
          const d = holder.position.distanceToSquared(o.position);
          if (d < minD) { minD = d; nearest = o; }
        }
        holder.externalGoal = nearest.position.clone();
        holder.externalStopDistance = 0.25;
        holder.externalActivity = '追人传烫手山芋 🔥';
        for (const o of others) {
          const away = o.position.clone().sub(holder.position).setY(0).normalize();
          o.externalGoal = new THREE.Vector3(
            THREE.MathUtils.clamp(o.position.x + away.x * 4, -12, 12),
            0,
            THREE.MathUtils.clamp(o.position.z + away.z * 4, -12, 12),
          );
          o.externalStopDistance = 0.3;
          o.externalActivity = '逃离烫手山芋！';
        }
        if (this.potatoPassCd <= 0 && Math.sqrt(minD) < 0.95) {
          this.potatoHolderId = nearest.id;
          this.potatoPassCd = 1.2;
          cb.onWhistle();
          cb.onBubble(nearest.id, '哇呀传给我了！！烫烫烫！🔥', 1.8);
        }
      }
      this.statusText = `🔥 烫手山芋：${Math.max(0, this.timer).toFixed(1)}s · 当前持有：${holder.displayName}`;
      cb.onStatus(this.statusText);
      if (this.timer <= 0) {
        holder.triggerReaction('surprised', 2.8);
        cb.onBubble(holder.id, '💥 砰！山芋在我手里炸开花了！', 3.4);
        cb.onCelebrate(holder.position);
        this.statusText = `💥 倒计时结束！${holder.displayName} 喜提烤红薯！`;
        cb.onStatus(this.statusText);
        this.stop(ctx.characters, ctx.applyPose);
      }
      return;
    }

    if (this.active === 'mini-soccer') {
      const balls = ctx.getBallPositions();
      if (balls.length) {
        for (const c of loaded) {
          c.externalGoal = balls[0].clone();
          c.externalStopDistance = 0.12;
          c.externalActivity = '足球抢球射门 ⚽';
        }
        for (const bp of balls) {
          if (Math.abs(bp.z) < 1.65 && Math.abs(bp.x) > 5.6) {
            if (bp.x < 0) this.soccerGoals.right += 1;
            else this.soccerGoals.left += 1;
            cb.onCelebrate(bp);
            cb.onWhistle();
            ctx.resetBalls();
            loaded.forEach(c => cb.onBubble(c.id, '球进啦！！GOAL！！⚽🎉', 2.2));
          }
        }
      }
      this.statusText = `⚽ 草地足球赛：青队 ${this.soccerGoals.left} : ${this.soccerGoals.right} 橙队`;
      cb.onStatus(this.statusText);
      return;
    }

    if (this.active === 'hide-seek') {
      const camPos = ctx.camera.getWorldPosition(new THREE.Vector3());
      for (const c of loaded) {
        if (this.foundIds.has(c.id)) continue;
        if (Math.hypot(c.position.x - camPos.x, c.position.z - camPos.z) < 3.4) {
          this.foundIds.add(c.id);
          c.setLocomotion('walk');
          c.triggerReaction('surprised', 2.2);
          cb.onStarCollect(c.position);
          cb.onBubble(c.id, '呜哇被你找到啦！🫣', 2.6);
        }
      }
      if (this.foundIds.size >= loaded.length) {
        this.statusText = `🏆 捉迷藏全员找到！用时 ${this.elapsed.toFixed(1)}s！`;
        cb.onStatus(this.statusText);
        this.active = 'none';
      } else {
        this.statusText = `🫣 捉迷藏：已找到 ${this.foundIds.size} / ${loaded.length}`;
        cb.onStatus(this.statusText);
      }
      return;
    }

    if (this.active === 'eagle-chicks') {
      const order = [ctx.activeCharacter, ...loaded.filter(c => c !== ctx.activeCharacter)];
      for (let i = 1; i < order.length; i += 1) {
        const prev = order[i - 1];
        const cur = order[i];
        cur.externalGoal = prev.position.clone();
        cur.externalStopDistance = 0.85;
        cur.externalActivity = `紧跟 ${prev.displayName} 🐥`;
      }
      return;
    }

    if (this.active === 'meteor-dodge') {
      this.timer -= dt;
      this.meteorSpawnTimer -= dt;
      if (this.meteorSpawnTimer <= 0) {
        this.meteorSpawnTimer = 1.1;
        const target = loaded[Math.floor(Math.random() * loaded.length)];
        const mx = target.position.x + (Math.random() - 0.5) * 2.5;
        const mz = target.position.z + (Math.random() - 0.5) * 2.5;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.6, 1.0, 20),
          new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(mx, 0.05, mz);
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.42, 0),
          new THREE.MeshStandardMaterial({ color: 0xff6b35, emissive: 0xff3b1f, emissiveIntensity: 1.4 }),
        );
        rock.position.set(mx, 8, mz);
        this.propsGroup.add(ring, rock);
        this.meteors.push({ ring, rock, x: mx, z: mz, timer: 1.4, hit: false });
      }
      for (let i = this.meteors.length - 1; i >= 0; i -= 1) {
        const m = this.meteors[i];
        m.timer -= dt;
        m.rock.position.y = Math.max(0.35, m.timer * 5.8);
        m.rock.rotation.x += dt * 4;
        // Auto-dodge for AI characters
        for (const c of loaded) {
          const d = Math.hypot(c.position.x - m.x, c.position.z - m.z);
          if (d < 1.65 && c.joystick.length() < 0.08) {
            const awayX = (c.position.x - m.x) || 1;
            const awayZ = (c.position.z - m.z) || 0;
            const l = Math.hypot(awayX, awayZ);
            c.externalGoal = new THREE.Vector3(m.x + (awayX / l) * 3.0, 0, m.z + (awayZ / l) * 3.0);
            c.externalStopDistance = 0.25;
            c.externalActivity = '紧急躲避流星！☄️';
          }
        }
        if (m.timer <= 0) {
          cb.onStarCollect(m.rock.position);
          for (const c of loaded) {
            if (Math.hypot(c.position.x - m.x, c.position.z - m.z) < 1.05) {
              c.triggerReaction('surprised', 1.6);
              cb.onBubble(c.id, '哎哟差点砸到耳朵！', 1.8);
            }
          }
          this.propsGroup.remove(m.ring, m.rock);
          m.ring.geometry.dispose(); m.rock.geometry.dispose();
          this.meteors.splice(i, 1);
        }
      }
      this.statusText = `☄️ 躲避流星雨：剩余 ${Math.max(0, this.timer).toFixed(1)}s`;
      cb.onStatus(this.statusText);
      if (this.timer <= 0) {
        cb.onCelebrate(loaded[0].position);
        this.statusText = '🏆 成功撑过流星雨！全员平安！';
        cb.onStatus(this.statusText);
        this.stop(ctx.characters, ctx.applyPose);
      }
      return;
    }

    if (this.active === 'dance-floor') {
      this.timer -= dt;
      const targetPad = this.dancePads[this.activePadIdx];
      for (const c of loaded) {
        if (c.joystick.length() < 0.08) {
          c.externalGoal = targetPad.pos.clone();
          c.externalStopDistance = 0.45;
          c.externalActivity = `冲向${targetPad.colorName}舞池`;
        }
      }
      if (this.timer <= 0) {
        let roundHits = 0;
        for (const c of loaded) {
          if (Math.hypot(c.position.x - targetPad.pos.x, c.position.z - targetPad.pos.z) < 1.8) {
            roundHits += 1;
            this.score += 1;
            c.triggerReaction('happy', 1.4);
            cb.onStarCollect(c.position);
          }
        }
        if (roundHits > 0) cb.onWhistle();
        this.activePadIdx = (this.activePadIdx + 1 + Math.floor(Math.random() * 3)) % this.dancePads.length;
        this.highlightDancePad();
        this.timer = 4.2;
        cb.onStatus(`🕺 荧光舞池：快站到【${this.dancePads[this.activePadIdx].colorName}】色块！得分 ${this.score}`);
      }
      return;
    }

    if (this.active === 'laser-derby') {
      this.timer -= dt;
      if (this.derbyDot) {
        const toT = this.derbyTarget.clone().sub(this.derbyDot.position).setY(0);
        if (toT.length() < 0.35) {
          this.derbyTarget.set((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9);
        } else {
          this.derbyDot.position.addScaledVector(toT.normalize(), dt * 2.8);
        }
        for (const c of loaded) {
          c.externalGoal = this.derbyDot.position.clone();
          c.externalStopDistance = 0.15;
          c.externalActivity = '扑激光小红点 🔴';
          if (Math.hypot(c.position.x - this.derbyDot.position.x, c.position.z - this.derbyDot.position.z) < 0.65) {
            this.scoreMap.set(c.id, (this.scoreMap.get(c.id) ?? 0) + 1);
            cb.onStarCollect(this.derbyDot.position);
            cb.onBubble(c.id, `扑中啦！(${this.scoreMap.get(c.id)}分) 🔴`, 1.4);
            this.derbyDot.position.set((Math.random() - 0.5) * 8, 0.14, (Math.random() - 0.5) * 8);
          }
        }
      }
      const board = loaded.map(c => `${c.displayName}:${this.scoreMap.get(c.id) ?? 0}`).join(' · ');
      this.statusText = `🔴 激光竞速 ${Math.max(0, this.timer).toFixed(1)}s | ${board}`;
      cb.onStatus(this.statusText);
      if (this.timer <= 0) {
        cb.onCelebrate(loaded[0].position);
        this.statusText = `🏆 激光竞速结束！${board}`;
        cb.onStatus(this.statusText);
        this.stop(ctx.characters, ctx.applyPose);
      }
      return;
    }

    if (this.active === 'guard-stealth') {
      this.guardAngle += dt * 0.95;
      if (this.guardCone) this.guardCone.rotation.z = this.guardAngle;
      const coneDirX = Math.cos(this.guardAngle);
      const coneDirZ = -Math.sin(this.guardAngle);
      for (const c of loaded) {
        if (this.guardGoal && Math.hypot(c.position.x - this.guardGoal.position.x, c.position.z - this.guardGoal.position.z) < 1.0) {
          cb.onCelebrate(c.position);
          cb.onBubble(c.id, '完美潜行通关！！🥷✨', 3.0);
          this.statusText = `🏆 ${c.displayName} 潜行抵达终点通关！`;
          cb.onStatus(this.statusText);
          this.stop(ctx.characters, ctx.applyPose);
          return;
        }
        const d = Math.hypot(c.position.x, c.position.z);
        if (d < 4.4 && d > 0.2) {
          const align = (c.position.x * coneDirX + c.position.z * coneDirZ) / d;
          if (align > 0.88) {
            c.triggerReaction('surprised', 2.0);
            cb.onBubble(c.id, '遭了！踩进红光被发现了！', 2.0);
            cb.onWhistle();
            c.place(new THREE.Vector3(0, 0, 5.2));
          }
        }
      }
      return;
    }

    if (this.active === 'slime-bop') {
      const alive = this.slimes.filter(s => s.alive);
      for (const sl of alive) {
        sl.mesh.position.x += sl.vel.x * dt;
        sl.mesh.position.z += sl.vel.z * dt;
        if (Math.abs(sl.mesh.position.x) > 7.5) sl.vel.x *= -1;
        if (Math.abs(sl.mesh.position.z) > 7.5) sl.vel.z *= -1;
        const hop = Math.abs(Math.sin(time * 4.2 + sl.phase));
        sl.mesh.position.y = 0.28 + hop * 0.45;
        sl.mesh.scale.set(1.18 - hop * 0.2, 0.75 + hop * 0.38, 1.18 - hop * 0.2);

        for (const c of loaded) {
          if (Math.hypot(c.position.x - sl.mesh.position.x, c.position.z - sl.mesh.position.z) < 0.85) {
            sl.alive = false;
            sl.mesh.visible = false;
            this.score += 1;
            cb.onStarCollect(sl.mesh.position);
            c.triggerReaction('happy', 1.4);
            cb.onBubble(c.id, `拍扁史莱姆！(${this.score}/${this.slimes.length}) ⚔️`, 1.6);
            break;
          }
        }
      }
      const remaining = this.slimes.filter(s => s.alive);
      if (!remaining.length) {
        cb.onCelebrate(loaded[0].position);
        this.statusText = `🏆 全部 ${this.slimes.length} 只史莱姆已清空！用时 ${this.elapsed.toFixed(1)}s！`;
        cb.onStatus(this.statusText);
        this.stop(ctx.characters, ctx.applyPose);
        return;
      }
      for (const c of loaded) {
        if (c.joystick.length() < 0.08) {
          let best = remaining[0];
          let minD = c.position.distanceToSquared(best.mesh.position);
          for (const sl of remaining) {
            const d = c.position.distanceToSquared(sl.mesh.position);
            if (d < minD) { minD = d; best = sl; }
          }
          c.externalGoal = best.mesh.position.clone();
          c.externalStopDistance = 0.2;
          c.externalActivity = '勇者追击史莱姆 ⚔️';
        }
      }
      this.statusText = `⚔️ 勇者打史莱姆：已击破 ${this.score} / ${this.slimes.length}`;
      cb.onStatus(this.statusText);
      return;
    }

    if (this.active === 'simon-says') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.applyNextSimon(loaded, ctx.applyPose, cb);
        cb.onWhistle();
      }
    }
  }
}
