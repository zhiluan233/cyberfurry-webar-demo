import * as THREE from 'three';
import type { CharacterController, ReactionKind } from './character-controller';
import type { LocomotionStyle } from './locomotion';
import type { PosePresetId } from './pose-editor';

export type CinematicMode = 'off' | 'bullet-time' | 'low-angle';

export interface DirectorCue {
  id: string;
  characterId: string;
  characterName: string;
  position: THREE.Vector3;
  gait: LocomotionStyle;
  mood: ReactionKind | 'none';
  pose: PosePresetId;
  dialogue: string;
  waitSeconds: number;
}

export interface DirectorPreset {
  id: string;
  title: string;
  subtitle: string;
  build: (characters: CharacterController[]) => Omit<DirectorCue, 'id'>[];
}

export const DIRECTOR_PRESETS: readonly DirectorPreset[] = [
  {
    id: 'hero-expedition',
    title: '勇者小队集结出征',
    subtitle: '列队集合 → 举剑备战 → 喊口号 → 阔步冲锋',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const lane = (i - (chars.length - 1) / 2) * 1.6;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 2.2),
          gait: 'hero-stride', mood: 'happy', pose: 'hero-ready',
          dialogue: i === 0 ? '全员注意！小勇者小队正式集结！⚔️' : '收到！随时准备出发！🛡️',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, -3.5),
          gait: 'sprint', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '为了公园和平与冰奶茶——冲鸭！🔥' : '冲鸭！！',
          waitSeconds: 2.4,
        });
      });
      return cues;
    },
  },
  {
    id: 'flash-mob-dance',
    title: '广场快闪舞团',
    subtitle: '四面奔向舞台 → 同步齐舞 → 举手定格谢幕',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const a = (i / Math.max(1, chars.length)) * Math.PI * 2;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7),
          gait: 'skip', mood: 'happy', pose: 'none',
          dialogue: i === 0 ? '音乐响起来！广场快闪开始！🎵' : '跟上节拍！',
          waitSeconds: 2.2,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a + 1.6) * 1.9, 0, Math.sin(a + 1.6) * 1.9),
          gait: 'dance', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '漂亮！定格比耶谢幕！✨' : '耶！！✌️',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'catwalk-fashion',
    title: '广场高定 T 台走秀',
    subtitle: '依次优雅猫步亮相 → 叉腰定格 → 转身回场',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const x = (i - (chars.length - 1) / 2) * 1.35;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 3.2),
          gait: 'catwalk', mood: 'relaxed', pose: 'hips',
          dialogue: i === 0 ? '优雅猫步登场，灯光请打满！👑' : '气场不能输！',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, -2.6),
          gait: 'catwalk', mood: 'happy', pose: 'head-tilt',
          dialogue: '完美定格，谢谢掌声~ ✨',
          waitSeconds: 2.2,
        });
      });
      return cues;
    },
  },
  {
    id: 'stealth-comedy',
    title: '潜行大逃亡喜剧',
    subtitle: '一人蹑手蹑脚潜行 → 队友突然冲出抓包',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        if (i % 2 === 0) {
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(-2.6, 0, 1.5),
            gait: 'sneak', mood: 'surprised', pose: 'shy',
            dialogue: '嘘…趁大家不注意偷偷溜去买奶茶…',
            waitSeconds: 2.4,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(2.8, 0, 1.8),
            gait: 'sprint', mood: 'surprised', pose: 'cheer',
            dialogue: '呜哇被发现了！风紧扯呼！！',
            waitSeconds: 2.4,
          });
        } else {
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(-1.4, 0, 1.5),
            gait: 'run', mood: 'angry', pose: 'hips',
            dialogue: '抓到了！买奶茶居然不带我？！',
            waitSeconds: 2.4,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(1.6, 0, 1.8),
            gait: 'sprint', mood: 'happy', pose: 'wave',
            dialogue: '站住别跑！分我一口！',
            waitSeconds: 2.4,
          });
        }
      });
      return cues;
    },
  },
  {
    id: 'sleepy-wakeup',
    title: '梦游起床大作战',
    subtitle: '迷糊梦游步出场 → 突然清醒变身活力蹦跳',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const x = (i - (chars.length - 1) / 2) * 1.5;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 1.2),
          gait: 'drowsy', mood: 'relaxed', pose: 'shy',
          dialogue: '哈欠…今天怎么起这么早呀…💤',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, -1.8),
          gait: 'skip', mood: 'happy', pose: 'cheer',
          dialogue: '听说有冰美式和甜点？！瞬间清醒！⚡',
          waitSeconds: 2.6,
        });
      });
      return cues;
    },
  },
  {
    id: 'photo-posing-trio',
    title: '公园大片三连拍',
    subtitle: '走位集合 → 歪头卖萌 / 抱胸耍酷 / 招手三连拍',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const x = (i - (chars.length - 1) / 2) * 1.2;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 0.8),
          gait: 'walk', mood: 'happy', pose: 'head-tilt',
          dialogue: i === 0 ? '第一张：歪头卖萌！咔嚓！📸' : '好嘞！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x * 1.15, 0, 1.3),
          gait: 'swagger', mood: 'relaxed', pose: 'arms-crossed',
          dialogue: i === 0 ? '第二张：全员抱胸耍酷！😎' : '帅呆了！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 1.6),
          gait: 'skip', mood: 'happy', pose: 'wave',
          dialogue: i === 0 ? '最后一张：挥手收工！✨' : '辛苦啦！',
          waitSeconds: 2.4,
        });
      });
      return cues;
    },
  },
];

