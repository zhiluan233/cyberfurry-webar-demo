import './style.css';
import { setupHud } from './hud';
import { icon } from './hud-icons';
import { IllustratedRenderer } from './illustrated-renderer';
import { Display, deviceBudget } from './display';
import { COMPANIONS, createCompanionPicker, loadCompanionFile, portraitImage, type Companion } from './companions';
import { staticCollisionWorld } from './collision-index';
import { applyPortraitPose } from './portrait-poses';
import { arrivalLayout, stageGroupPhoto } from './group-photo';
import { createAtlas, createWaypoint, Passport, startScenicWalk } from './travel';
import { setupJournal } from './journal';
import { PhotoMoment } from './photo-moment';
import { postcard } from './postcard';
import * as THREE from 'three';
import { CharacterController, requestAnimations, type PreviewRigFactory, type ReactionKind } from './character-controller';
import { loadConfig } from './config';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BEHAVIORS } from './behaviors';
import {
  LOCOMOTION_STYLES,
  getAllLocomotionDefinitions,
  type LocomotionStyle,
} from './locomotion';
import type { NavigationMode } from './navigation';
import { createNatureScene, type BenchSpot, type MovableItem, type SurfaceType } from './nature-scene';
import { MAP_LIST, destination, landing, type MapId } from './map-catalog';
import type { ThemedMapResult } from './themed-maps';
import { MapCache } from './map-cache';
import type { MovementMode } from './app-types';
import { XREnvironment } from './xr-environment';
import { endGizmoDrag } from './preview-controls';
import { PreviewCamera } from './preview-camera';
import { AtmosphereController, VISUAL_FILTERS, WindSystem, type AtmospherePreset, type VisualFilter, type WindMode } from './atmosphere';
import { AudioMouthDriver, SoundEngine } from './audio-engine';
import { AttachmentManager, CUSTOM_BONE_SLOTS, SIMPLE_PROPS, type PropId } from './attachments';
import { POSE_JOINTS, POSE_PRESETS, PoseController, type PoseJointName, type PosePresetId } from './pose-editor';
import { BallToyManager, BUILDER_PIECES, LaserPointer, ParticlePool, SandboxBuilder, type BuilderPieceKind } from './sandbox-props';
import { DIALOGUE_SCRIPTS, PERSONALITIES, PersonalityAndTheater, pickAutoPersonality, type PersonalityId } from './personality-dialogue';
import { MINI_GAMES, MiniGameManager, type MiniGameCallbacks, type MiniGameContext, type MiniGameId } from './minigames';
import { DIRECTOR_PRESETS, DirectorTimeline, PhotoStudioController, type CinematicMode } from './studio-director';
import { WebcamTracker } from './webcam-tracker';
import { collectCharacterInspection } from './character-inspector';
import type { VRMHumanBoneName } from '@pixiv/three-vrm';

type InteractMode = 'normal' | 'follow-leader' | 'chase-ball' | 'chase-laser';

type GizmoSelection =
  | { kind: 'character' }
  | { kind: 'builder'; id: string }
  | { kind: 'ball'; id: string }
  | { kind: 'fan' }
  | { kind: 'map-item'; item: MovableItem };

interface CharacterSlot {
  controller: CharacterController;
  pose: PoseController;
  interactMode: InteractMode;
  gaitBeforeTerrain?: LocomotionStyle;
  prevY: number;
  rig?: PreviewRigFactory;
  companion?: Companion;
  tail?: THREE.Object3D;
}

function element<T extends HTMLElement>(id: string): T {
  const value = document.getElementById(id);
  if (!value) throw new Error(`程序不完整，缺少元素 #${id}`);
  return value as T;
}

const canvas = element<HTMLCanvasElement>('stage');
const bubbleLayer = element<HTMLElement>('bubble-layer');
const overlay = element<HTMLElement>('overlay');
const startARButton = element<HTMLButtonElement>('start-ar');
const loadVRMButton = element<HTMLButtonElement>('load-vrm');
const addVRMButton = element<HTMLButtonElement>('add-vrm');
const vrmInput = element<HTMLInputElement>('vrm-input');
const addVrmInput = element<HTMLInputElement>('add-vrm-input');
const vrmaInput = element<HTMLInputElement>('vrma-input');
const loadVRMAButton = element<HTMLButtonElement>('load-vrma');
const pauseVRMAButton = element<HTMLButtonElement>('pause-vrma');
const stopVRMAButton = element<HTMLButtonElement>('stop-vrma');
const vrmaStatus = element<HTMLElement>('vrma-status');
const placeButton = element<HTMLButtonElement>('place-character');
const jumpButton = element<HTMLButtonElement>('jump');
const expressionSpeech = element<HTMLInputElement>('expression-speech');
const expressionReset = element<HTMLButtonElement>('expression-reset');
const expressionStatus = element<HTMLElement>('expression-status');
const expressionKeys = element<HTMLElement>('expression-keys');
const radiusInput = element<HTMLInputElement>('capsule-radius');
const heightInput = element<HTMLInputElement>('capsule-height');
const speedInput = element<HTMLInputElement>('move-speed');
const radiusValue = element<HTMLOutputElement>('radius-value');
const heightValue = element<HTMLOutputElement>('height-value');
const speedValue = element<HTMLOutputElement>('speed-value');
const showGeometry = element<HTMLInputElement>('show-geometry');
const runtimeLabel = element<HTMLElement>('runtime-label');
const arBadge = element<HTMLElement>('ar-badge');
const depthBadge = element<HTMLElement>('depth-badge');
const statusCopy = element<HTMLElement>('status-copy');
const planeCount = element<HTMLElement>('plane-count');
const depthCount = element<HTMLElement>('depth-count');
const motionState = element<HTMLElement>('motion-state');
const fpsLabel = element<HTMLElement>('fps');
const toastElement = element<HTMLElement>('toast');
const loadingElement = element<HTMLElement>('loading');
const joystickElement = element<HTMLElement>('joystick');
const joystickKnob = element<HTMLElement>('joystick-knob');

let toastTimer = 0;
function toast(message: string, error = false): void {
  window.clearTimeout(toastTimer);
  toastElement.textContent = message;
  toastElement.classList.toggle('error', error);
  toastElement.classList.add('show');
  toastTimer = window.setTimeout(() => toastElement.classList.remove('show'), 3600);
}

