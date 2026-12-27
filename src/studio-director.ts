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
    subtitle: '列队报数 → 侦察巡逻 → 举剑宣誓 → 全速冲锋 → 凯旋欢呼',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const lane = (i - (chars.length - 1) / 2) * 1.6;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 2.8),
          gait: 'march', mood: 'happy', pose: 'salute',
          dialogue: i === 0 ? '全员注意！小勇者小队正式集结报数！⚔️' : `第 ${i + 1} 号队员到位！随时听候差遣！🛡️`,
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 1.25, 0, 1.0),
          gait: 'hero-stride', mood: 'relaxed', pose: 'hero-ready',
          dialogue: i === 0 ? '前方草坪侦察完毕，装备和盾牌全部检查正常！' : '我的小木剑也擦得锃亮了！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 0.9, 0, -0.8),
          gait: 'hero-stride', mood: 'happy', pose: 'hips',
          dialogue: i === 0 ? '今日任务目标：守护公园和平，顺便抢下限量冰奶茶！' : '为了冰奶茶，义不容辞！🔥',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, -3.6),
          gait: 'sprint', mood: 'happy', pose: 'hero-ready',
          dialogue: i === 0 ? '全速前进——勇者小队冲鸭！！' : '冲鸭！！别落下我！！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 0.85, 0, -1.6),
          gait: 'skip', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '任务圆满完成！今晚全体加餐双倍小甜点！🎉' : '耶！！勇者小队最棒啦！✨',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'flash-mob-dance',
    title: '广场快闪舞团',
    subtitle: '四面滑步入场 → 圆阵齐舞 → 换位热舞 → C位摇摆 → 比耶谢幕',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const a = (i / Math.max(1, chars.length)) * Math.PI * 2;
        const lane = (i - (chars.length - 1) / 2) * 1.45;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6),
          gait: 'skate', mood: 'happy', pose: 'wave',
          dialogue: i === 0 ? '灯光就位！广场快闪舞团准备入场！🎵' : '来啦来啦，节拍已经踩稳了！',
          waitSeconds: 2.3,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a + 0.8) * 1.65, 0, Math.sin(a + 0.8) * 1.65),
          gait: 'skip', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '第一段副歌——大家一起跳起来！' : '嘿！嘿！节奏太带感了！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a + 2.1) * 1.9, 0, Math.sin(a + 2.1) * 1.9),
          gait: 'dance', mood: 'happy', pose: 'hips',
          dialogue: i === 0 ? '漂亮！顺时针换位，队形保持整齐！' : '看我这个丝滑转身！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 1.4),
          gait: 'swagger', mood: 'happy', pose: 'arms-crossed',
          dialogue: i === 0 ? '最后高潮段落！C位气场全开！🔥' : '全场尖叫声在哪里？！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 0.9, 0, 2.2),
          gait: 'dance', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '完美定格比耶！谢谢大家观看我们的快闪秀！✨' : '耶！！安可安可！！✌️',
          waitSeconds: 2.9,
        });
      });
      return cues;
    },
  },
  {
    id: 'catwalk-fashion',
    title: '广场高定 T 台走秀',
    subtitle: '优雅登场 → 中心定点 → 侧身回眸 → 交错返场 → 致谢谢幕',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const x = (i - (chars.length - 1) / 2) * 1.4;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, -2.8),
          gait: 'catwalk', mood: 'relaxed', pose: 'arms-crossed',
          dialogue: i === 0 ? '欢迎来到公园高定大秀，灯光师请给追光！👑' : '整理好毛毛，马上轮到我们登场~',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 0.5),
          gait: 'catwalk', mood: 'relaxed', pose: 'hips',
          dialogue: i === 0 ? '迈出优雅猫步，每一步都要稳稳踩在鼓点上。' : '气场全开，绝对不能输！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x * 1.1, 0, 3.2),
          gait: 'catwalk', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? 'T 台前端定点！快门声请再热烈一点！📸' : '这边镜头看过来~ ✨',
          waitSeconds: 2.7,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(-x, 0, 0.2),
          gait: 'float-gliding', mood: 'relaxed', pose: 'head-tilt',
          dialogue: i === 0 ? '优雅交错返场，顺便给观众一个温柔回眸。' : '今天的穿搭是不是超上镜？',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, -2.0),
          gait: 'catwalk', mood: 'happy', pose: 'wave',
          dialogue: i === 0 ? '本季大秀完美收官，感谢全场掌声！💐' : '谢谢大家，下场走秀再见啦~',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'stealth-comedy',
    title: '潜行大逃亡喜剧',
    subtitle: '偷偷潜行 → 抓包对峙 → 全速狂奔 → 虚晃反转 → 拼单和解',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        if (i % 2 === 0) {
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(-2.8, 0, 1.4),
            gait: 'sneak', mood: 'surprised', pose: 'shy',
            dialogue: '嘘…趁大家不注意偷偷溜去买全糖珍珠奶茶…',
            waitSeconds: 2.4,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(-1.8, 0, 2.2),
            gait: 'tiptoe', mood: 'surprised', pose: 'head-tilt',
            dialogue: '呃……你听我解释！我正准备买完回来给你惊喜呢！',
            waitSeconds: 2.5,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(2.8, 0, 1.8),
            gait: 'sprint', mood: 'surprised', pose: 'cheer',
            dialogue: '呜哇解释失败了！风紧扯呼，先溜为敬！！',
            waitSeconds: 2.3,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(1.6, 0, -2.2),
            gait: 'skate', mood: 'happy', pose: 'hips',
            dialogue: '呼呼跑不动了……投降投降，今天这顿我请双份加料！',
            waitSeconds: 2.5,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(-0.6, 0, 0.2),
            gait: 'walk', mood: 'happy', pose: 'wave',
            dialogue: '早说拼单凑满减嘛，走走走一起去买奶茶！🧋',
            waitSeconds: 2.7,
          });
        } else {
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(-0.8, 0, 1.2),
            gait: 'walk', mood: 'relaxed', pose: 'arms-crossed',
            dialogue: '嗯？前面鬼鬼祟祟那个背影怎么这么眼熟……',
            waitSeconds: 2.4,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(-1.2, 0, 1.8),
            gait: 'run', mood: 'angry', pose: 'hips',
            dialogue: '抓到了！背着我偷偷去买奶茶居然不带我一份？！',
            waitSeconds: 2.5,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(1.7, 0, 1.8),
            gait: 'sprint', mood: 'happy', pose: 'wave',
            dialogue: '站住别跑！把珍珠和奶盖交出来！！',
            waitSeconds: 2.3,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(0.9, 0, -1.7),
            gait: 'run', mood: 'happy', pose: 'cheer',
            dialogue: '哈哈算你识相！我要芋泥波波加双份脆波波！',
            waitSeconds: 2.5,
          });
          cues.push({
            characterId: c.id, characterName: c.displayName,
            position: new THREE.Vector3(0.7, 0, 0.2),
            gait: 'skip', mood: 'happy', pose: 'peace-idol',
            dialogue: '下次偷吃记得喊我，咱俩可是最佳饭搭子！✨',
            waitSeconds: 2.7,
          });
        }
      });
      return cues;
    },
  },
  {
    id: 'sleepy-wakeup',
    title: '梦游起床大作战',
    subtitle: '迷糊出场 → 原地犯困 → 闻香惊醒 → 奔向甜点 → 满血打卡',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const x = (i - (chars.length - 1) / 2) * 1.5;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 2.2),
          gait: 'drowsy', mood: 'relaxed', pose: 'shy',
          dialogue: i === 0 ? '哈欠…闹钟怎么响这么早，灵魂还在被窝里呢…💤' : '别拉我…再让我眯五分钟就好…',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x * 0.9, 0, 0.8),
          gait: 'drowsy', mood: 'relaxed', pose: 'head-tilt',
          dialogue: i === 0 ? '嗯？空气里怎么飘来一股现烤可颂和拿铁的香味？' : '吸溜…真的耶，好像还有草莓蛋糕！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x * 1.1, 0, -0.6),
          gait: 'hop', mood: 'surprised', pose: 'cheer',
          dialogue: i === 0 ? '限量早餐马上收摊了？！瞬间彻底清醒！⚡' : '等等我！起床气一秒消失！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, -2.5),
          gait: 'skip', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '冲呀！早起的毛毛有热可颂和冰美式吃！🥐' : '果然干饭才是第一生产力！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, -1.0),
          gait: 'walk', mood: 'happy', pose: 'salute',
          dialogue: i === 0 ? '元气值 100% 充满！今天也要开心玩耍哦！☀️' : '早安打卡成功，出发！',
          waitSeconds: 2.7,
        });
      });
      return cues;
    },
  },
  {
    id: 'photo-posing-trio',
    title: '公园大片五连拍',
    subtitle: '找光站位 → 歪头卖萌 → 抱胸耍酷 → 偶像比耶 → 欢呼收工',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const x = (i - (chars.length - 1) / 2) * 1.25;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 0.4),
          gait: 'walk', mood: 'happy', pose: 'head-tilt',
          dialogue: i === 0 ? '第一张：光线绝佳，全员歪头卖萌！咔嚓！📸' : '好嘞！耳朵角度刚刚好！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x * 1.15, 0, 1.1),
          gait: 'swagger', mood: 'relaxed', pose: 'arms-crossed',
          dialogue: i === 0 ? '第二张：气场切换，全员抱胸耍酷！😎' : '帅呆了，杂志封面既视感！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x * 0.95, 0, 1.7),
          gait: 'catwalk', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '第三张：可爱偶像比耶，笑容再甜一点！✌️' : '茄子——！✨',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x * 1.1, 0, 2.2),
          gait: 'skip', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '第四张：动态抓拍，高举双手欢呼起来！🎉' : '哇呼——这张肯定超有活力！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(x, 0, 1.4),
          gait: 'walk', mood: 'happy', pose: 'wave',
          dialogue: i === 0 ? '最后一张：朝摄影师挥手收工，记得导透明立绘哦！✨' : '摄影师辛苦啦！',
          waitSeconds: 2.7,
        });
      });
      return cues;
    },
  },
  {
    id: 'sakura-encounter',
    title: '樱花树下邂逅剧',
    subtitle: '花瓣漫步 → 惊喜偶遇 → 并肩散步 → 树下许愿 → 挥手相约',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const lane = (i - (chars.length - 1) / 2) * 1.3;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(side * 2.5, 0, 1.6),
          gait: 'float-gliding', mood: 'relaxed', pose: 'head-tilt',
          dialogue: i === 0 ? '今天的樱花瓣飘得好温柔呀，随便走走都很治愈~ 🌸' : '微风吹过，空气里都是春天的味道呢。',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(side * 0.9, 0, 1.1),
          gait: 'walk', mood: 'surprised', pose: 'wave',
          dialogue: i === 0 ? '咦？你也刚好来这里赏花吗？好巧呀！' : '哇居然偶遇了！刚才还想着一个人逛有点孤单呢！',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, -0.8),
          gait: 'walk', mood: 'happy', pose: 'shy',
          dialogue: i === 0 ? '那我们一起顺着花道走走吧，前面那棵树开得最盛。' : '好呀，顺便给你看我刚拍到的花瓣雨~',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 0.9, 0, -2.3),
          gait: 'skip', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '听说接住飘落的樱花瓣许愿会超灵验！愿望成真！✨' : '我许愿以后每天都能这么开心见面！',
          waitSeconds: 2.7,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 0.2),
          gait: 'float-gliding', mood: 'happy', pose: 'wave',
          dialogue: i === 0 ? '下个樱花季我们也要约好再来这里合影哦！🌸' : '拉钩说定啦，不见不散！',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'cyber-ramen-party',
    title: '赛博天台夜宵派对',
    subtitle: '霓虹摇摆 → 冲刺抢座 → 馋嘴点单 → 惬意散步 → 眺望夜景',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const lane = (i - (chars.length - 1) / 2) * 1.45;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 2.8),
          gait: 'swagger', mood: 'happy', pose: 'arms-crossed',
          dialogue: i === 0 ? '夜幕降临，霓虹点亮！赛博天台夜宵小分队出动！🌃' : '走走走，我肚子已经咕咕响三轮了！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 0.85, 0, -1.6),
          gait: 'sprint', mood: 'surprised', pose: 'cheer',
          dialogue: i === 0 ? '快冲！拉面摊最后两个黄金靠窗位空出来了！🍜' : '等等我，帮我占个座！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 0.85, 0, -2.2),
          gait: 'walk', mood: 'happy', pose: 'hips',
          dialogue: i === 0 ? '老板！特浓豚骨拉面加双份叉烧和溏心蛋！' : '我要加麻加辣配烤串，今晚减肥计划放假一天！',
          waitSeconds: 2.7,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 1.15, 0, 0.5),
          gait: 'walk', mood: 'relaxed', pose: 'head-tilt',
          dialogue: i === 0 ? '嗝……吃得好满足，天台的晚风吹着真舒服啊~' : '这才是深夜里最顶级的幸福感！',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 2.0),
          gait: 'catwalk', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '霓虹夜景配上好朋友，今晚满分收尾！⚡' : '明晚同一时间夜宵摊再集合！',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'campfire-gala',
    title: '森林篝火晚会',
    subtitle: '围炉热身 → 冷笑话暴击 → 绕火蹦跳 → 合唱起舞 → 晚安道别',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const a = (i / Math.max(1, chars.length)) * Math.PI * 2;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2),
          gait: 'walk', mood: 'happy', pose: 'wave',
          dialogue: i === 0 ? '篝火生起来啦！欢迎来到森林露营联欢晚会！🔥' : '棉花糖已经穿好竹签，随时开烤！',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a + 0.5) * 1.85, 0, Math.sin(a + 0.5) * 1.85),
          gait: 'walk', mood: i === 0 ? 'happy' : 'surprised', pose: i === 0 ? 'hips' : 'shy',
          dialogue: i === 0 ? '热场环节：我讲个冷笑话给大家降降温吧哈哈！' : '呜哇太冷了，快往火堆里再加两块木柴！',
          waitSeconds: 2.7,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a + 1.8) * 2.0, 0, Math.sin(a + 1.8) * 2.0),
          gait: 'skip', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '不逗你们啦，吉他响起来，围着篝火转圈跳！🎸' : '嘿呀嘿呀！火光把夜晚照得好暖和！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a + 3.1) * 1.9, 0, Math.sin(a + 3.1) * 1.9),
          gait: 'dance', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '合唱时间！把烦恼全部丢进星光里吧！🌟' : '啦啦啦~ 今晚的星空真美呀！',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7),
          gait: 'walk', mood: 'relaxed', pose: 'wave',
          dialogue: i === 0 ? '晚会圆满结束，祝屏幕前的你做个甜甜的好梦~ 🌙' : '晚安啦，明天继续一起露营！',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'knight-parade',
    title: '皇家骑士阅兵式',
    subtitle: '高抬腿入列 → 齐声敬礼 → 持剑巡视 → 方阵变阵 → 凯旋欢呼',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const lane = (i - (chars.length - 1) / 2) * 1.5;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, -2.8),
          gait: 'march', mood: 'relaxed', pose: 'salute',
          dialogue: i === 0 ? '一二一！皇家毛毛骑士团正步入场！🎺' : '步伐整齐，抬头挺胸！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, -0.5),
          gait: 'march', mood: 'happy', pose: 'salute',
          dialogue: i === 0 ? '立定！向镜头前的指挥官行最高敬礼！🫡' : '报告指挥官，骑士团全员状态满分！',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 1.25, 0, 1.8),
          gait: 'hero-stride', mood: 'relaxed', pose: 'hero-ready',
          dialogue: i === 0 ? '亮出武器，展示骑士团的绝对守护阵型！⚔️' : '严阵以待，寸步不让！🛡️',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(-lane, 0, 1.2),
          gait: 'hero-stride', mood: 'happy', pose: 'arms-crossed',
          dialogue: i === 0 ? '交叉换防完成！这波队列配合帅不帅？' : '整齐得像复制粘贴的一样！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 2.2),
          gait: 'march', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '阅兵圆满成功！骑士团解散放假喝奶茶去！👑' : '万岁！！指挥官万岁！！',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'park-acrobatics',
    title: '公园整活杂技秀',
    subtitle: '走平衡木 → 连跳热身 → 炫酷滑步 → 自由斗舞 → 得意谢幕',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const lane = (i - (chars.length - 1) / 2) * 1.6;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, -2.0),
          gait: 'balance', mood: 'surprised', pose: 'head-tilt',
          dialogue: i === 0 ? '第一项绝活：凭空走钢丝！稳住稳住别晃！🎪' : '哇我差点踩空，平衡感拉满！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 0.2),
          gait: 'hop', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '第二项：袋鼠式双脚连跳，看谁跳得更有弹性！' : '蹦蹦蹦！感觉自己轻飘飘的！',
          waitSeconds: 2.4,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(-lane * 1.1, 0, 2.2),
          gait: 'skate', mood: 'happy', pose: 'hips',
          dialogue: i === 0 ? '第三项：无轮旱冰超级滑步，丝滑漂移过弯！⛸️' : '嗖一下就滑过来了，酷不酷！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane * 0.85, 0, 1.0),
          gait: 'dance', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '终极整活环节：即兴律动大比拼！🎵' : '接招吧！看我的招牌舞步！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(lane, 0, 1.8),
          gait: 'swagger', mood: 'happy', pose: 'wave',
          dialogue: i === 0 ? '整活大秀顺利落幕，各位观众记得给个满分好评哦！🌟' : '谢谢捧场，鞠躬下台！',
          waitSeconds: 2.8,
        });
      });
      return cues;
    },
  },
  {
    id: 'shy-friendship',
    title: '社恐交友记',
    subtitle: '暗中观察 → 鼓起勇气 → 紧张问好 → 破冰玩耍 → 挚友合影',
    build: (chars) => {
      const cues: Omit<DirectorCue, 'id'>[] = [];
      chars.forEach((c, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(side * 2.8, 0, 1.5),
          gait: 'tiptoe', mood: 'surprised', pose: 'shy',
          dialogue: i === 0 ? '唔…那边好像有新朋友，要不要过去打个招呼呢…' : '咦，有人在偷偷看我吗？稍微有点紧张…',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(side * 1.5, 0, 1.1),
          gait: 'sneak', mood: 'surprised', pose: 'head-tilt',
          dialogue: i === 0 ? '深呼吸！只要迈出第一步就不算社恐了！' : '感觉对方好像挺温柔的，我也往前走一点吧~',
          waitSeconds: 2.6,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(side * 0.75, 0, 0.8),
          gait: 'walk', mood: 'happy', pose: 'shy',
          dialogue: i === 0 ? '那、那个……你好呀！请问可以一起在公园玩吗？' : '当然可以呀！我其实也等你好久啦！😊',
          waitSeconds: 2.7,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(side * 1.1, 0, -1.2),
          gait: 'skip', mood: 'happy', pose: 'cheer',
          dialogue: i === 0 ? '太好了！没想到我们聊得这么投缘！🎉' : '哈哈以后去哪玩都算我一个！',
          waitSeconds: 2.5,
        });
        cues.push({
          characterId: c.id, characterName: c.displayName,
          position: new THREE.Vector3(side * 0.65, 0, 1.2),
          gait: 'walk', mood: 'happy', pose: 'peace-idol',
          dialogue: i === 0 ? '拍一张成为好朋友的纪念照吧！比耶！✌️' : '社恐大作战圆满成功！✨',
          waitSeconds: 2.8,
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
  loop = false;
  ignoreDestination = false;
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
    const dist = Math.hypot(runner.character.position.x - cue.position.x, runner.character.position.z - cue.position.z);
    if (dist < 0.35 || this.ignoreDestination) {
      this.enterWait(runner, applyPose, onCueSpeak, this.ignoreDestination && dist >= 0.35);
    }
  }

  private enterWait(
    runner: CueRunner,
    applyPose: (characterId: string, pose: PosePresetId) => void,
    onCueSpeak: (character: CharacterController, text: string) => void,
    keepMoving = false,
  ): void {
    const cue = runner.cues[runner.index];
    runner.phase = 'wait';
    runner.waitRemaining = cue.waitSeconds;
    if (!keepMoving) {
      runner.character.externalGoal = null;
    }
    runner.character.externalActivity = `小剧场表演 · 路点 ${runner.index + 1}/${runner.cues.length}`;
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
      const dist = Math.hypot(runner.character.position.x - cue.position.x, runner.character.position.z - cue.position.z);
      if (runner.phase === 'move') {
        if (dist < 0.42 || this.ignoreDestination) {
          this.enterWait(runner, applyPose, onCueSpeak, this.ignoreDestination && dist >= 0.42);
        }
      } else {
        if (runner.character.externalGoal && dist < 0.42) {
          runner.character.externalGoal = null;
        }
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
      if (this.loop && this.runners.length > 0) {
        for (const runner of this.runners) {
          runner.index = 0;
          this.beginMove(runner, applyPose, onCueSpeak);
        }
        return;
      }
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
    hiddenForCutout: readonly THREE.Object3D[],
    hiddenForPhoto: readonly THREE.Object3D[] = [],
    renderFrame = () => renderer.render(scene, camera),
    decorate?: (frame: HTMLCanvasElement) => HTMLCanvasElement,
  ): void {
    const prevBg = scene.background;
    const prevFog = scene.fog;
    const prevClearAlpha = renderer.getClearAlpha();
    const hidden = transparent ? [...hiddenForCutout, ...hiddenForPhoto] : hiddenForPhoto;
    const visible = hidden.filter(obj => obj.visible);
    let dataUrl: string;
    try {
      for (const obj of visible) obj.visible = false;
      if (transparent) {
        scene.background = null;
        scene.fog = null;
        renderer.setClearAlpha(0);
      }
      renderFrame();
      const photo = this.filteredFrame(renderer.domElement);
      dataUrl = (decorate ? decorate(photo) : photo).toDataURL('image/png');
      if (dataUrl === 'data:,') throw new Error('画面尺寸超出浏览器限制，请缩小窗口后重试');
    } finally {
      for (const obj of visible) obj.visible = true;
      if (transparent) {
        scene.background = prevBg;
        scene.fog = prevFog;
        renderer.setClearAlpha(prevClearAlpha);
      }
      if (transparent || visible.length) renderFrame();
    }
    const link = document.createElement('a');
    link.download = `cyberfurry-${transparent ? 'cutout' : decorate ? 'postcard' : 'photo'}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  }

  private filteredFrame(canvas: HTMLCanvasElement): HTMLCanvasElement {
    // CSS filters affect the displayed canvas, but are absent from its pixel buffer.
    const filter = canvas.style.filter;
    if (!filter || filter === 'none') return canvas;
    const frame = document.createElement('canvas');
    frame.width = canvas.width;
    frame.height = canvas.height;
    const ctx = frame.getContext('2d');
    if (!ctx || !('filter' in ctx)) return canvas;
    ctx.filter = filter;
    ctx.drawImage(canvas, 0, 0);
    return frame;
  }

  private saveClip(chunks: Blob[], type: string): void {
    const url = URL.createObjectURL(new Blob(chunks, { type }));
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    const link = document.createElement('a');
    link.download = `cyberfurry-clip-${Date.now()}.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`;
    link.href = url;
    link.click();
  }

  toggleRecording(canvas: HTMLCanvasElement, onFinished: (saved: boolean) => void): boolean {
    // Keep ownership until the asynchronous final dataavailable and stop events.
    if (this.recorder) {
      if (this.recording && this.recorder.state !== 'inactive') this.recorder.stop();
      this.recording = false;
      return false;
    }
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      throw new Error('当前浏览器不支持 Canvas 录屏');
    }
    const mimeType = ['video/webm;codecs=vp9', 'video/webm'].find(type => MediaRecorder.isTypeSupported?.(type));
    const stream = canvas.captureStream(30);
    const release = () => stream.getTracks().forEach(track => track.stop());
    try {
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      const finish = (success: boolean) => {
        if (this.recorder !== recorder) return;
        this.recorder = null;
        this.recording = false;
        release();
        let saved = false;
        try {
          if (success && chunks.length) {
            this.saveClip(chunks, recorder.mimeType || chunks[0].type || mimeType || 'video/webm');
            saved = true;
          }
        } catch (error) {
          console.error('短视频导出失败', error);
        }
        chunks.length = 0;
        onFinished(saved);
      };
      recorder.ondataavailable = event => {
        if (this.recorder === recorder && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => finish(false);
      recorder.onstop = () => finish(true);
      recorder.start();
      this.recorder = recorder;
      this.recording = true;
      return true;
    } catch (error) {
      release();
      throw error;
    }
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
