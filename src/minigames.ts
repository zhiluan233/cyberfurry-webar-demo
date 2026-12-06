import * as THREE from 'three';
import type { CharacterController } from './character-controller';
import type { LocomotionStyle } from './locomotion';

export type MiniGameId = 'none' | 'red-light' | 'wacky-race' | 'star-hunt';

export interface MiniGameCallbacks {
  onStatus: (text: string) => void;
  onBubble: (characterId: string, text: string, duration?: number) => void;
  onStarCollect: (pos: THREE.Vector3) => void;
  onWhistle: () => void;
  onCelebrate: (pos: THREE.Vector3) => void;
}

const STAR_LOCATIONS: readonly THREE.Vector3[] = [
  new THREE.Vector3(0, 0.9, 0),
  new THREE.Vector3(10, 2.45, -11.4),
  new THREE.Vector3(0.2, 0.55, 11.2),
  new THREE.Vector3(4.3, 0.8, 10.9),
  new THREE.Vector3(-10.4, 1.35, 11.3),
  new THREE.Vector3(-11.6, 0.95, 15.1),
  new THREE.Vector3(0, 0.9, -16.5),
  new THREE.Vector3(12.1, 0.95, 12.1),
];

const WACKY_GAITS: readonly LocomotionStyle[] = ['sprint', 'skate', 'hop', 'march', 'crawl', 'dance'];

interface RaceEntry {
  character: CharacterController;
  laneRx: number;
  laneRz: number;
  waypoints: THREE.Vector3[];
  finished: boolean;
  finishTime: number;
}

const scratchCamForward = new THREE.Vector3();
const scratchToChar = new THREE.Vector3();

export class MiniGameManager {
  active: MiniGameId = 'none';
  statusText = '未开启小游戏';
  private readonly starGroup = new THREE.Group();
  private stars: Array<{ mesh: THREE.Mesh; collected: boolean; baseY: number }> = [];
  private starElapsed = 0;
  private starsCollected = 0;

  // Red Light, Green Light state
  private rlPhase: 'green' | 'red' = 'green';
  private rlTimer = 0;
  private rlStartPositions = new Map<string, THREE.Vector3>();
  private rlCaughtCooldown = new Map<string, number>();

  // Wacky Track Race state
  private raceCountdown = 0;
  private raceElapsed = 0;
  private raceRunning = false;
  private raceEntries: RaceEntry[] = [];
  private raceFinishedCount = 0;

  constructor(scene: THREE.Scene) {
    this.starGroup.name = 'MiniGame Stars';
    scene.add(this.starGroup);
  }

  stop(characters: CharacterController[]): void {
    this.active = 'none';
    this.statusText = '未开启小游戏';
    this.clearStars();
    this.raceEntries = [];
    this.raceRunning = false;
    for (const c of characters) {
      c.frozen = false;
      c.externalGoal = null;
      c.externalActivity = null;
    }
  }

