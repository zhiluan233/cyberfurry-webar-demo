import type { DirectionalLight, WebGLRenderer } from 'three';
import type { AtmosphereController } from './atmosphere';
import type { IllustratedRenderer } from './illustrated-renderer';
import { QUALITY_CHOICES, RenderBudget, readQuality, type QualityChoice } from './render-budget';

export function deviceBudget() {
  // iPadOS in desktop mode reports MacIntel, even with a trackpad connected.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const touch = ios || matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches);
  const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  // iOS can report only four logical cores on a Retina phone. Let measured
  // frame time, not that hint alone, decide whether it needs a smaller buffer.
  const limited = (device.deviceMemory ?? 8) <= 4 || (!ios && navigator.hardwareConcurrency <= 4) ||
    device.connection?.saveData === true;
  return new RenderBudget(touch, limited, readQuality(), ios);
}

/** Own the drawing buffer only in the ordinary preview. XR supplies its own framebuffer. */
export class Display {
  private readonly selector = document.querySelector<HTMLSelectElement>('#performance-mode')!;
  private readonly status = document.getElementById('performance-status')!;
  private presented = false;
  private fallback?: CanvasRenderingContext2D;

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
    // Sample the same bones and light projection as the colour pass. A separate
    // 15/24 Hz clock made moving characters walk out of their own shadows.
    renderer.shadowMap.autoUpdate = true;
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
    }
    const radius = spec.radius;
    Object.assign(shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius });
    shadow.camera.updateProjectionMatrix();
    this.art.setLean(spec.lean);
    // Assigning canvas.width clears the canvas even if the value doesn't change.
    // Keep the visible Retina surface stable across adaptive changes and
    // exports. Resizing a composited WebGL canvas can clear WebKit's layer.
    const preview = this.ratio();
    // The retro filter intentionally changes the presentation pixel grid.
    // Direct modes bypass the scene target and draw at presentation resolution.
    const ratio = this.budget.ios ? this.ratio(true) : preview;
    this.art.sceneScale = this.art.composited ? preview / ratio : 1;
    const canvas = this.renderer.domElement;
    if (canvas.width !== Math.floor(innerWidth * ratio) || canvas.height !== Math.floor(innerHeight * ratio) ||
        this.renderer.getPixelRatio() !== ratio) {
      this.renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio);
      // Older WebKit compositors without OffscreenCanvas can lose the GL
      // layer permanently after a viewport resize. Keep the GL surface for
      // controls and capture, and present it through a 2D layer only then.
      if (this.presented && this.budget.ios && !('OffscreenCanvas' in window)) {
        if (!this.fallback) {
          const surface = document.createElement('canvas');
          surface.className = 'stage-surface';
          surface.setAttribute('aria-hidden', 'true');
          this.fallback = surface.getContext('2d', { alpha: false }) ?? undefined;
          if (this.fallback) canvas.after(surface);
        }
        if (this.fallback) {
          this.fallback.canvas.width = canvas.width;
          this.fallback.canvas.height = canvas.height;
        }
      }
    }
    if (this.fallback) {
      this.fallback.canvas.style.filter = canvas.style.filter;
      this.fallback.canvas.style.imageRendering = canvas.style.imageRendering;
    }
    const width = Math.floor(canvas.width * this.art.sceneScale);
    const height = Math.floor(canvas.height * this.art.sceneScale);
    const cap = this.budget.choice === 'eco' ? ' · 最高 30 帧' : '';
    const model = this.budget.compactModel ? '轻量版' : '完整版';
    this.status.textContent = `${spec.label} · ${width} × ${height} · ${spec.shadow} 阴影${cap}。下次载入内置角色时使用${model}。`;
  }

  render(...args: Parameters<IllustratedRenderer['render']>) {
    this.art.render(...args);
    if (this.renderer.xr.isPresenting) return;
    this.presented = true;
    this.fallback?.drawImage(this.renderer.domElement, 0, 0);
  }

  begin(time: number, recording: boolean) {
    if (this.fallback && this.fallback.canvas.hidden !== this.renderer.xr.isPresenting) {
      this.fallback.canvas.hidden = this.renderer.xr.isPresenting;
    }
    if (this.renderer.xr.isPresenting) {
      this.renderer.shadowMap.needsUpdate = true;
      return true;
    }
    if (document.hidden || !this.budget.frameDue(time)) return false;
    if (this.selector.disabled !== recording) this.selector.disabled = recording;
    return true;
  }

  observe(seconds: number, recording: boolean) {
    if (!recording && !this.renderer.xr.isPresenting && this.budget.observe(seconds)) this.apply();
  }

  capture(recording: boolean, draw: () => void) {
    const renderer = this.renderer;
    const ratio = renderer.getPixelRatio();
    const scale = this.art.sceneScale;
    const target = this.ratio(true);
    const resize = !recording && !renderer.xr.isPresenting && target > ratio;
    try {
      if (resize) renderer.setPixelRatio(target);
      if (!recording && !renderer.xr.isPresenting) this.art.sceneScale = Math.min(1, target / ratio);
      renderer.shadowMap.needsUpdate = true;
      this.art.setLean(false);
      draw();
    } finally {
      if (resize) renderer.setPixelRatio(ratio);
      this.art.sceneScale = scale;
      this.art.setLean(this.budget.profile.lean);
      // A transparent cutout hides scenery in the shadow pass, too.
      renderer.shadowMap.needsUpdate = true;
    }
  }
}
