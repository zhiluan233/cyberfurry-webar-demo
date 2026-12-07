import * as THREE from 'three';
import type { CharacterController, ReactionKind } from './character-controller';
import type { LocomotionStyle } from './locomotion';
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
      { speakerSlot: 1, text: '好好好，勇者大人！那通关以后能去买冰奶茶吗？', mood: 'happy' },
      { speakerSlot: 0, text: '咳……打完这场仗就去！今天我请客，加双份珍珠！', mood: 'happy' },
    ],
  },
  {
    id: 'maze-lost',
    title: '迷宫路痴互怼',
    subtitle: '原地转三圈还死不承认的经典戏码',
    lines: [
      { speakerSlot: 0, text: '等等，脚下这块地砖我是不是三分钟前刚踩过？', mood: 'surprised' },
      { speakerSlot: 1, text: '不可能！我的方向感向来跟高精度导航一样稳！', mood: 'relaxed' },
      { speakerSlot: 0, text: '那你解释一下为啥咱俩又回到起点牌子前面大眼瞪小眼了？', mood: 'angry' },
      { speakerSlot: 1, text: '那是……设计师故意把路修成莫比乌斯环的！绝不是我带错路！', mood: 'surprised' },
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
      { speakerSlot: 1, text: '是啊，白天跑道上闹哄哄的，晚上安静下来感觉整个世界都是咱俩的。', mood: 'happy' },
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
  {
    id: 'shrine-fortune',
    title: '樱花树下抽签玄学',
    subtitle: '大吉与凶之间的强行挽尊',
    lines: [
      { speakerSlot: 0, text: '快看我抽到了大吉！上面说今天宜摸鱼、宜喝奶茶、宜暴富！', mood: 'happy' },
      { speakerSlot: 1, text: '真的假的？哪家神社签文写“宜摸鱼”的啊你别瞎编！', mood: 'surprised' },
      { speakerSlot: 0, text: '哈哈意思差不多啦！轮到你了，快抽一个看看手气！', mood: 'happy' },
      { speakerSlot: 1, text: '……“末吉：今日切忌与损友打赌”。呃，这签好像有点太准了。', mood: 'surprised' },
      { speakerSlot: 0, text: '哈哈哈哈！那赶紧绑树枝上，然后请我喝杯樱花拿铁消消灾！', mood: 'happy' },
    ],
  },
  {
    id: 'cyber-ramen',
    title: '赛博天台深夜拉面局',
    subtitle: '霓虹灯下的灵魂宵夜拷问',
    lines: [
      { speakerSlot: 0, text: '都十一点半了，霓虹招牌一亮我肚子就开始抗议了……', mood: 'relaxed' },
      { speakerSlot: 1, text: '刚才是谁信誓旦旦说晚上坚决不吃碳水的来着？', mood: 'surprised' },
      { speakerSlot: 0, text: '那是十点钟的我说的！现在十一点半的我宣布那份承诺作废！', mood: 'angry' },
      { speakerSlot: 1, text: '行吧行吧，老板来两碗叉烧拉面，溏心蛋加双份！', mood: 'happy' },
      { speakerSlot: 0, text: '还是你懂我！吃完咱再在天桥上吹吹风消食！', mood: 'happy' },
    ],
  },
  {
    id: 'camp-jokes',
    title: '森林篝火冷笑话大会',
    subtitle: '烤棉花糖时的降温冷笑话',
    lines: [
      { speakerSlot: 0, text: '篝火这么暖和，我给大家讲个冷笑话降降温吧！', mood: 'happy' },
      { speakerSlot: 1, text: '我有种非常不祥的预感……你确定不先专心烤你的棉花糖吗？', mood: 'surprised' },
      { speakerSlot: 0, text: '问：一只毛毛走进图书馆，为什么要踮着脚走？', mood: 'happy' },
      { speakerSlot: 1, text: '因为……怕吵到别人？', mood: 'relaxed' },
      { speakerSlot: 0, text: '错！因为界面里不小心被切成了“踮脚 · 静音步道”！', mood: 'happy' },
      { speakerSlot: 1, text: '……好冷，快把篝火再添两根柴，我鸡皮疙瘩起来了！', mood: 'surprised' },
    ],
  },
  {
    id: 'milk-tea-debate',
    title: '当代冰奶茶纠结实录',
    subtitle: '全糖少冰还是三分糖去冰的世纪辩论',
    lines: [
      { speakerSlot: 0, text: '点奶茶啦！我要三分糖少冰加椰果，你呢？', mood: 'happy' },
      { speakerSlot: 1, text: '三分糖？那不就跟喝刷锅水差不多嘛，必须七分糖正常冰才够灵魂！', mood: 'surprised' },
      { speakerSlot: 0, text: '你懂什么！三分糖才能喝出茶香，顺便心理安慰自己不会长胖！', mood: 'angry' },
      { speakerSlot: 1, text: '一边加双份芝士奶盖一边说怕长胖，你这逻辑真硬核啊。', mood: 'happy' },
      { speakerSlot: 0, text: '闭嘴！反正今天走这么多步，热量早就抵消了！下单下单！', mood: 'happy' },
    ],
  },
  {
    id: 'tsundere-vs-idol',
    title: '傲娇与显眼包的日常斗嘴',
    subtitle: '谁才是公园人气王',
    lines: [
      { speakerSlot: 0, text: '喂！你别老拿那根荧光棒在我眼前晃来晃去的，晃花眼了！', mood: 'angry' },
      { speakerSlot: 1, text: '诶嘿嘿，明明你刚才偷偷跟着我的节拍踩点了吧，我都看见啦~', mood: 'happy' },
      { speakerSlot: 0, text: '胡、胡说！那是地砖有点滑，我只是在找平衡好吗！', mood: 'surprised' },
      { speakerSlot: 1, text: '好啦好啦，那下一首双人舞你站我旁边，我分你半边镜头！', mood: 'happy' },
      { speakerSlot: 0, text: '哼……看在你诚心邀请的份上，我就勉为其难陪你跳一段吧！', mood: 'relaxed' },
    ],
  },
  {
    id: 'knight-guard-oops',
    title: '小骑士护驾翻车现场',
    subtitle: '认认真真但迷迷糊糊的护卫日常',
    lines: [
      { speakerSlot: 0, text: '报告！本骑士刚才围绕广场巡逻三圈，成功驱离了一颗可疑沙滩球！', mood: 'happy' },
      { speakerSlot: 1, text: '……那颗球是我刚买来玩的，你一脚给它踢进树丛里了啊！', mood: 'surprised' },
      { speakerSlot: 0, text: '咳咳！它刚才滚动速度极快，疑似对本方人员构成威胁！', mood: 'angry' },
      { speakerSlot: 1, text: '好好好，英勇的小骑士，现在能不能帮我把球捡回来呀？', mood: 'happy' },
      { speakerSlot: 0, text: '包在我身上！这就开启冲刺模式——诶呀小皇冠差点飞了！', mood: 'surprised' },
    ],
  },
];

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

  setPersonality(character: CharacterController, personality: PersonalityId): PersonalitySpec {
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
      character.setLocomotion(spec.defaultGait);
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
        c.setLocomotion('sprint');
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
        c.setLocomotion(state.personality === 'prankster' ? 'skate' : 'run');
        state.timer = 7 + Math.random() * 4;
        return;
      }
      const spot = isParkMap && roll < 0.8
        ? LANDMARK_SPOTS.track[Math.floor(Math.random() * LANDMARK_SPOTS.track.length)].clone()
        : this.randomOpenSpot(isParkMap, 10);
      c.setLocomotion(state.personality === 'prankster' ? (roll < 0.65 ? 'swagger' : 'backward') : (roll < 0.6 ? 'skip' : 'sprint'));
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
        c.setLocomotion('march');
        c.externalGoal = guardSpot;
        c.externalStopDistance = 0.55;
        c.externalActivity = `护卫 ${vip.displayName} 🛡️`;
        state.timer = 6 + Math.random() * 4;
        return;
      }
      const spot = isParkMap && roll < 0.65
        ? LANDMARK_SPOTS.curious[Math.floor(Math.random() * LANDMARK_SPOTS.curious.length)].clone()
        : this.randomOpenSpot(isParkMap, 8);
      c.setLocomotion(state.personality === 'hero' ? 'hero-stride' : 'march');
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
        c.setLocomotion(state.personality === 'sleepy' ? 'drowsy' : 'walk');
        c.externalGoal = b.position.clone();
        c.externalStopDistance = 0.5;
        c.externalActivity = `去${b.label}打盹`;
        state.timer = 11 + Math.random() * 6;
        return;
      }
      const spot = this.randomOpenSpot(isParkMap, 5);
      c.setLocomotion(state.personality === 'sleepy' ? 'drowsy' : 'walk');
      c.externalGoal = spot;
      c.externalStopDistance = 0.45;
      c.externalActivity = state.personality === 'sleepy' ? '迷糊梦游中 💤' : '佛系散步中 ☕';
      state.timer = 7 + Math.random() * 4;
      return;
    }

    if (state.personality === 'idol' || state.personality === 'royal' || state.personality === 'angel') {
      const spot = LANDMARK_SPOTS.plaza[Math.floor(Math.random() * LANDMARK_SPOTS.plaza.length)].clone();
      c.setLocomotion(spec.defaultGait);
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
        c.setLocomotion(spec.defaultGait);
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
    c.setLocomotion(spec.defaultGait);
    c.externalGoal = spot;
    c.externalStopDistance = 0.45;
    c.externalActivity = `${spec.label.split(' ')[0]}自由探索`;
    state.timer = 7 + Math.random() * 5;
  }
}
