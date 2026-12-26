import * as THREE from 'three';
import type { CharacterController, ReactionKind } from './character-controller';
import { isVrmaLocomotionStyle, type LocomotionStyle } from './locomotion';
import type { BenchSpot } from './nature-scene';
import type { PropId } from './attachments';
import type { PosePresetId } from './pose-editor';

export type PersonalityId =
  | 'none'
  | 'hero'
  | 'knight'
  | 'idol'
  | 'angel'
  | 'explorer'
  | 'royal'
  | 'energetic'
  | 'shy'
  | 'curious'
  | 'chill'
  | 'tsundere'
  | 'sleepy'
  | 'prankster'
  | 'foodie';

export interface PersonalitySpec {
  id: PersonalityId;
  label: string;
  description: string;
  linkedProps: readonly PropId[];
  defaultGait: LocomotionStyle;
  photoPose: PosePresetId;
  photoMood: ReactionKind;
  photoLine: string;
  photoStyle: 'face' | 'shy-away' | 'photobomb';
  moods: readonly string[];
  quips: readonly string[];
}

export const PERSONALITIES: readonly PersonalitySpec[] = [
  {
    id: 'none',
    label: '关闭自主性格',
    description: '由常规行为或手动控制决定行动。',
    linkedProps: [],
    defaultGait: 'walk',
    photoPose: 'wave',
    photoMood: 'happy',
    photoLine: '茄子！✌️',
    photoStyle: 'face',
    moods: [],
    quips: [],
  },
  {
    id: 'hero',
    label: '中二小勇者 ⚔️（联动剑盾）',
    description: '自动佩勇者小剑与圆盾！挺胸大步巡视，随时准备拯救公园。',
    linkedProps: ['hero-sword', 'mini-shield'],
    defaultGait: 'hero-stride',
    photoPose: 'hero-ready',
    photoMood: 'happy',
    photoLine: '快把本勇者的飒爽英姿拍下来！⚔️',
    photoStyle: 'face',
    moods: ['⚔️', '🛡️', '🔥', '✨'],
    quips: ['前方侦测到史莱姆气息，全员戒备！', '这把小剑今天手感极佳！', '哼，这区区迷宫岂能难倒本勇者！', '守护公园和平的担子就交给我吧！'],
  },
  {
    id: 'knight',
    label: '皇家小骑士 🛡️（联动皇冠+圆盾）',
    description: '自动佩戴小皇冠与圆盾，护卫伙伴、正步巡逻，仪式感满满。',
    linkedProps: ['mini-crown', 'mini-shield'],
    defaultGait: 'march',
    photoPose: 'salute',
    photoMood: 'relaxed',
    photoLine: '小骑士向镜头致敬！护驾完毕！🛡️',
    photoStyle: 'face',
    moods: ['🛡️', '👑', '⭐', '🫡'],
    quips: ['阁下请放心，四周安全无异常！', '护卫任务进行中，闲人免进~', '挺直腰板，保持骑士风度！', '随时听候调遣！'],
  },
  {
    id: 'idol',
    label: '舞台显眼包 🎤（联动荧光棒）',
    description: '自动拿应援荧光棒，占领中央广场跳舞，看到镜头秒切营业模式。',
    linkedProps: ['glow-wand'],
    defaultGait: 'dance',
    photoPose: 'peace-idol',
    photoMood: 'happy',
    photoLine: '镜头这边！C 位出道就靠这张啦！✨',
    photoStyle: 'face',
    moods: ['🎵', '⭐', '💖', '🎤'],
    quips: ['广场就是我的专属打歌舞台~', '掌声在哪里？荧光棒举起来！', '今天状态一百分，多给我几个特写！', '来一段即兴副歌律动！'],
  },
  {
    id: 'angel',
    label: '软萌小天使 👼（联动小光环）',
    description: '自动悬浮头顶小光环，轻盈小碎步漫游，散发治愈泡泡。',
    linkedProps: ['halo'],
    defaultGait: 'float-gliding',
    photoPose: 'head-tilt',
    photoMood: 'happy',
    photoLine: '愿这张照片给你带来一整天好运呀~ 👼',
    photoStyle: 'face',
    moods: ['👼', '✨', '🌸', '💛'],
    quips: ['今天的微风暖暖的，好治愈呀~', '偷偷洒一点幸运星光给你 ✨', '大家都要开开心心的哦！', '花朵好像在冲我笑呢~'],
  },
  {
    id: 'explorer',
    label: '夜间探险家 🔦（联动手电筒）',
    description: '自动手持真实聚光手电筒，爱钻隧道、爬楼梯、探索每个角落。',
    linkedProps: ['flashlight'],
    defaultGait: 'walk',
    photoPose: 'wave',
    photoMood: 'happy',
    photoLine: '新地标打卡成功！探险日志 +1！🔦',
    photoStyle: 'face',
    moods: ['🔦', '🧭', '🗺️', '👀'],
    quips: ['让我照照看，前面隧道里藏了啥！', '高处视野真好，记入公园地图！', '这束手电光在晚上超帅的！', '探险永不止步，出发！'],
  },
  {
    id: 'royal',
    label: '优雅小贵族 👑（联动小皇冠）',
    description: '自动佩戴小金冠，走优雅猫步，举止从容，爱品茶赏景。',
    linkedProps: ['mini-crown'],
    defaultGait: 'catwalk',
    photoPose: 'hips',
    photoMood: 'relaxed',
    photoLine: '嗯，光线尚可，准许你多拍几张 👑',
    photoStyle: 'face',
    moods: ['👑', '✨', '🫖', '🌹'],
    quips: ['优雅，永不过时。', '这片广场勉强配得上我的猫步~', '下午茶时间快到了吧？', '保持从容，切忌毛毛躁躁。'],
  },
  {
    id: 'energetic',
    label: '活力运动健将 ⚡',
    description: '精力无限！雀跃蹦跳、跑道冲刺、追沙滩球，一刻都停不下来。',
    linkedProps: [],
    defaultGait: 'skip',
    photoPose: 'cheer',
    photoMood: 'happy',
    photoLine: '耶！！拍我拍我！元气满满！✌️',
    photoStyle: 'face',
    moods: ['⚡', '⚽', '🔥', '💨'],
    quips: ['冲呀！今天微信步数必须第一！', '接球接球！看我一脚世界波！', '跑起来风呼呼的，太爽啦！', '谁来跟我比一圈跑道？'],
  },
  {
    id: 'shy',
    label: '社恐躲猫猫 🫣',
    description: '怕生可爱，偏爱安静角落，人或镜头靠近就害羞低头退避。',
    linkedProps: [],
    defaultGait: 'sneak',
    photoPose: 'shy',
    photoMood: 'surprised',
    photoLine: '呜…镜头靠太近了啦…别拍我…🫣',
    photoStyle: 'shy-away',
    moods: ['💦', '🫣', '🌿', '💭'],
    quips: ['呜…靠得有点近了…', '躲在花箱后面应该看不见我吧…', '这里好安静，适合偷偷发呆~', '欸、是在叫我吗？好紧张…'],
  },
  {
    id: 'curious',
    label: '好奇小侦探 🔍',
    description: '对一切都充满好奇，爱凑近围观伙伴、检查摆件和各处机关。',
    linkedProps: [],
    defaultGait: 'walk',
    photoPose: 'head-tilt',
    photoMood: 'surprised',
    photoLine: '诶？这个镜头里面能看到我吗？👀',
    photoStyle: 'face',
    moods: ['❓', '👀', '🔍', '💡'],
    quips: ['咦，这个东西是怎么放出来的？', '你在干嘛呀，带我一起看嘛！', '那边好像有新情况，我去瞧瞧！', '让我近距离研究一下~'],
  },
  {
    id: 'chill',
    label: '佛系摸鱼王 ☕',
    description: '主打一个松弛感，散步两分钟就要找长椅坐下吹风喝茶。',
    linkedProps: [],
    defaultGait: 'walk',
    photoPose: 'wave',
    photoMood: 'relaxed',
    photoLine: '随便拍啦，拍完记得发我一张~ ☕',
    photoStyle: 'face',
    moods: ['☕', '🍃', '😌', '☁️'],
    quips: ['运动五分钟，长椅坐半小时。', '慢慢走才看得到风景嘛~', '吹着微风发呆，这就是人生啊。', '卷不动了，今天选择摸鱼！'],
  },
  {
    id: 'tsundere',
    label: '嘴硬傲娇怪 😤',
    description: '嘴上说别理我，却总在附近保持距离偷偷看你，爱抱胸耍酷。',
    linkedProps: [],
    defaultGait: 'swagger',
    photoPose: 'arms-crossed',
    photoMood: 'angry',
    photoLine: '哼，才不是特意站好配合你拍的！',
    photoStyle: 'face',
    moods: ['😤', '💢', '👀', '💗'],
    quips: ['别误会，我只是顺路走到你旁边的！', '哼，你要是想摸头……也不是不行啦。', '看什么看，本大爷帅得很自然好吧！', '才没有在等你呢，走快点！'],
  },
  {
    id: 'sleepy',
    label: '迷糊瞌睡虫 💤',
    description: '随时犯困的梦游步态，走几步就打哈欠，一看到椅子就秒坐。',
    linkedProps: [],
    defaultGait: 'drowsy',
    photoPose: 'shy',
    photoMood: 'relaxed',
    photoLine: '哈欠…拍好了吗…我想回去打盹了…💤',
    photoStyle: 'face',
    moods: ['💤', '🌙', '🥱', '☁️'],
    quips: ['哈欠…再让我睡五分钟嘛…', '走路好累，前面那张椅子在召唤我…', '呼呼…这里风好软，像被窝一样…', '刚才说到哪了？我好像走神了…'],
  },
  {
    id: 'prankster',
    label: '公园整活王 😜',
    description: '停不下来的乐子人！摇摆步、滑步、乱踢球，开拍照还会冲来抢镜！',
    linkedProps: [],
    defaultGait: 'swagger',
    photoPose: 'cheer',
    photoMood: 'happy',
    photoLine: '嘿嘿抢镜成功！！Surprise！😜',
    photoStyle: 'photobomb',
    moods: ['😜', '🎉', '💥', '🤣'],
    quips: ['看我这招无敌滑步漂移！', '嘿嘿，把球踢到对面去！', '有人在拍照吗？让我蹭个 C 位！', '今天也要整点新花活！'],
  },
  {
    id: 'foodie',
    label: '干饭奶茶星人 🧋',
    description: '走哪儿都惦记着冰奶茶和夜宵，快乐雀跃步，幸福感爆棚。',
    linkedProps: [],
    defaultGait: 'skip',
    photoPose: 'peace-idol',
    photoMood: 'happy',
    photoLine: '拍完收工！今天必须加双份珍珠！🧋',
    photoStyle: 'face',
    moods: ['🧋', '🍜', '🍰', '😋'],
    quips: ['逛完这圈能去喝三分糖波霸奶茶吗？', '闻到烤串和拉面的香味了！', '消耗了十卡路里，奖励自己一块小蛋糕！', '干饭魂永不熄灭！'],
  },
];

