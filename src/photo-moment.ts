import { Matrix4, type PerspectiveCamera } from 'three';
import { icon } from './hud-icons';

/** Pause the animation clock independently of gameplay pause; orbit and export still work. */
export class PhotoMoment {
  private readonly hold = document.getElementById('freeze-photo')!;
  private readonly replay = document.getElementById('replay-event')!;
  private readonly view = new Matrix4();
  private readonly projection = new Matrix4();
  private dirty = true;
  frozen = false;

  constructor(onReplay: () => void) {
    this.hold.addEventListener('click', () => this.pause(!this.frozen));
    this.replay.addEventListener('click', () => {
      this.pause(false);
      onReplay();
    });
    document.addEventListener('visibilitychange', () => this.invalidate());
    window.addEventListener('resize', () => this.invalidate());
    document.getElementById('stage')!.addEventListener('webglcontextrestored', () => this.invalidate());
  }

  reset(event?: string) {
    this.pause(false);
    this.replay.hidden = !event;
    this.replay.title = '重播' + (event || '场景事件');
    this.replay.setAttribute('aria-label', this.replay.title);
    this.replay.querySelector('span')!.textContent = event ?? '';
  }

  pause(frozen: boolean) {
    this.frozen = frozen;
    const label = frozen ? '继续' : '定格';
    const span = document.createElement('span');
    span.textContent = label;
    this.hold.title = label + '画面';
    this.hold.setAttribute('aria-pressed', String(frozen));
    this.hold.setAttribute('aria-label', this.hold.title);
    this.hold.replaceChildren(icon(frozen ? 'play' : 'pause'), span);
    this.invalidate();
  }

  invalidate() { this.dirty = true; }

  // A still view can stay in the compositor until the lens moves or the canvas is resized.
  needsRender(camera: PerspectiveCamera) {
    camera.updateMatrix();
    if (!this.dirty && this.view.equals(camera.matrix) && this.projection.equals(camera.projectionMatrix)) return false;
    this.view.copy(camera.matrix);
    this.projection.copy(camera.projectionMatrix);
    this.dirty = false;
    return true;
  }
}
