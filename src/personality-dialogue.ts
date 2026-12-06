import * as THREE from 'three';
import type { CharacterController, ReactionKind } from './character-controller';
import type { LocomotionStyle } from './locomotion';
import type { BenchSpot, TrampolineSpot } from './nature-scene';

export type PersonalityId = 'none' | 'energetic' | 'shy' | 'curious' | 'idol' | 'chill';

export interface PersonalitySpec {
  id: PersonalityId;
  label: string;
  description: string;
  moods: readonly string[];
  quips: readonly string[];
}

export const PERSONALITIES: readonly PersonalitySpec[] = [
  {
    id: 'none',
    label: '关闭自主性格',
    description: '由常规行为或手动控制决定行动。',
    moods: [],
    quips: [],
  },
  {
    id: 'energetic',
    label: '活力派 · 爱跑爱踢球',
    description: '喜欢在跑道冲刺、追球玩耍、跳蹦床，一刻也闲不住。',
    moods: ['⚡', '⚽', '🔥', '💨', '✨'],
    quips: ['冲呀！今天步数必须第一！', '嘿咻！蹦床太好玩啦！', '接球接球！', '风呼呼的，跑起来超爽！'],
  },
  {
    id: 'shy',
    label: '社恐安静派 · 怕生躲猫猫',
    description: '偏爱静谧花园，有人靠近会害羞后退，偷偷观察四周。',
    moods: ['💦', '🫣', '🌿', '💭'],
    quips: ['呜…靠得有点近了…', '躲在花箱后面应该看不见吧', '这里安静，适合发呆~', '欸、是在叫我吗？'],
  },
  {
    id: 'curious',
    label: '好奇宝宝 · 到处探险',
    description: '热衷于逛迷宫、爬楼梯、钻隧道、凑近看其他伙伴。',
    moods: ['❓', '👀', '🧭', '✨'],
    quips: ['咦，这个隧道里面有什么？', '那边好像有个好玩的！', '台阶上面风景不错嘛~', '你在干嘛呀，带我一个！'],
  },
  {
    id: 'idol',
    label: '显眼包 · 广场舞台担当',
    description: '最爱占领中央广场跳舞、挥手，看到镜头就忍不住笑。',
    moods: ['🎵', '⭐', '💖', '🎤'],
    quips: ['镜头这边！看我看我！', '广场就是我的主场~', '来一段即兴律动！', '今天状态满分，多拍几张！'],
  },
  {
    id: 'chill',
    label: '佛系摸鱼 · 长椅晒太阳',
    description: '慢悠悠散步，走几步就想找张长椅坐下歇脚吹风。',
    moods: ['💤', '☕', '🍃', '😌'],
    quips: ['运动五分钟，长椅坐半小时', '啊…吹着微风好想打盹', '慢慢走才看得到风景嘛', '摸鱼使我快乐~'],
  },
];

interface PersonalityState {
  personality: PersonalityId;
  timer: number;
  goal: THREE.Vector3 | null;
  goalGait: LocomotionStyle;
  intentLabel: string;
  chaseBall: boolean;
  sitBench: BenchSpot | null;
  quipCooldown: number;
}

export interface BubbleMessage {
  characterId: string;
  text: string;
  emoji?: boolean;
  remaining: number;
  duration: number;
}

export interface DialogueLine {
  speakerSlot: number;
  text: string;
  mood: ReactionKind;
  durationSeconds?: number;
}

export interface DialogueScript {
  id: string;
  title: string;
  subtitle: string;
  lines: readonly DialogueLine[];
}