const AUTO_ASSIGN_ORDER: readonly PersonalityId[] = [
  'hero', 'idol', 'angel', 'prankster', 'shy', 'explorer', 'knight',
  'energetic', 'tsundere', 'chill', 'foodie', 'royal', 'curious', 'sleepy',
];

export function pickAutoPersonality(existing: readonly PersonalityId[]): PersonalityId {
  const used = new Set(existing);
  const unused = AUTO_ASSIGN_ORDER.filter(id => !used.has(id));
  const pool = unused.length ? unused : AUTO_ASSIGN_ORDER;
  return pool[Math.floor(Math.random() * pool.length)];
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
    subtitle: '体力告急时的互相甩锅日常（加长版）',
    lines: [
      { speakerSlot: 0, text: '说好今天跑五圈的，怎么才半圈你就往长椅上靠了？', mood: 'surprised' },
      { speakerSlot: 1, text: '这不叫偷懒，这叫“高强度间歇性恢复”，懂不懂科学健身啊！', mood: 'relaxed' },
      { speakerSlot: 0, text: '你那叫高强度间歇性摆烂好吧……喘得像台开了十年的老风扇。', mood: 'happy' },
      { speakerSlot: 1, text: '喂！你看刚才那阵风那么大，逆风跑一圈等于平时跑三圈！', mood: 'angry' },
      { speakerSlot: 0, text: '那顺风那半圈你怎么也没见跑快啊，慢得像在逛早市。', mood: 'happy' },
      { speakerSlot: 1, text: '那是……我在欣赏公园新铺的石板路！做人不能只顾着埋头赶路！', mood: 'relaxed' },
      { speakerSlot: 0, text: '行行行，歪理全让你占完了。再给你三十秒，必须起身！', mood: 'angry' },
      { speakerSlot: 1, text: '嘘！你看广场那边有颗沙滩球，咱改成踢球行不行？也算有氧！', mood: 'happy' },
      { speakerSlot: 0, text: '……咳，那行吧，正好我鞋带也松了，踢完球顺便买杯冰豆浆。', mood: 'relaxed' },
      { speakerSlot: 1, text: '早说嘛！我就知道你其实也早想摸鱼了哈哈！', mood: 'happy' },
    ],
  },
  {
    id: 'hero-quest',
    title: '小勇者的公园大冒险',
    subtitle: '中二病发作但十分可爱的出征日常（加长版）',
    lines: [
      { speakerSlot: 0, text: '站住！前方就是传说中的三道石墙迷宫，本勇者要亲自探路！', mood: 'happy' },
      { speakerSlot: 1, text: '呃……那不是公园北边绕两步就能走出来的矮墙花坛吗？', mood: 'surprised' },
      { speakerSlot: 0, text: '别拆台啊！剑都拔出来了，气氛都烘托到这了，快配合我一下！', mood: 'angry' },
      { speakerSlot: 1, text: '好好好，英勇无畏的勇者大人，请问我们的最终 Boss 是谁？', mood: 'happy' },
      { speakerSlot: 0, text: '就是盘踞在浅水池塘旁边那三片荷叶——不对，是刚才那只史莱姆！', mood: 'happy' },
      { speakerSlot: 1, text: '那你刚才踩进浅水池溅得满脚水花，也是勇者的必经试炼吗？', mood: 'surprised' },
      { speakerSlot: 0, text: '那叫“水之洗礼”！一般人想体验还没有这个觉悟呢！', mood: 'relaxed' },
      { speakerSlot: 1, text: '噗，行吧！那勇者大人，通关迷宫之后有什么战利品呀？', mood: 'happy' },
      { speakerSlot: 0, text: '咳……打完这场仗就去买冰奶茶！今天我请客，加双份珍珠！', mood: 'happy' },
      { speakerSlot: 1, text: '冲鸭！！为了双份珍珠，我现在比你更像勇者！', mood: 'happy' },
    ],
  },
  {
    id: 'maze-lost',
    title: '迷宫路痴互怼',
    subtitle: '原地转三圈还死不承认的经典戏码（加长版）',
    lines: [
      { speakerSlot: 0, text: '等等，脚下这块珊瑚色地砖我是不是三分钟前刚踩过？', mood: 'surprised' },
      { speakerSlot: 1, text: '不可能！我的方向感向来跟高精度导航一样稳！', mood: 'relaxed' },
      { speakerSlot: 0, text: '那你解释一下为啥咱俩又回到起点牌子前面大眼瞪小眼了？', mood: 'angry' },
      { speakerSlot: 1, text: '那是……设计师故意把路修成莫比乌斯环的！绝不是我带错路！', mood: 'surprised' },
      { speakerSlot: 0, text: '三道墙总共才四个拐角，你是怎么精准把每个死胡同都打卡一遍的？', mood: 'angry' },
      { speakerSlot: 1, text: '这叫“全图探索度 100%”！强迫症玩家看到没走过的岔路会难受的！', mood: 'happy' },
      { speakerSlot: 0, text: '合着我陪你在这儿当人肉扫地机器人呢？腿都走酸了！', mood: 'surprised' },
      { speakerSlot: 1, text: '别急别急，前面左转肯定就是出口——哎呀怎么又是一面墙？', mood: 'surprised' },
      { speakerSlot: 0, text: '信你个鬼，把指挥权交出来，我现在就开自动寻路带你出去！', mood: 'happy' },
      { speakerSlot: 1, text: '好嘛好嘛，下次我负责在后面喊加油，绝不乱指路了！', mood: 'relaxed' },
    ],
  },
  {
    id: 'photo-shoot',
    title: '广场营业摆拍中',
    subtitle: '毛毛出片现场的真实幕后吐槽（加长版）',
    lines: [
      { speakerSlot: 0, text: '快快快，这边逆光绝了！你往左挪半步，别挡着我耳朵！', mood: 'happy' },
      { speakerSlot: 1, text: '我这姿势会不会太僵了啊？感觉像刚充完电的展示模型。', mood: 'surprised' },
      { speakerSlot: 0, text: '没事，稍微歪个头笑一下——对对对！别眨眼，三、二、一！', mood: 'happy' },
      { speakerSlot: 1, text: '等等刚才一阵微风把我毛吹乱了！这张不算，重来重来！', mood: 'surprised' },
      { speakerSlot: 0, text: '其实飘起来那瞬间还挺有电影感的，要不再开个柔光滤镜试试？', mood: 'happy' },
      { speakerSlot: 1, text: '那必须的！再把焦距拉近一点，我要那种杂志封面的高级感！', mood: 'relaxed' },
      { speakerSlot: 0, text: '好家伙要求真多，来，双手叉腰看镜头，表情别太严肃！', mood: 'happy' },
      { speakerSlot: 1, text: '拍好了吗我脸都笑酸了，快给我看看有没有把我拍矮！', mood: 'surprised' },
      { speakerSlot: 0, text: '哈哈放心，低角度仰拍给你拉得气场两米八，直接能当头像！', mood: 'happy' },
      { speakerSlot: 1, text: '耶！顺便导一张透明立绘出来，我要拿去做表情包！', mood: 'happy' },
    ],
  },
  {
    id: 'night-chat',
    title: '深夜路灯下闲聊',
    subtitle: '微风与萤火虫里的温柔小吐槽（加长版）',
    lines: [
      { speakerSlot: 0, text: '今晚的风吹着好舒服呀，连萤火虫都跑出来凑热闹了。', mood: 'relaxed' },
      { speakerSlot: 1, text: '是啊，白天跑道上闹哄哄的，晚上安静下来感觉整个世界都是咱俩的。', mood: 'happy' },
      { speakerSlot: 0, text: '而且你发现没有，路灯亮起来以后，池塘水面反光还挺好看的。', mood: 'relaxed' },
      { speakerSlot: 1, text: '嗯，就是刚才有只萤火虫差点撞我鼻尖上，吓了我一小跳。', mood: 'happy' },
      { speakerSlot: 0, text: '诶你说，屏幕外面那个人现在是不是也在偷偷看着咱们笑？', mood: 'surprised' },
      { speakerSlot: 1, text: '肯定在！说不定刚还顺手给我点了好几下摸头呢，耳朵都快被撸热了。', mood: 'happy' },
      { speakerSlot: 0, text: '哈哈，要是平时累了，能来这儿看看咱们瞎晃悠放松一下也挺好的。', mood: 'relaxed' },
      { speakerSlot: 1, text: '对呀，不管今天顺不顺利，至少在这个小公园里永远有好天气和好朋友。', mood: 'happy' },
      { speakerSlot: 0, text: '那我们也朝镜头挥挥手打个招呼吧——晚安啦，今天也辛苦了！', mood: 'happy' },
      { speakerSlot: 1, text: '早点休息别熬夜哦，明天再来找我们玩！', mood: 'relaxed' },
    ],
  },
  {
    id: 'ball-banter',
    title: '草地踢球菜鸡互啄',
    subtitle: '一脚世界波踢进池塘的惨案（加长版）',
    lines: [
      { speakerSlot: 0, text: '看好！接我这脚无敌旋风世界波——哎呀踢歪了！！', mood: 'surprised' },
      { speakerSlot: 1, text: '大哥，你这球直接拐弯飞去池塘里喂荷叶了啊！', mood: 'surprised' },
      { speakerSlot: 0, text: '意外意外！刚才突然刮了一阵邪风把球吹偏了，真的！', mood: 'relaxed' },
      { speakerSlot: 1, text: '微风滑块明明才开了一点点好吧！你就是瞄准系统没校准！', mood: 'angry' },
      { speakerSlot: 0, text: '胡说！刚才明明是草皮太滑，我差点来个原地滑步劈叉！', mood: 'surprised' },
      { speakerSlot: 1, text: '行行行，别找借口了，老规矩：谁踢飞的谁去捡！', mood: 'happy' },
      { speakerSlot: 0, text: '那你可得在这儿乖乖守门，不许趁我捡球的时候偷把球门移走！', mood: 'angry' },
      { speakerSlot: 1, text: '谁会用 Gizmo 偷偷移球门啊……不过你一提醒我倒真想试试哈哈！', mood: 'happy' },
      { speakerSlot: 0, text: '喂！！不许作弊！球捡回来了，看我这脚必杀低射！', mood: 'happy' },
      { speakerSlot: 1, text: '来吧！这次我保证用脸——不对，用脚给你稳稳拦下来！', mood: 'happy' },
    ],
  },
  {
    id: 'shrine-fortune',
    title: '樱花树下抽签玄学',
    subtitle: '大吉与凶之间的强行挽尊（加长版）',
    lines: [
      { speakerSlot: 0, text: '快看我抽到了大吉！上面说今天宜摸鱼、宜喝奶茶、宜暴富！', mood: 'happy' },
      { speakerSlot: 1, text: '真的假的？哪家神社签文写“宜摸鱼”的啊你别瞎编！', mood: 'surprised' },
      { speakerSlot: 0, text: '翻译一下差不多就是这个意思嘛，精神领会到位就行！', mood: 'happy' },
      { speakerSlot: 1, text: '行，那我也诚心摇一个——樱花神明保佑，给个超大吉吧！', mood: 'relaxed' },
      { speakerSlot: 0, text: '快念快念，上面写了啥？怎么表情突然凝固了？', mood: 'happy' },
      { speakerSlot: 1, text: '……“末吉：今日切忌与损友打赌”。呃，这签好像有点太准了。', mood: 'surprised' },
      { speakerSlot: 0, text: '哈哈哈哈！那咱俩刚才打赌谁先跑过红桥，你岂不是稳输？', mood: 'happy' },
      { speakerSlot: 1, text: '不算不算！抽签之前立的赌约不具备法律效力，我要申请重抽！', mood: 'angry' },
      { speakerSlot: 0, text: '哪有重抽的！赶紧把签绑树枝上，然后请我喝杯樱花拿铁消消灾！', mood: 'happy' },
      { speakerSlot: 1, text: '好嘛好嘛，就当花钱买平安了，走，红桥那边拍照去！', mood: 'relaxed' },
    ],
  },
  {
    id: 'cyber-ramen',
    title: '赛博天台深夜拉面局',
    subtitle: '霓虹灯下的灵魂宵夜拷问（加长版）',
    lines: [
      { speakerSlot: 0, text: '都十一点半了，霓虹招牌一亮我肚子就开始抗议了……', mood: 'relaxed' },
      { speakerSlot: 1, text: '刚才是谁信誓旦旦说晚上坚决不吃碳水的来着？', mood: 'surprised' },
      { speakerSlot: 0, text: '那是十点钟的我说的！现在十一点半的我宣布那份承诺作废！', mood: 'angry' },
      { speakerSlot: 1, text: '好家伙，一个半小时就完成了自我迭代，很赛博朋克啊。', mood: 'happy' },
      { speakerSlot: 0, text: '你闻闻这拉面摊飘过来的豚骨汤味儿，忍得住的根本不是碳基生物！', mood: 'happy' },
      { speakerSlot: 1, text: '其实……我刚才路过天桥的时候也偷偷咽了两次口水。', mood: 'surprised' },
      { speakerSlot: 0, text: '哈哈哈早说嘛！老板，来两碗特浓叉烧拉面，溏心蛋加双份！', mood: 'happy' },
      { speakerSlot: 1, text: '我那碗要多加葱花和海苔，再顺便配两串烤鸡皮！', mood: 'happy' },
      { speakerSlot: 0, text: '吃完咱就在天台吹吹夜风看霓虹，减肥的事交给明天的自己吧！', mood: 'relaxed' },
      { speakerSlot: 1, text: '赞成！明天的自己一定精力充沛、热爱跑步！', mood: 'happy' },
    ],
  },
  {
    id: 'camp-jokes',
    title: '森林篝火冷笑话大会',
    subtitle: '烤棉花糖时的降温冷笑话（加长版）',
    lines: [
      { speakerSlot: 0, text: '篝火这么暖和，我给大家讲个冷笑话降降温吧！', mood: 'happy' },
      { speakerSlot: 1, text: '我有种非常不祥的预感……你确定不先专心烤你的棉花糖吗？', mood: 'surprised' },
      { speakerSlot: 0, text: '问：一只毛毛走进图书馆，为什么要踮着脚走？', mood: 'happy' },
      { speakerSlot: 1, text: '因为……怕脚步声太大吵到别人？', mood: 'relaxed' },
      { speakerSlot: 0, text: '错！因为界面里不小心被切成了“踮脚 · 静音步道”！', mood: 'happy' },
      { speakerSlot: 1, text: '……好冷，快把篝火再添两根柴，我鸡皮疙瘩起来了！', mood: 'surprised' },
      { speakerSlot: 0, text: '别走啊还有第二个！为什么小勇者从来不迷路？', mood: 'happy' },
      { speakerSlot: 1, text: '因为他开了自动寻路？', mood: 'relaxed' },
      { speakerSlot: 0, text: '不对，是因为他开了“无视目标”，走到哪儿都算通关！', mood: 'happy' },
      { speakerSlot: 1, text: '哈哈哈这个居然有点好笑！快看你棉花糖烤焦啦，别讲了快吃！', mood: 'surprised' },
    ],
  },
  {
    id: 'milk-tea-debate',
    title: '当代冰奶茶纠结实录',
    subtitle: '全糖少冰还是三分糖去冰的世纪辩论（加长版）',
    lines: [
      { speakerSlot: 0, text: '点奶茶啦！我要三分糖少冰加椰果，你呢？', mood: 'happy' },
      { speakerSlot: 1, text: '三分糖？那不就跟喝刷锅水差不多嘛，必须七分糖正常冰才够灵魂！', mood: 'surprised' },
      { speakerSlot: 0, text: '你懂什么！三分糖才能喝出茶香，顺便心理安慰自己不会长胖！', mood: 'angry' },
      { speakerSlot: 1, text: '一边加双份芝士奶盖一边说怕长胖，你这逻辑真硬核啊。', mood: 'happy' },
      { speakerSlot: 0, text: '奶盖是蛋白质，不算糖！科学的事情你少管！', mood: 'angry' },
      { speakerSlot: 1, text: '那我这杯里的珍珠是用木薯做的，四舍五入也算粗粮健康餐咯？', mood: 'happy' },
      { speakerSlot: 0, text: '……听你这么一说突然觉得好有道理，那我也加一份黑糖波霸！', mood: 'surprised' },
      { speakerSlot: 1, text: '哈哈哈我就知道！甜度要不要顺便升级到五分糖？', mood: 'happy' },
      { speakerSlot: 0, text: '成交！反正今天在公园走这么多步，热量早就抵消了！', mood: 'happy' },
      { speakerSlot: 1, text: '干杯！快乐水万岁！', mood: 'happy' },
    ],
  },
  {
    id: 'tsundere-vs-idol',
    title: '傲娇与显眼包的日常斗嘴',
    subtitle: '谁才是公园人气王（加长版）',
    lines: [
      { speakerSlot: 0, text: '喂！你别老拿那根荧光棒在我眼前晃来晃去的，晃花眼了！', mood: 'angry' },
      { speakerSlot: 1, text: '诶嘿嘿，明明你刚才偷偷跟着我的节拍踩点了吧，我都看见啦~', mood: 'happy' },
      { speakerSlot: 0, text: '胡、胡说！那是地砖有点滑，我只是在找平衡好吗！', mood: 'surprised' },
      { speakerSlot: 1, text: '那你刚才背过去偷偷练招手姿势，也是在活动肩周炎吗？', mood: 'happy' },
      { speakerSlot: 0, text: '你这家伙眼睛怎么这么尖……再说我就把你荧光棒藏树后面去！', mood: 'angry' },
      { speakerSlot: 1, text: '好啦好啦不逗你啦，其实你刚才抱胸耍酷那一下超级上镜的！', mood: 'happy' },
      { speakerSlot: 0, text: '咳……那、那当然，本大爷天生就是主角脸，用不着刻意营业。', mood: 'relaxed' },
      { speakerSlot: 1, text: '那下一首双人舞你站我旁边好不好？我分你一半 C 位镜头！', mood: 'happy' },
      { speakerSlot: 0, text: '哼……看在你诚心邀请的份上，我就勉为其难陪你跳一段吧！', mood: 'relaxed' },
      { speakerSlot: 1, text: '耶！就知道你最好啦，音乐起！', mood: 'happy' },
    ],
  },
  {
    id: 'knight-guard-oops',
    title: '小骑士护驾翻车现场',
    subtitle: '认认真真但迷迷糊糊的护卫日常（加长版）',
    lines: [
      { speakerSlot: 0, text: '报告！本骑士刚才围绕广场巡逻三圈，成功驱离了一颗可疑沙滩球！', mood: 'happy' },
      { speakerSlot: 1, text: '……那颗球是我刚买来玩的，你一脚给它踢进树丛里了啊！', mood: 'surprised' },
      { speakerSlot: 0, text: '咳咳！它刚才滚动速度极快，疑似对本方人员构成威胁！', mood: 'angry' },
      { speakerSlot: 1, text: '它那是被风吹的！而且你刚才正步走得太认真，还顺脚踢飞了两个雪糕筒！', mood: 'surprised' },
      { speakerSlot: 0, text: '那是……战术清场！确保护卫通道畅通无阻！', mood: 'relaxed' },
      { speakerSlot: 1, text: '好好好，英勇的小骑士，那刚才躲在花箱后面偷瞄的是谁呀？', mood: 'happy' },
      { speakerSlot: 0, text: '那是隐蔽侦察！顺便系了一下有点松的鞋带……', mood: 'surprised' },
      { speakerSlot: 1, text: '噗，行啦，现在能不能劳驾骑士大人帮我把沙滩球捡回来呀？', mood: 'happy' },
      { speakerSlot: 0, text: '包在我身上！这就开启冲刺模式——诶呀小皇冠差点飞了！', mood: 'surprised' },
      { speakerSlot: 1, text: '慢点跑扶好帽子哈哈，安全第一！', mood: 'happy' },
    ],
  },
  {
    id: 'weekend-bed',
    title: '周末赖床哲学课',
    subtitle: '起不来床的狡辩艺术与终极妥协',
    lines: [
      { speakerSlot: 0, text: '太阳都晒到头顶了，你不是说周末要早起出来晒太阳吗？', mood: 'surprised' },
      { speakerSlot: 1, text: '我在被窝里进行了长达两小时的深度冥想，精神已经先来公园了。', mood: 'relaxed' },
      { speakerSlot: 0, text: '怪不得你现在走路还一副梦游步的样子，眼睛睁开了吗？', mood: 'happy' },
      { speakerSlot: 1, text: '睁开了一半……另一半还在充电中，请勿拍打喂食。', mood: 'relaxed' },
      { speakerSlot: 0, text: '别睡别睡！你看公园今天风这么舒服，走两步就清醒了！', mood: 'happy' },
      { speakerSlot: 1, text: '前面那张木长椅看起来好软，要不咱坐那儿把周末哲学讨论完？', mood: 'relaxed' },
      { speakerSlot: 0, text: '你要是现在坐上去，我敢打赌三秒钟后你头顶就会冒出睡觉气泡！', mood: 'surprised' },
      { speakerSlot: 1, text: '怎么可能，我意志力很强的……除非旁边再配一杯热可可。', mood: 'happy' },
      { speakerSlot: 0, text: '好吧，算我输了！走，先去买热可可，喝完陪我玩一局木头人！', mood: 'happy' },
      { speakerSlot: 1, text: '成交！为了热可可，我现在电量立刻恢复到 80%！', mood: 'happy' },
    ],
  },
  {
    id: 'park-workout',
    title: '公园自律三分钟',
    subtitle: '立下魔鬼训练 flag 到当场投降的全过程',
    lines: [
      { speakerSlot: 0, text: '今天开始执行魔鬼训练计划：高抬腿一百个、冲刺两圈、独木桥十趟！', mood: 'happy' },
      { speakerSlot: 1, text: '哇塞听起来好热血！那我负责在旁边拿荧光棒给你喊加油！', mood: 'happy' },
      { speakerSlot: 0, text: '不行，好兄弟有福同享有难同当，你也得一起练！', mood: 'angry' },
      { speakerSlot: 1, text: '诶？！我刚才只是路过顺口夸了一句啊！', mood: 'surprised' },
      { speakerSlot: 0, text: '少废话，一二一、一二一！膝盖抬高点，别划水！', mood: 'happy' },
      { speakerSlot: 1, text: '呼……呼……这才过去四十秒，为什么感觉像跑完了一场马拉松？', mood: 'surprised' },
      { speakerSlot: 0, text: '……说实话，我小腿也有点发抖了，是不是咱们热身太猛了？', mood: 'surprised' },
      { speakerSlot: 1, text: '专家都说了，过度训练容易受伤，循序渐进才是王道！', mood: 'relaxed' },
      { speakerSlot: 0, text: '有道理！那今天的魔鬼训练就先圆满达成第一阶段，散步放松去！', mood: 'happy' },
      { speakerSlot: 1, text: '哈哈哈自律三分钟，奖励自己休息三小时，完美！', mood: 'happy' },
    ],
  },
  {
    id: 'hero-interview',
    title: '勇者团离谱招新',
    subtitle: '中二勇者面试新队友的爆笑谈判',
    lines: [
      { speakerSlot: 0, text: '欢迎来到公园勇者团面试现场！请先展示一下你的绝招！', mood: 'happy' },
      { speakerSlot: 1, text: '我的绝招是……可以在长椅上一秒入睡，并且绝不抢队友镜头。', mood: 'relaxed' },
      { speakerSlot: 0, text: '呃，听起来战斗力不太行啊，那你会挥剑或者举盾吗？', mood: 'surprised' },
      { speakerSlot: 1, text: '不会，但我会精准记住全城最好喝的五家奶茶店营业时间！', mood: 'happy' },
      { speakerSlot: 0, text: '……等一下，这属于极其稀缺的后勤战略人才啊！', mood: 'surprised' },
      { speakerSlot: 1, text: '而且我还会开手电筒照路、会找迷宫出口、还能帮你拍出片合照！', mood: 'happy' },
      { speakerSlot: 0, text: '太强了！那请问你对入团福利有什么要求吗？', mood: 'happy' },
      { speakerSlot: 1, text: '每天工作不超过半小时，其余时间自由逛公园，每周报销两杯奶茶！', mood: 'relaxed' },
      { speakerSlot: 0, text: '成交！我现在宣布任命你为勇者团副团长兼首席摸鱼官！', mood: 'happy' },
      { speakerSlot: 1, text: '合作愉快团长！那咱现在就下班喝奶茶去吧！', mood: 'happy' },
    ],
  },
  {
    id: 'rainy-shelter',
    title: '雨天屋檐下闲聊',
    subtitle: '躲雨时的慢节奏治愈对话',
    lines: [
      { speakerSlot: 0, text: '哇，好像快起雾下雨了，幸好这儿风景朦朦胧胧的还挺好看。', mood: 'relaxed' },
      { speakerSlot: 1, text: '我其实还蛮喜欢这种凉爽天气的，吹着风一点都不闷。', mood: 'happy' },
      { speakerSlot: 0, text: '要是一会儿真的下雨了，咱们就在隧道屋顶或者神社檐下听雨吧。', mood: 'relaxed' },
      { speakerSlot: 1, text: '听起来好舒服，再配点白噪音，感觉能发呆一整个下午。', mood: 'relaxed' },
      { speakerSlot: 0, text: '对了，你平时心情不太好的时候，都会干嘛呀？', mood: 'surprised' },
      { speakerSlot: 1, text: '就随便走走呀，看看树、踢踢球、或者找朋友讲两句没营养的废话。', mood: 'happy' },
      { speakerSlot: 0, text: '哈哈，那我现在就在陪你讲没营养的废话，是不是心情好多了？', mood: 'happy' },
      { speakerSlot: 1, text: '嗯！有人一起犯傻的时候，好像什么烦恼都会变小一半。', mood: 'happy' },
      { speakerSlot: 0, text: '那约好了，以后不管晴天还是雨天，随时来广场集合！', mood: 'happy' },
      { speakerSlot: 1, text: '拉钩！不许放鸽子哦！', mood: 'happy' },
    ],
  },
  {
    id: 'missing-ball',
    title: '沙滩球失踪悬案',
    subtitle: '悬疑侦探式互相甩锅大会',
    lines: [
      { speakerSlot: 0, text: '大事件！广场上那颗薄荷绿沙滩球不见了！全员原地别动！', mood: 'surprised' },
      { speakerSlot: 1, text: '你先别演名侦探了，刚才最后碰球的人明明就是你自己吧？', mood: 'angry' },
      { speakerSlot: 0, text: '胡说！根据脚印分析，它一定是被某个神秘的整活王偷偷拖走了！', mood: 'happy' },
      { speakerSlot: 1, text: '可今天在场的除了我就只有你啊……等等，你看那边草丛里反光的是啥？', mood: 'surprised' },
      { speakerSlot: 0, text: '真相只有一个——凶手就是……刚才那阵大风！', mood: 'happy' },
      { speakerSlot: 1, text: '少来！刚才明明是你一脚把它踢飞，还顺手点了 Gizmo 把它拖到天上！', mood: 'angry' },
      { speakerSlot: 0, text: '咳咳，那叫“空间物理实验”，看看它落下来能弹几下嘛！', mood: 'surprised' },
      { speakerSlot: 1, text: '结果弹到围栏外面找不着了对不对？快点去按一下重置沙滩球！', mood: 'happy' },
      { speakerSlot: 0, text: '嘿嘿，按完它就瞬移回广场啦！破案速度史上最快！', mood: 'happy' },
      { speakerSlot: 1, text: '服了你了大侦探，下次再乱丢球我就把你小皇冠藏起来！', mood: 'happy' },
    ],
  },
  {
    id: 'fireworks-wish',
    title: '星夜烟火的约定',
    subtitle: '热闹又温柔的许愿与年终闲聊',
    lines: [
      { speakerSlot: 0, text: '哇，夜景模式下抬头看星空，气氛一下子就浪漫起来了！', mood: 'happy' },
      { speakerSlot: 1, text: '是呀，感觉马上就要有烟花在天边炸开一样，荧光棒都准备好了！', mood: 'happy' },
      { speakerSlot: 0, text: '趁着现在萤火虫还在飞，咱们每人许一个愿望吧！', mood: 'relaxed' },
      { speakerSlot: 1, text: '那我先许：希望以后天天都能吃到好吃的，永远不用早起！', mood: 'happy' },
      { speakerSlot: 0, text: '哈哈好朴实！我的愿望是希望咱们这个小世界越来越热闹，多来几位新伙伴！', mood: 'happy' },
      { speakerSlot: 1, text: '对呀！人多了就能一起玩抢椅子、打史莱姆、还能排一整支广场舞团！', mood: 'happy' },
      { speakerSlot: 0, text: '也祝屏幕外面正在看我们的你，新的一年顺顺利利、天天开心！', mood: 'happy' },
      { speakerSlot: 1, text: '烦恼全消、好运爆棚、想做的事全都成功！', mood: 'happy' },
      { speakerSlot: 0, text: '来，倒数三二一，一起跳起来庆祝一下吧！', mood: 'happy' },
      { speakerSlot: 1, text: '三、二、一——耶！！干杯！✨', mood: 'happy' },
    ],
  },
];

