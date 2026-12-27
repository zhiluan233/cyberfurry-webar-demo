import { checkModelContainer } from './model-file';

// Neutral head attitude in radians, weight over one foot, and the sleeve
// clearance for the procedural gait. VRMA tracks keep their own timing and pose.
function stance(pitch: number, yaw: number, tilt: number, lean: number, clearance: number) {
  return { pitch, yaw, tilt, lean, clearance };
}

/** Original VRM 1.0 cast. Only load the requested actor, never a whole wardrobe at startup. */
export const COMPANIONS = [
  { id: 'yuki', stance: stance(.012, .16, -.082, 1, .18), name: '雪岚', height: 1.65, breadth: 1, species: '白狐', role: '巡游信使', color: '#a4d9f7', tail: [-0.74, 0.19, 2.25] },
  { id: 'natsu', stance: stance(-.05, -.12, .076, -.75, .22), name: '栀夏', height: 1.39, breadth: 1.12, species: '小熊猫', role: '灯塔领航员', color: '#ffb475', tail: [-0.64, 0.28, 2.7] },
  { id: 'luna', stance: stance(.034, .14, .095, -.8, .225), name: '铃月', height: 1.72, breadth: .91, species: '垂耳兔', role: '极光观测员', color: '#e4bbfc', tail: [-0.14, 0.20, 3.4] },
  { id: 'yan', stance: stance(-.062, .09, -.026, .33, .15), name: '青砚', height: 1.86, breadth: 1.06, species: '青龙', role: '云涧守望者', color: '#8edac5', tail: [-0.76, 0.20, 1.86] },
  { id: 'ishi', stance: stance(.04, -.08, .059, .42, .30), name: '砾川', height: 1.57, breadth: 1.34, species: '棕熊', role: '山屋烘焙师', color: '#e6ad73', tail: [-.19, .15, 2.3] },
  { id: 'saku', stance: stance(.062, -.07, -.017, .18, .18), name: '朔风', height: 1.94, breadth: 1.12, species: '灰狼', role: '雪线救援员', color: '#99bce3', tail: [-.72, .16, 1.68] },
  { id: 'kora', stance: stance(-.07, .15, -.105, 1.2, .21), name: '曜斑', height: 1.64, breadth: 1.21, species: '孟加拉虎', role: '街头鼓手', color: '#ff9863', tail: [-.62, .32, 2.78] },
  { id: 'nagi', stance: stance(.048, -.11, .062, -.66, .28), name: '穗宁', height: 1.82, breadth: .91, species: '梅花鹿', role: '林间采药师', color: '#bad595', tail: [-.27, .18, 2.24] },
  { id: 'sora', stance: stance(-.05, .18, .025, -.23, .15), name: '澄羽', height: 1.68, breadth: .97, species: '翠鸟', role: '滑翔飞行员', color: '#58d8e5', tail: [-.38, .14, 2.63] },
  { id: 'puff', stance: stance(-.04, -.1, -.113, .68, .36), name: '泡芙', height: 1.28, breadth: 1.11, species: '六角螈', role: '珊瑚研究员', color: '#ffb4d3', tail: [-.63, .35, 2.12] },
] as const;

export type Companion = typeof COMPANIONS[number];

export async function loadCompanionFile(actor: Companion, compact: boolean): Promise<File> {
  const url = './assets/models/' + actor.id + (compact ? '.mobile' : '') + '.vrm';
  try {
    // A deployment can replace the mesh behind a stable filename.
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    // Some static hosts serve the HTML entry instead of a 404 on a missing file.
    await checkModelContainer(blob);
    return new File([blob], actor.name + '.vrm', { type: 'model/gltf-binary' });
  } catch (error) {
    if (!compact) throw error;
    console.warn('移动版模型载入失败，尝试完整版', url, error);
    return loadCompanionFile(actor, false);
  }
}

export function portraitImage(actor: Companion) {
  const image = new Image();
  image.src = './assets/portraits/' + actor.id + '.webp';
  image.alt = '';
  image.decoding = 'async';
  image.style.setProperty('--tint', actor.color);
  return image;
}

/** The cards stay mounted so selecting a companion doesn't move keyboard focus. */
export function createCompanionPicker(container: HTMLElement, choose: (companion: Companion) => void) {
  const cards = COMPANIONS.map(actor => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.companion = actor.id;
    button.style.setProperty('--tint', actor.color);
    const title = document.createElement('strong');
    title.textContent = actor.name;
    const subtitle = document.createElement('small');
    subtitle.textContent = actor.species;
    const action = document.createElement('i');
    button.append(portraitImage(actor), title, subtitle, action);
    button.addEventListener('click', () => choose(actor));
    container.append(button);
    return { actor, button, action };
  });
  return (party: ReadonlySet<Companion>, selected?: Companion, swap = false) => {
    for (const { actor, button, action } of cards) {
      const current = selected === actor;
      const present = party.has(actor);
      const label = current ? '当前角色' : present ? '切换至' : swap ? '原地换成' : '加入队伍';
      action.textContent = present ? '✓' : swap ? '⇄' : '+';
      button.title = label + ' · ' + actor.name + ' · ' + actor.role;
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(current));
      button.classList.toggle('in-party', present);
    }
  };
}
