/** Original VRM 1.0 cast. Only load the requested actor, never a whole wardrobe at startup. */
export const COMPANIONS = [
  { id: 'yuki', name: '雪岚', species: '白狐', role: '巡游信使', color: '#a4d9f7', tail: [-0.74, 0.19, 2.25] },
  { id: 'natsu', name: '栀夏', species: '小熊猫', role: '灯塔领航员', color: '#ffb475', tail: [-0.64, 0.28, 2.7] },
  { id: 'luna', name: '铃月', species: '垂耳兔', role: '极光观测员', color: '#e4bbfc', tail: [-0.14, 0.20, 3.4] },
  { id: 'yan', name: '青砚', species: '青龙', role: '云涧守望者', color: '#8edac5', tail: [-0.76, 0.20, 1.86] },
] as const;

export type Companion = typeof COMPANIONS[number];

export async function loadCompanionFile(actor: Companion, compact: boolean): Promise<File> {
  const url = './assets/models/' + actor.id + (compact ? '.mobile' : '') + '.vrm';
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    // Some static hosts serve the HTML entry instead of a 404 on a missing file.
    const header = new DataView(await blob.slice(0, 12).arrayBuffer());
    if (header.byteLength < 12 || header.getUint32(0, true) !== 0x46546c67 ||
      header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== blob.size) {
      throw new Error('VRM 文件无效或下载不完整');
    }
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