// Autopilot changes goals repeatedly. Keep the selected VRMA across those changes.
function applyPersonalityGait(character: CharacterController, style: LocomotionStyle, source: 'manual' | 'auto' = 'auto'): void {
  const selected = character.locomotionStyle;
  if (source === 'auto' && (selected === 'default' || isVrmaLocomotionStyle(selected)) && character.loadedAnimationKeys.length) return;
  character.setLocomotion(style);
}

interface PersonalityState {
  personality: PersonalityId;
  timer: number;
  goal: THREE.Vector3 | null;
  chaseBall: boolean;
  sitBench: BenchSpot | null;
  quipCooldown: number;
}

const LANDMARK_SPOTS: Record<string, THREE.Vector3[]> = {
  track: [new THREE.Vector3(-15.2, 0, 0), new THREE.Vector3(-11, 0, -7.3), new THREE.Vector3(-6.8, 0, 0), new THREE.Vector3(-11, 0, 7.3)],
  garden: [new THREE.Vector3(7.4, 0, 1.5), new THREE.Vector3(11.2, 0, 4.6), new THREE.Vector3(14.8, 0, 0.5), new THREE.Vector3(9.0, 0, -0.5)],
  curious: [new THREE.Vector3(0, 0, -6.9), new THREE.Vector3(10, 0, -5.6), new THREE.Vector3(0.2, 0, 7.8), new THREE.Vector3(-13, 0, -13.5), new THREE.Vector3(10.5, 0, 11.4)],
  plaza: [new THREE.Vector3(0, 0, 0), new THREE.Vector3(2.4, 0, 1.8), new THREE.Vector3(-2.4, 0, 1.6), new THREE.Vector3(0, 0, -2.5), new THREE.Vector3(3.2, 0, -1.8)],
};

