export interface WebcamTrackFrame {
  headYaw: number;
  headPitch: number;
  headRoll: number;
  expressions: Record<string, number>;
}

/**
 * Pure local browser webcam tracker.
 * Attempts optional MediaPipe FaceLandmarker from CDN when online,
 * and falls back cleanly to a zero-dependency local canvas optical centroid tracker offline.
 */
export class WebcamTracker {
  active = false;
  modeLabel = '未启动';
  readonly frame: WebcamTrackFrame = {
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    expressions: {},
  };

  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private landmarker: { detectForVideo: (video: HTMLVideoElement, ts: number) => unknown } | null = null;
  private baselineX = 0.5;
  private baselineY = 0.45;
  private baselineMouth = 0.5;
  private calibrated = false;
  private sampleAccum = 0;

  async start(): Promise<string> {
    if (this.active) return this.modeLabel;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前浏览器未开放摄像头 API');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
      audio: false,
    });
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    this.stream = stream;
    this.video = video;
    this.canvas = canvas;
    this.ctx = ctx;
    this.calibrated = false;
    this.active = true;
    this.modeLabel = '本地轻量头部/口型追踪';

    // Try upgrading asynchronously to full MediaPipe FaceLandmarker if network is available
    this.tryInitMediaPipe().catch(() => {});
    return this.modeLabel;
  }

  private async tryInitMediaPipe(): Promise<void> {
    const cdnUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
    // Avoid bundler static analysis so offline builds never fail
    const mod = await (Function('u', 'return import(u)') as (u: string) => Promise<Record<string, unknown>>)(cdnUrl);
    if (!this.active) return;
    const FilesetResolver = mod.FilesetResolver as { forVisionTasks: (url: string) => Promise<unknown> };
    const FaceLandmarker = mod.FaceLandmarker as { createFromOptions: (w: unknown, o: unknown) => Promise<{ detectForVideo: (v: HTMLVideoElement, t: number) => unknown }> };
    if (!FilesetResolver || !FaceLandmarker) return;
    const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    const lm = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        delegate: 'GPU',
      },
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
      runningMode: 'VIDEO',
      numFaces: 1,
    });
    if (!this.active) return;
    this.landmarker = lm;
    this.modeLabel = 'MediaPipe 面部 52 键动捕';
  }

  stop(): void {
    this.active = false;
    this.landmarker = null;
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video = null;
    }
    this.canvas = null;
    this.ctx = null;
    this.frame.headYaw = 0;
    this.frame.headPitch = 0;
    this.frame.headRoll = 0;
    this.frame.expressions = {};
    this.modeLabel = '未启动';
  }

  update(delta: number): void {
    if (!this.active || !this.video || this.video.readyState < 2) return;
    this.sampleAccum += delta;
    if (this.sampleAccum < 0.033) return; // ~30 FPS tracking cap for low CPU usage
    this.sampleAccum = 0;

    if (this.landmarker) {
      try {
        const res = this.landmarker.detectForVideo(this.video, performance.now()) as {
          faceBlendshapes?: Array<{ categories: Array<{ categoryName: string; score: number }> }>;
          facialTransformationMatrixes?: Array<{ data: number[] }>;
        };
        const cats = res.faceBlendshapes?.[0]?.categories;
        if (cats) {
          const get = (n: string) => cats.find(c => c.categoryName === n)?.score ?? 0;
          const smile = Math.max(get('mouthSmileLeft'), get('mouthSmileRight'));
          const blinkL = get('eyeBlinkLeft');
          const blinkR = get('eyeBlinkRight');
          const jawOpen = get('jawOpen');
          const browUp = get('browInnerUp');
          this.frame.expressions = {
            happy: smile,
            blink: (blinkL + blinkR) * 0.5,
            blinkLeft: blinkL,
            blinkRight: blinkR,
            aa: Math.min(1, jawOpen * 1.4),
            surprised: Math.min(1, browUp * 1.2),
          };
        }
        const m = res.facialTransformationMatrixes?.[0]?.data;
        if (m && m.length >= 16) {
          this.frame.headYaw += (Math.atan2(m[8], m[10]) * 0.85 - this.frame.headYaw) * 0.35;
          this.frame.headPitch += (Math.asin(Math.max(-1, Math.min(1, -m[9]))) * 0.85 - this.frame.headPitch) * 0.35;
          this.frame.headRoll += (Math.atan2(m[4], m[5]) * 0.7 - this.frame.headRoll) * 0.35;
        }
        return;
      } catch {
        this.landmarker = null;
      }
    }

    // Offline lightweight luminance/centroid tracker fallback
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.drawImage(this.video, 0, 0, w, h);
    const pixels = this.ctx.getImageData(0, 0, w, h).data;
    let sumW = 0; let sumX = 0; let sumY = 0;
    let mouthDark = 0; let mouthCount = 0;
    for (let y = 4; y < h - 4; y += 2) {
      for (let x = 8; x < w - 8; x += 2) {
        const i = (y * w + x) * 4;
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        // Emphasize central warm skin/face luminance
        const skinWeight = r > 70 && r > g * 0.95 && r > b * 1.05 ? (r + g) / 510 : 0.05;
        sumW += skinWeight;
        sumX += (x / w) * skinWeight;
        sumY += (y / h) * skinWeight;
        if (y > h * 0.55 && y < h * 0.82 && x > w * 0.36 && x < w * 0.64) {
          const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
          mouthDark += 1 - lum;
          mouthCount += 1;
        }
      }
    }
    if (sumW > 0.1) {
      const cx = sumX / sumW;
      const cy = sumY / sumW;
      const mouthAvg = mouthCount > 0 ? mouthDark / mouthCount : 0.5;
      if (!this.calibrated) {
        this.baselineX = cx;
        this.baselineY = cy;
        this.baselineMouth = mouthAvg;
        this.calibrated = true;
      }
      const targetYaw = (this.baselineX - cx) * 3.2;
      const targetPitch = (cy - this.baselineY) * 2.4;
      this.frame.headYaw += (targetYaw - this.frame.headYaw) * 0.28;
      this.frame.headPitch += (targetPitch - this.frame.headPitch) * 0.28;
      this.frame.headRoll *= 0.85;
      const mouthOpen = Math.max(0, Math.min(1, (mouthAvg - this.baselineMouth - 0.03) * 6.5));
      this.frame.expressions = { aa: mouthOpen };
    }
  }
}
