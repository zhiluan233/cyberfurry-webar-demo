import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SkyDome } from './sky-dome';

export type AtmospherePreset = 'day' | 'morning' | 'sunset' | 'night' | 'studio';
export type VisualFilter = 'normal' | 'dreamy' | 'retro' | 'anime' | 'neon';
export type WindMode = 'off' | 'breeze' | 'gust' | 'storm';

interface PresetConfig {
  label: string;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  isNight: boolean;
  studioBackdrop: boolean;
}

export const ATMOSPHERE_PRESETS: Record<AtmospherePreset, PresetConfig> = {
  day: {
    label: '晴朗午后',
    skyTop: 0x197fdf,
    skyBottom: 0xcceefe,
    fogColor: 0xc3e0fa,
    fogDensity: 0.016,
    hemiSky: 0xe1eeff,
    hemiGround: 0xe2d5cd,
    hemiIntensity: 1.28,
    sunColor: 0xfff2dd,
    sunIntensity: 1.96,
    sunPosition: [12, 13, 5],
    isNight: false,
    studioBackdrop: false,
  },
  morning: {
    label: '清晨薄雾',
    skyTop: 0x80beee,
    skyBottom: 0xffe4d2,
    fogColor: 0xdce6df,
    fogDensity: 0.032,
    hemiSky: 0xfff2e3,
    hemiGround: 0x738477,
    hemiIntensity: 1.15,
    sunColor: 0xffe4be,
    sunIntensity: 1.75,
    sunPosition: [16, 8, -8],
    isNight: false,
    studioBackdrop: false,
  },
  sunset: {
    label: '橘色日落',
    skyTop: 0x695497,
    skyBottom: 0xffaa69,
    fogColor: 0xe29d7b,
    fogDensity: 0.022,
    hemiSky: 0xffc69d,
    hemiGround: 0x4f4458,
    hemiIntensity: 1.0,
    sunColor: 0xff9352,
    sunIntensity: 2.25,
    sunPosition: [-17, 6.5, 9],
    isNight: false,
    studioBackdrop: false,
  },
  night: {
    label: '星夜萤火',
    skyTop: 0x0c153d,
    skyBottom: 0x385388,
    fogColor: 0x0f1f33,
    fogDensity: 0.026,
    hemiSky: 0x6a90c4,
    hemiGround: 0x1a2634,
    hemiIntensity: 0.85,
    sunColor: 0xa9cbff,
    sunIntensity: 0.95,
    sunPosition: [-10, 14, -9],
    isNight: true,
    studioBackdrop: false,
  },
  studio: {
    label: '纯净摄影棚',
    skyTop: 0x26333c,
    skyBottom: 0x182128,
    fogColor: 0x1e2830,
    fogDensity: 0.008,
    hemiSky: 0xffffff,
    hemiGround: 0x5c6870,
    hemiIntensity: 1.25,
    sunColor: 0xffffff,
    sunIntensity: 1.85,
    sunPosition: [5, 11, 8],
    isNight: false,
    studioBackdrop: true,
  },
};

export const VISUAL_FILTERS: ReadonlyArray<{ id: VisualFilter; label: string; css: string; pixelScale: number }> = [
  { id: 'normal', label: '标准画质', css: 'none', pixelScale: 1 },
  { id: 'dreamy', label: '柔光梦幻', css: 'brightness(1.07) contrast(0.95) saturate(1.18) drop-shadow(0 0 10px rgba(255,235,195,0.22))', pixelScale: 1 },
  { id: 'retro', label: '复古掌机像素', css: 'contrast(1.14) saturate(1.12)', pixelScale: 0.34 },
  { id: 'anime', label: '清新漫感', css: 'contrast(1.16) saturate(1.32) brightness(1.04)', pixelScale: 1 },
  { id: 'neon', label: '赛博霓虹', css: 'contrast(1.22) saturate(1.45) hue-rotate(-8deg)', pixelScale: 1 },
];

