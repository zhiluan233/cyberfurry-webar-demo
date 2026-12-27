import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm';
import {
  VRMAnimationLoaderPlugin,
  createVRMAnimationClip,
  VRMLookAtQuaternionProxy,
  type VRMAnimation,
} from '@pixiv/three-vrm-animation';
import { Navigator, type NavigationMode } from './navigation';
import { BehaviorPlanner } from './behaviors';
import {
  ProceduralLocomotion,
  LOCOMOTION_STYLES,
  getAnimationMoveSpeedMultiplier,
  getAnimationSpeedScale,
  getDefaultVrmaLocomotionStyle,
  getVrmaAnimationKey,
  isAnimationRootMotion,
  type FootSurface,
  type FootSupport,
  type LocomotionStyle,
} from './locomotion';
import { setLegacyShadeCompatibility } from './material-compat';
import type { AnimationClipConfig, CollisionWorld, DemoConfig, MotionState, MovementMode } from './app-types';
import { ArmSpread } from './arm-spread';
import { ExpressionPreview } from './expression-preview';
import { FIRST_PERSON_LAYER, THIRD_PERSON_LAYER } from './preview-camera';
import { checkModelContainer } from './model-file';
import { sampleRigContacts } from './rig-contacts';

type GetBone = (name: VRMHumanBoneName) => THREE.Object3D | null;
export type PreviewRigFactory = () => { scene: THREE.Group; getBone: GetBone };

type Toast = (message: string, error?: boolean) => void;

export type ReactionKind = 'headpat' | 'poke' | 'happy' | 'surprised' | 'angry' | 'relaxed';

export interface VisualLifeOptions {
  lookTarget?: THREE.Vector3 | null;
  windForce?: THREE.Vector3 | null;
  autoBlink?: boolean;
  headOverride?: { yaw: number; pitch: number; roll: number } | null;
  webcamExpressions?: Record<string, number> | null;
}

let nextCharacterSeq = 1;
const springBaseMap = new WeakMap<object, { dir: THREE.Vector3; power: number }>();
const scratchWindTotal = new THREE.Vector3();
const scratchHeadPos = new THREE.Vector3();
const scratchLookLocal = new THREE.Vector3();
const scratchFootPos = new THREE.Vector3();
const scratchRootLocal = new THREE.Vector3();
const scratchRootWorld = new THREE.Vector3();
const scratchRootDir = new THREE.Vector3();
const scratchInvRoot = new THREE.Matrix4();
const scratchRelMatrix = new THREE.Matrix4();
const down = new THREE.Vector3(0, -1, 0);
const up = new THREE.Vector3(0, 1, 0);
const rayStart = new THREE.Vector3();
const rayNormalMatrix = new THREE.Matrix3();

interface RootMotionData {
  duration: number;
  interpolant: THREE.Interpolant;
  hipsParent: THREE.Object3D | null;
}

function extractRootMotion(clip: THREE.AnimationClip, hipsBone: THREE.Object3D | null): RootMotionData | null {
  const targetTrackName = hipsBone ? `${hipsBone.name}.position` : null;
  let track = clip.tracks.find(
    t => t instanceof THREE.VectorKeyframeTrack && targetTrackName !== null && t.name === targetTrackName,
  ) as THREE.VectorKeyframeTrack | undefined;
  if (!track) {
    track = clip.tracks.find(
      t => t instanceof THREE.VectorKeyframeTrack && /(^|\.)hips\.position$/i.test(t.name),
    ) as THREE.VectorKeyframeTrack | undefined;
  }
  if (!track || track.times.length < 1 || track.values.length < 3) return null;

  const originalTrack = track.clone();
  const mode = originalTrack.getInterpolation();
  const resultBuffer = new Float32Array(3);
  const interpolant: THREE.Interpolant = mode === THREE.InterpolateDiscrete
    ? new THREE.DiscreteInterpolant(originalTrack.times, originalTrack.values, 3, resultBuffer)
    : mode === THREE.InterpolateSmooth
      ? new THREE.CubicInterpolant(originalTrack.times, originalTrack.values, 3, resultBuffer)
      : new THREE.LinearInterpolant(originalTrack.times, originalTrack.values, 3, resultBuffer);

  // Keep vertical hips motion (Y) in the played clip while stripping horizontal root travel (X/Z)
  // so the character root moves cleanly without double translation or cross-fade snap-back.
  const x0 = track.values[0];
  const z0 = track.values[2];
  for (let i = 0; i < track.values.length; i += 3) {
    track.values[i] = x0;
    track.values[i + 2] = z0;
  }

  return {
    duration: clip.duration,
    interpolant,
    hipsParent: hipsBone?.parent ?? null,
  };
}

function sampleRootMotionDelta(
  rm: RootMotionData,
  fromTime: number,
  dtClip: number,
  looping: boolean,
  out: THREE.Vector3,
): THREE.Vector3 {
  const duration = rm.duration;
  if (!Number.isFinite(duration) || duration <= 1e-6 || !Number.isFinite(dtClip) || Math.abs(dtClip) < 1e-9) {
    return out.set(0, 0, 0);
  }
  const evalXZ = (t: number): [number, number] => {
    const res = rm.interpolant.evaluate(THREE.MathUtils.clamp(t, 0, duration));
    return [res[0], res[2]];
  };

  const t0 = THREE.MathUtils.clamp(fromTime, 0, duration);
  const tEnd = t0 + dtClip;

  if (dtClip >= 0) {
    if (!looping || tEnd <= duration) {
      const [x0, z0] = evalXZ(t0);
      const [x1, z1] = evalXZ(Math.min(tEnd, duration));
      return out.set(x1 - x0, 0, z1 - z0);
    }
    const wraps = Math.floor(tEnd / duration);
    const tRem = tEnd - wraps * duration;
    const [sx, sz] = evalXZ(0);
    const [ex, ez] = evalXZ(duration);
    const [x0, z0] = evalXZ(t0);
    const [xr, zr] = evalXZ(tRem);
    return out.set(
      (ex - x0) + (wraps - 1) * (ex - sx) + (xr - sx),
      0,
      (ez - z0) + (wraps - 1) * (ez - sz) + (zr - sz),
    );
  }

  // Reverse playback (negative dtClip)
  if (!looping || tEnd >= 0) {
    const [x0, z0] = evalXZ(t0);
    const [x1, z1] = evalXZ(Math.max(tEnd, 0));
    return out.set(x1 - x0, 0, z1 - z0);
  }
  const wraps = Math.floor(-tEnd / duration) + 1;
  const tRem = tEnd + wraps * duration;
  const [sx, sz] = evalXZ(0);
  const [ex, ez] = evalXZ(duration);
  const [x0, z0] = evalXZ(t0);
  const [xr, zr] = evalXZ(tRem);
  return out.set(
    (sx - x0) + (wraps - 1) * (sx - ex) + (xr - ex),
    0,
    (sz - z0) + (wraps - 1) * (sz - ez) + (zr - ez),
  );
}

const REACTION_CANDIDATES: Record<ReactionKind, readonly string[]> = {
  headpat: ['happy', 'joy', 'fun', 'relaxed'],
  poke: ['surprised', 'surprise', 'oh', 'aa'],
  happy: ['happy', 'joy', 'fun'],
  surprised: ['surprised', 'surprise'],
  angry: ['angry', 'anger'],
  relaxed: ['relaxed', 'calm', 'neutral'],
};