interface CueRunner {
  character: CharacterController;
  cues: DirectorCue[];
  index: number;
  phase: 'move' | 'wait';
  waitRemaining: number;
}

export class DirectorTimeline {
  readonly cues: DirectorCue[] = [];
  playing = false;
  private runners: CueRunner[] = [];
  private seq = 1;

  addCue(
    character: CharacterController,
    gait: LocomotionStyle,
    mood: ReactionKind | 'none',
    pose: PosePresetId,
    dialogue: string,
    waitSeconds = 2.0,
  ): DirectorCue {
    const cue: DirectorCue = {
      id: `cue-${this.seq++}`,
      characterId: character.id,
      characterName: character.displayName,
      position: character.position.clone(),
      gait,
      mood,
      pose,
      dialogue: dialogue.trim(),
      waitSeconds: Math.max(0.5, waitSeconds),
    };
    this.cues.push(cue);
    return cue;
  }

  loadPreset(presetId: string, characters: CharacterController[]): boolean {
    const loaded = characters.filter(c => c.loaded);
    const preset = DIRECTOR_PRESETS.find(p => p.id === presetId);
    if (!loaded.length || !preset) return false;
    this.clear();
    const built = preset.build(loaded);
    for (const item of built) {
      this.cues.push({ ...item, id: `cue-${this.seq++}` });
    }
    return this.cues.length > 0;
  }

  removeCue(id: string): void {
    const idx = this.cues.findIndex(c => c.id === id);
    if (idx >= 0) this.cues.splice(idx, 1);
  }

  clear(): void {
    this.stop();
    this.cues.length = 0;
  }

  play(
    characters: CharacterController[],
    applyPose: (characterId: string, pose: PosePresetId) => void,
    onCueSpeak: (character: CharacterController, text: string) => void,
  ): boolean {
    if (!this.cues.length) return false;
    this.stop();
    const byChar = new Map<string, DirectorCue[]>();
    for (const cue of this.cues) {
      const list = byChar.get(cue.characterId) ?? [];
      list.push(cue);
      byChar.set(cue.characterId, list);
    }
    for (const [charId, charCues] of byChar) {
      const character = characters.find(c => c.id === charId && c.loaded);
      if (!character || !charCues.length) continue;
      this.runners.push({
        character,
        cues: charCues,
        index: 0,
        phase: 'move',
        waitRemaining: 0,
      });
      this.beginMove(this.runners.at(-1)!, applyPose, onCueSpeak);
    }
    this.playing = this.runners.length > 0;
    return this.playing;
  }

  stop(): void {
    for (const r of this.runners) {
      r.character.externalGoal = null;
      r.character.externalActivity = null;
      if (r.character.expressions) r.character.expressions.speaking = false;
    }
    this.runners = [];
    this.playing = false;
  }

  private beginMove(
    runner: CueRunner,
    applyPose: (characterId: string, pose: PosePresetId) => void,
    onCueSpeak: (character: CharacterController, text: string) => void,
  ): void {
    const cue = runner.cues[runner.index];
    runner.phase = 'move';
    applyPose(runner.character.id, 'none');
    runner.character.setLocomotion(cue.gait);
    runner.character.externalGoal = cue.position.clone();
    runner.character.externalStopDistance = 0.25;
    runner.character.externalActivity = `小剧场 · 路点 ${runner.index + 1}/${runner.cues.length}`;
    if (runner.character.position.distanceTo(cue.position) < 0.35) {
      this.enterWait(runner, applyPose, onCueSpeak);
    }
  }

  private enterWait(
    runner: CueRunner,
    applyPose: (characterId: string, pose: PosePresetId) => void,
    onCueSpeak: (character: CharacterController, text: string) => void,
  ): void {
    const cue = runner.cues[runner.index];
    runner.phase = 'wait';
    runner.waitRemaining = cue.waitSeconds;
    runner.character.externalGoal = null;
    runner.character.externalActivity = `小剧场表演 · 路点 ${runner.index + 1}`;
    applyPose(runner.character.id, cue.pose);
    if (cue.mood !== 'none') runner.character.triggerReaction(cue.mood, cue.waitSeconds);
    if (cue.dialogue) {
      if (runner.character.expressions?.canSpeak) runner.character.expressions.speaking = true;
      onCueSpeak(runner.character, cue.dialogue);
    }
  }