export class AtmosphereController {
  preset: AtmospherePreset = 'day';
  filter: VisualFilter = 'normal';
  rimLightEnabled = false;
  readonly skyDome: SkyDome | null;
  readonly studioGroup = new THREE.Group();
  readonly studioColliders: THREE.Mesh[] = [];
  readonly customMapGroup = new THREE.Group();
  customMapColliders: THREE.Mesh[] = [];
  customMapName: string | null = null;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private parkSky = true;
  private readonly shadowOffset = new THREE.Vector3();
  private readonly shadowRight = new THREE.Vector3();
  private readonly shadowUp = new THREE.Vector3();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly hemisphere: THREE.HemisphereLight,
    private readonly sunlight: THREE.DirectionalLight,
  ) {
    // Expand shadow frustum and resolution for crisp park-wide shadows
    this.sunlight.shadow.mapSize.set(2048, 2048);
    this.sunlight.shadow.camera.left = -14;
    this.sunlight.shadow.camera.right = 14;
    this.sunlight.shadow.camera.top = 14;
    this.sunlight.shadow.camera.bottom = -14;
    this.sunlight.shadow.camera.near = 1;
    this.sunlight.shadow.camera.far = 48;
    this.sunlight.shadow.camera.updateProjectionMatrix();
    this.sunlight.shadow.bias = -0.00012;
    this.sunlight.shadow.normalBias = 0.013;
    this.scene.add(this.sunlight.target);

    this.rimLight = new THREE.DirectionalLight(0xc2f0ff, 0);
    this.rimLight.position.set(-6, 5, -7);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xffe8d2, 0);
    this.fillLight.position.set(4, 3, 6);
    this.scene.add(this.fillLight);

    this.skyDome = typeof document !== 'undefined' ? new SkyDome() : null;
    if (this.skyDome) this.scene.add(this.skyDome);

    // Studio backdrop (clean cyclorama floor + curved wall)
    this.studioGroup.name = 'Photo Studio Backdrop';
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.72 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.studioGroup.add(floor);
    this.studioColliders.push(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.3, 2.38, 64),
      new THREE.MeshBasicMaterial({ color: 0x75f7b8, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.008;
    this.studioGroup.add(ring);
    this.studioGroup.visible = false;
    this.studioGroup.updateMatrixWorld(true);
    this.scene.add(this.studioGroup);

    this.customMapGroup.name = 'Custom GLB Map';
    this.customMapGroup.visible = false;
    this.scene.add(this.customMapGroup);

    this.applyPreset('day');
  }

  get isNight(): boolean { return ATMOSPHERE_PRESETS[this.preset].isNight; }
  get isStudio(): boolean { return ATMOSPHERE_PRESETS[this.preset].studioBackdrop; }
  get hasCustomMap(): boolean { return this.customMapColliders.length > 0 && this.customMapGroup.visible; }

  setParkSky(visible: boolean): void {
    this.parkSky = visible;
    const cfg = ATMOSPHERE_PRESETS[this.preset];
    this.skyDome?.setPalette(this.preset, cfg.skyTop, cfg.skyBottom, this.parkSky);
  }

  applyPreset(preset: AtmospherePreset, inAR = false): void {
    this.preset = preset;
    const cfg = ATMOSPHERE_PRESETS[preset];
    this.hemisphere.color.setHex(cfg.hemiSky);
    this.hemisphere.groundColor.setHex(cfg.hemiGround);
    this.hemisphere.intensity = cfg.hemiIntensity;
    this.sunlight.color.setHex(cfg.sunColor);
    this.sunlight.intensity = cfg.sunIntensity;
    this.shadowOffset.set(...cfg.sunPosition);
    this.shadowRight.crossVectors(this.sunlight.shadow.camera.up, this.shadowOffset).normalize();
    this.shadowUp.crossVectors(this.shadowOffset, this.shadowRight).normalize();
    this.sunlight.position.copy(this.sunlight.target.position).add(this.shadowOffset);
    this.setParkSky(this.parkSky);
    if (this.skyDome) this.skyDome.visible = !inAR;

    if (!inAR) {
      this.scene.background = new THREE.Color(cfg.skyBottom);
      this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    }
    this.studioGroup.visible = !inAR && cfg.studioBackdrop && !this.customMapGroup.visible;
    this.syncRimLights();
  }

  setRimLight(enabled: boolean): void {
    this.rimLightEnabled = enabled;
    this.syncRimLights();
  }

  private syncRimLights(): void {
    // Cool rim and a low, warm bounce opposite the key keep faces legible in open shade.
    const day = this.preset === 'day';
    this.fillLight.position.set(day ? -5 : 4, day ? 1.5 : 3, 6);
    const rim = { day: 0.27, morning: 0.12, sunset: 0.18, night: 0.45, studio: 0.95 };
    const fill = { day: 0.36, morning: 0.52, sunset: 0.48, night: 0.48, studio: 0.45 };
    this.rimLight.intensity = this.rimLightEnabled ? 1.35 : rim[this.preset];
    this.fillLight.intensity = this.rimLightEnabled ? 0.85 : fill[this.preset];
  }

  get pixelScale(): number {
    return VISUAL_FILTERS.find(item => item.id === this.filter)?.pixelScale ?? 1;
  }

  setVisualFilter(filter: VisualFilter, canvas: HTMLCanvasElement): void {
    this.filter = filter;
    const spec = VISUAL_FILTERS.find(f => f.id === filter) ?? VISUAL_FILTERS[0];
    canvas.style.filter = spec.css;
    canvas.style.imageRendering = filter === 'retro' ? 'pixelated' : '';
  }

  updateShadowFollow(focus: THREE.Vector3, cameraPos: THREE.Vector3, time = 0): void {
    // Quantize in the light's image plane. World-axis jumps re-rasterize every
    // edge at a different subpixel phase whenever the actor crosses a grid cell.
    const { camera, mapSize } = this.sunlight.shadow;
    const dx = (camera.right - camera.left) / mapSize.x;
    const dy = (camera.top - camera.bottom) / mapSize.y;
    const x = focus.dot(this.shadowRight), y = focus.dot(this.shadowUp);
    const center = this.sunlight.target.position.copy(focus)
      .addScaledVector(this.shadowRight, Math.round(x / dx) * dx - x)
      .addScaledVector(this.shadowUp, Math.round(y / dy) * dy - y);
    this.sunlight.position.copy(center).add(this.shadowOffset);
    if (this.skyDome?.visible) {
      this.skyDome.position.copy(cameraPos);
      this.skyDome.update(time);
    }
  }

  async loadCustomMap(file: File): Promise<number> {
    const url = URL.createObjectURL(file);
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      this.clearCustomMap();
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      if (!box.isEmpty()) {
        const center = box.getCenter(new THREE.Vector3());
        root.position.set(-center.x, -box.min.y, -center.z);
      }
      root.updateMatrixWorld(true);
      const meshes: THREE.Mesh[] = [];
      root.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.userData.isEnvironmentCollider = true;
          meshes.push(obj);
        }
      });
      if (!meshes.length) throw new Error('该 GLB 中没有可用碰撞网格');
      this.customMapGroup.add(root);
      this.customMapGroup.visible = true;
      this.customMapColliders = meshes;
      this.customMapName = file.name;
      this.studioGroup.visible = false;
      return meshes.length;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  clearCustomMap(): void {
    this.customMapGroup.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material?.dispose();
      }
    });
    this.customMapGroup.clear();
    this.customMapGroup.visible = false;
    this.customMapColliders = [];
    this.customMapName = null;
    this.studioGroup.visible = this.isStudio;
  }

  setARVisibility(inAR: boolean): void {
    this.customMapGroup.visible = !inAR && this.customMapGroup.children.length > 0;
    if (this.skyDome) this.skyDome.visible = !inAR;
    if (inAR) {
      this.studioGroup.visible = false;
    } else {
      this.applyPreset(this.preset, false);
    }
  }
}