// A parsed VRMA contains source tracks, not a rig. Retarget a fresh clip for
// each actor, retaining only the shared source for this configuration's lifetime.
type AnimationSource = { promise: Promise<VRMAnimation[]>; retryAt?: number };
const animationsByConfig = new WeakMap<DemoConfig, Map<string, AnimationSource>>();

function configuredAnimation(config: DemoConfig, url: string): Promise<VRMAnimation[]> {
  let cache = animationsByConfig.get(config);
  if (!cache) animationsByConfig.set(config, cache = new Map());
  const pending = cache.get(url);
  if (pending && (pending.retryAt === undefined || pending.retryAt > Date.now())) return pending.promise;
  const loader = new GLTFLoader();
  loader.register(parser => new VRMAnimationLoaderPlugin(parser));
  const task = loader.loadAsync(url).then(({ userData }) => {
    if (!userData.vrmAnimations?.length) throw new Error('文件中没有有效的 VRMA 动画');
    return userData.vrmAnimations as VRMAnimation[];
  }).catch(error => {
    // A host can intentionally omit optional clips. Avoid a burst of identical 404s
    // on a party invitation, but let a later load pick up newly uploaded files.
    if (error?.response?.status === 404) source.retryAt = Date.now() + 10000;
    else cache.delete(url);
    throw error;
  });
  const source: AnimationSource = { promise: task };
  cache.set(url, source);
  return task;
}

/** Start downloads before park construction. Handle each optional file immediately,
 * including failures that settle before the VRM has finished decoding. */
export function requestAnimations(config: DemoConfig) {
  return Object.entries(config.animations ?? {}).filter(([, settings]) => settings?.url).map(([state, settings]) => ({
    state, settings,
    source: configuredAnimation(config, settings.url).catch(error => {
      console.warn(`VRMA 载入失败 [${state}]`, settings.url, error);
      return null;
    }),
  }));
}

export class CharacterController {
  readonly id = `char-${nextCharacterSeq++}`;
  displayName = '角色';
  readonly root = new THREE.Group();
  readonly position = this.root.position;
  readonly joystick = new THREE.Vector2();
  mode: MovementMode = 'manual';
  readonly navigator = new Navigator();
  private readonly behavior = new BehaviorPlanner();
  locomotionStyle: LocomotionStyle = 'default';
  proceduralBounceEnabled = false;
  activity = '待命';
  manipulating = false;
  shadeCompatibility = true;
  repairedMaterialCount = 0;
  heightScale = 1;
  frozen = false;
  sitting = false;
  sourceFile: File | null = null;
  externalGoal: THREE.Vector3 | null = null;
  externalStopDistance: number | null = null;
  externalActivity: string | null = null;
  poseApplier: ((getBone: GetBone, basis: THREE.Quaternion, moving: boolean) => void) | null = null;
  poseRestorer: (() => void) | null = null;
  onFootstep: ((side: 'left' | 'right', position: THREE.Vector3, style: LocomotionStyle, speed: number) => void) | null = null;
  onLand: ((position: THREE.Vector3, impactSpeed: number) => void) | null = null;
  private procedural: ProceduralLocomotion | null = null;
  private armSpread: ArmSpread | null = null;
  private armSpreadDegrees = 0;
  private demoScene: THREE.Group | null = null;
  private demoGetBone: GetBone | null = null;
  private baseModelScale = 1;
  private baseModelOffsetY = 0;
  private stature = 1;
  private breadth = 1;
  private seatTargetYaw = 0;
  private seatedSaved = new Map<THREE.Object3D, { quat: THREE.Quaternion; pos?: THREE.Vector3 }>();
  private headOverlaySaved: { bone: THREE.Object3D; quat: THREE.Quaternion } | null = null;
  private previousPhase = 0;
  private wasGroundedBeforeUpdate = true;
  private blinkTimer = 2.4 + Math.random() * 2.5;
  private blinkProgress = -1;
  private reaction: { kind: ReactionKind; remaining: number; duration: number } | null = null;
  private headNodAngle = 0;
  private route: { points: THREE.Vector3[]; index: number; traversal: 'ground' | 'ladder' | 'swim' } | null = null;
  private completedRoute = false;
  private movementIntent = false;
  private cursorMovementIntent = false;
  private intentInitialized = false;
  private manipulationOrigin: THREE.Vector3 | null = null;
  private world: CollisionWorld = { meshes: [] };
  loaded = false;
  grounded = false;
  motionState: MotionState = 'idle';

  private vrm: VRM | null = null;
  private expressionPreview: ExpressionPreview | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Record<string, THREE.AnimationAction> = {};
  private rootMotions = new Map<string, RootMotionData>();
  private currentAction: THREE.AnimationAction | null = null;
  private currentActionKey: string | null = null;
  private rootMotionPrevAction: THREE.AnimationAction | null = null;
  private rootMotionPrevTime = 0;
  private previewAction: THREE.AnimationAction | null = null;
  previewFileName: string | null = null;
  private velocityY = 0;
  private capsuleDebug: THREE.LineSegments | null = null;
  private readonly raycaster = new THREE.Raycaster();

  constructor(
    private readonly scene: THREE.Scene,
    readonly config: DemoConfig,
    private readonly toast: Toast,
  ) {
    this.locomotionStyle = getDefaultVrmaLocomotionStyle(config.animations);
    this.root.name = `VRM character root (${this.id})`;
    this.root.userData.characterId = this.id;
    this.scene.add(this.root);
    this.rebuildCapsuleDebug();
    this.root.visible = false;
  }

  get visualHeight(): number { return this.config.character.visualHeightMeters * this.heightScale * this.stature; }
  get capsuleRadius(): number { return this.config.character.capsule.radiusMeters * this.heightScale * this.breadth; }
  get capsuleHeight(): number { return this.config.character.capsule.heightMeters * this.heightScale * this.stature; }
  get hasVRM(): boolean { return this.vrm !== null; }
  get loadedAnimationKeys(): string[] { return Object.keys(this.actions); }
  get vrmInstance(): VRM | null { return this.vrm; }
  get expressions(): ExpressionPreview | null { return this.loaded ? this.expressionPreview : null; }
  get navigationMode(): NavigationMode { return this.navigator.mode; }
  get routeActive(): boolean { return this.route !== null; }
  get isRootMotionActive(): boolean {
    const key = this.getSelectedLocomotionAnimationKey();
    if (!key) return false;
    return isAnimationRootMotion(this.config.animations[key]) && Boolean(this.actions[key]);
  }
  get effectiveHeight(): number {
    const lookupId = this.getSelectedLocomotionAnimationKey() ?? this.locomotionStyle;
    const scale = LOCOMOTION_STYLES.find(style => style.id === lookupId)?.capsuleScale ?? 1;
    return Math.max(this.capsuleRadius * 2.05, this.capsuleHeight * scale);
  }
  get previewing(): boolean { return this.previewAction !== null; }
  get collisionGuide(): THREE.Object3D | null { return this.capsuleDebug; }
  get previewPaused(): boolean { return this.previewAction?.paused ?? false; }
  get poseBasis(): THREE.Quaternion { return this.procedural?.basis ?? new THREE.Quaternion(); }

  getBone(name: VRMHumanBoneName): THREE.Object3D | null {
    if (this.vrm) return this.vrm.humanoid.getNormalizedBoneNode(name);
    return this.demoGetBone ? this.demoGetBone(name) : null;
  }

  getRawBone(name: VRMHumanBoneName): THREE.Object3D | null {
    if (this.vrm) return this.vrm.humanoid.getRawBoneNode(name) ?? this.vrm.humanoid.getNormalizedBoneNode(name);
    return this.demoGetBone ? this.demoGetBone(name) : null;
  }

