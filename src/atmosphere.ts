import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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
    skyTop: 0x4ca6c8,
    skyBottom: 0xbde6dc,
    fogColor: 0x9bd4cc,
    fogDensity: 0.018,
    hemiSky: 0xeef7ff,
    hemiGround: 0x62735e,
    hemiIntensity: 1.18,
    sunColor: 0xfff7ea,
    sunIntensity: 2.05,
    sunPosition: [9, 15, 7],
    isNight: false,
    studioBackdrop: false,
  },
  morning: {
    label: '清晨薄雾',
    skyTop: 0x89b8d9,
    skyBottom: 0xf4e3cf,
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
    skyTop: 0x463d78,
    skyBottom: 0xf69d6e,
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
    skyTop: 0x071022,
    skyBottom: 0x172b45,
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
  readonly skyDome: THREE.Mesh | null;
  readonly studioGroup = new THREE.Group();
  readonly studioColliders: THREE.Mesh[] = [];
  readonly customMapGroup = new THREE.Group();
  customMapColliders: THREE.Mesh[] = [];
  customMapName: string | null = null;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly skyUniforms: { uTop: { value: THREE.Color }; uBottom: { value: THREE.Color } } | null;
  private readonly shadowOffset = new THREE.Vector3();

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
    this.sunlight.shadow.bias = -0.0005;
    this.scene.add(this.sunlight.target);

    this.rimLight = new THREE.DirectionalLight(0xc2f0ff, 0);
    this.rimLight.position.set(-6, 5, -7);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xffe8d2, 0);
    this.fillLight.position.set(4, 3, 6);
    this.scene.add(this.fillLight);

    if (typeof document !== 'undefined') {
      this.skyUniforms = {
        uTop: { value: new THREE.Color(ATMOSPHERE_PRESETS.day.skyTop) },
        uBottom: { value: new THREE.Color(ATMOSPHERE_PRESETS.day.skyBottom) },
      };
      const skyMat = new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = position;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vWorldPos;
          uniform vec3 uTop;
          uniform vec3 uBottom;
          void main() {
            float h = normalize(vWorldPos).y;
            float t = smoothstep(-0.08, 0.55, h);
            gl_FragColor = vec4(mix(uBottom, uTop, t), 1.0);
          }
        `,
      });
      this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(62, 24, 16), skyMat);
      this.skyDome.renderOrder = -10;
      this.scene.add(this.skyDome);
    } else {
      this.skyUniforms = null;
      this.skyDome = null;
    }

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

  applyPreset(preset: AtmospherePreset, inAR = false): void {
    this.preset = preset;
    const cfg = ATMOSPHERE_PRESETS[preset];
    this.hemisphere.color.setHex(cfg.hemiSky);
    this.hemisphere.groundColor.setHex(cfg.hemiGround);
    this.hemisphere.intensity = cfg.hemiIntensity;
    this.sunlight.color.setHex(cfg.sunColor);
    this.sunlight.intensity = cfg.sunIntensity;
    this.shadowOffset.set(...cfg.sunPosition);
    this.sunlight.position.copy(this.shadowOffset);
    this.skyUniforms?.uTop.value.setHex(cfg.skyTop);
    this.skyUniforms?.uBottom.value.setHex(cfg.skyBottom);

    if (!inAR) {
      this.scene.background = new THREE.Color(cfg.skyBottom);
      this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
      if (this.skyDome) this.skyDome.visible = true;
    }
    this.studioGroup.visible = !inAR && cfg.studioBackdrop && !this.customMapGroup.visible;
    this.syncRimLights();
  }

  setRimLight(enabled: boolean): void {
    this.rimLightEnabled = enabled;
    this.syncRimLights();
  }

  private syncRimLights(): void {
    const boost = this.rimLightEnabled || this.preset === 'studio' || this.preset === 'night';
    this.rimLight.intensity = this.rimLightEnabled ? 1.35 : this.preset === 'studio' ? 0.95 : this.preset === 'night' ? 0.65 : 0;
    this.fillLight.intensity = boost ? (this.rimLightEnabled ? 0.85 : 0.45) : 0;
  }

  setVisualFilter(filter: VisualFilter, canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer): void {
    this.filter = filter;
    const spec = VISUAL_FILTERS.find(f => f.id === filter) ?? VISUAL_FILTERS[0];
    canvas.style.filter = spec.css;
    canvas.style.imageRendering = filter === 'retro' ? 'pixelated' : '';
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * spec.pixelScale);
  }

  updateShadowFollow(focus: THREE.Vector3, cameraPos: THREE.Vector3): void {
    // Snap focus to a 0.5m grid to prevent shadow edge shimmer while moving
    const sx = Math.round(focus.x * 2) * 0.5;
    const sz = Math.round(focus.z * 2) * 0.5;
    this.sunlight.target.position.set(sx, 0, sz);
    this.sunlight.position.set(sx + this.shadowOffset.x, this.shadowOffset.y, sz + this.shadowOffset.z);
    if (this.skyDome) this.skyDome.position.set(cameraPos.x, 0, cameraPos.z);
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