export class PersonalityAndTheater {
  private readonly states = new Map<string, PersonalityState>();
  readonly bubbles = new Map<string, BubbleMessage>();
  dialogueLoop = false;
  private readonly photoReactedIds = new Set<string>();
  private readonly photoSavedPoses = new Map<string, PosePresetId>();
  private wasPhotoMode = false;
  private activeDialogue: {
    scriptTitle: string;
    lines: DialogueLine[];
    index: number;
    elapsed: number;
    lineDuration: number;
    participants: CharacterController[];
    activeSpeaker: CharacterController | null;
    activeListener: CharacterController | null;
    allowLoop: boolean;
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

  getSpec(personality: PersonalityId): PersonalitySpec {
    return PERSONALITIES.find(p => p.id === personality) ?? PERSONALITIES[0];
  }

  setPersonality(character: CharacterController, personality: PersonalityId, source: 'manual' | 'auto' = 'manual'): PersonalitySpec {
    const spec = this.getSpec(personality);
    if (personality === 'none') {
      this.states.delete(character.id);
      character.externalGoal = null;
      character.externalActivity = null;
      return spec;
    }
    this.states.set(character.id, {
      personality,
      timer: 0.4,
      goal: null,
      chaseBall: false,
      sitBench: null,
      quipCooldown: 3 + Math.random() * 4,
    });
    if (character.loaded) {
      applyPersonalityGait(character, spec.defaultGait, source);
    }
    if (spec.moods.length) {
      this.pushBubble(character.id, spec.moods[0], 2.0, true);
    }
    return spec;
  }

  removeCharacter(characterId: string): void {
    this.states.delete(characterId);
    this.bubbles.delete(characterId);
    this.photoReactedIds.delete(characterId);
    this.photoSavedPoses.delete(characterId);
  }

  pushBubble(characterId: string, text: string, duration = 3.2, emoji = false): void {
    this.bubbles.set(characterId, { characterId, text, emoji, remaining: duration, duration });
  }

  startDialogue(
    script: DialogueScript | { title: string; lines: DialogueLine[] },
    characters: CharacterController[],
    onLineStart?: (speaker: CharacterController, line: DialogueLine) => void,
    allowLoop = true,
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
      allowLoop,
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
    if (dlg.activeSpeaker?.expressions) dlg.activeSpeaker.expressions.speaking = false;
    dlg.index += 1;
    if (dlg.index >= dlg.lines.length) {
      if (this.dialogueLoop && dlg.allowLoop) {
        dlg.index = 0;
      } else {
        this.activeDialogue = null;
        return;
      }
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

  /**
   * When Photo Mode is turned on, each character reacts uniquely to seeing the camera lens
   * according to their personality!
   */
  updatePhotoModeReactions(
    photoMode: boolean,
    delta: number,
    characters: CharacterController[],
    camera: THREE.Camera,
    getPosePreset: (charId: string) => PosePresetId,
    setPosePreset: (charId: string, preset: PosePresetId) => void,
  ): void {
    if (!photoMode) {
      if (this.wasPhotoMode) {
        for (const [charId, prevPose] of this.photoSavedPoses) {
          setPosePreset(charId, prevPose);
        }
        for (const c of characters) {
          if (c.externalActivity === '看镜头摆拍中 📸' || c.externalActivity === '冲向镜头抢镜！😜') {
            c.externalGoal = null;
            c.externalActivity = null;
          }
        }
        this.photoSavedPoses.clear();
        this.photoReactedIds.clear();
        this.wasPhotoMode = false;
      }
      return;
    }

    this.wasPhotoMode = true;
    const camPos = camera.getWorldPosition(new THREE.Vector3());
    const camForward = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const dt = Math.min(delta, 0.05);

    for (const c of characters) {
      if (!c.loaded || c.manipulating) continue;
      const toChar = c.position.clone().sub(camPos).setY(0);
      const dist = toChar.length();
      if (dist > 16 || dist < 0.2) continue;
      const inView = toChar.clone().normalize().dot(camForward) > 0.35;
      if (!inView) continue;

      const spec = this.getSpec(this.getPersonality(c.id));
      if (!this.photoReactedIds.has(c.id)) {
        this.photoReactedIds.add(c.id);
        this.photoSavedPoses.set(c.id, getPosePreset(c.id));
        setPosePreset(c.id, spec.photoPose);
        c.triggerReaction(spec.photoMood, 3.8);
        this.pushBubble(c.id, spec.photoLine, 3.2, false);
      }

      if (spec.photoStyle === 'photobomb' && dist > 1.9 && !c.sitting) {
        // Prankster runs right up to photobomb the lens!
        const bombSpot = camPos.clone().addScaledVector(camForward, 1.85);
        bombSpot.y = 0;
        applyPersonalityGait(c, 'sprint');
        c.externalGoal = bombSpot;
        c.externalStopDistance = 0.25;
        c.externalActivity = '冲向镜头抢镜！😜';
      } else {
        c.externalGoal = null;
        c.externalActivity = '看镜头摆拍中 📸';
        const faceYaw = Math.atan2(camPos.x - c.position.x, camPos.z - c.position.z);
        const targetYaw = spec.photoStyle === 'shy-away' ? faceYaw + 0.65 : faceYaw;
        const diff = targetYaw - c.root.rotation.y;
        c.root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 6);
      }
    }
  }

  update(
    delta: number,
    characters: CharacterController[],
    cameraPos: THREE.Vector3,
    benches: readonly BenchSpot[],
    getNearestBall: (pos: THREE.Vector3) => THREE.Vector3 | null,
    isParkMap: boolean,
    onLineStart?: (speaker: CharacterController, line: DialogueLine) => void,
  ): void {
    const dt = Math.min(delta, 0.05);

    for (const [id, b] of this.bubbles) {
      b.remaining -= dt;
      if (b.remaining <= 0) this.bubbles.delete(id);
    }

    if (this.activeDialogue) {
      this.activeDialogue.elapsed += dt;
      if (this.activeDialogue.elapsed >= this.activeDialogue.lineDuration) {
        this.advanceDialogue(onLineStart);
      }
    }

    if (this.wasPhotoMode) return;

    for (const c of characters) {
      if (!c.loaded || c.manipulating || c.routeActive || c.frozen) continue;
      const state = this.states.get(c.id);
      if (!state || state.personality === 'none') continue;
      if (c.joystick.length() > 0.08) continue;

      const spec = this.getSpec(state.personality);
      state.timer -= dt;
      state.quipCooldown -= dt;

      // Shy flees when camera comes too close
      if (state.personality === 'shy') {
        const camDist = Math.hypot(c.position.x - cameraPos.x, c.position.z - cameraPos.z);
        if (camDist < 2.6) {
          const awayX = c.position.x - cameraPos.x;
          const awayZ = c.position.z - cameraPos.z;
          const len = Math.max(0.01, Math.hypot(awayX, awayZ));
          state.goal = new THREE.Vector3(
            THREE.MathUtils.clamp(c.position.x + (awayX / len) * 4.5, -14, 14),
            0,
            THREE.MathUtils.clamp(c.position.z + (awayZ / len) * 4.5, -14, 14),
          );
          applyPersonalityGait(c, 'sneak');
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
        if (dist < 0.85 && !c.sitting) {
          c.sitAt(state.sitBench.position, state.sitBench.yaw);
          this.pushBubble(c.id, state.personality === 'sleepy' ? '💤' : '☕', 2.6, true);
        }
      }

      if (state.timer <= 0) {
        if (c.sitting) c.standUp();
        state.chaseBall = false;
        state.sitBench = null;
        this.pickNextAutopilotGoal(c, state, spec, characters, benches, getNearestBall, isParkMap);
      }

      if (state.quipCooldown <= 0 && !this.bubbles.has(c.id) && !this.activeDialogue) {
        state.quipCooldown = 8 + Math.random() * 9;
        if (Math.random() < 0.5 && spec.moods.length) {
          const mood = spec.moods[Math.floor(Math.random() * spec.moods.length)];
          this.pushBubble(c.id, mood, 2.2, true);
        } else if (spec.quips.length) {
          const quip = spec.quips[Math.floor(Math.random() * spec.quips.length)];
          this.pushBubble(c.id, quip, 3.0, false);
        }
      }
    }
  }

  private randomOpenSpot(isParkMap: boolean, radius = 9): THREE.Vector3 {
    const r = isParkMap ? radius : Math.min(radius, 7.5);
    const a = Math.random() * Math.PI * 2;
    const d = 1.5 + Math.random() * r;
    return new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d);
  }

  private pickNextAutopilotGoal(
    c: CharacterController,
    state: PersonalityState,
    spec: PersonalitySpec,
    allCharacters: CharacterController[],
    benches: readonly BenchSpot[],
    getNearestBall: (pos: THREE.Vector3) => THREE.Vector3 | null,
    isParkMap: boolean,
  ): void {
    const roll = Math.random();
    const others = allCharacters.filter(o => o.loaded && o.id !== c.id);

    if (state.personality === 'energetic' || state.personality === 'prankster') {
      if (roll < 0.48 && getNearestBall(c.position)) {
        state.chaseBall = true;
        applyPersonalityGait(c, state.personality === 'prankster' ? 'skate' : 'run');
        state.timer = 7 + Math.random() * 4;
        return;
      }
      const spot = isParkMap && roll < 0.8
        ? LANDMARK_SPOTS.track[Math.floor(Math.random() * LANDMARK_SPOTS.track.length)].clone()
        : this.randomOpenSpot(isParkMap, 10);
      applyPersonalityGait(c, state.personality === 'prankster' ? (roll < 0.65 ? 'swagger' : 'backward') : (roll < 0.6 ? 'skip' : 'sprint'));
      state.goal = spot;
      c.externalGoal = spot;
      c.externalStopDistance = 0.4;
      c.externalActivity = state.personality === 'prankster' ? '公园整活中 😜' : '活力冲刺中 ⚡';
      state.timer = 6 + Math.random() * 5;
      return;
    }

    if (state.personality === 'hero' || state.personality === 'knight') {
      if (state.personality === 'knight' && others.length && roll < 0.5) {
        const vip = others[Math.floor(Math.random() * others.length)];
        const guardSpot = vip.position.clone().add(new THREE.Vector3(1.1, 0, 0.8));
        applyPersonalityGait(c, 'march');
        c.externalGoal = guardSpot;
        c.externalStopDistance = 0.55;
        c.externalActivity = `护卫 ${vip.displayName} 🛡️`;
        state.timer = 6 + Math.random() * 4;
        return;
      }
      const spot = isParkMap && roll < 0.65
        ? LANDMARK_SPOTS.curious[Math.floor(Math.random() * LANDMARK_SPOTS.curious.length)].clone()
        : this.randomOpenSpot(isParkMap, 8);
      applyPersonalityGait(c, state.personality === 'hero' ? 'hero-stride' : 'march');
      c.externalGoal = spot;
      c.externalStopDistance = 0.45;
      c.externalActivity = state.personality === 'hero' ? '勇者巡逻冒险中 ⚔️' : '皇家巡逻中 🛡️';
      state.timer = 7 + Math.random() * 5;
      return;
    }

    if (state.personality === 'chill' || state.personality === 'sleepy') {
      if (roll < 0.62 && benches.length) {
        const b = benches[Math.floor(Math.random() * benches.length)];
        state.sitBench = b;
        applyPersonalityGait(c, state.personality === 'sleepy' ? 'drowsy' : 'walk');
        c.externalGoal = b.position.clone();
        c.externalStopDistance = 0.5;
        c.externalActivity = `去${b.label}打盹`;
        state.timer = 11 + Math.random() * 6;
        return;
      }
      const spot = this.randomOpenSpot(isParkMap, 5);
      applyPersonalityGait(c, state.personality === 'sleepy' ? 'drowsy' : 'walk');
      c.externalGoal = spot;
      c.externalStopDistance = 0.45;
      c.externalActivity = state.personality === 'sleepy' ? '迷糊梦游中 💤' : '佛系散步中 ☕';
      state.timer = 7 + Math.random() * 4;
      return;
    }

    if (state.personality === 'idol' || state.personality === 'royal' || state.personality === 'angel') {
      const spot = LANDMARK_SPOTS.plaza[Math.floor(Math.random() * LANDMARK_SPOTS.plaza.length)].clone();
      applyPersonalityGait(c, spec.defaultGait);
      c.externalGoal = spot;
      c.externalStopDistance = 0.3;
      c.externalActivity = state.personality === 'idol' ? '舞台营业中 🎤' : state.personality === 'royal' ? '优雅走猫步 👑' : '轻盈漫游中 👼';
      if (roll < 0.4) c.triggerReaction('happy', 2.2);
      state.timer = 6 + Math.random() * 5;
      return;
    }

    if (state.personality === 'curious' || state.personality === 'tsundere') {
      if (others.length && roll < 0.55) {
        const friend = others[Math.floor(Math.random() * others.length)];
        const keepDist = state.personality === 'tsundere' ? 2.1 : 1.15;
        applyPersonalityGait(c, spec.defaultGait);
        c.externalGoal = friend.position.clone();
        c.externalStopDistance = keepDist;
        c.externalActivity = state.personality === 'tsundere' ? `傲娇偷看 ${friend.displayName}` : `好奇观察 ${friend.displayName}`;
        state.timer = 6 + Math.random() * 4;
        return;
      }
    }

    const spot = isParkMap && state.personality === 'shy'
      ? LANDMARK_SPOTS.garden[Math.floor(Math.random() * LANDMARK_SPOTS.garden.length)].clone()
      : this.randomOpenSpot(isParkMap, 8);
    applyPersonalityGait(c, spec.defaultGait);
    c.externalGoal = spot;
    c.externalStopDistance = 0.45;
    c.externalActivity = `${spec.label.split(' ')[0]}自由探索`;
    state.timer = 7 + Math.random() * 5;
  }
}
