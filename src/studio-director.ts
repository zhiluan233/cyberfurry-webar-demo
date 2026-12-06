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
        if (dist < 0.35) {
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