export const DIALOGUE_SCRIPTS: readonly DialogueScript[] = [
  {
    id: 'morning-jog',
    title: '晨跑摸鱼现场',
    subtitle: '体力告急时的互相甩锅日常',
    lines: [
      { speakerSlot: 0, text: '说好今天跑五圈的，怎么才半圈你就往长椅上靠了？', mood: 'surprised' },
      { speakerSlot: 1, text: '这不叫偷懒，这叫“高强度间歇性恢复”，懂不懂科学健身啊！', mood: 'relaxed' },
      { speakerSlot: 0, text: '你那叫高强度间歇性摆烂好吧……喘得像台老风扇了。', mood: 'happy' },
      { speakerSlot: 1, text: '嘘！你看广场那边有颗球，咱改成踢球行不行？也算有氧！', mood: 'happy' },
      { speakerSlot: 0, text: '……行吧，正好我鞋带也松了，顺便歇两分钟。', mood: 'relaxed' },
    ],
  },
  {
    id: 'hero-quest',
    title: '小勇者的公园大冒险',
    subtitle: '中二病发作但十分可爱的出征日常',
    lines: [
      { speakerSlot: 0, text: '站住！前方就是传说中的三道石墙迷宫，本勇者要亲自探路！', mood: 'happy' },
      { speakerSlot: 1, text: '呃……那不是公园北边绕两步就能走出来的矮墙花坛吗？', mood: 'surprised' },
      { speakerSlot: 0, text: '别拆台啊！气氛都烘托到这了，快配合我摆个备战姿势！', mood: 'angry' },
      { speakerSlot: 1, text: '好好好，勇者大人！那通关瞭望台以后能去买冰奶茶吗？', mood: 'happy' },
      { speakerSlot: 0, text: '咳……打完这场仗就去！今天我请客，加双份珍珠！', mood: 'happy' },
    ],
  },
  {
    id: 'maze-lost',
    title: '迷宫路痴互怼',
    subtitle: '原地转三圈还死不承认的经典戏码',
    lines: [
      { speakerSlot: 0, text: '等等，脚下这块珊瑚色地砖我是不是三分钟前刚踩过？', mood: 'surprised' },
      { speakerSlot: 1, text: '不可能！我的方向感向来跟高精度导航一样稳！', mood: 'relaxed' },
      { speakerSlot: 0, text: '那你解释一下为啥咱俩又回到起点牌子前面大眼瞪小眼了？', mood: 'angry' },
      { speakerSlot: 1, text: '那是……公园设计师把路修成了莫比乌斯环！绝不是我带错路！', mood: 'surprised' },
      { speakerSlot: 0, text: '信你个鬼，下次出门还是老老实实开自动寻路吧！', mood: 'happy' },
    ],
  },
  {
    id: 'photo-shoot',
    title: '广场营业摆拍中',
    subtitle: '毛毛出片现场的真实幕后吐槽',
    lines: [
      { speakerSlot: 0, text: '快快快，这边逆光绝了！你往左挪半步，别挡着我耳朵！', mood: 'happy' },
      { speakerSlot: 1, text: '我这姿势会不会太僵了啊？感觉像刚充完电的展示模型。', mood: 'surprised' },
      { speakerSlot: 0, text: '没事，稍微歪个头笑一下——对对对！别眨眼，三、二、一！', mood: 'happy' },
      { speakerSlot: 1, text: '拍好了吗我脸都笑酸了，快给我看看有没有把我拍矮！', mood: 'surprised' },
      { speakerSlot: 0, text: '哈哈放心，角度拉得老帅了，回去直接换头像！', mood: 'happy' },
    ],
  },
  {
    id: 'night-chat',
    title: '深夜路灯下闲聊',
    subtitle: '微风与萤火虫里的温柔小吐槽',
    lines: [
      { speakerSlot: 0, text: '今晚的风吹着好舒服呀，连萤火虫都跑出来凑热闹了。', mood: 'relaxed' },
      { speakerSlot: 1, text: '是啊，白天跑道上闹哄哄的，晚上安静下来感觉整个公园都是咱俩的。', mood: 'happy' },
      { speakerSlot: 0, text: '诶你说，屏幕外面那个人现在是不是也在偷偷看着咱们笑？', mood: 'surprised' },
      { speakerSlot: 1, text: '肯定在！说不定刚还顺手给我点了好几下摸头呢。', mood: 'happy' },
      { speakerSlot: 0, text: '哈哈，那我们也朝镜头打个招呼吧——晚安啦，今天也辛苦了！', mood: 'happy' },
    ],
  },
  {
    id: 'ball-banter',
    title: '草地踢球菜鸡互啄',
    subtitle: '一脚世界波踢进池塘的惨案',
    lines: [
      { speakerSlot: 0, text: '看好！接我这脚无敌旋风世界波——哎呀踢歪了！！', mood: 'surprised' },
      { speakerSlot: 1, text: '大哥，你这球直接拐弯飞去池塘里喂荷叶了啊！', mood: 'surprised' },
      { speakerSlot: 0, text: '意外意外！刚才突然刮了一阵邪风把球吹偏了，真的！', mood: 'relaxed' },
      { speakerSlot: 1, text: '微风滑块明明才开了一点点好吧！谁踢飞的谁去捡！', mood: 'angry' },
      { speakerSlot: 0, text: '好嘛好嘛我去捡，等会儿看我一个冲刺把场子找回来！', mood: 'happy' },
    ],
  },
];

