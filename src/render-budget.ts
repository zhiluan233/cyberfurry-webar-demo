/** Device frame costs, independent of the simulation clock, speed control and XR session. */
export const QUALITY_CHOICES = {
  auto: '自动',
  high: '精细',
  balanced: '均衡',
  eco: '省电',
} as const;

export type QualityChoice = keyof typeof QUALITY_CHOICES;

const profiles = [
  // Keep a high-density colour buffer even after disabling the costly post effects.
  // Bound total pixels separately for tablets, split screen and very tall devices.
  { label: '流畅', ratio: 1.6, retina: 2, pixels: 1_750_000, shadow: 768, radius: 6, lean: true },
  { label: '省电', ratio: 2, retina: 2.25, pixels: 2_150_000, shadow: 896, radius: 7, lean: true },
  { label: '均衡', ratio: 2.5, retina: 3, pixels: 3_650_000, shadow: 1024, radius: 8, lean: false },
  { label: '精细', ratio: 3, retina: 3, pixels: 5_600_000, shadow: 2048, radius: 12, lean: false },
];

export function readQuality(): QualityChoice {
  try {
    const saved = localStorage.getItem('cyberfurry.quality');
    if (saved && Object.hasOwn(QUALITY_CHOICES, saved)) return saved as QualityChoice;
  } catch { /* Storage can be unavailable in an embedded viewer. */ }
  return 'auto';
}

export class RenderBudget {
  private level = 2;
  private nextFrame = 0;
  private samples = 0;
  private sampleTime = 0;
  private slowWindows = 0;
  private fastWindows = 0;
  private warmup = 0;
  choice: QualityChoice = 'auto';

  constructor(readonly mobile: boolean, private readonly constrained: boolean, choice: QualityChoice, readonly ios = false) {
    this.select(choice);
  }

  get profile() { return profiles[this.level]; }
  get compactModel() { return this.choice === 'eco' || (this.mobile && this.choice !== 'high'); }

  select(choice: QualityChoice) {
    this.choice = choice;
    this.level = choice === 'auto' ? (this.mobile ? (this.constrained ? 1 : 2) : 3)
      : { eco: 1, balanced: 2, high: 3 }[choice];
    this.resetTiming();
  }

  resetTiming() {
    this.samples = this.sampleTime = this.slowWindows = this.fastWindows = 0;
    this.nextFrame = 0;
    this.warmup = 0.8;
  }

  pixelRatio(width: number, height: number, dpr: number, capture = false) {
    const spec = capture ? profiles[3] : this.profile;
    if (!this.mobile && spec === profiles[3]) return Math.min(2, dpr);
    const density = this.ios ? spec.retina : spec.ratio;
    return Math.min(density, dpr, Math.sqrt(spec.pixels / Math.max(1, width * height)));
  }

  // Advance by the ideal interval, preserving the remainder on 90/120/144 Hz panels.
  frameDue(time: number) {
    const hz = this.choice === 'eco' ? 30 : this.mobile && this.choice !== 'high' ? 60 : 0;
    if (!hz) return true;
    if (time + 0.7 < this.nextFrame) return false;
    const dt = 1000 / hz;
    this.nextFrame = (time - this.nextFrame >= dt ? time : this.nextFrame) + dt;
    return true;
  }

  /** Two slow windows to step down, six healthy ones to step back up. */
  observe(seconds: number): boolean {
    if (!this.mobile || this.choice !== 'auto' || seconds <= 0 || seconds > .25) return false;
    if (this.warmup > 0) { this.warmup -= seconds; return false; }
    this.samples++;
    this.sampleTime += seconds;
    if (this.sampleTime < 1.25) return false;
    const fps = this.samples / this.sampleTime;
    this.sampleTime = this.samples = 0;
    this.slowWindows = fps < 35 ? this.slowWindows + 1 : 0;
    this.fastWindows = fps > 52 ? this.fastWindows + 1 : 0;
    if (this.slowWindows >= 2 && this.level > 0) this.level--;
    else if (this.fastWindows >= 6 && this.level < (this.constrained && !this.ios ? 1 : 2)) this.level++;
    else return false;
    this.resetTiming();
    return true;
  }
}