  getVisualRoot(): THREE.Object3D | null {
    return this.vrm?.scene ?? this.demoScene;
  }

  getHeadWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    const head = this.getRawBone('head');
    if (head) return head.getWorldPosition(target);
    return target.set(this.position.x, this.position.y + this.effectiveHeight * 0.92, this.position.z);
  }

  setHeightScale(scale: number): void {
    const clamped = THREE.MathUtils.clamp(scale, 0.4, 2.2);
    this.heightScale = clamped;
    const visual = this.getVisualRoot();
    if (visual) {
      visual.scale.setScalar(this.baseModelScale * clamped);
      visual.position.y = this.baseModelOffsetY * clamped;
      visual.updateMatrixWorld(true);
    }
    this.rebuildCapsuleDebug();
    this.navigator.reset();
  }

  sitAt(seatPosition: THREE.Vector3, seatYaw: number): void {
    if (!this.loaded) return;
    this.cancelRoute();
    this.externalGoal = null;
    this.sitting = true;
    // Place root on ground directly at bench seat front/center so legs rest naturally on floor
    this.position.set(seatPosition.x, Math.max(0, seatPosition.y - 0.5), seatPosition.z);
    this.root.rotation.y = seatYaw;
    this.seatTargetYaw = seatYaw;
    this.velocityY = 0;
    this.grounded = true;
    this.activity = '长椅小憩';
    this.root.visible = true;
  }

  standUp(): void {
    if (!this.sitting) return;
    this.restoreSeatedPosture();
    this.sitting = false;
    // Step slightly forward off the bench seat
    this.position.x += Math.sin(this.seatTargetYaw) * 0.52;
    this.position.z += Math.cos(this.seatTargetYaw) * 0.52;
    this.grounded = false;
    this.activity = '待命';
  }

  launch(velocityY: number): void {
    if (!this.loaded) return;
    if (this.sitting) this.sitting = false;
    this.velocityY = Math.max(this.velocityY, velocityY);
    this.grounded = false;
    this.setMotionState('jump', true);
  }

  triggerReaction(kind: ReactionKind, duration = 1.6): void {
    this.reaction = { kind, remaining: duration, duration };
    if (kind === 'poke' && this.grounded && !this.sitting && !this.manipulating) {
      this.velocityY = Math.max(this.velocityY, 1.55);
      this.grounded = false;
    }
  }

  getFirstPersonHead(target: THREE.Vector3): THREE.Vector3 | null {
    return this.vrm?.humanoid.getRawBoneNode('head')?.getWorldPosition(target) ?? null;
  }

  setArmSpread(degrees: number): void {
    this.armSpreadDegrees = degrees;
    this.armSpread?.set(degrees);
    this.vrm?.humanoid.update();
  }

  async loadFile(file: File, source: 'local' | 'guide' = 'local', pending?: ReturnType<typeof requestAnimations>,
                 figure?: { height: number; breadth: number; stance?: ProceduralLocomotion['stance'] }): Promise<void> {
    if (source === 'local') await checkModelContainer(file);
    const objectUrl = URL.createObjectURL(file);
    try {
      const loader = new GLTFLoader();
      loader.register(parser => new VRMLoaderPlugin(parser));
      const gltf = await loader.loadAsync(objectUrl);
      const nextVrm = gltf.userData.vrm as VRM | undefined;
      if (!nextVrm) {
        VRMUtils.deepDispose(gltf.scene);
        throw new Error('该文件没有 VRM 角色信息，请选择 VRM 模型');
      }

      this.stopAnimationPreview();
      this.loaded = false;
      this.mixer?.stopAllAction();
      if (this.vrm) {
        this.mixer?.uncacheRoot(this.vrm.scene);
        this.root.remove(this.vrm.scene);
        VRMUtils.deepDispose(this.vrm.scene);
      }

      if (this.demoScene) { this.root.remove(this.demoScene); VRMUtils.deepDispose(this.demoScene); this.demoScene = null; }
      this.demoGetBone = null;
      this.sourceFile = file;
      this.displayName = file.name.replace(/\.(vrm|glb)$/i, '');
      this.vrm = nextVrm;
      this.expressionPreview = nextVrm.expressionManager ? new ExpressionPreview(nextVrm.expressionManager) : null;
      this.repairedMaterialCount = setLegacyShadeCompatibility(nextVrm.scene, this.shadeCompatibility, nextVrm.meta?.metaVersion === '0');
      VRMUtils.removeUnnecessaryVertices(nextVrm.scene);
      VRMUtils.combineSkeletons(nextVrm.scene);
      VRMUtils.rotateVRM0(nextVrm);
      nextVrm.scene.traverse(object => {
        object.frustumCulled = false;
        object.userData.characterId = this.id;
        if (object instanceof THREE.Mesh) {
          // Painted catchlights and mouth lines sit millimetres above the skin.
          // Projecting those thin, double-sided sheets back onto the face creates crawling dots.
          const linework = source === 'guide' && object.material instanceof THREE.MeshBasicMaterial;
          object.castShadow = !linework;
          object.receiveShadow = !linework;
        }
      });

      this.normalizeVisualSize(nextVrm.scene, figure);
      const contacts = sampleRigContacts(nextVrm);
      if (contacts.soleY !== null) {
        nextVrm.scene.position.y -= contacts.soleY;
        this.baseModelOffsetY = nextVrm.scene.position.y;
      }
      if (this.heightScale !== 1) this.setHeightScale(this.heightScale);
      nextVrm.firstPerson?.setup({ firstPersonOnlyLayer: FIRST_PERSON_LAYER, thirdPersonOnlyLayer: THIRD_PERSON_LAYER });
      if (nextVrm.lookAt) {
        const lookAtProxy = new VRMLookAtQuaternionProxy(nextVrm.lookAt);
        lookAtProxy.name = 'lookAtQuaternionProxy';
        nextVrm.scene.add(lookAtProxy);
      }
      this.root.add(nextVrm.scene);
      this.mixer = new THREE.AnimationMixer(nextVrm.scene);
      this.actions = {};
      this.rootMotions.clear();
      this.currentAction = null;
      this.currentActionKey = null;
      this.rootMotionPrevAction = null;
      this.rootMotionPrevTime = 0;
      this.initializePose(name => nextVrm.humanoid.getNormalizedBoneNode(name), contacts.feet);
      this.procedural?.configureCrawlContacts(contacts.crawl);
      if (this.procedural) {
        this.procedural.relaxedStance = source === 'guide';
        this.procedural.stance = figure?.stance;
      }
      this.locomotionStyle = getDefaultVrmaLocomotionStyle(this.config.animations);
      await this.loadAnimations(nextVrm, pending);
      if (this.vrm !== nextVrm) return;
      this.loaded = true;
      this.setMotionState('idle', true);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async previewAnimationFile(file: File): Promise<void> {
    const vrm = this.vrm;
    const mixer = this.mixer;
    if (!this.loaded || !vrm || !mixer) throw new Error('请先载入 VRM 角色');
    if (!file.name.toLowerCase().endsWith('.vrma')) throw new Error('请选择 .vrma 动画文件');

    const objectUrl = URL.createObjectURL(file);
    try {
      const loader = new GLTFLoader();
      loader.register(parser => new VRMAnimationLoaderPlugin(parser));
      const gltf = await loader.loadAsync(objectUrl);
      if (this.vrm !== vrm || this.mixer !== mixer || !this.loaded) {
        throw new Error('角色已更换，请重新选择动画');
      }
      const clip = this.createClip(gltf.userData.vrmAnimations, vrm);

      // Replace only after validation so a bad file leaves the current preview playing.
      this.armSpread?.restore();
      this.stopAnimationPreview();
      mixer.stopAllAction();
      this.currentAction = null;
      vrm.humanoid.resetNormalizedPose();
      this.previewAction = mixer.clipAction(clip);
      this.previewAction.setLoop(THREE.LoopRepeat, Infinity).reset().play();
      this.previewFileName = file.name;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  toggleAnimationPreview(): void {
    if (this.previewAction) this.previewAction.paused = !this.previewAction.paused;
  }

  stopAnimationPreview(): void {
    if (!this.previewAction) return;
    this.armSpread?.restore();
    const clip = this.previewAction.getClip();
    this.previewAction.stop();
    this.mixer?.uncacheClip(clip);
    this.previewAction = null;
    this.previewFileName = null;
    this.setMotionState(this.motionState, true);
  }

  place(point: THREE.Vector3): void {
    this.sitting = false;
    this.position.copy(point);
    this.position.y += this.config.character.spawnLiftMeters;
    this.velocityY = 0;
    this.grounded = false;
    this.navigator.reset();
    this.root.visible = true;
  }

  useDemoCharacter(factory: PreviewRigFactory): void {
    this.stopAnimationPreview();
    this.mixer?.stopAllAction();
    if (this.vrm) { this.root.remove(this.vrm.scene); VRMUtils.deepDispose(this.vrm.scene); }
    if (this.demoScene) { this.root.remove(this.demoScene); VRMUtils.deepDispose(this.demoScene); }
    this.vrm = null; this.expressionPreview = null; this.mixer = null; this.actions = {}; this.rootMotions.clear(); this.currentAction = null; this.currentActionKey = null; this.rootMotionPrevAction = null; this.rootMotionPrevTime = 0;
    this.sourceFile = null;
    const demo = factory();
    this.displayName = demo.scene.name;
    demo.scene.traverse(object => { object.userData.characterId = this.id; });
    this.normalizeVisualSize(demo.scene);
    this.demoScene = demo.scene;
    this.demoGetBone = demo.getBone;
    if (this.heightScale !== 1) this.setHeightScale(this.heightScale);
    this.root.add(demo.scene);
    this.initializePose(demo.getBone);
    this.loaded = true;
    this.root.visible = true;
    this.repairedMaterialCount = 0;
  }

  private initializePose(getBone: GetBone, feet: FootSupport[] = []): void {
    this.procedural = new ProceduralLocomotion(getBone);
    this.procedural.configureGrounding(feet, () => this.position.y, point => this.findFootSurface(point));
    this.armSpread = new ArmSpread(getBone, this.procedural.basis);
    this.armSpread.set(this.armSpreadDegrees);
  }

  setShadeCompatibility(enabled: boolean): void {
    this.shadeCompatibility = enabled;
    if (this.vrm) this.repairedMaterialCount = setLegacyShadeCompatibility(this.vrm.scene, enabled, this.vrm.meta?.metaVersion === '0');
  }

  setNavigationMode(mode: NavigationMode): void { this.navigator.mode = mode; this.navigator.reset(); }

  setLocomotion(style: LocomotionStyle): void {
    if (this.locomotionStyle === style) return;
    const lookupId = getVrmaAnimationKey(style, this.config.animations) ?? style;
    const nextHeight = this.capsuleHeight * (LOCOMOTION_STYLES.find(item => item.id === lookupId)?.capsuleScale ?? 1);
    if (nextHeight > this.effectiveHeight && !this.hasHeadroom(this.position, nextHeight, this.world.meshes)) {
      this.toast('头顶空间不足，请先离开低矮通道再起身', true);
      return;
    }
    this.locomotionStyle = style;
    this.navigator.reset();
    this.setMotionState(this.motionState, true);
  }

  setMode(mode: MovementMode, cursor: THREE.Vector3 | null): void {
    this.sitting = false;
    this.cancelRoute();
    this.mode = mode;
    this.behavior.setMode(mode, this.position, cursor);
    this.navigator.reset();
    this.movementIntent = false;
    this.cursorMovementIntent = false;
    this.intentInitialized = false;
  }

  startRoute(points: THREE.Vector3[], traversal: 'ground' | 'ladder' | 'swim' = 'ground'): void {
    if (points.length < 2) return;
    this.sitting = false;
    this.setMode('manual', null);
    this.position.copy(points[0]);
    this.velocityY = 0;
    this.grounded = true;
    this.route = { points: points.map(point => point.clone()), index: 1, traversal };
    const facingPoint = points.find(point => Math.hypot(point.x - points[0].x, point.z - points[0].z) > 0.01);
    if (facingPoint) this.turnToward(facingPoint.clone().sub(points[0]), 1);
    this.root.visible = true;
  }

  cancelRoute(): void { this.route = null; this.completedRoute = false; this.navigator.reset(); }

  beginManipulation(): void {
    if (this.manipulating) return;
    this.manipulationOrigin = this.position.clone();
    this.manipulating = true;
    this.velocityY = 0;
  }

  endManipulation(): void {
    this.manipulating = false;
    this.manipulationOrigin = null;
    this.velocityY = 0;
    this.grounded = false;
    this.navigator.reset();
  }

  jump(): void {
    if (!this.loaded || !this.grounded) return;
    this.velocityY = this.config.character.jumpVelocityMetersPerSecond;
    this.grounded = false;
    this.setMotionState('jump');
  }

  setCapsule(radius: number, height: number): void {
    this.config.character.capsule.radiusMeters = Math.min(radius, Math.max(0.1, height * 0.48));
    this.config.character.capsule.heightMeters = Math.max(height, radius * 2.05);
    this.rebuildCapsuleDebug();
  }

  setDebugVisible(visible: boolean): void {
    if (this.capsuleDebug) this.capsuleDebug.visible = visible;
  }

  update(deltaSeconds: number, camera: THREE.Camera, cursorPosition: THREE.Vector3 | null, world: CollisionWorld, observer?: THREE.Vector3, portrait = false): void {
    if (!this.loaded) return;
    this.world = world;
    const delta = Math.min(Math.max(deltaSeconds, 0), 0.05);
    if (this.frozen) {
      this.vrm?.update(delta);
      return;
    }
    const manualInputCheck = this.joystick.length() > 0.08;
    if (!portrait && this.sitting && manualInputCheck) this.standUp();
    // An arranged photograph keeps idle animation alive without advancing physics, seating or navigation.
    if (portrait || (this.sitting && !this.manipulating)) {
      this.restoreHeadOverlay();
      this.restoreSeatedPosture();
      this.armSpread?.restore();
      this.poseRestorer?.();
      this.procedural?.restoreFootIK();
      this.setMotionState('idle');
      this.mixer?.update(delta);
      if (!this.previewAction && !this.currentAction) {
        this.procedural?.update(delta, 'walk', false, true, 0, false);
      }
      if (!portrait) this.applySeatedPosture();
      this.poseApplier?.(name => this.getBone(name), this.poseBasis, false);
      this.applyArmSpread();
      this.applyHeadNodOverlay();
      this.vrm?.update(delta);
      this.syncCapsuleDebug();
      return;
    }
    this.restoreHeadOverlay();
    this.restoreSeatedPosture();
    this.wasGroundedBeforeUpdate = this.grounded;
    const preFallVelocityY = this.velocityY;
    const baseMoveSpeed = Math.max(0, this.config.character.moveSpeedMetersPerSecond);
    const speed = baseMoveSpeed * this.getStyleSpeedMultiplier();
    const useRootMotion = this.isRootMotionActive;
    const selectedVrmaKey = this.getSelectedLocomotionAnimationKey();
    const activeLocomotionSpeedScale = selectedVrmaKey
      ? getAnimationSpeedScale(this.config.animations[selectedVrmaKey])
      : 1;
    const canDriveMotion = useRootMotion ? activeLocomotionSpeedScale > 0 : speed > 0;
    let rootMotionMoveDir: THREE.Vector3 | null = null;
    let rootMotionRemaining = Infinity;
    // Dragging freezes task progression as well as physics, while the last desired gait keeps playing.
    if (!this.manipulating || !this.intentInitialized) {
      const intentPosition = this.manipulationOrigin ?? this.position;
      const manualInput = this.joystick.length() > 0.08;
      if (manualInput) { this.completedRoute = false; this.activity = '手动控制'; }
      let target: THREE.Vector3 | null = null;
      let stopDistance = this.config.character.arrivalDistanceMeters;
      if (!manualInput && this.route) {
        stopDistance = 0.06;
        target = this.route.points[this.route.index];
        const distance = this.route.traversal === 'ground'
          ? Math.hypot(target.x - this.position.x, target.z - this.position.z) : this.position.distanceTo(target);
        if (!this.manipulating && distance < 0.12 && Math.abs(target.y - this.position.y) < 0.3) {
          this.route.index++;
          if (this.route.index >= this.route.points.length) {
            this.route = null; target = null; this.completedRoute = true;
            this.navigator.reset(); this.activity = '场景演示完成';
          }
          else { target = this.route.points[this.route.index]; this.navigator.reset(); }
        }
        if (this.route) this.activity = '场景路线 ' + this.route.index + '/' + (this.route.points.length - 1);
      } else if (!manualInput && this.externalGoal) {
        target = this.externalGoal;
        stopDistance = this.externalStopDistance ?? 0.45;
        if (this.externalActivity) this.activity = this.externalActivity;
      } else if (!manualInput) {
        const cameraPosition = observer ?? camera.getWorldPosition(new THREE.Vector3());
        const result = this.behavior.update(canDriveMotion && !this.manipulating ? delta : 0, intentPosition, cameraPosition, cursorPosition);
        target = result.target;
        stopDistance = result.stopDistance ?? (this.mode === 'follow-player' ? this.config.character.followDistanceMeters : stopDistance);
        if (!this.completedRoute) this.activity = result.activity ?? this.mode;
        if (this.behavior.completed && this.mode === 'go-to') this.navigator.reset();
      }
      const special = !manualInput && this.route && this.route.traversal !== 'ground';
      const hasMoveGoal = target !== null && (special ? intentPosition.distanceTo(target) > 0.001
        : Math.hypot(target.x - intentPosition.x, target.z - intentPosition.z) > stopDistance
          || ((this.route || this.mode === 'go-to' || this.mode === 'follow-cursor') && Math.abs(target.y - intentPosition.y) > 0.3));
      // Missing external observations are not an arrival or an instruction to change the animation.
      // Keep the animation intent only; no stale target is used to invent physical movement.
      if (!manualInput && this.mode === 'follow-cursor' && cursorPosition !== null) this.cursorMovementIntent = Boolean(hasMoveGoal);
      this.movementIntent = manualInput || Boolean(hasMoveGoal)
        || (this.mode === 'follow-cursor' && cursorPosition === null && this.cursorMovementIntent);
      this.intentInitialized = true;
      if (!this.manipulating && special && target) {
        const vector = target.clone().sub(this.position);
        if (speed > 0) this.position.addScaledVector(vector.normalize(), Math.min(speed * delta, this.position.distanceTo(target)));
        if (Math.hypot(vector.x, vector.z) > 0.1) this.turnToward(vector, delta);
        this.grounded = true; this.velocityY = 0;
      } else if (!this.manipulating) {
        let direction = new THREE.Vector3();
        if (manualInput) {
          const forward = new THREE.Vector3(); camera.getWorldDirection(forward); forward.y = 0;
          if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
          forward.normalize();
          direction.set(-forward.z, 0, forward.x).multiplyScalar(this.joystick.x).addScaledVector(forward, -this.joystick.y);
        } else if (target && hasMoveGoal) {
          this.navigator.requireTargetHeight = this.route !== null || this.mode === 'go-to' || this.mode === 'follow-cursor';
          direction = this.navigator.getDirection(this.position, target, world, this.capsuleRadius, this.effectiveHeight, this.config.character.maxStepHeightMeters, delta);
        }
        // In first person the camera is parented to the actor's heading.
        // Turning the body on every lateral input feeds that turn back into the next frame.
        const steer = !manualInput || !observer;
        if (useRootMotion) {
          // Root-motion VRMA shields built-in moveSpeed: only steer heading here; displacement comes from clip root motion.
          if (activeLocomotionSpeedScale > 0 && direction.lengthSq() > 0.0001) {
            rootMotionMoveDir = direction.normalize();
            rootMotionRemaining = target && this.navigationMode === 'direct'
              ? Math.max(0, Math.hypot(target.x - this.position.x, target.z - this.position.z) - stopDistance * 0.5)
              : Infinity;
            if (steer) this.turnToward(rootMotionMoveDir, delta);
          }
        } else if (speed > 0 && direction.lengthSq() > 0.0001) {
          const remaining = target && this.navigationMode === 'direct' ? Math.max(0, Math.hypot(target.x - this.position.x, target.z - this.position.z) - stopDistance * 0.5) : Infinity;
          direction.normalize();
          const distance = Math.min(speed * delta, remaining);
          if (!this.isBlocked(direction, distance, world)) this.position.addScaledVector(direction, distance);
          if (steer) this.turnToward(direction, delta);
        }
        this.applyGravity(delta);
      }
    }
    if (this.manipulating && this.mode === 'manual' && !this.route) this.movementIntent = this.joystick.length() > 0.08;
    const moving = canDriveMotion && this.movementIntent;
    this.armSpread?.restore();
    this.poseRestorer?.();
    this.procedural?.restoreFootIK();
    this.setMotionState(!this.grounded && !this.manipulating ? 'jump' : moving ? 'walk' : 'idle');
    // Apply configured animation speedScale; non-rootmotion walk clips also scale with base moveSpeed relative to 1.1 m/s.
    const activeClipConfig = this.currentActionKey ? this.config.animations[this.currentActionKey] : undefined;
    const clipSpeedScale = getAnimationSpeedScale(activeClipConfig);
    const effectiveTimeScale = this.motionState === 'walk' && !useRootMotion
      ? clipSpeedScale * (baseMoveSpeed / 1.1)
      : clipSpeedScale;
    this.currentAction?.setEffectiveTimeScale(effectiveTimeScale);
    const activeAction = this.currentAction;
    if (activeAction !== this.rootMotionPrevAction) {
      this.rootMotionPrevAction = activeAction;
      this.rootMotionPrevTime = activeAction ? activeAction.time : 0;
    }
    const prevActionTime = this.rootMotionPrevTime;
    this.mixer?.update(delta);
    if (activeAction) {
      this.rootMotionPrevTime = activeAction.time;
    }
    let reportedSpeed = speed;
    if (useRootMotion && !this.manipulating && this.motionState === 'walk' && this.currentActionKey && activeAction) {
      reportedSpeed = 0;
      const rm = this.rootMotions.get(this.currentActionKey);
      if (rm && rootMotionMoveDir) {
        const dtClip = delta * activeAction.getEffectiveTimeScale();
        const looping = activeAction.loop === THREE.LoopRepeat;
        sampleRootMotionDelta(rm, prevActionTime, dtClip, looping, scratchRootLocal);
        this.transformRootMotionToWorld(rm, scratchRootLocal, scratchRootWorld);
        const stepDist = Math.hypot(scratchRootWorld.x, scratchRootWorld.z);
        if (stepDist > 1e-6) {
          const clampedDist = Math.min(stepDist, rootMotionRemaining);
          scratchRootDir.set(scratchRootWorld.x / stepDist, 0, scratchRootWorld.z / stepDist);
          if (!this.isBlocked(scratchRootDir, clampedDist, world)) {
            this.position.addScaledVector(scratchRootDir, clampedDist);
            reportedSpeed = delta > 0 ? clampedDist / delta : 0;
            if (this.grounded) {
              const groundY = this.findGroundHeight();
              if (groundY !== null && Math.abs(groundY - this.position.y) <= this.config.character.maxStepHeightMeters + 0.05) {
                this.position.y = groundY;
              }
            }
          }
        }
      }
    }
    const supported = this.grounded || this.manipulating;
    if (!this.previewAction && !this.currentAction) {
      this.procedural?.update(delta, this.locomotionStyle, moving, supported, moving ? speed : 0, this.proceduralBounceEnabled);
    } else if (supported) {
      this.procedural?.applyFootIK();
    }
    this.poseApplier?.(name => this.getBone(name), this.poseBasis, moving);
    this.applyArmSpread();
    this.applyHeadNodOverlay();
    this.vrm?.update(delta);
    this.emitMotionEvents(moving, supported, reportedSpeed, preFallVelocityY);
    this.syncCapsuleDebug();
  }

  private applyArmSpread(): void {
    const fitGuide = this.procedural?.relaxedStance && !this.previewAction && !this.currentAction
      && this.locomotionStyle !== 'crawl' && this.locomotionStyle !== 'ladder';
    this.armSpread?.apply(fitGuide, this.procedural?.stance?.clearance);
  }

  private restoreHeadOverlay(): void {
    if (!this.headOverlaySaved) return;
    this.headOverlaySaved.bone.quaternion.copy(this.headOverlaySaved.quat);
    this.headOverlaySaved = null;
  }

  private applyHeadNodOverlay(extraYaw = 0, extraPitch = 0, extraRoll = 0): void {
    const pitch = this.headNodAngle + extraPitch;
    if (Math.abs(pitch) < 0.0005 && Math.abs(extraYaw) < 0.0005 && Math.abs(extraRoll) < 0.0005) return;
    const head = this.getBone('head');
    if (!head) return;
    if (!this.headOverlaySaved) {
      this.headOverlaySaved = { bone: head, quat: head.quaternion.clone() };
    }
    const basis = this.poseBasis;
    const inv = basis.clone().invert();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, extraYaw, extraRoll, 'YXZ'));
    q.premultiply(basis).multiply(inv);
    head.quaternion.premultiply(q);
  }

  private restoreSeatedPosture(): void {
    if (!this.seatedSaved.size) return;
    for (const [node, snap] of this.seatedSaved) {
      node.quaternion.copy(snap.quat);
      if (snap.pos) node.position.copy(snap.pos);
    }
    this.seatedSaved.clear();
  }

  private applySeatedPosture(): void {
    const hips = this.getBone('hips');
    const lThigh = this.getBone('leftUpperLeg');
    const rThigh = this.getBone('rightUpperLeg');
    const lKnee = this.getBone('leftLowerLeg');
    const rKnee = this.getBone('rightLowerLeg');
    const lFoot = this.getBone('leftFoot');
    const rFoot = this.getBone('rightFoot');
    const spine = this.getBone('spine');
    const basis = this.poseBasis;
    const inv = basis.clone().invert();
    const save = (node: THREE.Object3D | null, withPos = false) => {
      if (!node || this.seatedSaved.has(node)) return;
      this.seatedSaved.set(node, { quat: node.quaternion.clone(), pos: withPos ? node.position.clone() : undefined });
    };
    const setDelta = (node: THREE.Object3D | null, x: number, y = 0, z = 0) => {
      if (!node) return;
      save(node);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
      q.premultiply(basis).multiply(inv);
      node.quaternion.premultiply(q);
    };
    if (hips) {
      save(hips, true);
      hips.position.y -= 0.36;
    }
    setDelta(spine, -0.06);
    setDelta(lThigh, -1.38, 0.08, 0.04);
    setDelta(rThigh, -1.38, -0.08, -0.04);
    setDelta(lKnee, 1.42);
    setDelta(rKnee, 1.42);
    setDelta(lFoot, -0.08);
    setDelta(rFoot, -0.08);
  }

  private emitMotionEvents(moving: boolean, supported: boolean, speed: number, preFallVelocityY: number): void {
    if (!this.wasGroundedBeforeUpdate && this.grounded && !this.manipulating && preFallVelocityY < -1.2) {
      this.onLand?.(this.position.clone(), Math.abs(preFallVelocityY));
    }
    if (this.onFootstep && moving && supported && this.procedural) {
      const nextPhase = this.procedural.gaitPhase;
      const prev = this.previousPhase;
      if (prev > Math.PI * 1.5 && nextPhase < Math.PI * 0.5) {
        this.onFootstep('left', scratchFootPos.copy(this.position), this.locomotionStyle, speed);
      } else if (prev < Math.PI && nextPhase >= Math.PI) {
        this.onFootstep('right', scratchFootPos.copy(this.position), this.locomotionStyle, speed);
      }
      this.previousPhase = nextPhase;
    } else if (this.procedural) {
      this.previousPhase = this.procedural.gaitPhase;
    }
  }

  private syncCapsuleDebug(): void {
    if (this.capsuleDebug) {
      this.capsuleDebug.position.set(this.position.x, this.position.y + this.effectiveHeight / 2, this.position.z);
      this.capsuleDebug.scale.y = this.effectiveHeight / this.capsuleHeight;
      this.capsuleDebug.rotation.y = this.root.rotation.y;
    }
  }

  updateVisualLife(delta: number, options: VisualLifeOptions = {}): void {
    if (!this.loaded) return;
    const dt = Math.min(Math.max(delta, 0), 0.05);
    const expr = this.expressionPreview;
    if (expr) {
      expr.clearExternalWeights();
      // 1. Auto blink
      if (options.autoBlink !== false) {
        const blinkKey = expr.findExpression(['blink', 'blinkLeft']);
        if (blinkKey) {
          if (this.blinkProgress >= 0) {
            this.blinkProgress += dt / 0.14;
            if (this.blinkProgress >= 1) {
              this.blinkProgress = -1;
              this.blinkTimer = 2.6 + Math.random() * 3.4;
            } else {
              expr.setExternalWeight(blinkKey, Math.sin(this.blinkProgress * Math.PI));
            }
          } else {
            this.blinkTimer -= dt;
            if (this.blinkTimer <= 0) this.blinkProgress = 0;
          }
        }
      }
      // 2. Reaction (headpat, poke, dialogue mood)
      if (this.reaction) {
        this.reaction.remaining -= dt;
        const t = Math.max(0, this.reaction.remaining / Math.max(0.01, this.reaction.duration));
        const envelope = Math.min(1, t * 4, (1 - t) * 8 + 0.25);
        const key = expr.findExpression(REACTION_CANDIDATES[this.reaction.kind]);
        if (key) expr.setExternalWeight(key, 0.85 * envelope);
        this.headNodAngle = this.reaction.kind === 'headpat' ? Math.sin((1 - t) * Math.PI * 3) * 0.14 * envelope : 0;
        if (this.reaction.remaining <= 0) {
          this.reaction = null;
          this.headNodAngle = 0;
        }
      } else {
        this.headNodAngle = 0;
      }
      // 3. Webcam blendshapes if provided
      if (options.webcamExpressions) {
        for (const [k, v] of Object.entries(options.webcamExpressions)) {
          const matched = expr.findExpression([k]);
          if (matched && v > 0.02) expr.setExternalWeight(matched, v);
        }
      }
    }
    // 4. VRM LookAt tracking
    if (this.vrm?.lookAt && options.lookTarget) {
      this.getHeadWorldPosition(scratchHeadPos);
      scratchLookLocal.copy(options.lookTarget).sub(scratchHeadPos);
      if (scratchLookLocal.lengthSq() > 0.04 && scratchLookLocal.lengthSq() < 144) {
        this.vrm.lookAt.lookAt(options.lookTarget);
      }
    }
    // 5. Webcam head rotation override (cleanly restored next frame via headOverlaySaved)
    if (options.headOverride) {
      this.applyHeadNodOverlay(
        THREE.MathUtils.clamp(options.headOverride.yaw, -0.65, 0.65),
        THREE.MathUtils.clamp(options.headOverride.pitch, -0.45, 0.45),
        THREE.MathUtils.clamp(options.headOverride.roll, -0.35, 0.35),
      );
      this.vrm?.humanoid.update();
    }
    // 6. VRM SpringBone wind force
    const springManager = this.vrm?.springBoneManager;
    if (springManager && options.windForce !== undefined) {
      const wf = options.windForce;
      const hasWind = wf !== null && wf.lengthSq() > 1e-5;
      for (const joint of springManager.joints) {
        let base = springBaseMap.get(joint);
        if (!base) {
          base = { dir: joint.settings.gravityDir.clone(), power: joint.settings.gravityPower };
          springBaseMap.set(joint, base);
        }
        if (hasWind && wf) {
          scratchWindTotal.copy(base.dir).multiplyScalar(base.power).add(wf);
          const mag = scratchWindTotal.length();
          if (mag > 1e-5) {
            joint.settings.gravityPower = mag;
            joint.settings.gravityDir.copy(scratchWindTotal).divideScalar(mag);
          }
        } else {
          joint.settings.gravityDir.copy(base.dir);
          joint.settings.gravityPower = base.power;
        }
      }
    }
  }

  dispose(): void {
    this.stopAnimationPreview();
    this.mixer?.stopAllAction();
    if (this.vrm) {
      this.mixer?.uncacheRoot(this.vrm.scene);
      this.root.remove(this.vrm.scene);
      VRMUtils.deepDispose(this.vrm.scene);
      this.vrm = null;
    }
    if (this.demoScene) {
      this.root.remove(this.demoScene);
      VRMUtils.deepDispose(this.demoScene);
      this.demoScene = null;
    }
    if (this.capsuleDebug) {
      this.scene.remove(this.capsuleDebug);
      this.capsuleDebug.geometry.dispose();
      (this.capsuleDebug.material as THREE.Material).dispose();
      this.capsuleDebug = null;
    }
    this.scene.remove(this.root);
    this.demoGetBone = null;
    this.expressionPreview = null;
    this.loaded = false;
  }

  private turnToward(direction: THREE.Vector3, delta: number): void {
    let desiredYaw = Math.atan2(direction.x, direction.z);
    if (this.locomotionStyle === 'backward') desiredYaw += Math.PI;
    if (this.locomotionStyle === 'strafe-left') desiredYaw -= Math.PI / 2;
    if (this.locomotionStyle === 'strafe-right') desiredYaw += Math.PI / 2;
    const difference = desiredYaw - this.root.rotation.y;
    this.root.rotation.y += Math.atan2(Math.sin(difference), Math.cos(difference)) * Math.min(1, this.config.character.turnSpeed * delta);
  }

  private isBlocked(direction: THREE.Vector3, distance: number, world: CollisionWorld): boolean {
    // Include the entire swept volume plus the five headroom rays at the destination.
    const meshes = world.nearby?.(this.position, distance + 2 * this.capsuleRadius) ?? world.meshes;
    if (!meshes.length) return false;
    const destination = this.position.clone().addScaledVector(direction, distance + this.capsuleRadius);
    if (!this.hasHeadroom(destination, this.effectiveHeight, meshes)) return true;
    const samples = [
      Math.max(this.capsuleRadius * 1.05, this.grounded ? this.config.character.maxStepHeightMeters + 0.06 : 0),
      this.effectiveHeight * 0.52,
      this.effectiveHeight - this.capsuleRadius * 0.3,
    ];
    const lateral = new THREE.Vector3(-direction.z, 0, direction.x).multiplyScalar(this.capsuleRadius * 0.72);
    for (const height of samples) {
      for (const offset of [-1, 0, 1]) {
        rayStart.copy(this.position).addScaledVector(lateral, offset).y += height;
        this.raycaster.set(rayStart, direction);
        this.raycaster.near = 0;
        this.raycaster.far = distance + this.capsuleRadius;
        const hit = this.raycaster.intersectObjects(meshes, false)[0];
        if (!hit || !hit.face) continue;
        const normalMatrix = rayNormalMatrix.getNormalMatrix(hit.object.matrixWorld);
        const normal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
        if (Math.abs(normal.y) < 0.72) return true;
      }
    }
    return false;
  }

  private hasHeadroom(position: THREE.Vector3, height: number, meshes: THREE.Mesh[]): boolean {
    this.raycaster.near = 0;
    const clearance = this.config.character.maxStepHeightMeters + 0.04;
    this.raycaster.far = Math.max(0, height - clearance);
    for (const [x, z] of [[0, 0], [this.capsuleRadius * 0.7, 0], [-this.capsuleRadius * 0.7, 0], [0, this.capsuleRadius * 0.7], [0, -this.capsuleRadius * 0.7]]) {
      this.raycaster.set(rayStart.set(position.x + x, position.y + clearance, position.z + z), up);
      if (this.raycaster.intersectObjects(meshes, false).length) return false;
    }
    return true;
  }

  private applyGravity(delta: number): void {
    this.velocityY -= this.config.character.gravityMetersPerSecondSquared * delta;
    const nextY = this.position.y + this.velocityY * delta;
    const groundY = this.findGroundHeight();
    if (groundY !== null && nextY <= groundY + this.config.character.maxStepHeightMeters && this.velocityY <= 0) {
      this.position.y = groundY;
      this.velocityY = 0;
      this.grounded = true;
    } else {
      this.position.y = nextY;
      this.grounded = false;
    }
  }

  private findGroundHeight(): number | null {
    const origin = rayStart.copy(this.position);
    origin.y += this.capsuleHeight + 0.5;
    const limit = this.position.y + this.config.character.maxStepHeightMeters + 0.05;
    return this.findWalkableSurface(origin, this.capsuleHeight + 3, limit)?.height ?? null;
  }

  private findFootSurface(point: THREE.Vector3): FootSurface | null {
    const reach = this.config.character.maxStepHeightMeters + 0.05;
    const origin = rayStart.copy(point);
    origin.y = Math.min(point.y + reach, this.position.y + reach);
    const bottom = Math.max(point.y - reach, this.position.y - reach);
    return this.findWalkableSurface(origin, origin.y - bottom, origin.y);
  }

  private findWalkableSurface(origin: THREE.Vector3, distance: number, limit: number): FootSurface | null {
    const meshes = this.world.nearby?.(origin, 0) ?? this.world.meshes;
    if (!meshes.length || distance <= 0) return null;
    this.raycaster.set(origin, down);
    this.raycaster.near = 0;
    this.raycaster.far = distance;
    for (const hit of this.raycaster.intersectObjects(meshes, false)) {
      if (!hit.face) continue;
      const normalMatrix = rayNormalMatrix.getNormalMatrix(hit.object.matrixWorld);
      const normal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
      if (normal.y > 0.35 && hit.point.y <= limit) return { height: hit.point.y, normal };
    }
    return null;
  }

  private normalizeVisualSize(scene: THREE.Object3D, figure?: { height: number; breadth: number }): void {
    // Local VRMs still use the configured reference height. Authored cast members
    // keep their relative scale independently of the user's height slider.
    this.stature = figure ? figure.height / 1.65 : 1;
    this.breadth = figure?.breadth ?? 1;
    this.rebuildCapsuleDebug();
    scene.scale.setScalar(1);
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const height = Math.max(0.01, box.max.y - box.min.y);
    const scale = this.config.character.visualHeightMeters * this.stature / height;
    this.baseModelScale = scale;
    scene.scale.setScalar(scale);
    scene.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(scene);
    scene.position.y -= scaledBox.min.y;
    this.baseModelOffsetY = scene.position.y;
  }

  registerAnimationClip(key: string, clip: THREE.AnimationClip, settings?: AnimationClipConfig): THREE.AnimationAction | null {
    if (!this.mixer) return null;
    const cfg = settings ?? this.config.animations[key];
    if (isAnimationRootMotion(cfg)) {
      const rm = extractRootMotion(clip, this.getBone('hips'));
      if (rm) this.rootMotions.set(key, rm);
      else this.rootMotions.delete(key);
    } else {
      this.rootMotions.delete(key);
    }
    const action = this.mixer.clipAction(clip);
    const shouldLoop = cfg?.loop !== false;
    action.setLoop(shouldLoop ? THREE.LoopRepeat : THREE.LoopOnce, shouldLoop ? Infinity : 1);
    action.clampWhenFinished = !shouldLoop;
    this.actions[key] = action;
    return action;
  }

  private getSelectedLocomotionAnimationKey(): string | null {
    return getVrmaAnimationKey(this.locomotionStyle, this.config.animations);
  }

  private getStyleSpeedMultiplier(): number {
    const vrmaKey = this.getSelectedLocomotionAnimationKey();
    if (vrmaKey) return getAnimationMoveSpeedMultiplier(vrmaKey, this.config.animations[vrmaKey]);
    return LOCOMOTION_STYLES.find(style => style.id === this.locomotionStyle)?.speedMultiplier ?? 1;
  }

  private resolveActionKeyForState(state: MotionState): string | null {
    const vrmaKey = this.getSelectedLocomotionAnimationKey();
    if (!vrmaKey) return null;
    if (state === 'walk') return vrmaKey;
    return state;
  }

  private transformRootMotionToWorld(rm: RootMotionData, deltaHipsParent: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    const parent = rm.hipsParent ?? this.getBone('hips')?.parent ?? this.getVisualRoot() ?? this.root;
    scratchInvRoot.copy(this.root.matrixWorld).invert();
    scratchRelMatrix.multiplyMatrices(scratchInvRoot, parent.matrixWorld);
    const e = scratchRelMatrix.elements;
    const rx = e[0] * deltaHipsParent.x + e[4] * deltaHipsParent.y + e[8] * deltaHipsParent.z;
    const rz = e[2] * deltaHipsParent.x + e[6] * deltaHipsParent.y + e[10] * deltaHipsParent.z;
    const sinY = Math.sin(this.root.rotation.y);
    const cosY = Math.cos(this.root.rotation.y);
    return out.set(rx * cosY + rz * sinY, 0, -rx * sinY + rz * cosY);
  }

  private createClip(animations: VRMAnimation[] | undefined, vrm: VRM): THREE.AnimationClip {
    const animation = animations?.[0];
    if (!animation) throw new Error('文件中没有有效的 VRMA 动画');
    const clip = createVRMAnimationClip(animation, vrm);
    if (!clip.tracks.length || !Number.isFinite(clip.duration) || clip.duration <= 0) {
      throw new Error('动画没有可用于当前角色的有效轨道');
    }
    return clip;
  }

  private async loadAnimations(vrm: VRM, pending = requestAnimations(this.config)): Promise<void> {
    await Promise.all(pending.map(async ({ state, settings, source }) => {
      try {
        const animations = await source;
        if (!animations || this.vrm !== vrm) return;
        const clip = this.createClip(animations, vrm);
        // A hips-only or expression-only configured motion leaves an unkeyed arm
        // in the VRM T-pose. Add a rest track only to the guide's private clip.
        if (this.procedural?.relaxedStance) {
          const basis = this.poseBasis;
          const inverse = basis.clone().invert();
          for (const side of ['left', 'right'] as const) {
            const bone = vrm.humanoid.getNormalizedBoneNode(`${side}UpperArm`);
            if (!bone || animations[0].humanoidTracks.rotation.has(`${side}UpperArm`)) continue;
            const sign = side === 'left' ? 1 : -1;
            const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.08, .02, -sign * (1.39 - (this.procedural.stance?.clearance ?? .18))));
            q.premultiply(basis).multiply(inverse);
            clip.tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', [0], q.toArray()));
          }
        }
        this.registerAnimationClip(state, clip, settings);
      } catch (error) {
        console.warn(`VRMA 载入失败 [${state}]`, settings.url, error);
      }
    }));
  }

  private setMotionState(next: MotionState, force = false): void {
    const key = this.resolveActionKeyForState(next);
    const nextKey = key && this.actions[key] ? key : null;
    if (!force && this.motionState === next && this.currentActionKey === nextKey) return;
    const previous = this.currentAction;
    this.motionState = next;
    if (this.previewAction) return;
    this.armSpread?.restore();
    const nextAction = nextKey ? (this.actions[nextKey] ?? null) : null;
    const fadeSeconds = (nextKey ? this.config.animations[nextKey]?.fadeSeconds : undefined) ?? 0.18;
    if (nextAction && nextAction !== previous) {
      if (!previous) this.procedural?.reset();
      nextAction.reset().fadeIn(fadeSeconds).play();
      previous?.fadeOut(fadeSeconds);
      this.currentAction = nextAction;
      this.currentActionKey = nextKey;
      this.rootMotionPrevAction = nextAction;
      this.rootMotionPrevTime = 0;
    } else if (!nextAction) {
      this.mixer?.stopAllAction();
      this.currentAction = null;
      this.currentActionKey = null;
      this.rootMotionPrevAction = null;
      this.rootMotionPrevTime = 0;
    }
  }

  private rebuildCapsuleDebug(): void {
    if (this.capsuleDebug) {
      this.scene.remove(this.capsuleDebug);
      this.capsuleDebug.geometry.dispose();
      (this.capsuleDebug.material as THREE.Material).dispose();
    }
    const cylinderLength = Math.max(0.01, this.capsuleHeight - this.capsuleRadius * 2);
    const geometry = new THREE.CapsuleGeometry(this.capsuleRadius, cylinderLength, 5, 10);
    const wireframe = new THREE.WireframeGeometry(geometry);
    geometry.dispose();
    this.capsuleDebug = new THREE.LineSegments(wireframe, new THREE.LineBasicMaterial({ color: 0x6dffbd, transparent: true, opacity: 0.82 }));
    this.capsuleDebug.name = 'Character collision capsule';
    this.capsuleDebug.visible = false;
    this.scene.add(this.capsuleDebug);
  }
}