const LANDMARK_SPOTS: Record<string, THREE.Vector3[]> = {
  track: [new THREE.Vector3(-15.2, 0, 0), new THREE.Vector3(-11, 0, -7.3), new THREE.Vector3(-6.8, 0, 0), new THREE.Vector3(-11, 0, 7.3)],
  garden: [new THREE.Vector3(7.4, 0, 1.5), new THREE.Vector3(11.2, 0, 4.6), new THREE.Vector3(14.8, 0, 0.5), new THREE.Vector3(9.0, 0, -0.5)],
  curious: [new THREE.Vector3(0, 0, -6.9), new THREE.Vector3(10, 0, -5.6), new THREE.Vector3(0.2, 0, 7.8), new THREE.Vector3(-13, 0, -13.5), new THREE.Vector3(10.5, 0, 11.4)],
  plaza: [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.8, 0, 1.4), new THREE.Vector3(-1.8, 0, 1.2), new THREE.Vector3(0, 0, -2.0)],
};

export class PersonalityAndTheater {
  private readonly states = new Map<string, PersonalityState>();
  readonly bubbles = new Map<string, BubbleMessage>();
  private activeDialogue: {
    scriptTitle: string;
    lines: DialogueLine[];
    index: number;
    elapsed: number;
    lineDuration: number;
    participants: CharacterController[];
    activeSpeaker: CharacterController | null;
    activeListener: CharacterController | null;
  } | null = null;

  get dialoguePlaying(): boolean { return this.activeDialogue !== null; }
  get currentSpeakerId(): string | null { return this.activeDialogue?.activeSpeaker?.id ?? null; }
  get currentListenerId(): string | null { return this.activeDialogue?.activeListener?.id ?? null; }
  get dialogueStatus(): string {
    if (!this.activeDialogue) return '未播放小剧场';
    return `${this.activeDialogue.scriptTitle} (${this.activeDialogue.index + 1}/${this.activeDialogue.lines.length})`;
  }

  getPersonality(characterId: string): PersonalityId {
    return this.states.get(characterId)?.personality ?? 'none';
  }

  setPersonality(character: CharacterController, personality: PersonalityId): void {
    if (personality === 'none') {
      this.states.delete(character.id);
      character.externalGoal = null;
      character.externalActivity = null;
      return;
    }
    this.states.set(character.id, {
      personality,
      timer: 0.4,
      goal: null,
      goalGait: 'walk',
      intentLabel: PERSONALITIES.find(p => p.id === personality)?.label ?? '自主活动',
      chaseBall: false,
      sitBench: null,
      quipCooldown: 3 + Math.random() * 4,
    });
    const spec = PERSONALITIES.find(p => p.id === personality);
    if (spec?.moods.length) {
      this.pushBubble(character.id, spec.moods[0], 2.0, true);
    }
  }

  removeCharacter(characterId: string): void {
    this.states.delete(characterId);
    this.bubbles.delete(characterId);
  }

  pushBubble(characterId: string, text: string, duration = 3.2, emoji = false): void {
    this.bubbles.set(characterId, { characterId, text, emoji, remaining: duration, duration });
  }

  startDialogue(
    script: DialogueScript | { title: string; lines: DialogueLine[] },
    characters: CharacterController[],
    onLineStart?: (speaker: CharacterController, line: DialogueLine) => void,
  ): boolean {
    const loaded = characters.filter(c => c.loaded);
    if (!loaded.length || !script.lines.length) return false;
    this.activeDialogue = {
      scriptTitle: script.title,
      lines: [...script.lines],
      index: -1,
      elapsed: 0,
      lineDuration: 0,
      participants: loaded,
      activeSpeaker: null,
      activeListener: null,
    };
    this.advanceDialogue(onLineStart);
    return true;
  }

  stopDialogue(): void {
    if (this.activeDialogue) {
      for (const c of this.activeDialogue.participants) {
        if (c.expressions) c.expressions.speaking = false;
      }
    }
    this.activeDialogue = null;
  }