  update(
    delta: number,
    applyPose: (characterId: string, pose: PosePresetId) => void,
    onCueSpeak: (character: CharacterController, text: string) => void,
    onFinished?: () => void,
  ): void {
    if (!this.playing) return;
    const dt = Math.min(delta, 0.05);
    let anyActive = false;

    for (const runner of this.runners) {
      if (runner.index >= runner.cues.length) continue;
      anyActive = true;
      const cue = runner.cues[runner.index];
      if (runner.phase === 'move') {
        const dist = Math.hypot(runner.character.position.x - cue.position.x, runner.character.position.z - cue.position.z);
        if (dist < 0.42) {
          this.enterWait(runner, applyPose, onCueSpeak);
        }
      } else {
        runner.waitRemaining -= dt;
        if (runner.waitRemaining <= 0) {
          if (runner.character.expressions) runner.character.expressions.speaking = false;
          runner.index += 1;
          if (runner.index < runner.cues.length) {
            this.beginMove(runner, applyPose, onCueSpeak);
          } else {
            runner.character.externalGoal = null;
            runner.character.externalActivity = '小剧场演出完成';
            applyPose(runner.character.id, 'none');
          }
        }
      }
    }

    if (!anyActive) {
      this.playing = false;
      this.runners = [];
      onFinished?.();
    }
  }
}

export class PhotoStudioController {
  photoMode = false;
  cinematicMode: CinematicMode = 'off';
  private bulletAngle = 0;
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  recording = false;

  setPhotoMode(enabled: boolean): void {
    this.photoMode = enabled;
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('photo-mode', enabled);
    }
  }

  capturePNG(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    transparent: boolean,
    hiddenForCutout: THREE.Object3D[],
  ): void {
    const prevBg = scene.background;
    const prevFog = scene.fog;
    const prevClearAlpha = renderer.getClearAlpha();
    const prevVis = hiddenForCutout.map(obj => obj.visible);
    if (transparent) {
      scene.background = null;
      scene.fog = null;
      renderer.setClearAlpha(0);
      for (const obj of hiddenForCutout) obj.visible = false;
    }
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    if (transparent) {
      scene.background = prevBg;
      scene.fog = prevFog;
      renderer.setClearAlpha(prevClearAlpha);
      hiddenForCutout.forEach((obj, i) => { obj.visible = prevVis[i]; });
      renderer.render(scene, camera);
    }
    const link = document.createElement('a');
    link.download = `cyberfurry-${transparent ? 'cutout' : 'photo'}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  }

  toggleRecording(canvas: HTMLCanvasElement, onFinished: (saved: boolean) => void): boolean {
    if (this.recording && this.recorder) {
      this.recorder.stop();
      this.recording = false;
      return false;
    }
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      throw new Error('当前浏览器不支持 Canvas 录屏');
    }
    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    this.recordedChunks = [];
    recorder.ondataavailable = event => {
      if (event.data.size > 0) this.recordedChunks.push(event.data);
    };
    recorder.onstop = () => {
      if (this.recordedChunks.length) {
        const blob = new Blob(this.recordedChunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `cyberfurry-clip-${Date.now()}.webm`;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        onFinished(true);
      } else {
        onFinished(false);
      }
      this.recordedChunks = [];
      this.recorder = null;
      this.recording = false;
    };
    recorder.start();
    this.recorder = recorder;
    this.recording = true;
    return true;
  }

  updateCinematic(delta: number, camera: THREE.PerspectiveCamera, focus: CharacterController): number {
    if (this.cinematicMode === 'off' || !focus.loaded) return 1;
    const target = focus.position.clone().add(new THREE.Vector3(0, focus.effectiveHeight * 0.58, 0));
    if (this.cinematicMode === 'bullet-time') {
      this.bulletAngle += delta * 1.15;
      const radius = 3.1 * focus.heightScale;
      camera.position.set(
        target.x + Math.cos(this.bulletAngle) * radius,
        target.y + 0.35 + Math.sin(this.bulletAngle * 2) * 0.25,
        target.z + Math.sin(this.bulletAngle) * radius,
      );
      camera.lookAt(target);
      return 0.25;
    }
    if (this.cinematicMode === 'low-angle') {
      const yaw = focus.root.rotation.y;
      const desired = new THREE.Vector3(
        target.x + Math.sin(yaw + 0.55) * 2.4,
        Math.max(0.32, focus.position.y + 0.48),
        target.z + Math.cos(yaw + 0.55) * 2.4,
      );
      camera.position.lerp(desired, Math.min(1, delta * 5.5));
      camera.lookAt(target.x, target.y + 0.22, target.z);
      return 1;
    }
    return 1;
  }
}