export class WindSystem {
  mode: WindMode = 'breeze';
  strength = 0.45;
  directionDeg = 35;
  fanEnabled = false;
  readonly fanGroup = new THREE.Group();
  private readonly fanBlades = new THREE.Group();
  private readonly fanDir = new THREE.Vector3();
  private readonly toTarget = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.fanGroup.name = 'Park Wind Fan';
    const standMat = new THREE.MeshStandardMaterial({ color: 0x38585f, roughness: 0.45 });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0xd9e8e2, roughness: 0.5 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x75f7b8, roughness: 0.4 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 16), standMat);
    base.position.y = 0.04;
    base.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.92, 10), standMat);
    pole.position.y = 0.5;
    pole.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 12), standMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 1.0, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 24), guardMat);
    ring.position.set(0, 1.0, 0.08);

    this.fanBlades.position.set(0, 1.0, 0.09);
    for (let i = 0; i < 4; i += 1) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.018), bladeMat);
      const a = (i / 4) * Math.PI * 2;
      blade.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0);
      blade.rotation.z = a - Math.PI / 2;
      blade.rotation.y = 0.32;
      this.fanBlades.add(blade);
    }

    this.fanGroup.add(base, pole, hub, ring, this.fanBlades);
    this.fanGroup.position.set(-2.3, 0, 2.2);
    this.fanGroup.rotation.y = Math.PI * 0.75;
    this.fanGroup.visible = false;
    scene.add(this.fanGroup);
  }

  get directionRad(): number { return THREE.MathUtils.degToRad(this.directionDeg); }

  setFanEnabled(enabled: boolean): void {
    this.fanEnabled = enabled;
    this.fanGroup.visible = enabled;
  }

  update(delta: number): void {
    if (this.fanEnabled) {
      this.fanBlades.rotation.z -= delta * 18;
    }
  }

  getEffectiveAmbientStrength(time: number): number {
    if (this.mode === 'off') return 0;
    if (this.mode === 'breeze') return this.strength * (0.75 + Math.sin(time * 1.4) * 0.25);
    if (this.mode === 'gust') return this.strength * (0.55 + Math.max(0, Math.sin(time * 0.9)) * 1.35 + Math.sin(time * 3.2) * 0.2);
    return this.strength * (1.55 + Math.sin(time * 4.5) * 0.45);
  }

  computeWindAt(worldPos: THREE.Vector3, time: number, out = new THREE.Vector3()): THREE.Vector3 {
    out.set(0, 0, 0);
    const ambient = this.getEffectiveAmbientStrength(time);
    if (ambient > 0.001) {
      const rad = this.directionRad;
      out.set(Math.cos(rad) * ambient * 0.85, Math.sin(time * 2.1) * ambient * 0.12, Math.sin(rad) * ambient * 0.85);
    }
    if (this.fanEnabled) {
      this.fanDir.set(Math.sin(this.fanGroup.rotation.y), 0, Math.cos(this.fanGroup.rotation.y)).normalize();
      this.toTarget.subVectors(worldPos, this.fanGroup.position);
      this.toTarget.y = 0;
      const dist = this.toTarget.length();
      if (dist > 0.15 && dist < 7.0) {
        const align = this.toTarget.dot(this.fanDir) / dist;
        if (align > 0.45) {
          const falloff = (1 - dist / 7.0) * ((align - 0.45) / 0.55);
          const blast = (2.2 + Math.sin(time * 12) * 0.25) * falloff;
          out.addScaledVector(this.fanDir, blast);
          out.y += 0.25 * falloff;
        }
      }
    }
    return out;
  }
}