  private advanceDialogue(onLineStart?: (speaker: CharacterController, line: DialogueLine) => void): void {
    const dlg = this.activeDialogue;
    if (!dlg) return;
    // Turn off previous speaker's mouth
    if (dlg.activeSpeaker?.expressions) dlg.activeSpeaker.expressions.speaking = false;

    dlg.index += 1;
    if (dlg.index >= dlg.lines.length) {
      this.activeDialogue = null;
      return;
    }
    const line = dlg.lines[dlg.index];
    const speaker = dlg.participants[line.speakerSlot % dlg.participants.length];
    const listener = dlg.participants.length > 1
      ? dlg.participants[(line.speakerSlot + 1) % dlg.participants.length]
      : null;

    dlg.activeSpeaker = speaker;
    dlg.activeListener = listener;
    dlg.elapsed = 0;
    dlg.lineDuration = line.durationSeconds ?? Math.max(2.6, Math.min(5.2, 1.3 + line.text.length * 0.11));

    this.pushBubble(speaker.id, line.text, dlg.lineDuration + 0.2, false);
    speaker.triggerReaction(line.mood, dlg.lineDuration);
    if (speaker.expressions?.canSpeak) speaker.expressions.speaking = true;

    // Gently face each other if multi-character
    if (listener && listener !== speaker) {
      const dx = listener.position.x - speaker.position.x;
      const dz = listener.position.z - speaker.position.z;
      if (Math.hypot(dx, dz) > 0.25) {
        speaker.root.rotation.y = Math.atan2(dx, dz);
        listener.root.rotation.y = Math.atan2(-dx, -dz);
      }
    }
    onLineStart?.(speaker, line);
  }

  update(
    delta: number,
    characters: CharacterController[],
    cameraPos: THREE.Vector3,
    benches: readonly BenchSpot[],
    trampolines: readonly TrampolineSpot[],
    getNearestBall: (pos: THREE.Vector3) => THREE.Vector3 | null,
    onLineStart?: (speaker: CharacterController, line: DialogueLine) => void,
  ): void {
    const dt = Math.min(delta, 0.05);

    // Update bubble lifetimes
    for (const [id, b] of this.bubbles) {
      b.remaining -= dt;
      if (b.remaining <= 0) this.bubbles.delete(id);
    }

    // Update active dialogue theater
    if (this.activeDialogue) {
      this.activeDialogue.elapsed += dt;
      if (this.activeDialogue.elapsed >= this.activeDialogue.lineDuration) {
        this.advanceDialogue(onLineStart);
      }
    }

    // Update personality autopilot for characters not overridden by manual/route/dialogue
    for (const c of characters) {
      if (!c.loaded || c.manipulating || c.routeActive || c.frozen) continue;
      const state = this.states.get(c.id);
      if (!state || state.personality === 'none') continue;
      if (c.joystick.length() > 0.08) continue;

      const spec = PERSONALITIES.find(p => p.id === state.personality)!;
      state.timer -= dt;
      state.quipCooldown -= dt;

      // Shy character flees immediately if camera gets close
      if (state.personality === 'shy') {
        const camDist = Math.hypot(c.position.x - cameraPos.x, c.position.z - cameraPos.z);
        if (camDist < 2.6) {
          const awayX = c.position.x - cameraPos.x;
          const awayZ = c.position.z - cameraPos.z;
          const len = Math.max(0.01, Math.hypot(awayX, awayZ));
          state.goal = new THREE.Vector3(
            THREE.MathUtils.clamp(c.position.x + (awayX / len) * 4.5, -17, 17),
            0,
            THREE.MathUtils.clamp(c.position.z + (awayZ / len) * 4.5, -17, 17),
          );
          c.setLocomotion('sneak');
          c.externalGoal = state.goal;
          c.externalStopDistance = 0.35;
          c.externalActivity = '害羞躲避中';
          if (state.quipCooldown <= 0 && !this.bubbles.has(c.id)) {
            this.pushBubble(c.id, spec.quips[0], 2.4, false);
            state.quipCooldown = 7;
          }
          continue;
        }
      }

      if (state.chaseBall) {
        const ballPos = getNearestBall(c.position);
        if (ballPos) {
          c.externalGoal = ballPos.clone();
          c.externalStopDistance = 0.15;
          c.externalActivity = '开心追球中 ⚽';
        }
      } else if (state.sitBench) {
        const dist = Math.hypot(c.position.x - state.sitBench.position.x, c.position.z - state.sitBench.position.z);
        if (dist < 0.75 && !c.sitting) {
          c.sitAt(state.sitBench.position, state.sitBench.yaw);
          this.pushBubble(c.id, '💤', 2.6, true);
        }
      }

      if (state.timer <= 0) {
        if (c.sitting) c.standUp();
        state.chaseBall = false;
        state.sitBench = null;
        this.pickNextAutopilotGoal(c, state, spec, characters, benches, trampolines, getNearestBall);
      }

      if (state.quipCooldown <= 0 && !this.bubbles.has(c.id) && !this.activeDialogue) {
        state.quipCooldown = 9 + Math.random() * 10;
        if (Math.random() < 0.55 && spec.moods.length) {
          const mood = spec.moods[Math.floor(Math.random() * spec.moods.length)];
          this.pushBubble(c.id, mood, 2.2, true);
        } else if (spec.quips.length) {
          const quip = spec.quips[Math.floor(Math.random() * spec.quips.length)];
          this.pushBubble(c.id, quip, 3.0, false);
        }
      }
    }
  }

