import { icon } from './hud-icons';
import type { PosePresetId } from './pose-editor';

const byId = (id: string) => document.getElementById(id)!;
const buttons = (selector: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector));

/** One drawer at a time leaves the rest of the stage available for camera controls. */
export function setupHud() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) el.prepend(icon(el.dataset.icon!));
  const workspace = byId('workspace');
  const panels = Array.from(document.querySelectorAll<HTMLElement>('.drawer'));
  const triggers = buttons('[aria-controls]');
  const panes = Array.from(document.querySelectorAll<HTMLElement>('.tab-pane'));
  const tabs = buttons('[data-tab]');
  const poses = buttons('[data-pose]');
  const stage = byId('stage');
  let current = '';
  let opener: HTMLElement | null = null;
  function close(restoreFocus = false) {
    for (const panel of panels) panel.hidden = true;
    for (const pane of panes) pane.hidden = true;
    for (const btn of triggers) btn.setAttribute('aria-expanded', 'false');
    current = '';
    if (restoreFocus) opener?.focus({ preventScroll: true });
    opener = null;
  }
  function open(btn: HTMLButtonElement, target: string) {
    close();
    current = target;
    opener = btn;
    for (const trigger of triggers) {
      if (trigger.getAttribute('aria-controls') === current) trigger.setAttribute('aria-expanded', 'true');
    }
    const panel = byId(current);
    if (panel.dataset.pane) {
      const tab = tabs.find(item => item.dataset.tab === panel.dataset.pane)!;
      const title = byId('panel-title');
      title.textContent = tab.textContent;
      title.prepend(icon(tab.dataset.icon!));
      workspace.hidden = false;
    }
    panel.hidden = false;
    if (btn.matches(':focus-visible')) {
      panel.closest<HTMLElement>('.drawer')?.querySelector<HTMLButtonElement>('.close')?.focus({ preventScroll: true });
    }
  }
  for (const panel of panels) {
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'close';
    x.setAttribute('aria-label', '收起面板');
    x.append(icon('close'));
    x.addEventListener('click', () => close(true));
    panel.querySelector('.drawer-heading')!.append(x);
  }
  for (const btn of triggers) {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('aria-controls')!;
      if (current === target) close();
      else open(btn, target);
      if (btn.id === 'map-toggle' || btn.id === 'active-actor') byId(target).scrollTop = 0;
    });
  }
  byId('more-poses').addEventListener('click', event => {
    open(event.currentTarget as HTMLButtonElement, 'pane-wardrobe');
    byId('pose-heading').scrollIntoView({ block: 'start' });
    byId('pose-preset').focus({ preventScroll: true });
  });
  const preset = byId('pose-preset') as HTMLSelectElement;
  for (const btn of poses) {
    btn.addEventListener('click', () => {
      preset.value = preset.value === btn.dataset.pose ? 'none' : btn.dataset.pose!;
      preset.dispatchEvent(new Event('change'));
    });
  }
  byId('quick-follow').addEventListener('click', () => byId('follow-camera').click());
  byId('ar-place').addEventListener('click', () => byId('place-character').click());
  // Return keyboard movement to the stage after pointer-driven shortcuts.
  for (const btn of buttons('.tools button, .emotes [data-pose], #jump, #audio-toggle, .close')) {
    btn.addEventListener('click', event => {
      if (event.detail > 0) stage.focus({ preventScroll: true });
    });
  }
  return {
    close,
    escape() {
      if (!current) return false;
      close(true);
      return true;
    },
    aiming() {
      return current === 'pane-actors' || current === 'pane-sandbox';
    },
    syncPose(id: PosePresetId) {
      for (const btn of poses) btn.setAttribute('aria-pressed', String(btn.dataset.pose === id));
    },
  };
}