async function bootstrap(): Promise<void> {
  const hud = setupHud();
  const budget = deviceBudget();
  loadingElement.hidden = false;
  // Overlap the first avatar fetch with config, park textures and renderer setup.
  const firstModel = loadCompanionFile(COMPANIONS[0], budget.compactModel).then(
    file => ({ file }), error => ({ error }),
  );
  const config = await loadConfig();
  const firstAnimations = requestAnimations(config);
  const locomotionOptions = getAllLocomotionDefinitions(config.animations);
  const configuredClips = Object.keys(config.animations ?? {}).filter(key => config.animations[key]?.url);
  const findLocomotionDef = (id: LocomotionStyle) =>
    locomotionOptions.find(item => item.id === id) ?? LOCOMOTION_STYLES.find(item => item.id === id);
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.075, 95);
  // Leave room for the moving tail and raised paw on portrait screens.
  const portraitDistance = () => THREE.MathUtils.clamp(1.24 / camera.aspect, 2.35, 3.25);
  camera.position.set(0, 1.13, portraitDistance());

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !budget.mobile,
    alpha: true,
    powerPreference: budget.mobile ? 'default' : 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');

  const art = new IllustratedRenderer(renderer);
  const hemisphere = new THREE.HemisphereLight(0xe9f4ff, 0x626b59, 1.15);
  scene.add(hemisphere);
  const sunlight = new THREE.DirectionalLight(0xfff6e9, 2.0);
  sunlight.position.set(9, 15, 7);
  sunlight.castShadow = true;
  scene.add(sunlight);

  // Keep the park for its training courses and load the remaining maps on demand.
  const nature = createNatureScene();
  scene.add(nature.group);
  nature.group.updateMatrixWorld(true);
  const mapCache = new MapCache(budget.mobile ? 1 : 3);
  const themedMaps = mapCache.maps;
  let activeMapId: MapId = 'park';
  const passport = new Passport();
  const journal = element<HTMLDialogElement>('journal');
  const waypoint = createWaypoint();
  scene.add(waypoint.group);
  let walk: ReturnType<typeof startScenicWalk> | null = null;
  let syncAtlas: ReturnType<typeof createAtlas>;
  let stampTimer = 0;

  const atmosphere = new AtmosphereController(scene, hemisphere, sunlight);
  const display = new Display(budget, renderer, sunlight, art, atmosphere);
  const wind = new WindSystem(scene);
  const sound = new SoundEngine();
  const audioMouth = new AudioMouthDriver();
  const attachments = new AttachmentManager();
  const builder = new SandboxBuilder(scene);
  const balls = new BallToyManager(scene);
  const showBalls = element<HTMLInputElement>('show-balls');
  function setBalls(visible: boolean) {
    showBalls.checked = visible;
    balls.root.visible = visible && !renderer.xr.isPresenting && !groupPhoto;
    if (!visible && gizmoSelection.kind === 'ball') {
      gizmoSelection = { kind: 'character' };
      updateGizmo();
    }
  }
  const laser = new LaserPointer(scene);
  const particles = new ParticlePool(scene);
  const theater = new PersonalityAndTheater();
  const minigames = new MiniGameManager(scene);
  const director = new DirectorTimeline();
  const studio = new PhotoStudioController();
  const moment = new PhotoMoment(playMapEvent);
  const webcam = new WebcamTracker();
  const xrEnvironment = new XREnvironment(scene, config);

  art.surfaces.apply(nature.group, true);
  art.surfaces.apply(atmosphere.studioGroup);
  art.surfaces.apply(balls.root);
  art.surfaces.apply(wind.fanGroup);

  // Subtle selection indicator ring beneath active character
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.44, 32),
    new THREE.MeshBasicMaterial({ color: 0x75f7b8, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.visible = false;
  scene.add(selectionRing);

  // Multi-character roster
  const slots: CharacterSlot[] = [];
  let activeSlotIndex = 0;
  let groupPhoto: ReturnType<typeof stageGroupPhoto> | null = null;
  let syncPicker: ReturnType<typeof createCompanionPicker>;
  let swapCompanion = false;
  let cachedNonARColliders: THREE.Mesh[] = [];
  let staticWorld: ReturnType<typeof staticCollisionWorld> | undefined;
  let collidersDirty = true;

  function activeThemedMap(): ThemedMapResult | null {
    return activeMapId === 'park' ? null : themedMaps.get(activeMapId) ?? null;
  }

  function currentBenches(): readonly BenchSpot[] {
    if (atmosphere.isStudio || atmosphere.hasCustomMap) return [];
    return activeThemedMap()?.benches ?? nature.benches;
  }

  function currentMovables(): Map<string, MovableItem> {
    if (atmosphere.isStudio || atmosphere.hasCustomMap) return new Map();
    return activeThemedMap()?.movables ?? nature.movables;
  }

  function currentSurfaceType(pos: THREE.Vector3): SurfaceType {
    if (atmosphere.isStudio || atmosphere.hasCustomMap) return 'stone';
    return activeThemedMap()?.getSurfaceType(pos) ?? nature.getSurfaceType(pos);
  }

  function syncMapVisibility(): void {
    budget.resetTiming();
    renderer.shadowMap.needsUpdate = true;
    const presenting = renderer.xr.isPresenting;
    const hideMaps = presenting || atmosphere.isStudio || atmosphere.hasCustomMap;
    nature.group.visible = !hideMaps && activeMapId === 'park';
    if (!hideMaps && activeMapId === 'cloud-teahouse' && atmosphere.preset === 'morning' && scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = .023;
    }
    atmosphere.setParkSky(!hideMaps && ['park','sakura-shrine','hero-sanctuary','forest-campsite'].includes(activeMapId));
    element('map-name').textContent = atmosphere.customMapName ?? (atmosphere.isStudio
      ? '摄影棚' : MAP_LIST.find(m => m.id === activeMapId)!.label);
    element('weather-icon').replaceChildren(icon(atmosphere.isNight ? 'moon' : atmosphere.isStudio ? 'camera' : 'sun'));
    syncAtlas(activeMapId,hideMaps);
    if (hideMaps) stopWalk();
    if (!nature.group.visible) nature.group.removeFromParent();
    else if (!nature.group.parent) scene.add(nature.group);
    mapCache.activate(activeMapId,scene,hideMaps);
    markCollidersDirty();
  }

  let mapRequest = 0;
  let pendingMap: MapId | null = null;

  function showPendingMap(id: MapId | null) {
    if (pendingMap === id) return;
    pendingMap = id;
    element('map-gallery').setAttribute('aria-busy', String(!!id));
    element<HTMLButtonElement>('stamp-stop').disabled = !!id || !activeChar().loaded;
    element<HTMLButtonElement>('map-event').disabled = !!id;
    if (id) element('map-description').textContent = '正在载入' + destination(id).label + '…';
    else syncAtlas(activeMapId, renderer.xr.isPresenting || atmosphere.hasCustomMap || atmosphere.isStudio);
  }

  function cancelMapRequest() {
    mapRequest++;
    showPendingMap(null);
  }

  async function switchMap(id: MapId) {
    const request = ++mapRequest;
    if (id !== 'park' && !themedMaps.has(id)) {
      showPendingMap(id);
      try {
        const { createThemedMap } = await import('./themed-maps');
        if (request !== mapRequest || renderer.xr.isPresenting || groupPhoto) return;
        const built = createThemedMap(id, budget.mobile);
        art.surfaces.apply(built.group, id !== 'cyber-rooftop');
        mapCache.insert(id, built);
      } catch (error) {
        if (request !== mapRequest) return;
        console.error('地图载入失败', error);
        toast('地图载入失败，请检查网络并刷新页面', true);
        return;
      } finally {
        if (request === mapRequest) showPendingMap(null);
      }
    } else showPendingMap(null);
    stopWalk();
    activeMapId = id;
    setBalls(id === 'park' || minigames.active === 'mini-soccer' || slots.some(slot => slot.interactMode === 'chase-ball'));
    tour = false;
    stationRunning = false;
    if (atmosphere.hasCustomMap) {
      atmosphere.clearCustomMap();
      element<HTMLButtonElement>('clear-custom-map').disabled = true;
    }
    const themed = activeThemedMap();
    const suggested = themed ? themed.suggestedAtmosphere : 'day';
    const atmosSelect = element<HTMLSelectElement>('atmosphere-preset');
    atmosSelect.value = suggested;
    atmosphere.applyPreset(suggested, renderer.xr.isPresenting);
    sound.setAmbience(sound.ambienceEnabled, atmosphere.isNight);
    syncMapVisibility();
    placeParty(id);
    const info = destination(id);
    element('custom-map-status').textContent = `当前：${info?.label ?? '运动实验公园'}`;
    if (gizmoSelection.kind === 'map-item') {
      gizmoSelection = { kind: 'character' };
      updateGizmo();
    }
    toast(`已切换至：${info?.label ?? id}`);
  }

  function placeParty(id: MapId) {
    const { x, z, groupZ, cameraX } = landing(id);
    const party = slots.filter(s => s.controller.loaded);
    const single = party.length <= 1;
    const layout = arrivalLayout(party.map(s => s.controller.visualHeight),
      party.indexOf(activeSlot()), camera.aspect, camera.fov);
    const distance = Math.max(3.12, layout.distance * 1.1);
    party.forEach(({ controller: actor }, i) => {
      const point = layout.positions[i];
      actor.cancelRoute();
      actor.place(single ? new THREE.Vector3(x,0,z) : new THREE.Vector3(point.x,0,point.z + groupZ));
      if (actor.frozen || simulationPaused) actor.position.y = 0;
      if (actor.mode === 'manual') actor.root.rotation.y = single ? 0 : -Math.atan2(point.x, distance - point.z) * .68;
    });
    if (previewCamera.firstPerson) return;
    orbit.target.set(single ? x : 0, layout.targetY * 1.21, single ? z : groupZ);
    camera.position.copy(orbit.target).add(new THREE.Vector3(single ? cameraX : 0, single ? .57 : layout.lift, distance));
    camera.lookAt(orbit.target);
    camera.rotation.reorder('YXZ');
    yaw = camera.rotation.y;
    pitch = camera.rotation.x;
    previewCamera.rebaseFollow(activeChar().position);
  }

  function createSlot(initialName = '角色'): CharacterSlot {
    const controller = new CharacterController(scene, config, toast);
    controller.displayName = initialName;
    const pose = new PoseController();
    controller.poseRestorer = () => pose.restore();
    controller.poseApplier = (getBone, basis, moving) => pose.apply(getBone, basis, moving);
    controller.onFootstep = (_side, pos, style, speed) => {
      if (renderer.xr.isPresenting) return;
      const surface = currentSurfaceType(pos);
      const intensity = style === 'sneak' || style === 'tiptoe' ? 0.35 : Math.min(1, 0.45 + speed * 0.25);
      sound.playFootstep(surface, intensity);
      if (surface === 'water') particles.emitSplash(pos);
      else if (speed > 1.45 || style === 'skate' || style === 'hop' || style === 'skip') particles.emitDust(pos);
    };
    controller.onLand = (pos, impact) => {
      if (renderer.xr.isPresenting) return;
      sound.playLand(impact * 0.35);
      particles.emitDust(pos);
    };
    const slot: CharacterSlot = {
      controller,
      pose,
      interactMode: 'normal',
      prevY: 0,
    };
    slots.push(slot);
    return slot;
  }

  function activeSlot(): CharacterSlot {
    return slots[Math.min(activeSlotIndex, Math.max(0, slots.length - 1))];
  }
  function activeChar(): CharacterController {
    return activeSlot().controller;
  }
  function allChars(): CharacterController[] {
    return slots.map(s => s.controller);
  }
  function markCollidersDirty(): void {
    collidersDirty = true;
  }
  function getNonARColliders(): THREE.Mesh[] {
    if (!collidersDirty) return cachedNonARColliders;
    collidersDirty = false;
    const base = atmosphere.hasCustomMap
      ? atmosphere.customMapColliders
      : atmosphere.isStudio
        ? atmosphere.studioColliders
        : activeThemedMap()?.colliders ?? nature.colliders;
    cachedNonARColliders = [...base, ...builder.colliders];
    staticWorld = atmosphere.hasCustomMap ? undefined : staticCollisionWorld(cachedNonARColliders);
    return cachedNonARColliders;
  }

  function applyPersonalityWithProps(slot: CharacterSlot, pid: PersonalityId, source: 'manual' | 'auto' = 'manual'): void {
    const spec = theater.setPersonality(slot.controller, pid, source);
    if (pid !== 'none') {
      slot.interactMode = 'normal';
      if (element<HTMLInputElement>('personality-link-props').checked) {
        attachments.setLoadout(slot.controller, spec.linkedProps);
      }
    }
  }

  function maybeAutoAssignPersonality(slot: CharacterSlot): void {
    if (!element<HTMLInputElement>('auto-assign-personality').checked) return;
    const existing = slots.filter(s => s !== slot).map(s => theater.getPersonality(s.controller.id));
    const chosen = pickAutoPersonality(existing);
    applyPersonalityWithProps(slot, chosen, 'auto');
  }

  const guide = createSlot('角色 1');
  async function loadSlot(slot: CharacterSlot, file: File, companion?: Companion, pending?: ReturnType<typeof requestAnimations>) {
    await slot.controller.loadFile(file, companion ? 'guide' : 'local', pending, companion);
    // Apply the same material pass immediately, even while the rest of a
    // bulk invitation is still decoding and its UI refresh is deferred.
    art.surfaces.apply(slot.controller.root);
    slot.companion = companion;
    slot.rig = undefined;
    slot.tail = companion ? slot.controller.getVisualRoot()?.getObjectByName('tail') : undefined;
  }
  try {
    const result = await firstModel;
    if ('error' in result) throw result.error;
    await loadSlot(guide, result.file, COMPANIONS[0], firstAnimations);
    guide.controller.place(new THREE.Vector3());
    guide.controller.root.rotation.y = -0.28;
  } catch (error) {
    console.warn('内置 VRM 载入失败', error);
    toast('内置角色载入失败，可选择本地 VRM 继续', true);
  } finally {
    loadingElement.hidden = true;
  }
  let displayedExpressions: CharacterController['expressions'] | undefined;

  if (import.meta.env.DEV) {
    const { createDemoCharacter } = await import('./demo-character');
    const demoButton = document.createElement('button');
    demoButton.id = 'demo-character';
    demoButton.className = 'wide';
    demoButton.type = 'button';
    demoButton.style.marginTop = '6px';
    demoButton.textContent = '载入开发关节测试角色';
    loadVRMButton.parentElement!.after(demoButton);
    demoButton.addEventListener('click', () => {
      finishInteraction();
      setFirstPerson(false);
      const s = activeSlot();
      attachments.clearCharacter(s.controller.id);
      s.controller.useDemoCharacter(createDemoCharacter);
      s.controller.displayName = `关节测试 ${activeSlotIndex + 1}`;
      s.rig = createDemoCharacter;
      s.companion = undefined;
      s.tail = undefined;
      s.controller.place(new THREE.Vector3(activeSlotIndex * 1.4, 0, 0));
      tour = false; stationRunning = false;
      syncAllUI();
      statusCopy.textContent = '开发用关节测试角色';
    });
  }

  const gizmo = new TransformControls(camera, canvas);
  gizmo.setMode('translate');
  gizmo.setSpace('world');
  gizmo.setSize(0.85);
  scene.add(gizmo.getHelper());
  let gizmoSelection: GizmoSelection = { kind: 'character' };

  const gizmoEnabled = element<HTMLInputElement>('gizmo-enabled');
  const mapGizmoPick = element<HTMLInputElement>('map-gizmo-pick');
  const behaviorSelect = element<HTMLSelectElement>('behavior-mode');
  const styleSelect = element<HTMLSelectElement>('locomotion-style');
  const proceduralBounce = element<HTMLInputElement>('procedural-bounce');
  const stationSelect = element<HTMLSelectElement>('demo-station');
  const navSelect = element<HTMLSelectElement>('navigation-mode');
  const heightScaleInput = element<HTMLInputElement>('height-scale');
  const heightScaleValue = element<HTMLOutputElement>('height-scale-value');
  const personalitySelect = element<HTMLSelectElement>('personality-mode');
  const interactSelect = element<HTMLSelectElement>('interact-mode');
  const smartAutoGait = element<HTMLInputElement>('smart-auto-gait');

  let tour = false;
  let stationElapsed = 0;
  let stationRunning = false;
  const pathLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd27d, depthTest: false, transparent: true, opacity: 0.85 }));
  pathLine.frustumCulled = false;
  pathLine.renderOrder = 5;
  scene.add(pathLine);
  let pathRefresh = 0;
  let simulationPaused = false;
  const followCamera = element<HTMLInputElement>('follow-camera');
  const firstPerson = element<HTMLInputElement>('first-person');
  const firstPersonForward = element<HTMLInputElement>('first-person-forward');
  const firstPersonHeight = element<HTMLInputElement>('first-person-height');
  const armSpread = element<HTMLInputElement>('arm-spread');
  const previewCamera = new PreviewCamera(camera);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enabled = false;
  orbit.enablePan = false;
  orbit.minDistance = 0.5;
  orbit.maxDistance = 26;
  const headPosition = new THREE.Vector3();
  const simulationSpeed = element<HTMLSelectElement>('simulation-speed');
  previewCamera.rebaseFollow(activeChar().position);
  let transformStart: THREE.Vector3 | null = null;
  let undoPosition: THREE.Vector3 | null = null;
  const cameraPointers = new Set<number>();
  let tapPointer: number | null = null;
  let lookPointer: number | null = null;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let resetJoystick = () => {};

  radiusInput.value = String(config.character.capsule.radiusMeters);
  heightInput.value = String(config.character.capsule.heightMeters);
  speedInput.value = String(config.character.moveSpeedMetersPerSecond);
  updateDebugLabels();

  let xrSession: XRSession | null = null;
  let xrReferenceSpace: XRReferenceSpace | null = null;
  let hitTestSource: XRHitTestSource | null = null;
  let isARSupported = false;
  let yaw = 0;
  let pitch = -Math.atan2(0.26, camera.position.z);
  const pressedKeys = new Set<string>();
  const timer = new THREE.Timer();
  timer.connect(document);
  let elapsedTime = 0;
  let frameCounter = 0;
  let fpsAccumulator = 0;
  let statsRefresh = 0;

  // Reusable scratch objects (zero per-frame allocations)
  const scratchWind = new THREE.Vector3();
  const scratchLookTarget = new THREE.Vector3();
  const scratchProj = new THREE.Vector3();
  const scratchHead = new THREE.Vector3();
  const scratchPointerNdc = new THREE.Vector2();
  const scratchSphere = new THREE.Sphere();
  const scratchBox = new THREE.Box3();
  const scratchHitPt = new THREE.Vector3();
  const clickRaycaster = new THREE.Raycaster();
  const bubbleDomMap = new Map<string, HTMLDivElement>();
  let laserHeldKey = false;

  const miniGameCallbacks: MiniGameCallbacks = {
    onStatus: text => { element('minigame-status').textContent = text; },
    onBubble: (id, text, dur = 2.4) => theater.pushBubble(id, text, dur, false),
    onStarCollect: pos => { sound.playStarCollect(); particles.emitSparkles(pos, 10); },
    onWhistle: () => sound.playWhistle(),
    onCelebrate: pos => { sound.playStarCollect(); particles.emitSparkles(pos, 16); },
  };

  function getMiniGameContext(): MiniGameContext {
    return {
      characters: allChars(),
      activeCharacter: activeChar(),
      camera: renderer.xr.isPresenting ? renderer.xr.getCamera() : camera,
      benches: currentBenches(),
      getBallPositions: () => balls.balls.map(b => b.mesh.position),
      resetBalls: () => { setBalls(true); balls.resetBalls(); },
      applyPose: (charId, poseId) => {
        const s = slots.find(item => item.controller.id === charId);
        if (s) s.pose.applyPreset(poseId);
      },
    };
  }

  updateCameraRotation();
  await detectARSupport();

  setupInterface();
  setupJoystick();
  setupCameraControls();
  setupMovementInterface();
  setupNonARSandboxInterface();
  syncAllUI();

  const unlockOnce = () => {
    sound.unlock();
    removeEventListener('pointerdown', unlockOnce);
    removeEventListener('keydown', unlockOnce);
  };
  addEventListener('pointerdown', unlockOnce, { passive: true });
  addEventListener('keydown', unlockOnce, { passive: true });

  renderer.setAnimationLoop((time, frame) => {
    if (!display.begin(time, studio.recording)) return;
    timer.update(time);
    if (journal.open && !studio.recording && !renderer.xr.isPresenting) return;
    const frameSeconds = timer.getDelta();
    const delta = Math.min(frameSeconds, 0.05);
    const presenting = renderer.xr.isPresenting;
    const current = activeChar();

    if (!presenting && !groupPhoto && !followCamera.checked && !previewCamera.firstPerson && studio.cinematicMode === 'off') {
      updateFreeCamera(delta);
    }

    if (!presenting && studio.photoMode && moment.frozen) {
      if (moment.needsRender(camera) || studio.recording) {
        display.render(scene, camera, current.getHeadWorldPosition(scratchHead));
      }
      return;
    }
    display.observe(frameSeconds, studio.recording);
    elapsedTime += delta;
    const activeCamera = presenting ? renderer.xr.getCamera() : camera;
    const worldMeshes = presenting ? xrEnvironment.colliders : getNonARColliders();
    const aiming = presenting || (!studio.photoMode && (hud.aiming() || current.mode === 'follow-cursor'));
    if (aiming) xrEnvironment.update(time, frame, xrReferenceSpace, activeCamera, hitTestSource, worldMeshes);
    document.body.classList.toggle('aiming', aiming);
    xrEnvironment.cursorObject.visible &&= aiming;
    xrEnvironment.anchorMarker.visible &&= !studio.photoMode;
    const cinematicScale = !presenting && !groupPhoto ? studio.updateCinematic(delta, camera, current) : 1;
    const simulationDelta = presenting
      ? delta
      : simulationPaused
        ? 0
        : delta * Number(simulationSpeed.value) * cinematicScale;

    const chars = allChars();
    if (!presenting) {
      wind.update(delta);
      const ambientWind = wind.getEffectiveAmbientStrength(elapsedTime);
      if (nature.group.visible) {
        nature.updateEnvironment(elapsedTime, delta, ambientWind, wind.directionRad, atmosphere.isNight);
      } else if (activeThemedMap()?.group.visible) {
        activeThemedMap()?.update(elapsedTime, delta, ambientWind, atmosphere.isNight);
      }
      sound.updateAmbience(delta, atmosphere.isNight, ambientWind);
      audioMouth.update(delta);
      webcam.update(delta);
      particles.update(delta);

      // Photo Mode unique per-personality lens reactions
      theater.updatePhotoModeReactions(
        studio.photoMode && !groupPhoto,
        delta,
        chars,
        camera,
        charId => slots.find(s => s.controller.id === charId)?.pose.state.preset ?? 'none',
        (charId, preset) => {
          const s = slots.find(item => item.controller.id === charId);
          if (s) s.pose.applyPreset(preset);
        },
      );

      if (simulationDelta > 0 && !groupPhoto) {
        balls.update(
          simulationDelta,
          slots.filter(s => s.controller.loaded).map(s => ({ position: s.controller.position, radius: s.controller.capsuleRadius })),
          pos => { sound.playKick(); particles.emitDust(pos); },
        );

        if (minigames.active !== 'none') minigames.update(simulationDelta, elapsedTime, getMiniGameContext(), miniGameCallbacks);
        director.update(
          simulationDelta,
          (charId, poseId) => {
            const s = slots.find(item => item.controller.id === charId);
            if (s) s.pose.applyPreset(poseId);
          },
          (char, line) => {
            theater.pushBubble(char.id, line, 2.8, false);
            sound.playSpeechBlip(1.0);
          },
          () => toast('多角色小剧场演出完成！'),
        );
        theater.update(
          simulationDelta,
          chars,
          camera.position,
          currentBenches(),
          pos => balls.getNearestBall(pos),
          activeMapId === 'park' && nature.group.visible,
          (speaker) => {
            sound.playSpeechBlip(speaker.id === current.id ? 1.08 : 0.92);
            element('dialogue-status').textContent = theater.dialogueStatus;
          },
        );
        if (!theater.dialoguePlaying && element('dialogue-status').textContent !== '未播放小剧场') {
          element('dialogue-status').textContent = '未播放小剧场';
        }
      }
    }

    // Update characters
    if (simulationDelta > 0 || groupPhoto) {
      const worldObj = !presenting && !gizmo.dragging && staticWorld ? staticWorld : { meshes: worldMeshes };
      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const char = slot.controller;
        if (!char.loaded) continue;
        if (presenting && i !== activeSlotIndex) continue;

        if (!presenting && !studio.photoMode && minigames.active === 'none' && !director.playing && theater.getPersonality(char.id) === 'none') {
          applyInteractMode(slot, i);
        }

        // Smart terrain auto-gait in classic park
        if (!presenting && !walk && smartAutoGait.checked && nature.group.visible && !stationRunning && minigames.active === 'none' && !director.playing && !char.sitting && !studio.photoMode) {
          const suggested = nature.getSuggestedGait(char.position, slot.prevY);
          if (suggested) {
            if (char.locomotionStyle !== suggested) {
              slot.gaitBeforeTerrain ??= char.locomotionStyle;
              char.setLocomotion(suggested);
              if (i === activeSlotIndex) { styleSelect.value = char.locomotionStyle; updateStyleDescription(); }
            }
          } else if (slot.gaitBeforeTerrain) {
            char.setLocomotion(slot.gaitBeforeTerrain);
            slot.gaitBeforeTerrain = undefined;
            if (i === activeSlotIndex) { styleSelect.value = char.locomotionStyle; updateStyleDescription(); }
          }
        }

        slot.prevY = char.position.y;
        const cursorForChar = i === activeSlotIndex && xrEnvironment.cursor.valid ? xrEnvironment.cursor.position : null;
        char.update(groupPhoto ? delta : simulationDelta, activeCamera, cursorForChar, worldObj, presenting ? undefined : previewCamera.observerPosition, !!groupPhoto);
      }

      // Soft horizontal separation between characters
      if (!presenting && !groupPhoto && slots.length > 1) {
        for (let a = 0; a < slots.length; a += 1) {
          const ca = slots[a].controller;
          if (!ca.loaded || ca.manipulating || ca.sitting) continue;
          for (let b = a + 1; b < slots.length; b += 1) {
            const cb = slots[b].controller;
            if (!cb.loaded || cb.manipulating || cb.sitting) continue;
            if (Math.abs(ca.position.y - cb.position.y) > 1.0) continue;
            const dx = cb.position.x - ca.position.x;
            const dz = cb.position.z - ca.position.z;
            const dist = Math.hypot(dx, dz);
            const minDist = (ca.capsuleRadius + cb.capsuleRadius) * 1.15;
            if (dist < minDist && dist > 0.001) {
              const push = (minDist - dist) * 0.45;
              const nx = dx / dist;
              const nz = dz / dist;
              ca.position.x -= nx * push;
              ca.position.z -= nz * push;
              cb.position.x += nx * push;
              cb.position.z += nz * push;
            }
          }
        }
      }
    }

    updateWalk(simulationDelta);

    // Visual life: auto-blink, VRM LookAt, SpringBone wind, lip-sync, webcam
    for (let i = 0; i < slots.length; i += 1) {
      const char = slots[i].controller;
      if (!char.loaded) continue;
      if (presenting && i !== activeSlotIndex) continue;

      let lookTarget: THREE.Vector3 | null = null;
      if (!presenting) {
        if (studio.photoMode) {
          lookTarget = camera.position;
        } else if (laser.active) {
          lookTarget = laser.position;
        } else if (theater.currentSpeakerId && theater.currentSpeakerId !== char.id) {
          const speaker = chars.find(c => c.id === theater.currentSpeakerId);
          if (speaker) lookTarget = speaker.getHeadWorldPosition(scratchLookTarget);
        } else {
          const nearbyFriend = chars.find(c => c.loaded && c.id !== char.id && c.position.distanceToSquared(char.position) < 9);
          lookTarget = nearbyFriend ? nearbyFriend.getHeadWorldPosition(scratchLookTarget) : camera.position;
        }
      }

      const windForce = presenting ? null : wind.computeWindAt(char.position, elapsedTime, scratchWind);
      const isWebcamTarget = !presenting && webcam.active && i === activeSlotIndex;
      char.updateVisualLife(delta, {
        lookTarget,
        windForce,
        autoBlink: !isWebcamTarget && !groupPhoto,
        headOverride: isWebcamTarget ? { yaw: webcam.frame.headYaw, pitch: webcam.frame.headPitch, roll: webcam.frame.headRoll } : null,
        webcamExpressions: isWebcamTarget ? webcam.frame.expressions : null,
      });

      if (char.expressions) {
        if (!presenting && audioMouth.active && (i === activeSlotIndex || audioMouth.musicActive)) {
          char.expressions.externalMouthWeight = audioMouth.mouthWeight;
          char.expressions.externalMouthIndex = audioMouth.mouthVowelIndex;
        } else {
          char.expressions.externalMouthWeight = 0;
        }
        char.expressions.update(delta);
      }
      const tail = slots[i].tail;
      if (tail && simulationDelta > 0) {
        const [angle, swing, speed] = slots[i].companion!.tail;
        tail.rotation.y = angle + swing * Math.sin(elapsedTime * speed + i);
        tail.rotation.z = 0.08 * Math.sin(elapsedTime * 3.4 + i);
      }
    }

    // Selection ring indicator under active character
    selectionRing.visible = !presenting && !studio.photoMode && current.loaded && slots.length > 1;
    if (selectionRing.visible) {
      selectionRing.position.set(current.position.x, current.position.y + 0.03, current.position.z);
      const pulse = 1 + Math.sin(elapsedTime * 3.5) * 0.06;
      selectionRing.scale.setScalar(current.heightScale * pulse);
    }

    if (!groupPhoto) updateTour(simulationDelta);
    if (!presenting && previewCamera.firstPerson) updateFirstPersonCamera();
    if (!presenting && !groupPhoto && followCamera.checked && !previewCamera.firstPerson && studio.cinematicMode === 'off' && current.loaded) {
      if (!gizmo.dragging) previewCamera.follow(current.position, orbit.target);
    } else if (!previewCamera.firstPerson) {
      previewCamera.rebaseFollow(current.position);
    }

    art.surfaces.actorFill.value = presenting ? 0 : atmosphere.isNight ? .275 : atmosphere.preset === 'sunset' ? .205 : atmosphere.preset === 'morning' ? .16 : 0;
    if (!presenting) {
      atmosphere.updateShadowFollow(current.loaded ? current.position : camera.position, camera.position, elapsedTime);
      const outdoor = art.surfaces.outdoor;
      outdoor.uTime.value = elapsedTime;
      outdoor.uDaylight.value = atmosphere.isNight ? 0 : atmosphere.preset === 'day' ? 1 : 0.6;
      art.surfaces.setContacts(current.loaded ? current.position : null, slots);
      updateBubbleOverlay();
    }

    pathRefresh += delta;
    if (pathRefresh > 0.15) {
      pathRefresh = 0;
      pathLine.visible = !presenting && !studio.photoMode && current.navigator.path.length > 0 && current.navigationMode === 'pathfinding';
      if (pathLine.visible) {
        const nodes = current.navigator.path;
        if (!pathLine.geometry.attributes.position || pathLine.geometry.attributes.position.count < nodes.length + 1) {
          pathLine.geometry.dispose();
          pathLine.geometry = new THREE.BufferGeometry();
          pathLine.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((nodes.length + 1) * 3), 3));
        }
        const attr = pathLine.geometry.attributes.position;
        for (let i = 0; i <= nodes.length; i++) {
          const p = i ? nodes[i - 1] : current.position;
          attr.setXYZ(i, p.x, p.y + .045, p.z);
        }
        attr.needsUpdate = true;
        pathLine.geometry.setDrawRange(0, nodes.length + 1);
      }
    }

    display.render(scene, camera, current.getHeadWorldPosition(scratchHead));
    updateRuntimeStats(frameSeconds);
  });

  function applyInteractMode(slot: CharacterSlot, index: number): void {
    const char = slot.controller;
    if (slot.interactMode === 'normal') {
      if (char.externalActivity?.startsWith('追') || char.externalActivity?.startsWith('组队')) {
        char.externalGoal = null;
        char.externalActivity = null;
      }
      return;
    }
    if (slot.interactMode === 'follow-leader') {
      const leaderIndex = index > 0 ? index - 1 : (slots.length > 1 ? 1 : -1);
      const leader = leaderIndex >= 0 ? slots[leaderIndex]?.controller : null;
      if (leader && leader.loaded && leader !== char) {
        const back = new THREE.Vector3(-Math.sin(leader.root.rotation.y) * 1.15, 0, -Math.cos(leader.root.rotation.y) * 1.15);
        char.externalGoal = leader.position.clone().add(back);
        char.externalStopDistance = 0.45;
        char.externalActivity = `组队跟随 ${leader.displayName}`;
      }
      return;
    }
    if (slot.interactMode === 'chase-ball') {
      const ball = balls.getNearestBall(char.position);
      if (ball) {
        if (char.locomotionStyle === 'default' || char.locomotionStyle === 'walk' || char.locomotionStyle === 'vrma:walk') {
          char.setLocomotion(config.animations.run ? 'vrma:run' : 'run');
        }
        char.externalGoal = ball.clone();
        char.externalStopDistance = 0.14;
        char.externalActivity = '追球玩耍 ⚽';
      }
      return;
    }
    if (slot.interactMode === 'chase-laser') {
      if (laser.active) {
        if (char.locomotionStyle !== 'sprint') char.setLocomotion('sprint');
        char.externalGoal = laser.position.clone();
        char.externalStopDistance = 0.2;
        char.externalActivity = '追逐逗猫激光笔 🔴';
      } else {
        char.externalGoal = null;
        char.externalActivity = '等待激光笔光点 (按 L)';
      }
    }
  }

  function updateBubbleOverlay(): void {
    if (!theater.bubbles.size && !bubbleDomMap.size) return;
    const activeIds = new Set<string>();
    for (const [charId, msg] of theater.bubbles) {
      const char = slots.find(s => s.controller.id === charId)?.controller;
      if (!char || !char.loaded || !char.root.visible) continue;
      if (previewCamera.firstPerson && char === activeChar()) continue;
      char.getHeadWorldPosition(scratchHead);
      scratchHead.y += 0.4 * char.heightScale;
      scratchProj.copy(scratchHead).project(camera);
      if (scratchProj.z > 1) continue;
      const sx = (scratchProj.x * 0.5 + 0.5) * innerWidth;
      const sy = (-scratchProj.y * 0.5 + 0.5) * innerHeight;
      if (sx < -120 || sx > innerWidth + 120 || sy < -60 || sy > innerHeight + 60) continue;

      activeIds.add(charId);
      let node = bubbleDomMap.get(charId);
      if (!node) {
        node = document.createElement('div');
        node.className = 'speech-bubble';
        bubbleLayer.append(node);
        bubbleDomMap.set(charId, node);
      }
      if (node.textContent !== msg.text) node.textContent = msg.text;
      node.classList.toggle('emoji', Boolean(msg.emoji));
      const fade = Math.min(1, msg.remaining * 3.5);
      node.style.opacity = String(fade);
      node.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    for (const [id, node] of bubbleDomMap) {
      if (!activeIds.has(id)) {
        node.remove();
        bubbleDomMap.delete(id);
      }
    }
  }

  function syncAllUI(): void {
    for (const s of slots) art.surfaces.apply(s.controller.root);
    if (previewCamera.firstPerson && !activeChar().hasVRM) setFirstPerson(false);
    if (playerDependentBehavior()) followCamera.checked = false;
    syncOrbitControls();
    element('actor-name').textContent = activeChar().displayName;
    document.body.classList.toggle('no-actor', !activeChar().loaded);
    const companion = activeSlot().companion;
    element('portrait').replaceChildren(companion ? portraitImage(companion) : icon('paw'));
    renderRoster();
    updateModelControls();
    updatePreviewControls();
    updateMaterialStatus();
    updateDebugInspector();
    updateGizmo();
    syncPropButtons();
    syncPropOffsetUI();
    syncPoseControls();
    const s = activeSlot();
    const c = s.controller;
    styleSelect.value = c.locomotionStyle;
    behaviorSelect.value = c.mode;
    navSelect.value = c.navigationMode;
    proceduralBounce.checked = c.proceduralBounceEnabled;
    heightScaleInput.value = c.heightScale.toFixed(2);
    heightScaleValue.value = `${c.heightScale.toFixed(2)}×`;
    personalitySelect.value = theater.getPersonality(c.id);
    interactSelect.value = s.interactMode;
    updateStyleDescription();
    updateBehaviorDescription();
  }

  function renderRoster(): void {
    const container = element('character-roster');
    const party = new Set(slots.flatMap(s => s.companion ? [s.companion] : []));
    const canSwap = !!activeSlot().companion && party.size < COMPANIONS.length;
    element('cast-mode').hidden = !canSwap;
    element('cast-description').hidden = canSwap;
    element('cast-description').textContent = party.size === COMPANIONS.length ? '点选切换角色' : '点选加入或切换';
    element('cast-add').setAttribute('aria-pressed', String(!swapCompanion));
    element('cast-swap').setAttribute('aria-pressed', String(swapCompanion));
    const selected = activeSlot().companion;
    syncPicker(party, selected, canSwap && swapCompanion);
    element('cast-profile').textContent = selected
      ? selected.name + ' · ' + selected.species + ' · ' + selected.role + ' · ' + activeChar().visualHeight.toFixed(2) + ' m'
      : '点选头像邀请内置伙伴';
    element('cast-count').textContent = '在队 ' + party.size + ' / ' + COMPANIONS.length;
    element<HTMLButtonElement>('invite-all').disabled = party.size === COMPANIONS.length;
    element<HTMLButtonElement>('stamp-stop').disabled = !!pendingMap || !activeChar().loaded;
    element<HTMLButtonElement>('group-photo').disabled = !slots.some(s => s.controller.loaded);
    container.replaceChildren();
    slots.forEach((slot, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'roster-item' + (idx === activeSlotIndex ? ' active' : '');
      const nameSpan = document.createElement('span');
      const pid = theater.getPersonality(slot.controller.id);
      const badge = pid !== 'none' ? ` · ${theater.getSpec(pid).label.split(' ')[0]}` : '';
      nameSpan.textContent = `${idx + 1}. ${slot.controller.displayName}${badge}`;
      const meta = document.createElement('small');
      meta.textContent = slot.controller.loaded ? `${slot.controller.heightScale.toFixed(1)}×` : '未载入';
      btn.setAttribute('aria-pressed', String(idx === activeSlotIndex));
      if (slot.companion) btn.append(portraitImage(slot.companion));
      btn.append(nameSpan, meta);
      btn.addEventListener('click', () => selectCharacterIndex(idx));
      container.append(btn);
    });
    element<HTMLButtonElement>('clone-character').disabled = !activeChar().loaded || (!activeChar().sourceFile && !activeSlot().rig);
    element<HTMLButtonElement>('remove-character').disabled = slots.length <= 1;
  }

  function selectCharacterIndex(index: number, attachGizmoIfEnabled = true): void {
    if (index < 0 || index >= slots.length) return;
    stopWalk();
    finishInteraction();
    if (previewCamera.firstPerson) setFirstPerson(false);
    activeSlotIndex = index;
    displayedExpressions = undefined;
    if (attachGizmoIfEnabled) gizmoSelection = { kind: 'character' };
    previewCamera.rebaseFollow(activeChar().position);
    syncAllUI();
    toast(`已选中角色：${activeChar().displayName}`);
  }

  /**
   * Analytic world-space capsule/head-sphere picking.
   * Works 100% reliably on posed VRM SkinnedMeshes and Demo rigs regardless of skinning bounds!
   */
  function pickCharacterFromRay(ray: THREE.Ray): { index: number; part: 'head' | 'body'; dist: number } | null {
    let best: { index: number; part: 'head' | 'body'; dist: number } | null = null;
    for (let i = 0; i < slots.length; i += 1) {
      const c = slots[i].controller;
      if (!c.loaded || !c.root.visible) continue;
      // 1. Head sphere check (generous radius for joyful headpats!)
      c.getHeadWorldPosition(scratchHead);
      scratchSphere.set(scratchHead, Math.max(0.24, 0.24 * c.heightScale));
      const headHit = ray.intersectSphere(scratchSphere, scratchHitPt);
      if (headHit) {
        const dist = ray.origin.distanceTo(headHit);
        if (!best || dist < best.dist) best = { index: i, part: 'head', dist };
        continue;
      }
      // 2. Body bounding box check
      const r = Math.max(0.32, c.capsuleRadius * 1.55);
      scratchBox.min.set(c.position.x - r, c.position.y, c.position.z - r);
      scratchBox.max.set(c.position.x + r, c.position.y + c.effectiveHeight * 0.82, c.position.z + r);
      const bodyHit = ray.intersectBox(scratchBox, scratchHitPt);
      if (bodyHit) {
        const dist = ray.origin.distanceTo(bodyHit);
        if (!best || dist < best.dist) best = { index: i, part: 'body', dist };
      }
    }
    return best;
  }

  function setupMovementInterface(): void {
    for (const item of BEHAVIORS) behaviorSelect.add(new Option(item.label, item.id));
    for (const item of locomotionOptions) styleSelect.add(new Option(item.label, item.id));
    styleSelect.value = activeChar().locomotionStyle;
    for (const item of nature.stations) stationSelect.add(new Option(item.label, item.id));
    for (const item of PERSONALITIES) personalitySelect.add(new Option(item.label, item.id));
    updateBehaviorDescription(); updateStyleDescription(); updateStationDescription();

    navSelect.addEventListener('change', () => {
      const mode = navSelect.value as NavigationMode;
      stopWalk();
      activeChar().setNavigationMode(mode);
      navSelect.value = mode;
    });
    styleSelect.addEventListener('change', () => {
      const s = activeSlot();
      s.gaitBeforeTerrain = undefined;
      s.controller.setLocomotion(styleSelect.value as LocomotionStyle);
      styleSelect.value = s.controller.locomotionStyle;
      updateStyleDescription();
    });
    proceduralBounce.addEventListener('change', () => { activeChar().proceduralBounceEnabled = proceduralBounce.checked; });
    behaviorSelect.addEventListener('change', () => {
      if (behaviorSelect.value === 'go-to' && !xrEnvironment.cursor.valid) { behaviorSelect.value = activeChar().mode; toast('请对准地面，或双击地面设置目标', true); return; }
      setActiveMode(behaviorSelect.value as MovementMode);
    });
    element('target-cursor').addEventListener('click', () => {
      if (!xrEnvironment.cursor.valid) { toast('请先对准可站立区域', true); return; }
      setActiveMode('go-to');
    });
    element('stop-behavior').addEventListener('click', () => {
      const s = activeSlot();
      s.interactMode = 'normal';
      interactSelect.value = 'normal';
      theater.setPersonality(s.controller, 'none');
      personalitySelect.value = 'none';
      s.controller.externalGoal = null;
      s.controller.externalActivity = null;
      setActiveMode('manual');
    });
    stationSelect.addEventListener('change', updateStationDescription);
    element('start-station').addEventListener('click', () => {
      if (activeMapId !== 'park' || pendingMap || atmosphere.hasCustomMap || atmosphere.isStudio) void switchMap('park');
      tour = false;
      startStation();
    });
    element('tour-stations').addEventListener('click', () => {
      if (activeMapId !== 'park' || pendingMap || atmosphere.hasCustomMap || atmosphere.isStudio) void switchMap('park');
      tour = !tour;
      if (tour) startStation(); else { stationRunning = false; activeChar().setMode('manual', null); }
    });
    gizmoEnabled.addEventListener('change', () => {
      if (gizmoEnabled.checked && gizmoSelection.kind !== 'character') {
        updateGizmo();
      } else {
        gizmoSelection = { kind: 'character' };
        updateGizmo();
      }
    });
    element<HTMLInputElement>('gizmo-snap').addEventListener('change', event => gizmo.setTranslationSnap((event.target as HTMLInputElement).checked ? 0.25 : null));

    gizmo.addEventListener('dragging-changed', event => {
      clearMovementInput();
      syncOrbitControls();
      if (gizmoSelection.kind === 'builder') {
        if (!event.value) {
          builder.selected?.group.updateMatrixWorld(true);
          markCollidersDirty();
        }
        return;
      }
      if (gizmoSelection.kind === 'ball') {
        balls.setBallPaused(gizmoSelection.id, Boolean(event.value));
        return;
      }
      if (gizmoSelection.kind === 'fan') {
        wind.fanGroup.updateMatrixWorld(true);
        return;
      }
      if (gizmoSelection.kind === 'map-item') {
        if (!event.value) {
          gizmoSelection.item.object.updateMatrixWorld(true);
          // Also sync bench seat coordinates if a bench was moved!
          const benches = currentBenches();
          for (const b of benches) {
            let matched = false;
            gizmoSelection.item.object.traverse(ch => { if (ch.userData.benchId === b.id) matched = true; });
            if (matched) {
              const p = gizmoSelection.item.object.position;
              const y = gizmoSelection.item.object.rotation.y;
              b.position.set(p.x + Math.sin(y) * 0.24, 0.5, p.z + Math.cos(y) * 0.24);
              b.yaw = y;
            }
          }
          markCollidersDirty();
        }
        return;
      }
      const c = activeChar();
      if (event.value) {
        transformStart = c.position.clone(); c.beginManipulation();
      } else {
        if (transformStart && transformStart.distanceToSquared(c.position) > 0.000001) undoPosition = transformStart.clone();
        transformStart = null; c.endManipulation();
        element<HTMLButtonElement>('undo-transform').disabled = undoPosition === null;
      }
    });

    element<HTMLInputElement>('shade-compatibility').addEventListener('change', event => {
      activeChar().setShadeCompatibility((event.target as HTMLInputElement).checked); updateMaterialStatus();
    });
    element<HTMLInputElement>('exposure').addEventListener('input', event => {
      renderer.toneMappingExposure = Number((event.target as HTMLInputElement).value);
      element<HTMLOutputElement>('exposure-value').value = renderer.toneMappingExposure.toFixed(2);
    });
    element('focus-character').addEventListener('click', focusCharacter);
    element('pause-simulation').addEventListener('click', () => {
      simulationPaused = !simulationPaused;
      const btn = element('pause-simulation');
      btn.replaceChildren(icon(simulationPaused ? 'play' : 'pause'));
      btn.title = simulationPaused ? '继续演示' : '暂停演示';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-pressed', String(simulationPaused));
    });
    followCamera.addEventListener('change', () => {
      if (playerDependentBehavior()) { followCamera.checked = false; toast('此行为用自由相机代表玩家，请使用 WASD 移动相机'); }
      else if (followCamera.checked) focusCharacter();
      syncOrbitControls();
    });
    firstPerson.addEventListener('change', () => setFirstPerson(firstPerson.checked));
    for (const offset of [firstPersonForward, firstPersonHeight]) {
      offset.addEventListener('input', () => {
        element<HTMLOutputElement>(`${offset.id}-value`).value = `${Number(offset.value).toFixed(2)} m`;
        updateFirstPersonCamera();
      });
    }
    armSpread.addEventListener('input', () => {
      activeChar().setArmSpread(Number(armSpread.value));
      element<HTMLOutputElement>('arm-spread-value').value = `${armSpread.value}°`;
    });
    element('undo-transform').addEventListener('click', () => {
      finishInteraction();
      if (!undoPosition) return;
      const c = activeChar();
      c.beginManipulation(); c.position.copy(undoPosition); c.endManipulation();
      undoPosition = null; element<HTMLButtonElement>('undo-transform').disabled = true;
    });
    // OrbitControls listens on document during a drag. HUD touches must never
    // enter its pointer history, even when the user holds the camera first.
    for (const type of ['pointermove', 'pointerup'] as const) {
      overlay.addEventListener(type, event => event.stopPropagation());
    }
    canvas.addEventListener('pointerdown', event => {
      // isPrimary is global to the device: the first camera finger can be the second thumb.
      const pinch = orbit.enabled && event.pointerType === 'touch' && !gizmo.enabled && cameraPointers.size === 1;
      if (event.button !== 0 || (cameraPointers.size && !pinch)) { event.stopImmediatePropagation(); return; }
      cameraPointers.add(event.pointerId);
      tapPointer = pinch ? null : event.pointerId;
      pointerDownX = event.clientX;
      pointerDownY = event.clientY;
      if (gizmo.enabled && gizmo.axis) orbit.enabled = false;
    }, true);
    canvas.addEventListener('pointerup', event => {
      if (!cameraPointers.delete(event.pointerId)) { event.stopImmediatePropagation(); return; }
      const tapped = tapPointer === event.pointerId;
      tapPointer = null;
      if (!tapped || studio.photoMode || renderer.xr.isPresenting || gizmo.dragging || (gizmo.enabled && gizmo.axis)) return;
      if (Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) < 7) handleSceneClick(event);
    });
    canvas.addEventListener('pointermove', event => {
      if (cameraPointers.size && !cameraPointers.has(event.pointerId)) { event.stopImmediatePropagation(); return; }
      if (event.pointerId === tapPointer && Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) >= 7) tapPointer = null;
      if (renderer.xr.isPresenting || (!laser.enabled && !laserHeldKey)) return;
      updateLaserFromPointer(event.clientX, event.clientY);
    }, true);
    canvas.addEventListener('pointercancel', event => {
      cameraPointers.delete(event.pointerId);
      tapPointer = null;
      if (!cameraPointers.size) endGizmoDrag(gizmo);
    });
    canvas.addEventListener('lostpointercapture', event => {
      if (cameraPointers.has(event.pointerId)) cancelCameraPointer(event.pointerId);
    });
    addEventListener('blur', finishInteraction);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finishInteraction(); });
    canvas.addEventListener('dblclick', event => {
      const c = activeChar();
      if (studio.photoMode || !c.loaded || renderer.xr.isPresenting || gizmo.dragging || (gizmo.enabled && gizmo.axis)) return;
      const rect = canvas.getBoundingClientRect();
      clickRaycaster.setFromCamera(
        scratchPointerNdc.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1),
        camera,
      );
      const hit = clickRaycaster.intersectObjects(getNonARColliders(), false)[0];
      if (!hit?.face || hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y < 0.5) return;
      activeSlot().interactMode = 'normal';
      interactSelect.value = 'normal';
      theater.setPersonality(c, 'none');
      personalitySelect.value = 'none';
      c.externalGoal = null;
      setActiveMode('manual');
      c.setMode('go-to', hit.point);
      behaviorSelect.value = 'go-to';
      updateBehaviorDescription();
    });
  }

  function updateLaserFromPointer(clientX: number, clientY: number): void {
    const rect = canvas.getBoundingClientRect();
    scratchPointerNdc.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1);
    clickRaycaster.setFromCamera(scratchPointerNdc, camera);
    const hit = clickRaycaster.intersectObjects(getNonARColliders(), false)[0];
    laser.updateHit(hit ? hit.point : null, elapsedTime);
  }

  function handleSceneClick(event: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    scratchPointerNdc.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    clickRaycaster.setFromCamera(scratchPointerNdc, camera);

    // 1. Reliable analytic character picking (Select / Headpat / Poke!)
    const charHit = pickCharacterFromRay(clickRaycaster.ray);
    if (charHit) {
      const targetChar = slots[charHit.index].controller;
      if (charHit.index !== activeSlotIndex || gizmoSelection.kind !== 'character') {
        selectCharacterIndex(charHit.index, true);
        if (gizmoEnabled.checked) updateGizmo();
        return;
      }
      if (charHit.part === 'head') {
        targetChar.triggerReaction('headpat', 1.8);
        sound.playHeadpat();
        particles.emitHearts(targetChar.getHeadWorldPosition(scratchHead));
        const lines = ['嘿嘿~ 摸头好舒服！❤️', '耳朵都要被你撸平啦~ ✨', '再多摸两下嘛！', '好暖和，开心！'];
        theater.pushBubble(targetChar.id, lines[Math.floor(Math.random() * lines.length)], 2.2, false);
      } else {
        targetChar.triggerReaction('poke', 1.5);
        sound.playPoke();
        const lines = ['哇呀！别突然戳我啦！', '痒痒的！不许戳！', '干嘛戳我，找我玩吗？'];
        theater.pushBubble(targetChar.id, lines[Math.floor(Math.random() * lines.length)], 2.0, false);
      }
      return;
    }

    // 2. Click on Beach Ball -> select & show Gizmo!
    if (balls.root.visible && mapGizmoPick.checked) {
      const ballHit = clickRaycaster.intersectObjects(balls.root.children, false)[0];
      const ballId = ballHit?.object.userData.ballId as string | undefined;
      if (ballId) {
        gizmoSelection = { kind: 'ball', id: ballId };
        gizmoEnabled.checked = true;
        updateGizmo();
        toast(`已选中沙滩球 (${ballId})，可用 Gizmo 自由拖动！`);
        return;
      }
    }

    // 3. Click on Park Fan -> select & show Gizmo!
    if (wind.fanEnabled && mapGizmoPick.checked) {
      const fanHit = clickRaycaster.intersectObjects(wind.fanGroup.children, true)[0];
      if (fanHit) {
        gizmoSelection = { kind: 'fan' };
        gizmoEnabled.checked = true;
        updateGizmo();
        toast('已选中广场小电风扇，可用 Gizmo 移动位置！');
        return;
      }
    }

    // 4. Click on Sandbox Builder Prop -> select & show Gizmo!
    if (builder.items.length) {
      const bHit = clickRaycaster.intersectObjects(builder.root.children, true)[0];
      const sid = bHit?.object.userData.sandboxId as string | undefined;
      if (sid) {
        builder.selectedId = sid;
        gizmoSelection = { kind: 'builder', id: sid };
        gizmoEnabled.checked = true;
        updateGizmo();
        toast(`已选中自建摆件 ${sid}，可用 Gizmo 拖动或旋转`);
        return;
      }
    }

    // 5. Click on ANY Map Element (bench, tree, planter, torii, neon sign, campfire, pillar, crystal...)
    const mapRoot = activeThemedMap()?.group ?? nature.group;
    if (mapRoot.visible) {
      const mapHit = clickRaycaster.intersectObjects(mapRoot.children, true).find(hit => hit.object.visible && hit.object instanceof THREE.Mesh);
      if (mapHit) {
        const movableId = mapHit.object.userData.movableId as string | undefined;
        const benchId = mapHit.object.userData.benchId as string | undefined;
        if (mapGizmoPick.checked && movableId) {
          const item = currentMovables().get(movableId);
          if (item) {
            gizmoSelection = { kind: 'map-item', item };
            gizmoEnabled.checked = true;
            updateGizmo();
            toast(`已选中地图元素【${item.label}】，可用 Gizmo 自由拖移！`);
            return;
          }
        }
        if (benchId && activeChar().loaded) {
          const b = currentBenches().find(item => item.id === benchId);
          if (b) {
            activeChar().sitAt(b.position, b.yaw);
            theater.pushBubble(activeChar().id, '歇会儿吹吹风~ 😌', 2.2, false);
            toast(`已坐到 ${b.label}（推摇杆或方向键即可起身）`);
          }
        }
      }
    }
  }

  function arrangePhoto(scenic: boolean) {
    if (renderer.xr.isPresenting || groupPhoto) return;
    finishInteraction();
    setFirstPerson(false);
    const solo = slots.length === 1 && scenic;
    const center = solo || atmosphere.hasCustomMap ? activeChar().position.clone() : new THREE.Vector3(0,0,landing(activeMapId).groupZ);
    const facing = solo ? Math.atan2(center.x, 13 + center.z) : 0;
    groupPhoto = stageGroupPhoto(slots, camera, orbit.target, center, scenic ? facing : undefined,
      scenic ? destination(activeMapId).pose : undefined);
    togglePhotoMode(true);
  }

  function stopWalk() {
    if (!walk) return;
    walk.end();
    walk = null;
    waypoint.group.visible = false;
    element('walk-progress').hidden = true;
    navSelect.value = activeChar().navigationMode;
    pathLine.visible = false;
  }

  function beginWalk() {
    const actor = activeChar();
    if (!actor.loaded || renderer.xr.isPresenting || atmosphere.isStudio || atmosphere.hasCustomMap) return;
    if (actor.frozen || simulationPaused || actor.config.character.moveSpeedMetersPerSecond <= 0) {
      toast('请先恢复演示并设置移动速度', true);
      return;
    }
    if (director.playing || minigames.active !== 'none') {
      toast('请先结束当前演出或小游戏再打卡', true);
      return;
    }
    stopWalk();
    hud.close();
    toastElement.classList.remove('show');
    finishInteraction();
    setFirstPerson(false);
    stationRunning = tour = false;
    studio.cinematicMode = 'off';
    element<HTMLSelectElement>('cinematic-camera').value = 'off';
    walk = startScenicWalk(actor, activeMapId);
    const info = destination(activeMapId);
    element('walk-progress').hidden = false;
    element('walk-title').textContent = '前往 · ' + info.stamp;
    followCamera.checked = true;
    syncAllUI();
    // Look over one shoulder, with the destination ahead even on a portrait screen.
    const back = actor.position.clone().sub(walk.point).setY(0);
    if (back.lengthSq() < .01) back.set(0, 0, 1);
    back.normalize();
    const right = new THREE.Vector3(back.z, 0, -back.x);
    const scale = actor.heightScale;
    orbit.target.copy(actor.position).addScaledVector(back, -.57 * scale).addScaledVector(right, .23 * scale);
    orbit.target.y += .85 * scale;
    camera.position.copy(actor.position).addScaledVector(back, 3.45 * scale).addScaledVector(right, .68 * scale);
    camera.position.y += 2.54 * scale;
    camera.lookAt(orbit.target);
    camera.rotation.reorder('YXZ');
    yaw = camera.rotation.y;
    pitch = camera.rotation.x;
    previewCamera.rebaseFollow(actor.position);
  }

  function playMapEvent() {
    if (activeMapId === 'park') {
      const center = groupPhoto ? orbit.target.clone().setY(0) : activeChar().position;
      nature.celebrate(center);
    } else activeThemedMap()?.celebrate?.();
  }

  function arrival(guided: boolean) {
    const fresh = passport.collect(activeMapId);
    syncAtlas(activeMapId, false);
    const map = destination(activeMapId);
    const message = (fresh ? '收集' : '重游') + '「' + map.stamp + '」  ' + passport.size + ' / ' + MAP_LIST.length;
    if (!guided) {
      playMapEvent();
      toast(message);
      return;
    }
    const actor = activeChar();
    actor.root.rotation.y = Math.atan2(camera.position.x - actor.position.x, camera.position.z - actor.position.z);
    arrangePhoto(true);
    playMapEvent();
    const notice = element('stamp-earned');
    notice.style.setProperty('--stamp', map.color);
    notice.textContent = fresh && passport.size === MAP_LIST.length ? '九枚印章集齐 · 环游纪念' : message;
    notice.hidden = false;
    window.clearTimeout(stampTimer);
    stampTimer = window.setTimeout(() => { notice.hidden = true; }, 3400);
  }

  function updateWalk(delta: number) {
    const actor = activeChar();
    if (!actor.loaded || renderer.xr.isPresenting || studio.photoMode || atmosphere.isStudio || atmosphere.hasCustomMap) {
      stopWalk();
      return;
    }
    if (!walk) {
      if (passport.has(activeMapId) || !actor.grounded || actor.manipulating || stationRunning || director.playing || minigames.active !== 'none') return;
      const [x,z] = destination(activeMapId).spot;
      if (Math.abs(actor.position.y) < .25 && Math.hypot(actor.position.x-x, actor.position.z-z) < .43) arrival(false);
      return;
    }
    if (walk.actor !== actor || walk.id !== activeMapId || director.playing || minigames.active !== 'none') {
      stopWalk();
      return;
    }
    const status = walk.step(delta);
    if (status !== 'moving') {
      stopWalk();
      if (status === 'arrived') arrival(true);
      else if (status === 'blocked') toast('前方受阻，请移开障碍物或靠近打卡点后重试', true);
      return;
    }
    waypoint.update(walk.point, elapsedTime);
    const meters = walk.distance.toFixed(1) + ' m';
    const label = element('walk-distance');
    if (label.textContent !== meters) label.textContent = meters;
  }


  function togglePhotoMode(force?: boolean) {
    const next = force ?? !studio.photoMode;
    cancelMapRequest();
    stopWalk();
    element('stamp-earned').hidden = true;
    if (!next && groupPhoto) {
      groupPhoto.restore();
      groupPhoto = null;
      setBalls(showBalls.checked);
      camera.rotation.reorder('YXZ');
      yaw = camera.rotation.y;
      pitch = camera.rotation.x;
      previewCamera.rebaseFollow(activeChar().position);
    }
    moment.reset(next && !atmosphere.isStudio && !atmosphere.hasCustomMap ? destination(activeMapId).event : undefined);
    studio.setPhotoMode(next);
    element('photo-exit-bar').hidden = !next;
    element('shuffle-group-pose').hidden = !groupPhoto;
    if (next) {
      hud.close();
      toastElement.classList.remove('show');
      if (groupPhoto) balls.root.visible = false;
    }
    updateGizmo();
    syncOrbitControls();
  }

  function setupNonARSandboxInterface(): void {
    // Roster actions
    addVRMButton.addEventListener('click', () => addVrmInput.click());
    for (const id of ['cast-add', 'cast-swap']) {
      element(id).addEventListener('click', () => {
        swapCompanion = id === 'cast-swap';
        renderRoster();
      });
    }
    syncPicker = createCompanionPicker(element('companion-picker'), actor => {
      const index = slots.findIndex(s => s.companion === actor);
      if (index === -1 && swapCompanion && activeSlot().companion) void swapActor(actor);
      else if (index === -1) void invite([actor]);
      else {
        if (activeSlot().companion !== actor) selectCharacterIndex(index);
        focusCharacter();
      }
    });
    element('invite-all').addEventListener('click', () => {
      void invite(COMPANIONS.filter(actor => !slots.some(s => s.companion === actor)));
    });

    async function swapActor(actor: Companion) {
      const slot = activeSlot();
      if (!slot.companion || !loadingElement.hidden || renderer.xr.isPresenting) return;
      stopWalk();
      finishInteraction();
      setFirstPerson(false);
      loadingElement.querySelector('b')!.textContent = '正在换成' + actor.name + '…';
      loadingElement.hidden = false;
      try {
        const file = await loadCompanionFile(actor, budget.compactModel);
        // Preserve the controller, world transform, party membership, pose and props.
        const oldStyle = slot.controller.locomotionStyle;
        slot.pose.restore();
        attachments.detachAll(slot.controller.id);
        try {
          await loadSlot(slot, file, actor);
          slot.controller.setLocomotion(oldStyle);
        } finally {
          attachments.rebindAll(slot.controller);
        }
        displayedExpressions = undefined;
        toast('已换成' + actor.role + ' · ' + actor.name);
      } catch (error) {
        console.warn('换角失败', actor.name, error);
        toast('未能载入' + actor.name + '，请稍后重试', true);
      } finally {
        loadingElement.hidden = true;
        syncAllUI();
      }
    }

    async function invite(missing: Companion[]) {
      if (!missing.length || !loadingElement.hidden || renderer.xr.isPresenting) return;
      stopWalk();
      loadingElement.hidden = false;
      const failed: string[] = [];
      const batch = missing.length > 1;
      const assemble = batch && slots.length === 1 && !!activeSlot().companion &&
        !atmosphere.hasCustomMap && !atmosphere.isStudio && !stationRunning && !director.playing &&
        !activeChar().sitting && minigames.active === 'none' && activeChar().position.length() < 2;
      // Decode sequentially so several large VRMs never compete for peak memory on mobile.
      for (const [index, actor] of missing.entries()) {
        const progress = batch ? (index + 1) + ' / ' + missing.length + ' · ' : '';
        loadingElement.querySelector('b')!.textContent = progress + '正在邀请' + actor.role + ' · ' + actor.name + '…';
        try {
          await addActor(await loadCompanionFile(actor, budget.compactModel), actor, batch);
        } catch (error) {
          console.warn('内置角色载入失败', actor.name, error);
          failed.push(actor.name);
        }
      }
      loadingElement.hidden = true;
      if (assemble && slots.length > 1) placeParty(activeMapId);
      if (batch) syncAllUI();
      if (failed.length) toast('未能载入 ' + failed.join('、') + '，可点头像重试', true);
      else if (missing.length > 1) toast('伙伴集合完毕，点击「队伍合影」一起拍照');
    }
    element('welcome-import').addEventListener('click', () => vrmInput.click());
    element('quick-import').addEventListener('click', () => {
      if (renderer.xr.isPresenting) vrmInput.click();
      else addVrmInput.click();
    });
    addVrmInput.addEventListener('change', () => {
      const file = addVrmInput.files?.[0];
      if (file) void addActor(file);
    });
    const dropHint = element('drop-hint');
    window.addEventListener('dragover', event => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      if (!renderer.xr.isPresenting && loadingElement.hidden) dropHint.hidden = false;
    });
    window.addEventListener('dragleave', event => {
      if (!event.relatedTarget) dropHint.hidden = true;
    });
    window.addEventListener('drop', event => {
      event.preventDefault();
      dropHint.hidden = true;
      if (renderer.xr.isPresenting || !loadingElement.hidden) return;
      const files = event.dataTransfer?.files;
      if (!files || files.length !== 1 || !/\.(vrm|glb)$/i.test(files[0].name)) {
        toast('请一次拖入一个 VRM 或含 VRM 信息的 GLB 文件', true);
        return;
      }
      void addActor(files[0]);
    });

    async function addActor(file: File, companion?: Companion, batch = false) {
      const reuse = slots.length === 1 && !activeChar().loaded;
      const slot = reuse ? activeSlot() : createSlot();
      loadingElement.hidden = false;
      if (!companion) loadingElement.querySelector('b')!.textContent = '正在导入新角色…';
      try {
        await loadSlot(slot, file, companion);
        const angle = (slots.length - 1) * (Math.PI * 2 / 10);
        const radius = 1.6 + Math.floor((slots.length - 1) / 10);
        slot.controller.place(reuse ? new THREE.Vector3() :
          new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
        placeButton.disabled = jumpButton.disabled = false;
        setFirstPerson(false);
        // Keep the current actor and viewpoint throughout a bulk invitation.
        if (batch) return;
        activeSlotIndex = slots.length - 1;
        if (!companion) maybeAutoAssignPersonality(slot);
        syncAllUI();
        focusCharacter();
        const pid = theater.getPersonality(slot.controller.id);
        const pLabel = pid !== 'none' ? ` · 自动分配性格：${theater.getSpec(pid).label.split(' ')[0]}` : '';
        toast(`已新增角色：${slot.controller.displayName}${pLabel}`);
      } catch (err) {
        if (!reuse) slots.pop()?.controller.dispose();
        activeSlotIndex = Math.min(activeSlotIndex, slots.length - 1);
        if (companion) throw err;
        toast(err instanceof Error ? err.message : '导入新角色失败', true);
      } finally {
        if (!companion) loadingElement.hidden = true;
        addVrmInput.value = '';
      }
    }

    element('clone-character').addEventListener('click', async () => {
      const src = activeSlot();
      if (!src.controller.loaded) return;
      loadingElement.hidden = false;
      loadingElement.querySelector('b')!.textContent = '正在克隆角色…';
      try {
        const clone = createSlot(`${src.controller.displayName} #${slots.length + 1}`);
        if (src.controller.sourceFile) {
          await loadSlot(clone, src.controller.sourceFile, src.companion);
          clone.controller.displayName = `${src.controller.displayName} #${slots.length}`;
        } else if (src.rig) {
          clone.rig = src.rig;
          clone.controller.useDemoCharacter(src.rig);
          clone.controller.displayName = `${src.controller.displayName.split(' #')[0]} #${slots.length}`;
        } else {
          throw new Error('当前角色无法克隆');
        }
        // Spawn clone neatly in clear central plaza space to avoid clipping into benches/walls
        const angle = (slots.length - 1) * 1.35;
        const dist = 1.35;
        const spawn = Math.hypot(src.controller.position.x, src.controller.position.z) < 3.5
          ? new THREE.Vector3(src.controller.position.x + Math.cos(angle) * dist, 0, src.controller.position.z + Math.sin(angle) * dist)
          : new THREE.Vector3(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
        clone.controller.place(spawn);
        setFirstPerson(false);
        activeSlotIndex = slots.length - 1;
        maybeAutoAssignPersonality(clone);
        syncAllUI();
        focusCharacter();
        toast(`已克隆角色：${clone.controller.displayName}`);
      } catch (err) {
        const failed = slots.pop();
        failed?.controller.dispose();
        toast(err instanceof Error ? err.message : '克隆失败', true);
      } finally {
        loadingElement.hidden = true;
      }
    });

    element('remove-character').addEventListener('click', () => {
      if (slots.length <= 1) return;
      finishInteraction();
      setFirstPerson(false);
      stopWalk();
      const [removed] = slots.splice(activeSlotIndex, 1);
      attachments.clearCharacter(removed.controller.id);
      theater.removeCharacter(removed.controller.id);
      removed.controller.dispose();
      activeSlotIndex = Math.max(0, activeSlotIndex - 1);
      gizmoSelection = { kind: 'character' };
      displayedExpressions = undefined;
      syncAllUI();
      toast(`已移除角色 ${removed.controller.displayName}`);
    });

    heightScaleInput.addEventListener('input', () => {
      const val = Number(heightScaleInput.value);
      activeChar().setHeightScale(val);
      attachments.rebindAll(activeChar());
      heightScaleValue.value = `${val.toFixed(2)}×`;
      renderRoster();
    });

    personalitySelect.addEventListener('change', () => {
      const pid = personalitySelect.value as PersonalityId;
      const s = activeSlot();
      applyPersonalityWithProps(s, pid);
      syncAllUI();
      const spec = theater.getSpec(pid);
      toast(`${s.controller.displayName}：${spec.label}`);
    });

    interactSelect.addEventListener('change', () => {
      const s = activeSlot();
      s.interactMode = interactSelect.value as InteractMode;
      if (s.interactMode === 'chase-ball') setBalls(true);
      if (s.interactMode !== 'normal') {
        theater.setPersonality(s.controller, 'none');
        personalitySelect.value = 'none';
      }
    });

    element('sit-nearest-bench').addEventListener('click', () => {
      const c = activeChar();
      if (!c.loaded) return;
      if (c.sitting) { c.standUp(); toast('已起身'); return; }
      const benches = currentBenches();
      if (!benches.length) { toast('当前场景没有长椅', true); return; }
      let best = benches[0];
      let bestD = c.position.distanceToSquared(best.position);
      for (const b of benches) {
        const d = c.position.distanceToSquared(b.position);
        if (d < bestD) { bestD = d; best = b; }
      }
      c.sitAt(best.position, best.yaw);
      theater.pushBubble(c.id, '歇会儿~ ☕', 2.2, false);
      toast(`已坐到最近的 ${best.label}`);
    });

    element('sync-group-dance').addEventListener('click', () => {
      const loaded = slots.filter(s => s.controller.loaded);
      if (!loaded.length) return;
      loaded.forEach((s, i) => {
        theater.setPersonality(s.controller, 'none');
        s.interactMode = 'normal';
        s.controller.setLocomotion('dance');
        const angle = (i / Math.max(1, loaded.length)) * Math.PI * 2;
        const r = loaded.length > 1 ? 1.5 : 0;
        s.controller.place(new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r));
        s.controller.setMode('orbit', new THREE.Vector3(0, 0, 0));
        theater.pushBubble(s.controller.id, '🎵', 2.4, true);
      });
      syncAllUI();
      toast('全员广场齐舞开始！');
    });

    // TAB 2: Simple Geometric Props + Per-Prop Offset Sliders + Pose Editor
    const propGrid = element('prop-grid');
    const propAdjustTarget = element<HTMLSelectElement>('prop-adjust-target');
    for (const prop of SIMPLE_PROPS) {
      propAdjustTarget.add(new Option(prop.label, prop.id));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.propId = prop.id;
      btn.title = prop.description;
      btn.textContent = prop.label;
      btn.addEventListener('click', () => {
        const c = activeChar();
        if (!c.loaded) { toast('请先载入角色', true); return; }
        const on = attachments.toggleProp(c, prop.id);
        if (on) art.surfaces.apply(c.root);
        if (on) propAdjustTarget.value = prop.id;
        syncPropButtons();
        syncPropOffsetUI();
        sound.playBuildPlace();
        toast(on ? `已佩戴 ${prop.label}（下方可微调位置与角度）` : `已卸下 ${prop.label}`);
      });
      propGrid.append(btn);
    }

    propAdjustTarget.addEventListener('change', syncPropOffsetUI);
    const bindPropOffset = (inputId: string, outId: string, key: 'x' | 'y' | 'z' | 'rx' | 'ry' | 'rz' | 'scale', suffix: string, digits: number) => {
      const inp = element<HTMLInputElement>(inputId);
      inp.addEventListener('input', () => {
        const val = Number(inp.value);
        element<HTMLOutputElement>(outId).value = `${val.toFixed(digits)}${suffix}`;
        const propId = propAdjustTarget.value as PropId;
        if (!attachments.isEquipped(activeChar().id, propId) && activeChar().loaded) {
          attachments.equipProp(activeChar(), propId);
          syncPropButtons();
        }
        attachments.setPropTransform(activeChar().id, propId, { [key]: val });
      });
    };
    bindPropOffset('prop-off-x', 'prop-off-x-val', 'x', ' m', 2);
    bindPropOffset('prop-off-y', 'prop-off-y-val', 'y', ' m', 2);
    bindPropOffset('prop-off-z', 'prop-off-z-val', 'z', ' m', 2);
    bindPropOffset('prop-rot-x', 'prop-rot-x-val', 'rx', '°', 0);
    bindPropOffset('prop-rot-y', 'prop-rot-y-val', 'ry', '°', 0);
    bindPropOffset('prop-rot-z', 'prop-rot-z-val', 'rz', '°', 0);
    bindPropOffset('prop-scale', 'prop-scale-val', 'scale', '×', 2);

    element('prop-reset-offset').addEventListener('click', () => {
      attachments.resetPropTransform(activeChar().id, propAdjustTarget.value as PropId);
      syncPropOffsetUI();
      toast('已重置该道具偏移与角度');
    });

    const customPropBone = element<HTMLSelectElement>('custom-prop-bone');
    for (const slot of CUSTOM_BONE_SLOTS) customPropBone.add(new Option(slot.label, slot.bone));
    const customPropInput = element<HTMLInputElement>('custom-prop-input');
    element('load-custom-prop').addEventListener('click', () => customPropInput.click());
    customPropInput.addEventListener('change', async () => {
      const file = customPropInput.files?.[0];
      if (!file || !activeChar().loaded) return;
      try {
        await attachments.attachCustomGLB(activeChar(), file, customPropBone.value as VRMHumanBoneName);
        art.surfaces.apply(activeChar().root);
        element('custom-prop-status').textContent = `已挂载：${file.name}`;
        toast(`已挂载 ${file.name}`);
      } catch (err) {
        toast(err instanceof Error ? err.message : '挂件载入失败', true);
      } finally {
        customPropInput.value = '';
      }
    });
    element('clear-custom-prop').addEventListener('click', () => {
      attachments.removeCustom(activeChar().id);
      element('custom-prop-status').textContent = '未挂载自定义挂件';
    });

    const posePresetSelect = element<HTMLSelectElement>('pose-preset');
    for (const p of POSE_PRESETS) posePresetSelect.add(new Option(p.label, p.id));
    const poseJointSelect = element<HTMLSelectElement>('pose-joint');
    for (const j of POSE_JOINTS) poseJointSelect.add(new Option(j.label, j.bone));
    const poseUpperOnly = element<HTMLInputElement>('pose-upper-only');
    const poseX = element<HTMLInputElement>('pose-x');
    const poseY = element<HTMLInputElement>('pose-y');
    const poseZ = element<HTMLInputElement>('pose-z');

    posePresetSelect.addEventListener('change', () => {
      const { pose, companion } = activeSlot();
      const preset = posePresetSelect.value as PosePresetId;
      if (companion) applyPortraitPose(pose, preset, companion);
      else pose.applyPreset(preset);
      syncPoseControls();
    });
    poseUpperOnly.addEventListener('change', () => {
      activeSlot().pose.state.upperBodyOnly = poseUpperOnly.checked;
    });
    poseJointSelect.addEventListener('change', syncPoseControls);
    const bindPoseSlider = (input: HTMLInputElement, axis: 0 | 1 | 2, outId: string) => {
      input.addEventListener('input', () => {
        const deg = Number(input.value);
        element<HTMLOutputElement>(outId).value = `${deg}°`;
        activeSlot().pose.setJointAxis(poseJointSelect.value as PoseJointName, axis, THREE.MathUtils.degToRad(deg));
        posePresetSelect.value = 'none';
        hud.syncPose('none');
      });
    };
    bindPoseSlider(poseX, 0, 'pose-x-val');
    bindPoseSlider(poseY, 1, 'pose-y-val');
    bindPoseSlider(poseZ, 2, 'pose-z-val');

    element('pose-mirror').addEventListener('click', () => {
      activeSlot().pose.mirrorLeftRight();
      syncPoseControls();
      toast('已左右镜像当前姿势');
    });
    element('pose-reset').addEventListener('click', () => {
      activeSlot().pose.reset();
      syncPoseControls();
    });
    element('pose-export').addEventListener('click', () => {
      const json = activeSlot().pose.exportJSON();
      navigator.clipboard?.writeText(json).then(
        () => toast('姿势 JSON 已复制到剪贴板！'),
        () => { window.prompt('复制以下姿势 JSON：', json); },
      );
    });
    element('pose-import').addEventListener('click', () => {
      const raw = window.prompt('粘贴姿势 JSON：');
      if (!raw) return;
      try {
        activeSlot().pose.importJSON(raw);
        syncPoseControls();
        toast('已导入自定义姿势！');
      } catch (err) {
        toast(err instanceof Error ? err.message : '导入姿势 JSON 失败', true);
      }
    });

    // TAB 3: High-Quality Map Switcher, Atmosphere, Custom Map, Wind, Toys, Builder, Audio
    const mapSelect = element<HTMLSelectElement>('map-select');
    setupJournal(passport, message => toast(message, true));
    syncAtlas = createAtlas(element('map-gallery'), mapSelect, passport, id => { void switchMap(id); });
    syncAtlas(activeMapId, false);
    element('stamp-stop').addEventListener('click', beginWalk);
    element('map-event').addEventListener('click', () => {
      hud.close();
      toastElement.classList.remove('show');
      playMapEvent();
    });
    element('cancel-walk').addEventListener('click', () => stopWalk());

    const atmosSelect = element<HTMLSelectElement>('atmosphere-preset');
    atmosSelect.addEventListener('change', () => {
      cancelMapRequest();
      const preset = atmosSelect.value as AtmospherePreset;
      atmosphere.applyPreset(preset, renderer.xr.isPresenting);
      syncMapVisibility();
      sound.setAmbience(sound.ambienceEnabled, atmosphere.isNight);
    });

    const customMapInput = element<HTMLInputElement>('custom-map-input');
    element('load-custom-map').addEventListener('click', () => customMapInput.click());
    customMapInput.addEventListener('change', async () => {
      const file = customMapInput.files?.[0];
      if (!file) return;
      loadingElement.hidden = false;
      cancelMapRequest();
      loadingElement.querySelector('b')!.textContent = '正在载入自定义地图…';
      try {
        const count = await atmosphere.loadCustomMap(file);
        art.surfaces.apply(atmosphere.customMapGroup);
        syncMapVisibility();
        element<HTMLButtonElement>('clear-custom-map').disabled = false;
        element('custom-map-status').textContent = `自定义地图：${file.name} (${count} 碰撞面)`;
        for (const c of allChars()) if (c.loaded) c.place(new THREE.Vector3(0, 0.2, 0));
        toast(`已载入地图 ${file.name}`);
      } catch (err) {
        toast(err instanceof Error ? err.message : '地图载入失败', true);
      } finally {
        loadingElement.hidden = true;
        customMapInput.value = '';
      }
    });
    element('clear-custom-map').addEventListener('click', () => {
      atmosphere.clearCustomMap();
      syncMapVisibility();
      placeParty(activeMapId);
      element<HTMLButtonElement>('clear-custom-map').disabled = true;
      const info = MAP_LIST.find(m => m.id === activeMapId);
      element('custom-map-status').textContent = `当前：${info?.label ?? '运动实验公园'}`;
      toast('已恢复预设地图');
    });

    const windModeSelect = element<HTMLSelectElement>('wind-mode');
    const windStrengthInput = element<HTMLInputElement>('wind-strength');
    const windDirInput = element<HTMLInputElement>('wind-dir');
    windModeSelect.addEventListener('change', () => { wind.mode = windModeSelect.value as WindMode; });
    windStrengthInput.addEventListener('input', () => {
      wind.strength = Number(windStrengthInput.value);
      element<HTMLOutputElement>('wind-strength-val').value = wind.strength.toFixed(2);
    });
    windDirInput.addEventListener('input', () => {
      wind.directionDeg = Number(windDirInput.value);
      element<HTMLOutputElement>('wind-dir-val').value = `${wind.directionDeg}°`;
    });
    element<HTMLInputElement>('park-fan-toggle').addEventListener('change', event => {
      const on = (event.target as HTMLInputElement).checked;
      wind.setFanEnabled(on);
      if (!on && gizmoSelection.kind === 'fan') { gizmoSelection = { kind: 'character' }; updateGizmo(); }
      toast(on ? '已在广场放置定向小电风扇（可点击拖动）！' : '已收起小电风扇');
    });

    const laserToggleBtn = element<HTMLButtonElement>('laser-toggle');
    laserToggleBtn.addEventListener('click', () => {
      laser.enabled = !laser.enabled;
      laserToggleBtn.classList.toggle('active-toggle', laser.enabled);
      if (!laser.enabled) laser.updateHit(null, elapsedTime);
      toast(laser.enabled ? '逗猫激光笔已开启：移动鼠标照射地面！' : '激光笔已关闭');
    });
    showBalls.addEventListener('change', () => setBalls(showBalls.checked));
    element('reset-balls').addEventListener('click', () => {
      setBalls(true);
      balls.resetBalls();
      if (gizmoSelection.kind === 'ball') { gizmoSelection = { kind: 'character' }; updateGizmo(); }
      toast('沙滩球已重置回广场');
    });

    const builderKindSelect = element<HTMLSelectElement>('builder-kind');
    for (const p of BUILDER_PIECES) builderKindSelect.add(new Option(p.label, p.kind));
    element('builder-spawn').addEventListener('click', () => {
      const pos = xrEnvironment.cursor.valid
        ? xrEnvironment.cursor.position.clone()
        : activeChar().position.clone().add(new THREE.Vector3(Math.sin(activeChar().root.rotation.y) * 2.2, 0, Math.cos(activeChar().root.rotation.y) * 2.2));
      const item = builder.spawn(builderKindSelect.value as BuilderPieceKind, pos, activeChar().root.rotation.y);
      art.surfaces.apply(item.group);
      markCollidersDirty();
      sound.playBuildPlace();
      toast(`已放置摆件 ${item.id}（寻路自动绕障已更新）`);
    });
    element('builder-rotate').addEventListener('click', () => {
      if (gizmoSelection.kind === 'map-item') {
        gizmoSelection.item.object.rotation.y += Math.PI / 4;
        gizmoSelection.item.object.updateMatrixWorld(true);
        markCollidersDirty();
        sound.playBuildPlace();
        return;
      }
      if (!builder.selected) { toast('请先放置或点击选中一个摆件/地图元素', true); return; }
      builder.rotateSelected(Math.PI / 4);
      markCollidersDirty();
      sound.playBuildPlace();
    });
    element('builder-gizmo').addEventListener('click', () => {
      if (!builder.selected) { toast('请先放置或点击选中一个摆件', true); return; }
      gizmoSelection = { kind: 'builder', id: builder.selected.id };
      gizmoEnabled.checked = true;
      updateGizmo();
      toast(`正在用 Gizmo 拖动摆件 ${builder.selected.id}`);
    });
    element('builder-delete').addEventListener('click', () => {
      if (builder.deleteSelected()) {
        gizmoSelection = { kind: 'character' };
        updateGizmo();
        markCollidersDirty();
        toast('已删除选中的摆件');
      }
    });
    element('builder-clear').addEventListener('click', () => {
      builder.clearAll();
      gizmoSelection = { kind: 'character' };
      updateGizmo();
      markCollidersDirty();
      toast('已清空全部自建摆件');
    });

    const audioToggleBtn = element<HTMLButtonElement>('audio-toggle');
    audioToggleBtn.addEventListener('click', () => {
      sound.setEnabled(!sound.enabled);
      audioToggleBtn.replaceChildren(icon(sound.enabled ? 'audio' : 'silent'));
      audioToggleBtn.title = sound.enabled ? '关闭音效' : '开启音效';
      audioToggleBtn.setAttribute('aria-pressed', String(sound.enabled));
    });
    const soundVolInput = element<HTMLInputElement>('sound-volume');
    soundVolInput.addEventListener('input', () => {
      const pct = Number(soundVolInput.value);
      element<HTMLOutputElement>('sound-volume-val').value = `${pct}%`;
      sound.setVolume(pct / 100);
    });
    element<HTMLInputElement>('ambience-toggle').addEventListener('change', event => {
      sound.unlock();
      sound.setAmbience((event.target as HTMLInputElement).checked, atmosphere.isNight);
    });

    // TAB 4: 18 Human-like Dialogue Scripts, 12 Preset Director Scripts, 14 Mini-Games
    const theaterLoopToggle = element<HTMLInputElement>('theater-loop');
    const directorIgnoreTargetToggle = element<HTMLInputElement>('director-ignore-target');
    theaterLoopToggle.addEventListener('change', () => {
      theater.dialogueLoop = theaterLoopToggle.checked;
      director.loop = theaterLoopToggle.checked;
      toast(theaterLoopToggle.checked ? '已开启小剧场循环播放' : '已关闭小剧场循环播放');
    });
    directorIgnoreTargetToggle.addEventListener('change', () => {
      director.ignoreDestination = directorIgnoreTargetToggle.checked;
      toast(directorIgnoreTargetToggle.checked ? '已开启无视目标：未抵达目的地也会继续推进剧情' : '已关闭无视目标：需抵达路点后推进剧情');
    });

    const dialogueSelect = element<HTMLSelectElement>('dialogue-script');
    for (const sc of DIALOGUE_SCRIPTS) dialogueSelect.add(new Option(sc.title, sc.id));
    const updateDialogueSubtitle = () => {
      const sc = DIALOGUE_SCRIPTS.find(s => s.id === dialogueSelect.value);
      element('dialogue-subtitle').textContent = sc?.subtitle ?? '';
    };
    updateDialogueSubtitle();
    dialogueSelect.addEventListener('change', updateDialogueSubtitle);

    element('dialogue-play').addEventListener('click', () => {
      const sc = DIALOGUE_SCRIPTS.find(s => s.id === dialogueSelect.value);
      if (!sc) return;
      const ok = theater.startDialogue(sc, allChars(), speaker => sound.playSpeechBlip(speaker.id === activeChar().id ? 1.05 : 0.92));
      if (!ok) { toast('请先载入至少 1 个角色', true); return; }
      element('dialogue-status').textContent = theater.dialogueStatus;
      toast(`小剧场开演：${sc.title}`);
    });
    element('dialogue-stop').addEventListener('click', () => {
      theater.stopDialogue();
      element('dialogue-status').textContent = '未播放小剧场';
    });

    const customLineInput = element<HTMLInputElement>('custom-line-input');
    const speakCustomLine = () => {
      const text = customLineInput.value.trim();
      if (!text || !activeChar().loaded) return;
      theater.startDialogue({ title: '即兴发言', lines: [{ speakerSlot: 0, text, mood: 'happy' }] }, [activeChar()], () => sound.playSpeechBlip(1.05), false);
      customLineInput.value = '';
    };
    element('custom-line-say').addEventListener('click', speakCustomLine);
    customLineInput.addEventListener('keydown', e => { if (e.key === 'Enter') speakCustomLine(); });

    const directorPresetSelect = element<HTMLSelectElement>('director-preset');
    for (const dp of DIRECTOR_PRESETS) directorPresetSelect.add(new Option(dp.title, dp.id));
    const updateDirectorSub = () => {
      const dp = DIRECTOR_PRESETS.find(p => p.id === directorPresetSelect.value);
      element('director-preset-sub').textContent = dp?.subtitle ?? '';
    };
    updateDirectorSub();
    directorPresetSelect.addEventListener('change', updateDirectorSub);

    const renderCueList = () => {
      const list = element('cue-list');
      list.replaceChildren();
      director.cues.forEach((cue, i) => {
        const row = document.createElement('div');
        row.className = 'cue-item';
        const txt = document.createElement('span');
        txt.textContent = `${i + 1}. ${cue.characterName} @ (${cue.position.x.toFixed(1)},${cue.position.z.toFixed(1)})${cue.dialogue ? ` "${cue.dialogue}"` : ''}`;
        const del = document.createElement('button');
        del.type = 'button';
        del.textContent = '×';
        del.addEventListener('click', () => { director.removeCue(cue.id); renderCueList(); });
        row.append(txt, del);
        list.append(row);
      });
    };

    element('director-play-preset').addEventListener('click', () => {
      const ok = director.loadPreset(directorPresetSelect.value, allChars());
      if (!ok) { toast('请先载入至少 1 个角色', true); return; }
      renderCueList();
      director.play(
        allChars(),
        (charId, poseId) => slots.find(s => s.controller.id === charId)?.pose.applyPreset(poseId),
        (char, text) => { theater.pushBubble(char.id, text, 2.8, false); sound.playSpeechBlip(1.0); },
      );
      const dp = DIRECTOR_PRESETS.find(p => p.id === directorPresetSelect.value);
      toast(`导演预设开拍：${dp?.title ?? ''}`);
    });

    element('cue-add').addEventListener('click', () => {
      const s = activeSlot();
      if (!s.controller.loaded) { toast('请先载入角色', true); return; }
      const dlgInput = element<HTMLInputElement>('cue-dialogue-input');
      const mood: ReactionKind | 'none' = dlgInput.value.trim() ? 'happy' : 'none';
      director.addCue(s.controller, s.controller.locomotionStyle, mood, s.pose.state.preset, dlgInput.value, 2.2);
      dlgInput.value = '';
      renderCueList();
      toast(`已记录 ${s.controller.displayName} 的剧场路点`);
    });
    element('cue-clear').addEventListener('click', () => { director.clear(); renderCueList(); });
    element('cue-play').addEventListener('click', () => {
      const ok = director.play(
        allChars(),
        (charId, poseId) => slots.find(s => s.controller.id === charId)?.pose.applyPreset(poseId),
        (char, text) => { theater.pushBubble(char.id, text, 2.6, false); sound.playSpeechBlip(1.0); },
      );
      if (!ok) toast('请先记录路点或点击上方预设剧本', true);
      else toast('多角色导演剧本开始播放！');
    });
    element('cue-stop').addEventListener('click', () => { director.stop(); toast('已停止导演剧本'); });

    // 14 Mini-Games selector
    const miniSelect = element<HTMLSelectElement>('minigame-select');
    for (const g of MINI_GAMES) miniSelect.add(new Option(g.label, g.id));
    const updateGameDesc = () => {
      const g = MINI_GAMES.find(item => item.id === miniSelect.value);
      element('minigame-desc').textContent = g?.description ?? '';
    };
    updateGameDesc();
    miniSelect.addEventListener('change', updateGameDesc);

    element('game-start').addEventListener('click', () => {
      const id = miniSelect.value as Exclude<MiniGameId, 'none'>;
      const ok = minigames.start(id, getMiniGameContext(), miniGameCallbacks);
      art.surfaces.apply(minigames.propsGroup);
      if (!ok) toast('请先载入至少 1 个角色', true);
    });
    element('game-stop').addEventListener('click', () => {
      minigames.stop(allChars(), (charId, poseId) => slots.find(s => s.controller.id === charId)?.pose.applyPreset(poseId));
      element('minigame-status').textContent = '未开启小游戏';
    });

    // TAB 5: Studio, Filters, Cinematic, Audio/Mic Lip-Sync, Webcam
    element('group-photo').addEventListener('click', () => arrangePhoto(false));
    element('shuffle-group-pose').addEventListener('click', () => {
      moment.pause(false);
      groupPhoto?.changePose();
    });
    element('photo-toggle').addEventListener('click', () => togglePhotoMode());
    element('enter-photo-mode').addEventListener('click', () => togglePhotoMode(true));
    element('quick-exit-photo').addEventListener('click', () => togglePhotoMode(false));

    const snapPng = (transparent: boolean, card = false) => {
      const hidden: THREE.Object3D[] = [nature.group, atmosphere.studioGroup, atmosphere.customMapGroup,
        builder.root, balls.root, wind.fanGroup, minigames.propsGroup, particles.root, laser.dot, laser.ring];
      for (const tm of themedMaps.values()) hidden.push(tm.group);
      if (atmosphere.skyDome) hidden.push(atmosphere.skyDome);
      const guides: THREE.Object3D[] = [waypoint.group, pathLine, selectionRing, gizmo.getHelper(), xrEnvironment.cursorObject, xrEnvironment.anchorMarker];
      for (const { controller } of slots) {
        if (controller.collisionGuide) guides.push(controller.collisionGuide);
      }
      const id = atmosphere.hasCustomMap || atmosphere.isStudio ? null : activeMapId;
      const decorate = card ? (frame: HTMLCanvasElement) => postcard(frame, {
        id, title: id ? destination(id).label : atmosphere.hasCustomMap ? '自由取景' : '摄影棚',
        companions: [...new Set(slots.flatMap(s => s.companion ? [s.companion.name] : []))],
        date: new Date(), collected: id ? passport.has(id) : false, complete: passport.size === MAP_LIST.length,
      }) : undefined;
      try {
        display.capture(studio.recording, () =>
          studio.capturePNG(renderer, scene, camera, transparent, hidden, guides,
            () => art.render(scene, camera, activeChar().getHeadWorldPosition(scratchHead)), decorate));
        element('stamp-earned').hidden = true;
        toast(transparent ? '透明立绘已导出' : card ? '旅行明信片已导出' : 'PNG 照片已导出');
      } catch (err) {
        toast(err instanceof Error ? err.message : '照片导出失败', true);
      } finally {
        moment.invalidate();
      }
    };
    element('export-postcard').addEventListener('click', () => snapPng(false,true));
    element('quick-postcard').addEventListener('click', () => snapPng(false,true));
    element('export-png').addEventListener('click', () => snapPng(false));
    element('quick-snap-png').addEventListener('click', () => snapPng(false));
    element('export-transparent-png').addEventListener('click', () => snapPng(true));
    element('quick-snap-cutout').addEventListener('click', () => snapPng(true));

    const recordBtn = element<HTMLButtonElement>('record-webm');
    recordBtn.addEventListener('click', () => {
      try {
        const started = studio.toggleRecording(canvas, saved => {
          recordBtn.disabled = false;
          recordBtn.textContent = '录制短视频';
          recordBtn.classList.remove('active-toggle');
          toast(saved ? '视频已导出' : '没有可保存的视频，请重试', !saved);
        });
        if (started) {
          recordBtn.textContent = '■ 停止录制并导出';
          recordBtn.classList.add('active-toggle');
          toast('开始录制短视频…');
        } else {
          recordBtn.disabled = true;
          recordBtn.textContent = '正在导出…';
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : '录屏启动失败', true);
      }
    });

    const mode = element<HTMLSelectElement>('render-mode');
    mode.addEventListener('change', () => {
      art.setMode(mode.value as 'illustrated' | 'light' | 'original');
      element('render-finish').hidden = !art.composited;
      display.apply();
    });
    const finishControls = ['ink', 'glow', 'aperture'].map(id => element<HTMLInputElement>(id));
    function syncFinish() {
      const values = finishControls.map(input => {
        element(input.id + '-value').textContent = input.value + '%';
        return input.valueAsNumber / 100;
      });
      art.setFinish(values[0], values[1], values[2]);
    }
    finishControls.forEach(input => input.addEventListener('input', syncFinish));
    syncFinish();

    const fovSlider = element<HTMLInputElement>('camera-fov');
    fovSlider.addEventListener('input', () => {
      camera.fov = Number(fovSlider.value);
      camera.updateProjectionMatrix();
      element<HTMLOutputElement>('camera-fov-val').value = `${camera.fov}°`;
    });
    element<HTMLInputElement>('studio-rim-light').addEventListener('change', event => {
      atmosphere.setRimLight((event.target as HTMLInputElement).checked);
    });

    const filterSelect = element<HTMLSelectElement>('visual-filter');
    for (const f of VISUAL_FILTERS) filterSelect.add(new Option(f.label, f.id));
    filterSelect.addEventListener('change', () => {
      atmosphere.setVisualFilter(filterSelect.value as VisualFilter, canvas);
      display.apply();
    });

    const cinematicSelect = element<HTMLSelectElement>('cinematic-camera');
    cinematicSelect.addEventListener('change', () => {
      studio.cinematicMode = cinematicSelect.value as CinematicMode;
      if (studio.cinematicMode !== 'off') {
        followCamera.checked = false;
        syncOrbitControls();
      }
    });

    // Mic & Music lip-sync
    const micBtn = element<HTMLButtonElement>('mic-toggle');
    const musicInput = element<HTMLInputElement>('music-input');
    const pauseMusicBtn = element<HTMLButtonElement>('pause-music');
    const stopMusicBtn = element<HTMLButtonElement>('stop-music');
    const audioDriverStatus = element('audio-driver-status');
    const syncAudioDriverUI = () => {
      micBtn.textContent = audioMouth.micActive ? '关闭麦克风' : '开启麦克风口型';
      micBtn.classList.toggle('active-toggle', audioMouth.micActive);
      pauseMusicBtn.disabled = !audioMouth.musicActive;
      stopMusicBtn.disabled = !audioMouth.musicActive;
      pauseMusicBtn.textContent = audioMouth.musicPaused ? '继续音乐' : '暂停音乐';
      audioDriverStatus.textContent = audioMouth.micActive
        ? '麦克风实时驱动口型中 🎙️'
        : audioMouth.musicActive
          ? `${audioMouth.musicPaused ? '已暂停' : '播放中'}：${audioMouth.musicFileName}`
          : '未连接麦克风或音乐';
    };
    micBtn.addEventListener('click', async () => {
      try {
        if (audioMouth.micActive) audioMouth.stopMic();
        else await audioMouth.startMic();
        syncAudioDriverUI();
      } catch (err) {
        toast(err instanceof Error ? err.message : '麦克风开启失败', true);
      }
    });
    element('load-music').addEventListener('click', () => musicInput.click());
    musicInput.addEventListener('change', async () => {
      const file = musicInput.files?.[0];
      if (!file) return;
      try {
        await audioMouth.loadMusicFile(file);
        if (audioMouth.beatDanceEnabled) {
          for (const s of slots) {
            if (s.controller.loaded) {
              s.controller.setLocomotion('dance');
              s.controller.setMode('orbit', s.controller.position.clone());
            }
          }
          syncAllUI();
        }
        syncAudioDriverUI();
        toast(`开始播放 ${file.name} 并驱动口型/律动！`);
      } catch (err) {
        toast(err instanceof Error ? err.message : '音乐加载失败', true);
      } finally {
        musicInput.value = '';
      }
    });
    pauseMusicBtn.addEventListener('click', () => { audioMouth.toggleMusicPause(); syncAudioDriverUI(); });
    stopMusicBtn.addEventListener('click', () => { audioMouth.stopMusic(); syncAudioDriverUI(); });
    element<HTMLInputElement>('beat-dance-toggle').addEventListener('change', event => {
      audioMouth.beatDanceEnabled = (event.target as HTMLInputElement).checked;
    });

    // Webcam Face Tracker
    const webcamBtn = element<HTMLButtonElement>('webcam-toggle');
    webcamBtn.addEventListener('click', async () => {
      if (webcam.active) {
        webcam.stop();
        webcamBtn.textContent = '开启本地摄像头动捕';
        webcamBtn.classList.remove('active-toggle');
        element('webcam-status').textContent = '画面仅在本地浏览器处理，不会上传';
        return;
      }
      try {
        const mode = await webcam.start();
        webcamBtn.textContent = '关闭摄像头动捕';
        webcamBtn.classList.add('active-toggle');
        element('webcam-status').textContent = `运行中：${mode}`;
        toast(`摄像头动捕已开启（${mode}）`);
      } catch (err) {
        toast(err instanceof Error ? err.message : '摄像头开启失败', true);
      }
    });
  }

  function syncPropButtons(): void {
    const charId = activeChar().id;
    const buttons = document.querySelectorAll<HTMLButtonElement>('#prop-grid button');
    for (const btn of buttons) {
      const id = btn.dataset.propId as PropId;
      btn.classList.toggle('active', attachments.isEquipped(charId, id));
    }
    const custom = attachments.getCustomInfo(charId);
    element('custom-prop-status').textContent = custom ? `已挂载：${custom.name}` : '未挂载自定义挂件';
  }

  function syncPropOffsetUI(): void {
    const propId = (element<HTMLSelectElement>('prop-adjust-target').value || 'hero-sword') as PropId;
    const t = attachments.getPropTransform(activeChar().id, propId);
    element<HTMLInputElement>('prop-off-x').value = String(t.x);
    element<HTMLOutputElement>('prop-off-x-val').value = `${t.x.toFixed(2)} m`;
    element<HTMLInputElement>('prop-off-y').value = String(t.y);
    element<HTMLOutputElement>('prop-off-y-val').value = `${t.y.toFixed(2)} m`;
    element<HTMLInputElement>('prop-off-z').value = String(t.z);
    element<HTMLOutputElement>('prop-off-z-val').value = `${t.z.toFixed(2)} m`;
    element<HTMLInputElement>('prop-rot-x').value = String(t.rx);
    element<HTMLOutputElement>('prop-rot-x-val').value = `${Math.round(t.rx)}°`;
    element<HTMLInputElement>('prop-rot-y').value = String(t.ry);
    element<HTMLOutputElement>('prop-rot-y-val').value = `${Math.round(t.ry)}°`;
    element<HTMLInputElement>('prop-rot-z').value = String(t.rz);
    element<HTMLOutputElement>('prop-rot-z-val').value = `${Math.round(t.rz)}°`;
    element<HTMLInputElement>('prop-scale').value = String(t.scale);
    element<HTMLOutputElement>('prop-scale-val').value = `${t.scale.toFixed(2)}×`;
  }

  function syncPoseControls(): void {
    const p = activeSlot().pose;
    const posePresetSelect = element<HTMLSelectElement>('pose-preset');
    const poseJointSelect = element<HTMLSelectElement>('pose-joint');
    const poseUpperOnly = element<HTMLInputElement>('pose-upper-only');
    posePresetSelect.value = p.state.preset;
    hud.syncPose(p.state.preset);
    poseUpperOnly.checked = p.state.upperBodyOnly;
    const joint = (poseJointSelect.value || 'head') as PoseJointName;
    const [rx, ry, rz] = p.state.joints[joint] ?? [0, 0, 0];
    const dx = Math.round(THREE.MathUtils.radToDeg(rx));
    const dy = Math.round(THREE.MathUtils.radToDeg(ry));
    const dz = Math.round(THREE.MathUtils.radToDeg(rz));
    element<HTMLInputElement>('pose-x').value = String(dx);
    element<HTMLInputElement>('pose-y').value = String(dy);
    element<HTMLInputElement>('pose-z').value = String(dz);
    element<HTMLOutputElement>('pose-x-val').value = `${dx}°`;
    element<HTMLOutputElement>('pose-y-val').value = `${dy}°`;
    element<HTMLOutputElement>('pose-z-val').value = `${dz}°`;
  }

  function updateGizmo(): void {
    finishInteraction();
    const targetLabel = element('gizmo-target-label');
    const allowed = gizmoEnabled.checked && !studio.photoMode && !renderer.xr.isPresenting && !previewCamera.firstPerson;
    if (!allowed) {
      gizmo.enabled = false;
      gizmo.detach();
      targetLabel.textContent = 'Gizmo 已关闭';
      return;
    }

    if (gizmoSelection.kind === 'builder' && builder.selected) {
      gizmo.enabled = true;
      gizmo.attach(builder.selected.group);
      targetLabel.textContent = `Gizmo 目标：自建摆件 ${builder.selected.id}`;
      return;
    }
    if (gizmoSelection.kind === 'ball') {
      const b = balls.findById(gizmoSelection.id);
      if (b) {
        gizmo.enabled = true;
        gizmo.attach(b.mesh);
        targetLabel.textContent = `Gizmo 目标：沙滩球 (${b.id})`;
        return;
      }
    }
    if (gizmoSelection.kind === 'fan' && wind.fanEnabled) {
      gizmo.enabled = true;
      gizmo.attach(wind.fanGroup);
      targetLabel.textContent = 'Gizmo 目标：广场小电风扇';
      return;
    }
    if (gizmoSelection.kind === 'map-item') {
      gizmo.enabled = true;
      gizmo.attach(gizmoSelection.item.object);
      targetLabel.textContent = `Gizmo 目标：${gizmoSelection.item.label}`;
      return;
    }

    gizmoSelection = { kind: 'character' };
    gizmo.enabled = activeChar().loaded;
    if (gizmo.enabled) {
      gizmo.attach(activeChar().root);
      targetLabel.textContent = `Gizmo 目标：${activeChar().displayName}`;
    } else {
      gizmo.detach();
      targetLabel.textContent = 'Gizmo 目标：未载入角色';
    }
  }

  function clearMovementInput(): void {
    resetJoystick();
    pressedKeys.clear();
    activeChar().joystick.set(0, 0);
    joystickKnob.style.transform = 'translate(0, 0)';
  }

  function cancelCameraPointer(pointerId: number): void {
    // Also let OrbitControls unwind its document listeners if capture was interrupted.
    canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId }));
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  }

  function finishInteraction(): void {
    for (const id of cameraPointers) cancelCameraPointer(id);
    tapPointer = lookPointer = null;
    endGizmoDrag(gizmo);
    for (const c of allChars()) if (c.manipulating) c.endManipulation();
    clearMovementInput();
  }

  function playerDependentBehavior(): boolean {
    return ['follow-player', 'follow-cursor', 'escort', 'flee', 'approach-retreat', 'guard'].includes(activeChar().mode);
  }

  function syncOrbitControls(): void {
    const follow = element<HTMLButtonElement>('quick-follow');
    follow.setAttribute('aria-pressed', String(followCamera.checked && !previewCamera.firstPerson));
    follow.disabled = previewCamera.firstPerson || studio.cinematicMode !== 'off';
    orbit.enabled = !!groupPhoto || followCamera.checked && !previewCamera.firstPerson && !renderer.xr.isPresenting && !gizmo.dragging && studio.cinematicMode === 'off';
    if (!orbit.enabled && !previewCamera.firstPerson) {
      camera.rotation.reorder('YXZ');
      yaw = camera.rotation.y;
      pitch = camera.rotation.x;
    }
  }

  function updateFirstPersonCamera(): void {
    if (!previewCamera.firstPerson) return;
    const c = activeChar();
    const head = c.getFirstPersonHead(headPosition);
    if (head) previewCamera.updateFirstPerson(head, c.root.rotation.y, Number(firstPersonForward.value), Number(firstPersonHeight.value));
  }

  function setFirstPerson(enabled: boolean): void {
    const c = activeChar();
    firstPerson.checked = enabled && c.hasVRM && !renderer.xr.isPresenting;
    if (firstPerson.checked && !previewCamera.firstPerson) {
      previewCamera.rebaseFollow(c.position);
      previewCamera.enterFirstPerson();
    } else if (!firstPerson.checked && previewCamera.firstPerson) {
      previewCamera.exitFirstPerson();
      if (followCamera.checked) previewCamera.follow(c.position, orbit.target);
    }
    element('first-person-settings').hidden = !firstPerson.checked;
    followCamera.disabled = firstPerson.checked || !c.loaded;
    updateGizmo();
    syncOrbitControls();
    updateFirstPersonCamera();
  }

  function focusCharacter(): void {
    const c = activeChar();
    if (!c.loaded || renderer.xr.isPresenting) return;
    if (previewCamera.firstPerson) {
      previewCamera.resetLook();
      updateFirstPersonCamera();
      return;
    }
    const target = c.position.clone().add(new THREE.Vector3(0, c.effectiveHeight * 0.55, 0));
    const distance = (c.visualHeight / 1.65) * (slots.length > 1 ? 4.6 : portraitDistance());
    camera.position.copy(target).add(new THREE.Vector3(Math.sin(c.root.rotation.y) * distance, 0.28 * c.heightScale, Math.cos(c.root.rotation.y) * distance));
    orbit.target.copy(target);
    camera.lookAt(target); camera.rotation.order = 'YXZ'; yaw = camera.rotation.y; pitch = camera.rotation.x;
    previewCamera.rebaseFollow(c.position);
  }

  function updateModelControls(): void {
    const c = activeChar();
    for (const id of ['place-character', 'jump', 'start-station', 'tour-stations', 'target-cursor', 'stop-behavior', 'focus-character', 'pause-simulation', 'behavior-mode', 'locomotion-style', 'gizmo-enabled', 'gizmo-snap', 'follow-camera', 'height-scale', 'personality-mode', 'interact-mode', 'sit-nearest-bench', 'sync-group-dance']) {
      (element(id) as HTMLButtonElement | HTMLSelectElement | HTMLInputElement).disabled = !c.loaded;
    }
    firstPerson.disabled = !c.hasVRM;
    armSpread.disabled = !c.loaded;
    proceduralBounce.disabled = !c.loaded;
    followCamera.disabled = previewCamera.firstPerson || !c.loaded;
    updateExpressionPanel();
  }

  function updateExpressionPanel(resetControls = false): void {
    const c = activeChar();
    const preview = c.expressions;
    if (preview && preview === displayedExpressions && !resetControls) return;
    displayedExpressions = preview;
    expressionKeys.replaceChildren();
    expressionSpeech.checked = false;
    expressionSpeech.disabled = !preview?.canSpeak;
    expressionReset.disabled = !preview?.keys.length;
    expressionStatus.hidden = Boolean(preview?.canSpeak);
    expressionStatus.textContent = preview?.keys.length ? '该角色没有可用于说话测试的口型键'
      : c.loaded && c.hasVRM ? '该角色没有表情键' : '请先载入 VRM 角色';
    if (!preview) return;

    const labels: Record<string, string> = {
      happy: '微笑', angry: '生气', sad: '难过', relaxed: '放松', surprised: '惊讶',
      blink: '眨眼', blinkLeft: '眨左眼', blinkRight: '眨右眼', aa: '张嘴',
    };
    for (const { name, preset } of preview.keys) {
      const row = document.createElement('label');
      row.className = 'expression-key';
      const heading = document.createElement('span');
      heading.className = 'expression-key-heading';
      const title = document.createElement('span');
      title.textContent = labels[name] ? `${labels[name]} · ${name}` : name;
      const kind = document.createElement('small');
      kind.textContent = preset ? '官方' : '自定义';
      const percentage = document.createElement('span');
      percentage.className = 'expression-value';
      percentage.setAttribute('aria-hidden', 'true');
      percentage.textContent = '0%';
      heading.append(title, kind, percentage);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '100';
      slider.value = '0';
      slider.addEventListener('input', () => {
        percentage.textContent = `${slider.value}%`;
        preview.setWeight(name, slider.valueAsNumber / 100);
      });
      row.append(heading, slider);
      expressionKeys.append(row);
    }
  }

  function updateMaterialStatus(): void {
    const c = activeChar();
    element('material-status').textContent = c.hasVRM
      ? (c.shadeCompatibility ? '兼容修复已开启' : '使用原始材质') + ' · ' + c.repairedMaterialCount + ' 个缺失阴影贴图材质'
      : c.loaded ? '内置角色使用程序化材质' : '尚未载入角色';
  }

  function updateDebugInspector(): void {
    const c = activeChar();
    const materialsList = element('debug-materials-list');
    const meshesList = element('debug-meshes-list');
    const materialsCount = element('debug-materials-count');
    const meshesCount = element('debug-meshes-count');
    materialsList.replaceChildren();
    meshesList.replaceChildren();

    if (!c.loaded) {
      materialsCount.textContent = '0';
      meshesCount.textContent = '0';
      for (const container of [materialsList, meshesList]) {
        const empty = document.createElement('div');
        empty.className = 'debug-toggle-empty';
        empty.textContent = '尚未载入角色';
        container.append(empty);
      }
      return;
    }

    const { materials, meshes } = collectCharacterInspection(c.getVisualRoot());
    materialsCount.textContent = String(materials.length);
    meshesCount.textContent = String(meshes.length);

    const appendRow = (
      container: HTMLElement,
      labelText: string,
      initialVisible: boolean,
      onToggle: (visible: boolean) => void,
    ) => {
      const row = document.createElement('label');
      row.className = 'debug-toggle-row';
      const name = document.createElement('span');
      name.textContent = labelText;
      name.title = labelText;
      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.className = 'toggle-switch';
      toggle.setAttribute('role', 'switch');
      toggle.checked = initialVisible;
      toggle.setAttribute('aria-label', `显示或隐藏 ${labelText}`);
      toggle.addEventListener('change', () => onToggle(toggle.checked));
      row.append(name, toggle);
      container.append(row);
    };

    if (!materials.length) {
      const empty = document.createElement('div');
      empty.className = 'debug-toggle-empty';
      empty.textContent = '当前角色没有材质球';
      materialsList.append(empty);
    } else {
      for (const item of materials) {
        appendRow(materialsList, item.label, item.material.visible, visible => {
          item.material.visible = visible;
        });
      }
    }

    if (!meshes.length) {
      const empty = document.createElement('div');
      empty.className = 'debug-toggle-empty';
      empty.textContent = '当前角色没有 Mesh';
      meshesList.append(empty);
    } else {
      for (const item of meshes) {
        appendRow(meshesList, item.label, item.mesh.visible, visible => {
          item.mesh.visible = visible;
        });
      }
    }
  }

  function updateStyleDescription(): void {
    element('locomotion-description').textContent = findLocomotionDef(styleSelect.value as LocomotionStyle)?.description ?? '';
  }
  function updateBehaviorDescription(): void {
    element('behavior-description').textContent = BEHAVIORS.find(item => item.id === behaviorSelect.value)?.description ?? '';
  }
  function updateStationDescription(): void {
    element('station-description').textContent = nature.stations.find(item => item.id === stationSelect.value)?.description ?? '';
  }

  function startStation(): void {
    stopWalk();
    const c = activeChar();
    if (renderer.xr.isPresenting || !c.loaded) return;
    finishInteraction();
    const station = nature.stations.find(item => item.id === stationSelect.value);
    if (!station) return;
    activeSlot().interactMode = 'normal';
    interactSelect.value = 'normal';
    theater.setPersonality(c, 'none');
    personalitySelect.value = 'none';
    c.externalGoal = null;
    gizmoEnabled.checked = false; updateGizmo();
    c.stopAnimationPreview(); updatePreviewControls();
    c.place(station.waypoints[0]);
    c.setLocomotion(station.style as LocomotionStyle);
    styleSelect.value = station.style; updateStyleDescription();
    if (station.behavior) {
      c.place(station.waypoints[0]);
      c.setMode(station.behavior as MovementMode, station.waypoints[1] ?? null);
    } else c.startRoute(station.waypoints, station.traversal);
    behaviorSelect.value = c.mode; updateBehaviorDescription();
    if (!previewCamera.firstPerson) {
      orbit.target.copy(station.waypoints[0]).add(new THREE.Vector3(0, 0.8, 0));
      camera.position.copy(station.cameraPosition);
      camera.lookAt(orbit.target);
      camera.rotation.reorder('YXZ'); yaw = camera.rotation.y; pitch = camera.rotation.x;
    }
    if (playerDependentBehavior()) followCamera.checked = false;
    if (!previewCamera.firstPerson) {
      previewCamera.rebaseFollow(c.position);
      if (followCamera.checked) focusCharacter();
    }
    syncOrbitControls();
    stationElapsed = 0; stationRunning = true;
    statusCopy.textContent = station.label + ' · ' + station.description;
  }

  function updateTour(delta: number): void {
    const c = activeChar();
    if (!stationRunning || !tour || c.manipulating || c.joystick.length() > 0.08 || config.character.moveSpeedMetersPerSecond === 0) return;
    stationElapsed += Math.min(delta, 0.05);
    const station = nature.stations.find(item => item.id === stationSelect.value);
    if (station?.behavior ? stationElapsed > 16 : !c.routeActive && stationElapsed > 2) {
      stationSelect.selectedIndex = (stationSelect.selectedIndex + 1) % nature.stations.length;
      updateStationDescription(); startStation();
    }
  }

  async function detectARSupport(): Promise<void> {
    if (!navigator.xr || !window.isSecureContext) {
      arBadge.textContent = window.isSecureContext ? '设备不支持 WebXR' : 'AR 需要 HTTPS';
      arBadge.className = 'badge warn';
      return;
    }
    try {
      isARSupported = await navigator.xr.isSessionSupported('immersive-ar');
      arBadge.textContent = isARSupported ? 'WebXR AR 可用' : '使用调试场景';
      arBadge.className = isARSupported ? 'badge' : 'badge warn';
    } catch {
      arBadge.textContent = 'AR 检测失败';
      arBadge.className = 'badge warn';
    }
  }

  function setupInterface(): void {
    startARButton.addEventListener('click', async () => {
      if (xrSession) {
        await xrSession.end();
        return;
      }
      if (!isARSupported) {
        toast('该浏览器没有可启动的 WebXR AR 会话，将继续使用非 AR 沙盒场景', true);
        return;
      }
      await startAR();
    });

    // Mobile document providers can drop unknown extensions and interpret
    // a mixed accept list as GLB-only. Leave the picker open and validate after selection.
    if (!budget.mobile && !navigator.maxTouchPoints) {
      vrmInput.accept = addVrmInput.accept = '.vrm,.glb';
      vrmaInput.accept = '.vrma';
    }
    loadVRMButton.addEventListener('click', () => vrmInput.click());
    vrmInput.addEventListener('change', async () => {
      const file = vrmInput.files?.[0];
      if (!file) return;
      loadingElement.hidden = false;
      loadingElement.querySelector('b')!.textContent = '正在载入模型…';
      try {
        finishInteraction();
        stopWalk();
        const s = activeSlot();
        attachments.detachAll(s.controller.id);
        try {
          await loadSlot(s, file);
          attachments.clearCharacter(s.controller.id);
        } catch (error) {
          attachments.rebindAll(s.controller);
          throw error;
        }
        s.gaitBeforeTerrain = undefined;
        tour = false; stationRunning = false;
        placeButton.disabled = false;
        jumpButton.disabled = false;
        const spawn = renderer.xr.isPresenting && xrEnvironment.cursor.valid ? await xrEnvironment.lockAnchorAtCursor() : new THREE.Vector3(0, 0, 0);
        s.controller.place(spawn ?? new THREE.Vector3(0, 0, 0));
        maybeAutoAssignPersonality(s);
        statusCopy.textContent = `已载入角色 ${file.name}`;
        displayedExpressions = undefined;
        syncAllUI();
        focusCharacter();
        toast(`已载入 ${file.name}`);
      } catch (error) {
        toast(error instanceof Error ? error.message : 'VRM 载入失败', true);
      } finally {
        loadingElement.hidden = true;
        vrmInput.value = '';
        updatePreviewControls();
        updateExpressionPanel();
      }
    });

    loadVRMAButton.addEventListener('click', () => vrmaInput.click());
    vrmaInput.addEventListener('change', async () => {
      const file = vrmaInput.files?.[0];
      if (!file) return;
      loadingElement.querySelector('b')!.textContent = '正在载入动画…';
      loadingElement.hidden = false;
      try {
        await activeChar().previewAnimationFile(file);
        toast(`正在循环预览 ${file.name}`);
      } catch (error) {
        toast(error instanceof Error ? error.message : 'VRMA 载入失败', true);
      } finally {
        loadingElement.hidden = true;
        vrmaInput.value = '';
        updatePreviewControls();
      }
    });
    pauseVRMAButton.addEventListener('click', () => {
      activeChar().toggleAnimationPreview();
      updatePreviewControls();
    });
    stopVRMAButton.addEventListener('click', () => {
      activeChar().stopAnimationPreview();
      updatePreviewControls();
      toast('已停止预览，恢复角色默认动作');
    });

    placeButton.addEventListener('click', async () => {
      if (!xrEnvironment.cursor.valid) {
        toast('中央射线还没有找到可站立区域。', true);
        return;
      }
      const point = await xrEnvironment.lockAnchorAtCursor();
      if (!point) {
        toast('请把中央光标移动到地面或桌面。', true);
        return;
      }
      finishInteraction();
      activeChar().place(point);
      toast('角色已放置。');
    });

    jumpButton.addEventListener('click', () => {
      if (activeChar().grounded) sound.playJump();
      activeChar().jump();
    });

    expressionSpeech.addEventListener('change', () => {
      const preview = activeChar().expressions;
      if (preview) preview.speaking = expressionSpeech.checked;
    });
    expressionReset.addEventListener('click', () => {
      activeChar().expressions?.reset();
      updateExpressionPanel(true);
    });
    radiusInput.addEventListener('input', updateCapsuleFromPanel);
    heightInput.addEventListener('input', updateCapsuleFromPanel);
    speedInput.addEventListener('input', () => {
      config.character.moveSpeedMetersPerSecond = Number(speedInput.value);
      updateDebugLabels();
    });
    showGeometry.addEventListener('change', () => {
      for (const c of allChars()) c.setDebugVisible(showGeometry.checked);
      xrEnvironment.setDebugVisible(showGeometry.checked);
    });
    addEventListener('resize', () => {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      groupPhoto?.frame();
      budget.resetTiming();
      display.apply();
    });
  }

  function updatePreviewControls(): void {
    const c = activeChar();
    loadVRMAButton.disabled = !c.hasVRM;
    pauseVRMAButton.disabled = !c.previewing;
    stopVRMAButton.disabled = !c.previewing;
    pauseVRMAButton.textContent = c.previewPaused ? '继续' : '暂停';
    if (c.previewing) {
      vrmaStatus.textContent = `${c.previewPaused ? '已暂停' : '循环播放'}：${c.previewFileName}`;
    } else if (c.hasVRM && configuredClips.length) {
      const loaded = c.loadedAnimationKeys;
      const missing = configuredClips.filter(key => !loaded.includes(key));
      vrmaStatus.textContent = `已载入 ${loaded.length}/${configuredClips.length} 个配置动画`
        + (missing.length ? ` · ${missing.join('、')} 使用程序动作` : '');
    } else {
      vrmaStatus.textContent = c.hasVRM ? '选择 .vrma 应用于当前角色' : '请先载入 VRM 角色';
    }
  }

  async function startAR(): Promise<void> {
    if (!navigator.xr) return;
    startARButton.disabled = true;
    try {
      const sessionInit: XRSessionInit = {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['local-floor', 'anchors', 'plane-detection', 'depth-sensing', 'dom-overlay', 'light-estimation'],
        domOverlay: { root: overlay },
        depthSensing: {
          usagePreference: ['cpu-optimized'],
          dataFormatPreference: ['luminance-alpha', 'float32'],
        },
      };
      xrSession = await navigator.xr.requestSession('immersive-ar', sessionInit);
      setFirstPerson(false);
      togglePhotoMode(false);
      studio.cinematicMode = 'off';
      theater.stopDialogue();
      minigames.stop(allChars());
      director.stop();
      xrSession.addEventListener('end', onXREnded, { once: true });
      await renderer.xr.setSession(xrSession);
      syncOrbitControls();
      xrReferenceSpace = renderer.xr.getReferenceSpace();
      const viewerSpace = await xrSession.requestReferenceSpace('viewer');
      if (!xrSession.requestHitTestSource) throw new Error('浏览器未开放 WebXR Hit Test');
      hitTestSource = (await xrSession.requestHitTestSource({ space: viewerSpace })) ?? null;
      tour = false; stationRunning = false;
      activeChar().setMode('manual', null);
      finishInteraction(); gizmo.detach(); gizmo.enabled = false;
      hud.close();
      document.body.classList.add('in-ar');
      syncMapVisibility();
      builder.root.visible = false;
      balls.root.visible = false;
      wind.fanGroup.visible = false;
      particles.root.visible = false;
      selectionRing.visible = false;
      laser.updateHit(null, elapsedTime);
      atmosphere.setARVisibility(true);
      slots.forEach((s, i) => { if (i !== activeSlotIndex) s.controller.root.visible = false; });
      scene.background = null;
      scene.fog = null;
      runtimeLabel.textContent = 'Android WebXR AR';
      startARButton.querySelector('span')!.textContent = '退出 AR';
      arBadge.textContent = 'AR 会话运行中';
      arBadge.className = 'badge';
      depthBadge.textContent = '等待深度数据';
      depthBadge.className = 'badge muted';
      toast('移动设备扫描环境，把中央光标对准地面后放置角色。');
    } catch (error) {
      if (xrSession) { await xrSession.end().catch(() => {}); onXREnded(); }
      xrSession = null;
      toast(error instanceof Error ? `AR 启动失败：${error.message}` : 'AR 启动失败', true);
    } finally {
      startARButton.disabled = false;
    }
  }

  function onXREnded(): void {
    hitTestSource?.cancel();
    hitTestSource = null;
    xrReferenceSpace = null;
    xrSession = null;
    xrEnvironment.clearXRGeometry();
    document.body.classList.remove('in-ar');
    atmosphere.setARVisibility(false);
    syncMapVisibility();
    builder.root.visible = true;
    setBalls(showBalls.checked);
    wind.fanGroup.visible = wind.fanEnabled;
    particles.root.visible = true;
    slots.forEach(s => { if (s.controller.loaded) s.controller.root.visible = true; });
    activeChar().place(new THREE.Vector3(0, 0, 0));
    queueMicrotask(() => { display.apply(); updateGizmo(); syncOrbitControls(); });
    runtimeLabel.textContent = '本地场景';
    startARButton.querySelector('span')!.textContent = '启动 AR';
    arBadge.textContent = isARSupported ? 'WebXR AR 可用' : '使用调试场景';
    depthBadge.textContent = '调试碰撞场景';
    depthBadge.className = 'badge muted';
  }

  function setupJoystick(): void {
    let pointerId: number | null = null;
    let cx = 0, cy = 0, maxDistance = 1;
    resetJoystick = () => {
      const pointer = pointerId;
      pointerId = null;
      if (pointer !== null && joystickElement.hasPointerCapture(pointer)) joystickElement.releasePointerCapture(pointer);
      activeChar().joystick.set(0, 0);
      joystickKnob.style.transform = 'translate(0, 0)';
    };
    const update = (event: PointerEvent) => {
      let dx = event.clientX - cx;
      let dy = event.clientY - cy;
      const length = Math.hypot(dx, dy);
      if (length > maxDistance) {
        dx = dx / length * maxDistance;
        dy = dy / length * maxDistance;
      }
      activeChar().joystick.set(dx / maxDistance, dy / maxDistance);
      joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    joystickElement.addEventListener('pointerdown', event => {
      if (pointerId !== null || event.button !== 0 || gizmo.dragging || !activeChar().loaded) return;
      event.preventDefault();
      const box = joystickElement.getBoundingClientRect();
      cx = box.left + box.width / 2;
      cy = box.top + box.height / 2;
      maxDistance = Math.max(1, Math.min(38, box.width * 0.3));
      pointerId = event.pointerId;
      joystickElement.setPointerCapture(pointerId);
      update(event);
    });
    joystickElement.addEventListener('pointermove', event => {
      if (event.pointerId === pointerId && !gizmo.dragging) update(event);
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      resetJoystick();
    };
    joystickElement.addEventListener('pointerup', release);
    joystickElement.addEventListener('pointercancel', release);
    joystickElement.addEventListener('lostpointercapture', release);
  }

  function setupCameraControls(): void {
    addEventListener('keydown', event => {
      if (journal.open) return;
      if (event.code === 'Escape' && gizmo.dragging) { gizmo.reset(); finishInteraction(); event.preventDefault(); return; }
      if (event.code === 'Escape' && walk) { stopWalk(); event.preventDefault(); return; }
      if (event.code === 'Escape' && studio.photoMode) {
        togglePhotoMode(false);
        event.preventDefault();
        return;
      }
      if (event.code === 'Escape' && hud.escape()) {
        event.preventDefault();
        return;
      }
      if (gizmo.dragging) { if (event.code.startsWith('Arrow')) event.preventDefault(); return; }
      if ((event.target as HTMLElement)?.matches('input, select, button, textarea')) return;

      if (event.code === 'KeyH' && !renderer.xr.isPresenting && !event.repeat) {
        element('photo-toggle').click();
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyL' && !renderer.xr.isPresenting) {
        laserHeldKey = true;
        laser.enabled = true;
      }
      if (event.code === 'Space' && !renderer.xr.isPresenting && activeChar().loaded) {
        if (activeChar().grounded) sound.playJump();
        activeChar().jump();
        event.preventDefault();
        return;
      }

      pressedKeys.add(event.code);
      if (event.code.startsWith('Arrow')) {
        event.preventDefault();
        activeChar().joystick.set(Number(pressedKeys.has('ArrowRight')) - Number(pressedKeys.has('ArrowLeft')), Number(pressedKeys.has('ArrowDown')) - Number(pressedKeys.has('ArrowUp')));
      }
    });
    addEventListener('blur', () => { pressedKeys.clear(); activeChar().joystick.set(0, 0); laserHeldKey = false; });
    addEventListener('keyup', event => {
      pressedKeys.delete(event.code);
      if (event.code === 'KeyL') {
        laserHeldKey = false;
        if (!element<HTMLButtonElement>('laser-toggle').classList.contains('active-toggle')) {
          laser.enabled = false;
          laser.updateHit(null, elapsedTime);
        }
      }
      if (event.code.startsWith('Arrow')) activeChar().joystick.set(Number(pressedKeys.has('ArrowRight')) - Number(pressedKeys.has('ArrowLeft')), Number(pressedKeys.has('ArrowDown')) - Number(pressedKeys.has('ArrowUp')));
    });
    let previousX = 0;
    let previousY = 0;
    canvas.addEventListener('pointerdown', event => {
      if (lookPointer !== null || !cameraPointers.has(event.pointerId)) return;
      if (renderer.xr.isPresenting || orbit.enabled || gizmo.dragging || (gizmo.enabled && gizmo.axis)) return;
      lookPointer = event.pointerId;
      previousX = event.clientX;
      previousY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (lookPointer !== event.pointerId || renderer.xr.isPresenting || gizmo.dragging) return;
      const deltaX = event.clientX - previousX;
      const deltaY = event.clientY - previousY;
      previousX = event.clientX;
      previousY = event.clientY;
      if (previewCamera.firstPerson) {
        previewCamera.look(deltaX, deltaY);
        updateFirstPersonCamera();
        return;
      }
      yaw -= deltaX * 0.004;
      pitch -= deltaY * 0.004;
      pitch = THREE.MathUtils.clamp(pitch, -1.25, 1.1);
      updateCameraRotation();
    });
    const release = (event: PointerEvent) => { if (event.pointerId === lookPointer) lookPointer = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('pointerup', syncOrbitControls);
    canvas.addEventListener('pointercancel', syncOrbitControls);
  }

  function updateFreeCamera(delta: number): void {
    if (gizmo.dragging) return;
    const input = new THREE.Vector3(
      Number(pressedKeys.has('KeyD')) - Number(pressedKeys.has('KeyA')),
      Number(pressedKeys.has('KeyE')) - Number(pressedKeys.has('KeyQ')),
      Number(pressedKeys.has('KeyS')) - Number(pressedKeys.has('KeyW')),
    );
    if (input.lengthSq() === 0) return;
    input.normalize();
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    camera.position.addScaledVector(right, input.x * delta * 3.0);
    camera.position.addScaledVector(forward, -input.z * delta * 3.0);
    camera.position.y = THREE.MathUtils.clamp(camera.position.y + input.y * delta * 2.2, 0.35, 14);
  }

  function updateCameraRotation(): void {
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitch, yaw, 0);
  }

  function updateCapsuleFromPanel(): void {
    for (const c of allChars()) c.setCapsule(Number(radiusInput.value), Number(heightInput.value));
    radiusInput.value = String(config.character.capsule.radiusMeters);
    heightInput.value = String(config.character.capsule.heightMeters);
    updateDebugLabels();
  }

  function updateDebugLabels(): void {
    radiusValue.value = `${Number(radiusInput.value).toFixed(2)} m`;
    heightValue.value = `${Number(heightInput.value).toFixed(2)} m`;
    speedValue.value = `${Number(speedInput.value).toFixed(2)} m/s`;
  }

  function setActiveMode(mode: MovementMode): void {
    tour = false; stationRunning = false;
    activeChar().setMode(mode, xrEnvironment.cursor.valid ? xrEnvironment.cursor.position : null);
    if (playerDependentBehavior()) followCamera.checked = false;
    syncOrbitControls();
    behaviorSelect.value = mode;
    updateBehaviorDescription();
  }

  function updateText(label: HTMLElement, value: string) {
    if (label.textContent !== value) label.textContent = value;
  }

  function updateRuntimeStats(delta: number): void {
    fpsAccumulator += delta;
    frameCounter++;
    statsRefresh -= delta;
    if (statsRefresh > 0) return;
    statsRefresh = 0.1;
    const c = activeChar();
    const actorState = simulationPaused ? '已暂停' : walk ? '前往打卡' : c.sitting ? '长椅小憩' : c.previewing ? '动画预览'
      : (BEHAVIORS.find(b => b.id === c.mode)?.label ?? c.activity);
    updateText(element('actor-state'), actorState);
    if (!element('pane-actors').hidden) {
      updateText(element('character-position'), c.loaded
        ? `${c.displayName} · X ${c.position.x.toFixed(2)} · Y ${c.position.y.toFixed(2)} · Z ${c.position.z.toFixed(2)} m${gizmo.dragging ? ' · 拖动中' : ''}`
        : '尚未载入角色');
      if (behaviorSelect.value !== c.mode) behaviorSelect.value = c.mode;
      const status = c.isRootMotionActive ? '根位移驱动 · ' + c.navigator.status
        : config.character.moveSpeedMetersPerSecond === 0 ? '速度为 0，运动暂停' : c.navigator.status;
      updateText(element('task-status'), c.activity + ' · ' + status);
      updateText(element('tour-stations'), tour ? '停止巡展' : '全部巡展');
    }
    if (!element('debug-panel').hidden) {
      updateText(planeCount, String(xrEnvironment.planeCount));
      updateText(depthCount, String(xrEnvironment.depthTriangleCount));
      updateText(motionState, c.motionState === 'walk' ? (findLocomotionDef(c.locomotionStyle)?.label ?? 'walk') : c.motionState);
      if (renderer.xr.isPresenting) {
        updateText(depthBadge, xrEnvironment.depthAvailable ? '实时深度启用' : '平面碰撞模式');
        depthBadge.className = xrEnvironment.depthAvailable ? 'badge' : 'badge warn';
      } else {
        updateText(depthBadge, `角色 ${slots.filter(s => s.controller.loaded).length} · 摆件 ${builder.items.length}`);
        depthBadge.className = 'badge muted';
      }
    }
    if (fpsAccumulator >= 0.5) {
      updateText(fpsLabel, `${Math.round(frameCounter / fpsAccumulator)} FPS`);
      fpsAccumulator = 0;
      frameCounter = 0;
    }
  }
}

bootstrap().catch(error => {
  loadingElement.hidden = true;
  console.error(error);
  toast(error instanceof Error ? error.message : 'Demo 初始化失败', true);
});