  startRedLight(characters: CharacterController[], camera: THREE.Camera, cb: MiniGameCallbacks): boolean {
    const loaded = characters.filter(c => c.loaded);
    if (!loaded.length) return false;
    this.stop(characters);
    this.active = 'red-light';
    this.rlPhase = 'green';
    this.rlTimer = 3.2;
    this.rlStartPositions.clear();
    this.rlCaughtCooldown.clear();

    const camPos = camera.getWorldPosition(new THREE.Vector3());
    camera.getWorldDirection(scratchCamForward);
    scratchCamForward.y = 0;
    if (scratchCamForward.lengthSq() < 0.01) scratchCamForward.set(0, 0, -1);
    scratchCamForward.normalize();
    const right = new THREE.Vector3(-scratchCamForward.z, 0, scratchCamForward.x);

    loaded.forEach((c, idx) => {
      const offset = (idx - (loaded.length - 1) / 2) * 1.4;
      const start = new THREE.Vector3(
        THREE.MathUtils.clamp(camPos.x + scratchCamForward.x * 8.5 + right.x * offset, -17, 17),
        0,
        THREE.MathUtils.clamp(camPos.z + scratchCamForward.z * 8.5 + right.z * offset, -17, 17),
      );
      c.place(start);
      c.setMode('manual', null);
      c.setLocomotion(idx % 2 === 0 ? 'sneak' : 'run');
      this.rlStartPositions.set(c.id, start.clone());
      cb.onBubble(c.id, '准备好了！趁你不注意溜过来~', 2.4);
    });

    this.statusText = '🟢 绿灯！角色正在悄悄靠近镜头…';
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  startWackyRace(characters: CharacterController[], cb: MiniGameCallbacks): boolean {
    const loaded = characters.filter(c => c.loaded);
    if (!loaded.length) return false;
    this.stop(characters);
    this.active = 'wacky-race';
    this.raceCountdown = 3.0;
    this.raceElapsed = 0;
    this.raceRunning = false;
    this.raceFinishedCount = 0;
    this.raceEntries = [];

    loaded.forEach((c, idx) => {
      const laneRx = 3.55 + (idx % 4) * 0.48;
      const laneRz = 6.65 + (idx % 4) * 0.48;
      const pts: THREE.Vector3[] = [];
      const steps = 28;
      for (let s = 0; s <= steps; s += 1) {
        const a = Math.PI + (s / steps) * Math.PI * 2;
        pts.push(new THREE.Vector3(-11 + Math.cos(a) * laneRx, 0, Math.sin(a) * laneRz));
      }
      const gait = WACKY_GAITS[idx % WACKY_GAITS.length];
      c.place(pts[0]);
      c.root.rotation.y = Math.PI;
      c.setLocomotion(gait);
      c.frozen = true;
      this.raceEntries.push({ character: c, laneRx, laneRz, waypoints: pts, finished: false, finishTime: 0 });
      cb.onBubble(c.id, `本场步态：${gait}！冲鸭！`, 2.5);
    });

    this.statusText = '🏁 离谱运动会：3 秒后发令起跑…';
    cb.onStatus(this.statusText);
    return true;
  }

  startStarHunt(characters: CharacterController[], cb: MiniGameCallbacks): boolean {
    const loaded = characters.filter(c => c.loaded);
    if (!loaded.length) return false;
    this.stop(characters);
    this.active = 'star-hunt';
    this.starElapsed = 0;
    this.starsCollected = 0;
    this.spawnStars();
    this.statusText = `⭐ 公园集星：0 / ${this.stars.length}（控制角色或爬梯/钻洞收集全部星光！）`;
    cb.onStatus(this.statusText);
    cb.onWhistle();
    return true;
  }

  private spawnStars(): void {
    this.clearStars();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffe46b,
      emissive: 0xffb72b,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    });
    const geo = new THREE.OctahedronGeometry(0.28, 0);
    for (const loc of STAR_LOCATIONS) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(loc);
      this.starGroup.add(mesh);
      this.stars.push({ mesh, collected: false, baseY: loc.y });
    }
  }

  private clearStars(): void {
    for (const s of this.stars) this.starGroup.remove(s.mesh);
    if (this.stars.length) {
      this.stars[0].mesh.geometry.dispose();
      (this.stars[0].mesh.material as THREE.Material).dispose();
    }
    this.stars = [];
  }

  update(delta: number, time: number, characters: CharacterController[], camera: THREE.Camera, cb: MiniGameCallbacks): void {
    if (this.active === 'none') return;
    const dt = Math.min(delta, 0.05);

    if (this.active === 'star-hunt') {
      this.starElapsed += dt;
      for (const s of this.stars) {
        if (s.collected) continue;
        s.mesh.rotation.y = time * 2.6;
        s.mesh.position.y = s.baseY + Math.sin(time * 3.5 + s.mesh.position.x) * 0.14;
        for (const c of characters) {
          if (!c.loaded) continue;
          const distXZ = Math.hypot(c.position.x - s.mesh.position.x, c.position.z - s.mesh.position.z);
          const distY = Math.abs((c.position.y + c.effectiveHeight * 0.5) - s.mesh.position.y);
          if (distXZ < 0.85 && distY < 1.1) {
            s.collected = true;
            s.mesh.visible = false;
            this.starsCollected += 1;
            cb.onStarCollect(s.mesh.position);
            c.triggerReaction('happy', 1.4);
            cb.onBubble(c.id, `拿到第 ${this.starsCollected} 颗星！✨`, 1.8);
            if (this.starsCollected >= this.stars.length) {
              this.statusText = `🏆 全部 ${this.stars.length} 颗星收集完成！用时 ${this.starElapsed.toFixed(1)} 秒！`;
              cb.onStatus(this.statusText);
              cb.onCelebrate(c.position);
              this.active = 'none';
              return;
            }
            this.statusText = `⭐ 公园集星：${this.starsCollected} / ${this.stars.length} · ${this.starElapsed.toFixed(1)}s`;
            cb.onStatus(this.statusText);
            break;
          }
        }
      }
      return;
    }

    if (this.active === 'red-light') {
      this.rlTimer -= dt;
      if (this.rlTimer <= 0) {
        this.rlPhase = this.rlPhase === 'green' ? 'red' : 'green';
        this.rlTimer = this.rlPhase === 'green' ? 2.6 + Math.random() * 2.0 : 2.1 + Math.random() * 1.4;
        if (this.rlPhase === 'red') {
          this.statusText = '🔴 一二三木头人！所有人定格！';
          cb.onWhistle();
        } else {
          this.statusText = '🟢 绿灯！角色继续悄悄逼近…';
        }
        cb.onStatus(this.statusText);
      }

      const camPos = camera.getWorldPosition(new THREE.Vector3());
      camera.getWorldDirection(scratchCamForward);
      scratchCamForward.y = 0;
      scratchCamForward.normalize();

      for (const c of characters) {
        if (!c.loaded) continue;
        const cd = (this.rlCaughtCooldown.get(c.id) ?? 0) - dt;
        this.rlCaughtCooldown.set(c.id, Math.max(0, cd));

        if (this.rlPhase === 'red') {
          // Small chance a character reacts late and gets caught moving!
          const caughtChance = cd <= 0 && !c.frozen && Math.random() < 0.16;
          if (caughtChance) {
            this.rlCaughtCooldown.set(c.id, 5.0);
            c.triggerReaction('surprised', 2.0);
            cb.onBubble(c.id, '呜哇没刹住！被发现了！', 2.2);
            const start = this.rlStartPositions.get(c.id);
            if (start) c.place(start);
          }
          c.frozen = true;
          c.externalGoal = null;
        } else {
          c.frozen = false;
          scratchToChar.subVectors(c.position, camPos).setY(0);
          const dist = scratchToChar.length();
          if (dist < 1.55) {
            this.statusText = `🎉 ${c.displayName} 悄悄摸到你背后赢了！`;
            cb.onStatus(this.statusText);
            cb.onBubble(c.id, '抓到你啦！耶！✌️', 3.0);
            c.triggerReaction('happy', 2.5);
            cb.onCelebrate(c.position);
            this.stop(characters);
            return;
          }
          c.externalGoal = new THREE.Vector3(camPos.x, 0, camPos.z);
          c.externalStopDistance = 1.2;
          c.externalActivity = '木头人潜行逼近中';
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
          for (const entry of this.raceEntries) {
            entry.character.frozen = false;
            entry.character.startRoute(entry.waypoints, 'ground');
          }
        }
        return;
      }

      this.raceElapsed += dt;
      for (const entry of this.raceEntries) {
        if (!entry.finished && !entry.character.routeActive) {
          entry.finished = true;
          entry.finishTime = this.raceElapsed;
          this.raceFinishedCount += 1;
          entry.character.triggerReaction('happy', 3.0);
          if (this.raceFinishedCount === 1) {
            cb.onBubble(entry.character.id, `🥇 冠军是我！用时 ${entry.finishTime.toFixed(1)}s！`, 4.0);
            cb.onCelebrate(entry.character.position);
          } else {
            cb.onBubble(entry.character.id, `第 ${this.raceFinishedCount} 名冲线！呼哈呼哈…`, 3.0);
          }
        }
      }

      if (this.raceFinishedCount >= this.raceEntries.length) {
        const sorted = [...this.raceEntries].sort((a, b) => a.finishTime - b.finishTime);
        const podium = sorted.map((e, i) => `${i + 1}.${e.character.displayName}(${e.finishTime.toFixed(1)}s)`).join(' · ');
        this.statusText = `🏆 比赛结束！${podium}`;
        cb.onStatus(this.statusText);
        this.active = 'none';
      } else {
        this.statusText = `🏃 离谱运动会进行中 · ${this.raceElapsed.toFixed(1)}s（已冲线 ${this.raceFinishedCount}/${this.raceEntries.length}）`;
        cb.onStatus(this.statusText);
      }
    }
  }
}