  private pickNextAutopilotGoal(
    c: CharacterController,
    state: PersonalityState,
    spec: PersonalitySpec,
    allCharacters: CharacterController[],
    benches: readonly BenchSpot[],
    trampolines: readonly TrampolineSpot[],
    getNearestBall: (pos: THREE.Vector3) => THREE.Vector3 | null,
  ): void {
    const roll = Math.random();
    if (state.personality === 'energetic') {
      if (roll < 0.38 && getNearestBall(c.position)) {
        state.chaseBall = true;
        c.setLocomotion('run');
        state.timer = 7 + Math.random() * 4;
        return;
      }
      if (roll < 0.62 && trampolines.length) {
        const t = trampolines[0];
        state.goal = t.position.clone();
        c.setLocomotion('sprint');
        c.externalGoal = state.goal;
        c.externalStopDistance = 0.25;
        c.externalActivity = '冲向蹦床！';
        state.timer = 6 + Math.random() * 4;
        return;
      }
      const spot = LANDMARK_SPOTS.track[Math.floor(Math.random() * LANDMARK_SPOTS.track.length)];
      state.goal = spot.clone();
      c.setLocomotion(Math.random() < 0.5 ? 'run' : 'sprint');
      c.externalGoal = state.goal;
      c.externalStopDistance = 0.4;
      c.externalActivity = '跑道冲刺中';
      state.timer = 6 + Math.random() * 5;
      return;
    }

    if (state.personality === 'shy') {
      const spot = LANDMARK_SPOTS.garden[Math.floor(Math.random() * LANDMARK_SPOTS.garden.length)];
      state.goal = spot.clone();
      c.setLocomotion(roll < 0.5 ? 'sneak' : 'tiptoe');
      c.externalGoal = state.goal;
      c.externalStopDistance = 0.35;
      c.externalActivity = '静谧花园躲猫猫';
      state.timer = 7 + Math.random() * 5;
      return;
    }

    if (state.personality === 'curious') {
      const others = allCharacters.filter(o => o.loaded && o.id !== c.id);
      if (roll < 0.35 && others.length) {
        const friend = others[Math.floor(Math.random() * others.length)];
        state.goal = friend.position.clone();
        c.setLocomotion('walk');
        c.externalGoal = state.goal;
        c.externalStopDistance = 1.2;
        c.externalActivity = `好奇观察 ${friend.displayName}`;
        state.timer = 5 + Math.random() * 4;
        return;
      }
      const spot = LANDMARK_SPOTS.curious[Math.floor(Math.random() * LANDMARK_SPOTS.curious.length)];
      state.goal = spot.clone();
      c.setLocomotion(roll < 0.7 ? 'walk' : 'march');
      c.externalGoal = state.goal;
      c.externalStopDistance = 0.45;
      c.externalActivity = '公园探险中';
      state.timer = 8 + Math.random() * 5;
      return;
    }

    if (state.personality === 'idol') {
      const spot = LANDMARK_SPOTS.plaza[Math.floor(Math.random() * LANDMARK_SPOTS.plaza.length)];
      state.goal = spot.clone();
      c.setLocomotion(roll < 0.7 ? 'dance' : 'walk');
      c.externalGoal = state.goal;
      c.externalStopDistance = 0.25;
      c.externalActivity = '广场舞台营业中 ✨';
      if (roll < 0.45) c.triggerReaction('happy', 2.4);
      state.timer = 6 + Math.random() * 5;
      return;
    }

    // chill
    if (roll < 0.5 && benches.length) {
      const b = benches[Math.floor(Math.random() * benches.length)];
      state.sitBench = b;
      state.goal = b.position.clone();
      c.setLocomotion('walk');
      c.externalGoal = state.goal;
      c.externalStopDistance = 0.45;
      c.externalActivity = `去${b.label}歇会儿`;
      state.timer = 10 + Math.random() * 6;
      return;
    }
    const spot = LANDMARK_SPOTS.plaza[Math.floor(Math.random() * LANDMARK_SPOTS.plaza.length)];
    state.goal = spot.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
    c.setLocomotion('walk');
    c.externalGoal = state.goal;
    c.externalStopDistance = 0.4;
    c.externalActivity = '慢悠悠散步中';
    state.timer = 6 + Math.random() * 4;
    void spec;
  }
}
