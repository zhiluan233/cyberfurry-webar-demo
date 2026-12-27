import type { DirectionalLight, WebGLRenderer } from 'three';
import type { AtmosphereController } from './atmosphere';
import type { IllustratedRenderer } from './illustrated-renderer';
import { QUALITY_CHOICES, RenderBudget, readQuality, type QualityChoice } from './render-budget';

export function deviceBudget() {
  const touch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches);
  const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const limited = (device.deviceMemory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4 || device.connection?.saveData === true;
  return new RenderBudget(touch, limited, readQuality());
}

/** Own the drawing buffer only in the ordinary preview. XR supplies its own framebuffer. */
export class Display {
  private readonly selector = document.querySelector<HTMLSelectElement>('#performance-mode')!;
  private readonly status = document.getElementById('performance-status')!;

  constructor(
    readonly budget: RenderBudget,
    private readonly renderer: WebGLRenderer,
    private readonly sun: DirectionalLight,
    private readonly art: IllustratedRenderer,
    private readonly atmosphere: AtmosphereController,
  ) {
    for (const [id, label] of Object.entries(QUALITY_CHOICES)) this.selector.add(new Option(label, id));
    this.selector.value = budget.choice;
    this.selector.addEventListener('change', () => {
      budget.select(this.selector.value as QualityChoice);
      try { localStorage.setItem('cyberfurry.quality', budget.choice); } catch { /* In-memory selection still works. */ }
      this.apply();
    });
    renderer.shadowMap.autoUpdate = false;
    document.addEventListener('visibilitychange', () => budget.resetTiming());
    renderer.domElement.addEventListener('webglcontextrestored', () => this.apply());
    this.apply();
  }

  private ratio(capture = false) {
    return this.budget.pixelRatio(innerWidth, innerHeight, devicePixelRatio, capture) * this.atmosphere.pixelScale;
  }

  apply() {
    if (this.renderer.xr.isPresenting) return;
    const spec = this.budget.profile;
    const shadow = this.sun.shadow;
    if (shadow.mapSize.x !== spec.shadow) {
      shadow.map?.dispose();
      shadow.map = null;
      shadow.mapSize.setScalar(spec.shadow);
      const radius = spec.radius;
      Object.assign(shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius });
      shadow.camera.updateProjectionMatrix();
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.art.setLean(spec.lean);
    this.renderer.setDrawingBufferSize(innerWidth, innerHeight, this.ratio());
    const { width, height } = this.renderer.domElement;
    const cap = this.budget.choice === 'eco' ? ' · 最高 30 帧' : '';
    const model = this.budget.compactModel ? '轻量版' : '完整版';
    this.status.textContent = `${spec.label} · ${width} × ${height} · ${spec.shadow} 阴影${cap}。下次载入内置角色时使用${model}。`;
  }

  begin(time: number, recording: boolean) {
    if (this.renderer.xr.isPresenting) {
      this.renderer.shadowMap.needsUpdate = true;
      return true;
    }
    if (document.hidden || !this.budget.frameDue(time)) return false;
    if (this.selector.disabled !== recording) this.selector.disabled = recording;
    if (this.budget.shadowDue(time)) this.renderer.shadowMap.needsUpdate = true;
    return true;
  }

  observe(seconds: number, recording: boolean) {
    if (!recording && !this.renderer.xr.isPresenting && this.budget.observe(seconds)) this.apply();
  }

  capture(recording: boolean, draw: () => void) {
    const renderer = this.renderer;
    const ratio = renderer.getPixelRatio();
    const target = this.ratio(true);
    const resize = !recording && !renderer.xr.isPresenting && target > ratio;
    try {
      if (resize) renderer.setPixelRatio(target);
      renderer.shadowMap.needsUpdate = true;
      this.art.setLean(false);
      draw();
    } finally {
      if (resize) renderer.setPixelRatio(ratio);
      this.art.setLean(this.budget.profile.lean);
      // A transparent cutout hides scenery in the shadow pass, too.
      renderer.shadowMap.needsUpdate = true;
    }
  }
}
