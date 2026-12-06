import './style.css';
import * as THREE from 'three';
import { CharacterController, type ReactionKind } from './character-controller';
import { loadConfig } from './config';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BEHAVIORS } from './behaviors';
import { LOCOMOTION_STYLES, type LocomotionStyle } from './locomotion';
import type { NavigationMode } from './navigation';
import { createNatureScene } from './nature-scene';
import type { MovementMode } from './app-types';
import { XREnvironment } from './xr-environment';
import { endGizmoDrag } from './preview-controls';
import { PreviewCamera } from './preview-camera';
import { AtmosphereController, VISUAL_FILTERS, WindSystem, type AtmospherePreset, type VisualFilter, type WindMode } from './atmosphere';
import { AudioMouthDriver, SoundEngine } from './audio-engine';
import { AttachmentManager, CUSTOM_BONE_SLOTS, SIMPLE_PROPS } from './attachments';
import { POSE_JOINTS, POSE_PRESETS, PoseController, type PoseJointName, type PosePresetId } from './pose-editor';
import { BallToyManager, BUILDER_PIECES, LaserPointer, ParticlePool, SandboxBuilder, type BuilderPieceKind } from './sandbox-props';
import { DIALOGUE_SCRIPTS, PERSONALITIES, PersonalityAndTheater, type PersonalityId } from './personality-dialogue';
import { MiniGameManager, type MiniGameCallbacks } from './minigames';
import { DirectorTimeline, PhotoStudioController, type CinematicMode } from './studio-director';
import { WebcamTracker } from './webcam-tracker';
import type { VRMHumanBoneName } from '@pixiv/three-vrm';

type InteractMode = 'normal' | 'follow-leader' | 'chase-ball' | 'chase-laser';

interface CharacterSlot {
  controller: CharacterController;
  pose: PoseController;
  interactMode: InteractMode;
  autoGaitApplied: boolean;
  prevY: number;
  trampolineCooldown: number;
  isDemo: boolean;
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
const expressionToggle = element<HTMLButtonElement>('expression-toggle');
const expressionPanel = element<HTMLElement>('expression-panel');
const expressionSpeech = element<HTMLInputElement>('expression-speech');
const expressionReset = element<HTMLButtonElement>('expression-reset');
const expressionStatus = element<HTMLElement>('expression-status');
const expressionKeys = element<HTMLElement>('expression-keys');
const debugToggle = element<HTMLButtonElement>('debug-toggle');
const debugPanel = element<HTMLElement>('debug-panel');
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
  const config = await loadConfig();
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.03, 95);
  camera.position.set(0, 1.65, 4.6);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');

  const hemisphere = new THREE.HemisphereLight(0xe9f4ff, 0x626b59, 1.15);
  scene.add(hemisphere);
  const sunlight = new THREE.DirectionalLight(0xfff6e9, 2.0);
  sunlight.position.set(9, 15, 7);
  sunlight.castShadow = true;
  scene.add(sunlight);

  // Core world & new non-AR sandbox subsystems
  const nature = createNatureScene();
  scene.add(nature.group);
  nature.group.updateMatrixWorld(true);
  const atmosphere = new AtmosphereController(scene, hemisphere, sunlight);
  const wind = new WindSystem(scene);
  const sound = new SoundEngine();
  const audioMouth = new AudioMouthDriver();
  const attachments = new AttachmentManager();
  const builder = new SandboxBuilder(scene);
  const balls = new BallToyManager(scene);
  const laser = new LaserPointer(scene);
  const particles = new ParticlePool(scene);
  const theater = new PersonalityAndTheater();
  const minigames = new MiniGameManager(scene);
  const director = new DirectorTimeline();
  const studio = new PhotoStudioController();
  const webcam = new WebcamTracker();
  const xrEnvironment = new XREnvironment(scene, config);

  // Multi-character roster
  const slots: CharacterSlot[] = [];
  let activeSlotIndex = 0;
  let devRigFactory: (() => { scene: THREE.Group; getBone: (name: VRMHumanBoneName) => THREE.Object3D | null }) | null = null;
  let cachedNonARColliders: THREE.Mesh[] = [];
  let collidersDirty = true;

  function createSlot(initialName = '角色'): CharacterSlot {
    const controller = new CharacterController(scene, config, toast);
    controller.displayName = initialName;
    const pose = new PoseController();
    controller.poseRestorer = () => pose.restore();
    controller.poseApplier = (getBone, basis, moving) => pose.apply(getBone, basis, moving);
    controller.onFootstep = (_side, pos, style, speed) => {
      if (renderer.xr.isPresenting) return;
      const surface = atmosphere.isStudio || atmosphere.hasCustomMap ? 'stone' : nature.getSurfaceType(pos);
      const intensity = style === 'sneak' || style === 'tiptoe' ? 0.35 : Math.min(1, 0.45 + speed * 0.25);
      sound.playFootstep(surface, intensity);
      if (surface === 'water') particles.emitSplash(pos);
      else if (speed > 1.45 || style === 'skate' || style === 'hop') particles.emitDust(pos);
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
      autoGaitApplied: false,
      prevY: 0,
      trampolineCooldown: 0,
      isDemo: false,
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
        : nature.colliders;
    cachedNonARColliders = [...base, ...builder.colliders];
    return cachedNonARColliders;
  }

  // Initial primary slot
  createSlot('角色 1');
  let displayedExpressions: CharacterController['expressions'] | undefined;

  if (import.meta.env.DEV) {
    const { createDemoCharacter } = await import('./demo-character');
    devRigFactory = createDemoCharacter;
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
      s.isDemo = true;
      s.controller.place(new THREE.Vector3(activeSlotIndex * 1.4, 0, 0));
      tour = false; stationRunning = false;
      syncAllUI();
      statusCopy.textContent = '开发用关节测试角色';
    });
    activeSlot().controller.useDemoCharacter(createDemoCharacter);
    activeSlot().controller.displayName = '关节测试 1';
    activeSlot().isDemo = true;
    activeSlot().controller.place(new THREE.Vector3());
    statusCopy.textContent = '开发用关节测试角色 · 可导入多个 VRM 一起玩！';
  }

  const gizmo = new TransformControls(camera, canvas);
  gizmo.setMode('translate');
  gizmo.setSpace('world');
  gizmo.setSize(0.85);
  scene.add(gizmo.getHelper());
  let gizmoTargetKind: 'character' | 'builder' = 'character';

  const gizmoEnabled = element<HTMLInputElement>('gizmo-enabled');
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
  orbit.maxDistance = 24;
  const headPosition = new THREE.Vector3();
  const simulationSpeed = element<HTMLSelectElement>('simulation-speed');
  previewCamera.rebaseFollow(activeChar().position);
  let transformStart: THREE.Vector3 | null = null;
  let undoPosition: THREE.Vector3 | null = null;
  let canvasPointer: number | null = null;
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
  let pitch = -0.13;
  const pressedKeys = new Set<string>();
  const timer = new THREE.Timer();
  timer.connect(document);
  let elapsedTime = 0;
  let frameCounter = 0;
  let fpsAccumulator = 0;

  // Scratch vectors to avoid per-frame allocations
  const scratchWind = new THREE.Vector3();
  const scratchLookTarget = new THREE.Vector3();
  const scratchProj = new THREE.Vector3();
  const scratchHead = new THREE.Vector3();
  const scratchPointerNdc = new THREE.Vector2();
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

  updateCameraRotation();
  await detectARSupport();
  setupTabs();
  setupInterface();
  setupJoystick();
  setupCameraControls();
  setupMovementInterface();
  setupNonARSandboxInterface();
  syncAllUI();

  // Unlock Web Audio on first user interaction
  const unlockOnce = () => {
    sound.unlock();
    removeEventListener('pointerdown', unlockOnce);
    removeEventListener('keydown', unlockOnce);
  };
  addEventListener('pointerdown', unlockOnce, { passive: true });
  addEventListener('keydown', unlockOnce, { passive: true });

  renderer.setAnimationLoop((time, frame) => {
    timer.update();
    const delta = Math.min(timer.getDelta(), 0.05);
    elapsedTime += delta;
    const presenting = renderer.xr.isPresenting;
    const current = activeChar();

    if (!presenting && !followCamera.checked && !previewCamera.firstPerson && studio.cinematicMode === 'off') {
      updateFreeCamera(delta);
    }

    const activeCamera = presenting ? renderer.xr.getCamera() : camera;
    const worldMeshes = presenting ? xrEnvironment.colliders : getNonARColliders();
    xrEnvironment.update(time, frame, xrReferenceSpace, activeCamera, hitTestSource, worldMeshes);

    const cinematicScale = !presenting ? studio.updateCinematic(delta, camera, current) : 1;
    const simulationDelta = presenting
      ? delta
      : simulationPaused
        ? 0
        : delta * Number(simulationSpeed.value) * cinematicScale;

    if (!presenting) {
      wind.update(delta);
      const ambientWind = wind.getEffectiveAmbientStrength(elapsedTime);
      if (nature.group.visible) {
        nature.updateEnvironment(elapsedTime, delta, ambientWind, wind.directionRad, atmosphere.isNight);
      }
      sound.updateAmbience(delta, atmosphere.isNight, ambientWind);
      audioMouth.update(delta);
      webcam.update(delta);
      particles.update(delta);

      if (simulationDelta > 0) {
        // Update interactive balls
        balls.update(
          simulationDelta,
          slots.filter(s => s.controller.loaded).map(s => ({ position: s.controller.position, radius: s.controller.capsuleRadius })),
          pos => { sound.playKick(); particles.emitDust(pos); },
        );

        // Update minigames & director timeline & personality theater
        minigames.update(simulationDelta, elapsedTime, allChars(), activeCamera, miniGameCallbacks);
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
          allChars(),
          camera.position,
          nature.benches,
          nature.trampolines,
          pos => balls.getNearestBall(pos),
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

    // Update each character
    const chars = allChars();
    if (simulationDelta > 0) {
      const worldObj = { meshes: worldMeshes };
      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const char = slot.controller;
        if (!char.loaded) continue;
        if (presenting && i !== activeSlotIndex) continue;

        if (!presenting && minigames.active === 'none' && !director.playing && theater.getPersonality(char.id) === 'none') {
          applyInteractMode(slot, i);
        }

        // Smart terrain auto-gait in park
        if (!presenting && smartAutoGait.checked && nature.group.visible && !stationRunning && minigames.active === 'none' && !director.playing && !char.sitting) {
          const suggested = nature.getSuggestedGait(char.position, slot.prevY);
          if (suggested) {
            if (char.locomotionStyle !== suggested) {
              char.setLocomotion(suggested);
              slot.autoGaitApplied = true;
              if (i === activeSlotIndex) { styleSelect.value = char.locomotionStyle; updateStyleDescription(); }
            }
          } else if (slot.autoGaitApplied) {
            char.setLocomotion('walk');
            slot.autoGaitApplied = false;
            if (i === activeSlotIndex) { styleSelect.value = char.locomotionStyle; updateStyleDescription(); }
          }
        }

        // Beat-driven dance when music is playing
        if (!presenting && audioMouth.musicActive && !audioMouth.musicPaused && audioMouth.beatDanceEnabled && char.locomotionStyle === 'dance') {
          // Gently keep active dancer moving in place or rhythmic step
        }

        slot.prevY = char.position.y;
        const cursorForChar = i === activeSlotIndex && xrEnvironment.cursor.valid ? xrEnvironment.cursor.position : null;
        char.update(simulationDelta, activeCamera, cursorForChar, worldObj, presenting ? undefined : previewCamera.observerPosition);

        // Trampoline bounce check
        slot.trampolineCooldown = Math.max(0, slot.trampolineCooldown - simulationDelta);
        if (!presenting && nature.group.visible && slot.trampolineCooldown <= 0 && char.grounded && !char.manipulating && !char.sitting) {
          for (const tramp of nature.trampolines) {
            const d = Math.hypot(char.position.x - tramp.position.x, char.position.z - tramp.position.z);
            if (d < tramp.radius && char.position.y < 0.55) {
              char.launch(tramp.bounceVelocity);
              slot.trampolineCooldown = 0.55;
              sound.playTrampoline();
              particles.emitSparkles(char.position, 7);
              theater.pushBubble(char.id, '起飞咯！✨', 1.6, false);
              break;
            }
          }
        }
      }

      // Lightweight multi-character soft separation to prevent overlapping/clipping
      if (!presenting && slots.length > 1) {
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

    // Visual life (auto-blink, VRM LookAt, SpringBone wind, audio lip-sync, webcam face)
    for (let i = 0; i < slots.length; i += 1) {
      const char = slots[i].controller;
      if (!char.loaded) continue;
      if (presenting && i !== activeSlotIndex) continue;

      let lookTarget: THREE.Vector3 | null = null;
      if (!presenting) {
        if (laser.active) {
          lookTarget = laser.position;
        } else if (theater.currentSpeakerId && theater.currentSpeakerId !== char.id) {
          const speaker = chars.find(c => c.id === theater.currentSpeakerId);
          if (speaker) lookTarget = speaker.getHeadWorldPosition(scratchLookTarget);
        } else {
          // Look gently at nearby friend or camera
          const nearbyFriend = chars.find(c => c.loaded && c.id !== char.id && c.position.distanceToSquared(char.position) < 9);
          lookTarget = nearbyFriend ? nearbyFriend.getHeadWorldPosition(scratchLookTarget) : camera.position;
        }
      }

      const windForce = presenting ? null : wind.computeWindAt(char.position, elapsedTime, scratchWind);
      const isWebcamTarget = !presenting && webcam.active && i === activeSlotIndex;
      char.updateVisualLife(delta, {
        lookTarget,
        windForce,
        autoBlink: !isWebcamTarget,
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
    }

    updateTour(simulationDelta);
    if (!presenting && previewCamera.firstPerson) updateFirstPersonCamera();
    if (!presenting && followCamera.checked && !previewCamera.firstPerson && studio.cinematicMode === 'off' && current.loaded) {
      if (!gizmo.dragging) previewCamera.follow(current.position, orbit.target);
    } else if (!previewCamera.firstPerson) {
      previewCamera.rebaseFollow(current.position);
    }

    if (!presenting) {
      atmosphere.updateShadowFollow(current.loaded ? current.position : camera.position, camera.position);
      updateBubbleOverlay();
    }

    pathRefresh += delta;
    if (pathRefresh > 0.15) {
      pathRefresh = 0;
      pathLine.geometry.dispose();
      pathLine.geometry = new THREE.BufferGeometry().setFromPoints([current.position, ...current.navigator.path].map(p => p.clone().add(new THREE.Vector3(0, 0.045, 0))));
      pathLine.visible = !presenting && current.navigator.path.length > 0 && current.navigationMode === 'pathfinding';
    }

    renderer.render(scene, camera);
    updateRuntimeStats(delta);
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
        if (char.locomotionStyle === 'default' || char.locomotionStyle === 'walk') char.setLocomotion('run');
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
    const activeIds = new Set<string>();
    for (const [charId, msg] of theater.bubbles) {
      const char = slots.find(s => s.controller.id === charId)?.controller;
      if (!char || !char.loaded || !char.root.visible) continue;
      if (previewCamera.firstPerson && char === activeChar()) continue;
      char.getHeadWorldPosition(scratchHead);
      scratchHead.y += 0.34 * char.heightScale;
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

  function setupTabs(): void {
    const tabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.tab-btn'));
    const tabPanes = Array.from(document.querySelectorAll<HTMLElement>('.tab-pane'));
    for (const btn of tabBtns) {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        for (const b of tabBtns) {
          const on = b.dataset.tab === target;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        }
        for (const p of tabPanes) {
          p.classList.toggle('active', p.dataset.pane === target);
        }
      });
    }
  }

  function syncAllUI(): void {
    renderRoster();
    updateModelControls();
    updatePreviewControls();
    updateMaterialStatus();
    updateGizmo();
    syncPropButtons();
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
    container.replaceChildren();
    slots.forEach((slot, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'roster-item' + (idx === activeSlotIndex ? ' active' : '');
      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${idx + 1}. ${slot.controller.displayName}`;
      const meta = document.createElement('small');
      meta.textContent = slot.controller.loaded ? `${slot.controller.heightScale.toFixed(1)}×` : '未载入';
      btn.append(nameSpan, meta);
      btn.addEventListener('click', () => selectCharacterIndex(idx));
      container.append(btn);
    });
    element<HTMLButtonElement>('clone-character').disabled = !activeChar().loaded || (!activeChar().sourceFile && !activeSlot().isDemo);
    element<HTMLButtonElement>('remove-character').disabled = slots.length <= 1;
  }

  function selectCharacterIndex(index: number): void {
    if (index < 0 || index >= slots.length) return;
    finishInteraction();
    if (previewCamera.firstPerson) setFirstPerson(false);
    activeSlotIndex = index;
    displayedExpressions = undefined;
    previewCamera.rebaseFollow(activeChar().position);
    syncAllUI();
    toast(`已切换焦点角色：${activeChar().displayName}`);
  }

  function setupMovementInterface(): void {
    for (const item of BEHAVIORS) behaviorSelect.add(new Option(item.label, item.id));
    for (const item of LOCOMOTION_STYLES) styleSelect.add(new Option(item.label, item.id));
    for (const item of nature.stations) stationSelect.add(new Option(item.label, item.id));
    for (const item of PERSONALITIES) personalitySelect.add(new Option(item.label, item.id));
    updateBehaviorDescription(); updateStyleDescription(); updateStationDescription();

    navSelect.addEventListener('change', () => activeChar().setNavigationMode(navSelect.value as NavigationMode));
    styleSelect.addEventListener('change', () => {
      const s = activeSlot();
      s.autoGaitApplied = false;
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
    element('start-station').addEventListener('click', () => { tour = false; startStation(); });
    element('tour-stations').addEventListener('click', () => {
      tour = !tour;
      if (tour) startStation(); else { stationRunning = false; activeChar().setMode('manual', null); }
    });
    gizmoEnabled.addEventListener('change', () => { gizmoTargetKind = 'character'; updateGizmo(); });
    element<HTMLInputElement>('gizmo-snap').addEventListener('change', event => gizmo.setTranslationSnap((event.target as HTMLInputElement).checked ? 0.25 : null));
    gizmo.addEventListener('dragging-changed', event => {
      clearMovementInput();
      syncOrbitControls();
      if (gizmoTargetKind === 'builder') {
        if (!event.value) {
          builder.selected?.group.updateMatrixWorld(true);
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
      element('pause-simulation').textContent = simulationPaused ? '继续演示' : '暂停演示';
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
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) { event.stopImmediatePropagation(); return; }
      canvasPointer = event.pointerId;
      pointerDownX = event.clientX;
      pointerDownY = event.clientY;
      if (gizmo.enabled && gizmo.axis) orbit.enabled = false;
    }, true);
    canvas.addEventListener('pointerup', event => {
      if (renderer.xr.isPresenting || gizmo.dragging || (gizmo.enabled && gizmo.axis)) return;
      if (Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) < 6) {
        handleSceneClick(event);
      }
    });
    canvas.addEventListener('pointermove', event => {
      if (renderer.xr.isPresenting || (!laser.enabled && !laserHeldKey)) return;
      updateLaserFromPointer(event.clientX, event.clientY);
    });
    canvas.addEventListener('pointercancel', finishInteraction);
    canvas.addEventListener('lostpointercapture', finishInteraction);
    addEventListener('blur', finishInteraction);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finishInteraction(); });
    canvas.addEventListener('dblclick', event => {
      const c = activeChar();
      if (!c.loaded || renderer.xr.isPresenting || gizmo.dragging || (gizmo.enabled && gizmo.axis)) return;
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

    // 1. Check click on characters (select / headpat / poke)
    const charRoots: THREE.Object3D[] = [];
    for (const s of slots) {
      const v = s.controller.getVisualRoot();
      if (v && s.controller.loaded && s.controller.root.visible) charRoots.push(v);
    }
    if (charRoots.length) {
      const hit = clickRaycaster.intersectObjects(charRoots, true)[0];
      if (hit) {
        let obj: THREE.Object3D | null = hit.object;
        let hitCharId: string | null = null;
        while (obj) {
          if (typeof obj.userData.characterId === 'string') { hitCharId = obj.userData.characterId; break; }
          obj = obj.parent;
        }
        const idx = slots.findIndex(s => s.controller.id === hitCharId);
        if (idx >= 0) {
          const targetChar = slots[idx].controller;
          if (idx !== activeSlotIndex) {
            selectCharacterIndex(idx);
            return;
          }
          // Headpat vs Poke
          const headThreshold = targetChar.position.y + targetChar.effectiveHeight * 0.70;
          if (hit.point.y >= headThreshold) {
            targetChar.triggerReaction('headpat', 1.8);
            sound.playHeadpat();
            particles.emitHearts(targetChar.getHeadWorldPosition(scratchHead));
            const lines = ['嘿嘿~ 摸头好舒服！', '耳朵都要被你撸平啦~ ❤️', '再多摸两下嘛！', '好暖和~ ✨'];
            theater.pushBubble(targetChar.id, lines[Math.floor(Math.random() * lines.length)], 2.2, false);
          } else {
            targetChar.triggerReaction('poke', 1.5);
            sound.playPoke();
            const lines = ['哇呀！别突然戳我啦！', '痒痒的！不许戳！', '干嘛戳我，找我玩吗？'];
            theater.pushBubble(targetChar.id, lines[Math.floor(Math.random() * lines.length)], 2.0, false);
          }
          return;
        }
      }
    }

    // 2. Check click on sandbox builder props
    if (builder.items.length) {
      const bHit = clickRaycaster.intersectObjects(builder.root.children, true)[0];
      if (bHit) {
        const sid = bHit.object.userData.sandboxId as string | undefined;
        if (sid) {
          builder.selectedId = sid;
          toast(`已选中摆件 ${sid}，可旋转/拖动/删除`);
          return;
        }
      }
    }

    // 3. Check click on benches to sit
    if (nature.group.visible && activeChar().loaded) {
      const hit = clickRaycaster.intersectObjects(nature.colliders, false)[0];
      const benchId = hit?.object.userData.benchId as string | undefined;
      if (benchId) {
        const b = nature.benches.find(item => item.id === benchId);
        if (b) {
          activeChar().sitAt(b.position, b.yaw);
          theater.pushBubble(activeChar().id, '歇会儿吹吹风~ 😌', 2.2, false);
          toast(`已坐到 ${b.label}（推动摇杆或方向键即可起身）`);
        }
      }
    }
  }

  function setupNonARSandboxInterface(): void {
    // Roster actions
    addVRMButton.addEventListener('click', () => addVrmInput.click());
    addVrmInput.addEventListener('change', async () => {
      const file = addVrmInput.files?.[0];
      if (!file) return;
      loadingElement.hidden = false;
      loadingElement.querySelector('b')!.textContent = '正在导入新角色…';
      try {
        const slot = createSlot(file.name.replace(/\.(vrm|glb)$/i, ''));
        await slot.controller.loadFile(file);
        const angle = (slots.length - 1) * 1.1;
        const spawn = new THREE.Vector3(Math.cos(angle) * 1.6, 0, Math.sin(angle) * 1.6);
        slot.controller.place(spawn);
        activeSlotIndex = slots.length - 1;
        syncAllUI();
        toast(`已新增角色：${slot.controller.displayName}（当前共 ${slots.length} 位）`);
      } catch (err) {
        // Remove failed empty slot
        const failed = slots.pop();
        failed?.controller.dispose();
        toast(err instanceof Error ? err.message : '导入新角色失败', true);
      } finally {
        loadingElement.hidden = true;
        addVrmInput.value = '';
      }
    });

    element('clone-character').addEventListener('click', async () => {
      const src = activeSlot();
      if (!src.controller.loaded) return;
      loadingElement.hidden = false;
      loadingElement.querySelector('b')!.textContent = '正在克隆角色…';
      try {
        const clone = createSlot(`${src.controller.displayName} #${slots.length + 1}`);
        if (src.controller.sourceFile) {
          await clone.controller.loadFile(src.controller.sourceFile);
          clone.controller.displayName = `${src.controller.displayName} #${slots.length}`;
        } else if (src.isDemo && devRigFactory) {
          clone.controller.useDemoCharacter(devRigFactory);
          clone.isDemo = true;
          clone.controller.displayName = `关节测试 ${slots.length}`;
        } else {
          throw new Error('当前角色无法克隆');
        }
        const offset = new THREE.Vector3((Math.random() - 0.5) * 2.2, 0, (Math.random() - 0.5) * 2.2);
        clone.controller.place(src.controller.position.clone().add(offset));
        activeSlotIndex = slots.length - 1;
        syncAllUI();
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
      const [removed] = slots.splice(activeSlotIndex, 1);
      attachments.clearCharacter(removed.controller.id);
      theater.removeCharacter(removed.controller.id);
      removed.controller.dispose();
      activeSlotIndex = Math.max(0, activeSlotIndex - 1);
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
      if (pid !== 'none') {
        s.interactMode = 'normal';
        interactSelect.value = 'normal';
      }
      theater.setPersonality(s.controller, pid);
      const spec = PERSONALITIES.find(p => p.id === pid);
      if (spec) toast(`${s.controller.displayName}：${spec.label}`);
    });

    interactSelect.addEventListener('change', () => {
      const s = activeSlot();
      s.interactMode = interactSelect.value as InteractMode;
      if (s.interactMode !== 'normal') {
        theater.setPersonality(s.controller, 'none');
        personalitySelect.value = 'none';
      }
    });

    element('sit-nearest-bench').addEventListener('click', () => {
      const c = activeChar();
      if (!c.loaded) return;
      if (c.sitting) { c.standUp(); toast('已起身'); return; }
      if (!nature.benches.length) return;
      let best = nature.benches[0];
      let bestD = c.position.distanceToSquared(best.position);
      for (const b of nature.benches) {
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

    // TAB 2: Simple Geometric Props & Pose Editor
    const propGrid = element('prop-grid');
    for (const prop of SIMPLE_PROPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.propId = prop.id;
      btn.title = prop.description;
      btn.textContent = prop.label;
      btn.addEventListener('click', () => {
        const c = activeChar();
        if (!c.loaded) { toast('请先载入角色', true); return; }
        const on = attachments.toggleProp(c, prop.id);
        syncPropButtons();
        sound.playBuildPlace();
        toast(on ? `已佩戴 ${prop.label}` : `已卸下 ${prop.label}`);
      });
      propGrid.append(btn);
    }

    const customPropBone = element<HTMLSelectElement>('custom-prop-bone');
    for (const slot of CUSTOM_BONE_SLOTS) customPropBone.add(new Option(slot.label, slot.bone));
    const customPropInput = element<HTMLInputElement>('custom-prop-input');
    element('load-custom-prop').addEventListener('click', () => customPropInput.click());
    customPropInput.addEventListener('change', async () => {
      const file = customPropInput.files?.[0];
      if (!file || !activeChar().loaded) return;
      try {
        await attachments.attachCustomGLB(activeChar(), file, customPropBone.value as VRMHumanBoneName);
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
      activeSlot().pose.applyPreset(posePresetSelect.value as PosePresetId);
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

    // TAB 3: Atmosphere, Custom Map, Wind, Toys, Sandbox Builder, Audio
    const atmosSelect = element<HTMLSelectElement>('atmosphere-preset');
    atmosSelect.addEventListener('change', () => {
      const preset = atmosSelect.value as AtmospherePreset;
      atmosphere.applyPreset(preset, renderer.xr.isPresenting);
      nature.group.visible = !renderer.xr.isPresenting && !atmosphere.isStudio && !atmosphere.hasCustomMap;
      sound.setAmbience(sound.ambienceEnabled, atmosphere.isNight);
      markCollidersDirty();
    });

    const customMapInput = element<HTMLInputElement>('custom-map-input');
    element('load-custom-map').addEventListener('click', () => customMapInput.click());
    customMapInput.addEventListener('change', async () => {
      const file = customMapInput.files?.[0];
      if (!file) return;
      loadingElement.hidden = false;
      loadingElement.querySelector('b')!.textContent = '正在载入自定义地图…';
      try {
        const count = await atmosphere.loadCustomMap(file);
        nature.group.visible = false;
        markCollidersDirty();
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
      nature.group.visible = !atmosphere.isStudio;
      markCollidersDirty();
      element<HTMLButtonElement>('clear-custom-map').disabled = true;
      element('custom-map-status').textContent = '当前：精细化运动实验公园';
      toast('已恢复运动实验公园');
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
      toast(on ? '已在广场放置定向小电风扇！' : '已收起小电风扇');
    });

    const laserToggleBtn = element<HTMLButtonElement>('laser-toggle');
    laserToggleBtn.addEventListener('click', () => {
      laser.enabled = !laser.enabled;
      laserToggleBtn.classList.toggle('active-toggle', laser.enabled);
      if (!laser.enabled) laser.updateHit(null, elapsedTime);
      toast(laser.enabled ? '逗猫激光笔已开启：移动鼠标照射地面！' : '激光笔已关闭');
    });
    element('reset-balls').addEventListener('click', () => {
      balls.resetBalls();
      toast('沙滩球已重置回广场');
    });

    const builderKindSelect = element<HTMLSelectElement>('builder-kind');
    for (const p of BUILDER_PIECES) builderKindSelect.add(new Option(p.label, p.kind));
    element('builder-spawn').addEventListener('click', () => {
      const pos = xrEnvironment.cursor.valid
        ? xrEnvironment.cursor.position.clone()
        : activeChar().position.clone().add(new THREE.Vector3(Math.sin(activeChar().root.rotation.y) * 2.2, 0, Math.cos(activeChar().root.rotation.y) * 2.2));
      const item = builder.spawn(builderKindSelect.value as BuilderPieceKind, pos, activeChar().root.rotation.y);
      markCollidersDirty();
      sound.playBuildPlace();
      toast(`已放置摆件 ${item.id}（寻路自动绕障已更新）`);
    });
    element('builder-rotate').addEventListener('click', () => {
      if (!builder.selected) { toast('请先放置或点击选中一个摆件', true); return; }
      builder.rotateSelected(Math.PI / 4);
      markCollidersDirty();
      sound.playBuildPlace();
    });
    element('builder-gizmo').addEventListener('click', () => {
      if (!builder.selected) { toast('请先放置或点击选中一个摆件', true); return; }
      gizmoTargetKind = 'builder';
      gizmoEnabled.checked = true;
      updateGizmo();
      toast(`正在用 Gizmo 拖动摆件 ${builder.selected.id}`);
    });
    element('builder-delete').addEventListener('click', () => {
      if (builder.deleteSelected()) {
        gizmoTargetKind = 'character';
        updateGizmo();
        markCollidersDirty();
        toast('已删除选中的摆件');
      }
    });
    element('builder-clear').addEventListener('click', () => {
      builder.clearAll();
      gizmoTargetKind = 'character';
      updateGizmo();
      markCollidersDirty();
      toast('已清空全部自建摆件');
    });

    const audioToggleBtn = element<HTMLButtonElement>('audio-toggle');
    audioToggleBtn.addEventListener('click', () => {
      sound.setEnabled(!sound.enabled);
      audioToggleBtn.textContent = sound.enabled ? '音效开' : '音效关';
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

    // TAB 4: Human-like Dialogue Theater, Director Timeline, Mini-Games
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
      theater.startDialogue({ title: '即兴发言', lines: [{ speakerSlot: 0, text, mood: 'happy' }] }, [activeChar()], () => sound.playSpeechBlip(1.05));
      customLineInput.value = '';
    };
    element('custom-line-say').addEventListener('click', speakCustomLine);
    customLineInput.addEventListener('keydown', e => { if (e.key === 'Enter') speakCustomLine(); });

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
      if (!ok) toast('请先记录至少一个路点', true);
      else toast('多角色导演剧本开始播放！');
    });
    element('cue-stop').addEventListener('click', () => { director.stop(); toast('已停止导演剧本'); });

    // Mini-games
    element('game-red-light').addEventListener('click', () => {
      if (!minigames.startRedLight(allChars(), camera, miniGameCallbacks)) toast('请先载入角色', true);
    });
    element('game-wacky-race').addEventListener('click', () => {
      if (minigames.startWackyRace(allChars(), miniGameCallbacks)) {
        camera.position.set(-21, 5.5, 5);
        camera.lookAt(-13, 0.8, 0);
        camera.rotation.reorder('YXZ'); yaw = camera.rotation.y; pitch = camera.rotation.x;
      } else toast('请先载入角色', true);
    });
    element('game-star-hunt').addEventListener('click', () => {
      if (!minigames.startStarHunt(allChars(), miniGameCallbacks)) toast('请先载入角色', true);
    });
    element('game-stop').addEventListener('click', () => {
      minigames.stop(allChars());
      element('minigame-status').textContent = '未开启小游戏';
    });

    // TAB 5: Studio, Filters, Cinematic, Audio/Mic Lip-Sync, Webcam
    const togglePhotoMode = (force?: boolean) => {
      const next = force ?? !studio.photoMode;
      studio.setPhotoMode(next);
      element('photo-exit-bar').hidden = !next;
    };
    element('photo-toggle').addEventListener('click', () => togglePhotoMode());
    element('enter-photo-mode').addEventListener('click', () => togglePhotoMode(true));
    element('quick-exit-photo').addEventListener('click', () => togglePhotoMode(false));

    const snapPng = (transparent: boolean) => {
      const hidden: THREE.Object3D[] = [nature.group, atmosphere.studioGroup, atmosphere.customMapGroup, builder.root, balls.root, wind.fanGroup, pathLine, gizmo.getHelper()];
      if (atmosphere.skyDome) hidden.push(atmosphere.skyDome);
      studio.capturePNG(renderer, scene, camera, transparent, hidden);
      toast(transparent ? '已保存透明背景 PNG 立绘！' : '已保存高清 PNG 照片！');
    };
    element('export-png').addEventListener('click', () => snapPng(false));
    element('quick-snap-png').addEventListener('click', () => snapPng(false));
    element('export-transparent-png').addEventListener('click', () => snapPng(true));
    element('quick-snap-cutout').addEventListener('click', () => snapPng(true));

    const recordBtn = element<HTMLButtonElement>('record-webm');
    recordBtn.addEventListener('click', () => {
      try {
        const started = studio.toggleRecording(canvas, saved => {
          recordBtn.textContent = '录制 WebM 短视频';
          recordBtn.classList.remove('active-toggle');
          if (saved) toast('WebM 视频已导出保存！');
        });
        if (started) {
          recordBtn.textContent = '■ 停止录制并导出';
          recordBtn.classList.add('active-toggle');
          toast('开始录制 WebM 短视频…');
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : '录屏启动失败', true);
      }
    });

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
      atmosphere.setVisualFilter(filterSelect.value as VisualFilter, canvas, renderer);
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
      const id = btn.dataset.propId as typeof SIMPLE_PROPS[number]['id'];
      btn.classList.toggle('active', attachments.isEquipped(charId, id));
    }
    const custom = attachments.getCustomInfo(charId);
    element('custom-prop-status').textContent = custom ? `已挂载：${custom.name}` : '未挂载自定义挂件';
  }

  function syncPoseControls(): void {
    const p = activeSlot().pose;
    const posePresetSelect = element<HTMLSelectElement>('pose-preset');
    const poseJointSelect = element<HTMLSelectElement>('pose-joint');
    const poseUpperOnly = element<HTMLInputElement>('pose-upper-only');
    posePresetSelect.value = p.state.preset;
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
    if (gizmoTargetKind === 'builder' && builder.selected && gizmoEnabled.checked && !renderer.xr.isPresenting && !previewCamera.firstPerson) {
      gizmo.enabled = true;
      gizmo.attach(builder.selected.group);
      return;
    }
    gizmoTargetKind = 'character';
    gizmo.enabled = gizmoEnabled.checked && !renderer.xr.isPresenting && !previewCamera.firstPerson && activeChar().loaded;
    if (gizmo.enabled) gizmo.attach(activeChar().root); else gizmo.detach();
  }

  function clearMovementInput(): void {
    resetJoystick();
    pressedKeys.clear();
    activeChar().joystick.set(0, 0);
    joystickKnob.style.transform = 'translate(0, 0)';
  }

  function finishInteraction(): void {
    const pointer = canvasPointer; canvasPointer = null; lookPointer = null;
    endGizmoDrag(gizmo);
    for (const c of allChars()) if (c.manipulating) c.endManipulation();
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    clearMovementInput();
  }

  function playerDependentBehavior(): boolean {
    return ['follow-player', 'follow-cursor', 'escort', 'flee', 'approach-retreat', 'guard'].includes(activeChar().mode);
  }

  function syncOrbitControls(): void {
    orbit.enabled = followCamera.checked && !previewCamera.firstPerson && !renderer.xr.isPresenting && !gizmo.dragging && studio.cinematicMode === 'off';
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
    camera.position.copy(target).add(new THREE.Vector3(3.2 * c.heightScale, 1.25 * c.heightScale, 3.2 * c.heightScale));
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

    for (const { name, preset } of preview.keys) {
      const row = document.createElement('label');
      row.className = 'expression-key';
      const heading = document.createElement('span');
      heading.className = 'expression-key-heading';
      const title = document.createElement('span');
      title.textContent = name;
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

  function setExpressionPanelOpen(open: boolean): void {
    expressionPanel.hidden = !open;
    expressionToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      debugPanel.hidden = true;
      debugToggle.setAttribute('aria-expanded', 'false');
    }
  }

  function updateMaterialStatus(): void {
    const c = activeChar();
    element('material-status').textContent = c.hasVRM
      ? (c.shadeCompatibility ? '兼容修复已开启' : '使用原始材质') + ' · ' + c.repairedMaterialCount + ' 个缺失阴影贴图材质'
      : c.loaded ? '开发测试角色材质' : '尚未载入角色';
  }

  function updateStyleDescription(): void {
    element('locomotion-description').textContent = LOCOMOTION_STYLES.find(item => item.id === styleSelect.value)?.description ?? '';
  }
  function updateBehaviorDescription(): void {
    element('behavior-description').textContent = BEHAVIORS.find(item => item.id === behaviorSelect.value)?.description ?? '';
  }
  function updateStationDescription(): void {
    element('station-description').textContent = nature.stations.find(item => item.id === stationSelect.value)?.description ?? '';
  }

  function startStation(): void {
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
        toast('该浏览器没有可启动的 WebXR AR 会话，将继续使用非 AR 公园场景', true);
        return;
      }
      await startAR();
    });

    loadVRMButton.addEventListener('click', () => vrmInput.click());
    vrmInput.addEventListener('change', async () => {
      const file = vrmInput.files?.[0];
      if (!file) return;
      loadingElement.hidden = false;
      loadingElement.querySelector('b')!.textContent = '正在载入模型…';
      try {
        finishInteraction();
        const s = activeSlot();
        attachments.clearCharacter(s.controller.id);
        await s.controller.loadFile(file);
        s.isDemo = false;
        tour = false; stationRunning = false;
        placeButton.disabled = false;
        jumpButton.disabled = false;
        const spawn = xrEnvironment.cursor.valid ? await xrEnvironment.lockAnchorAtCursor() : new THREE.Vector3(0, 0, 0);
        s.controller.place(spawn ?? new THREE.Vector3(0, 0, 0));
        statusCopy.textContent = `已载入角色 ${file.name}`;
        displayedExpressions = undefined;
        syncAllUI();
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

    expressionToggle.addEventListener('click', () => setExpressionPanelOpen(expressionPanel.hidden));
    expressionSpeech.addEventListener('change', () => {
      const preview = activeChar().expressions;
      if (preview) preview.speaking = expressionSpeech.checked;
    });
    expressionReset.addEventListener('click', () => {
      activeChar().expressions?.reset();
      updateExpressionPanel(true);
    });
    debugToggle.addEventListener('click', () => {
      debugPanel.hidden = !debugPanel.hidden;
      debugToggle.setAttribute('aria-expanded', String(!debugPanel.hidden));
      if (!debugPanel.hidden) setExpressionPanelOpen(false);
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
      atmosphere.setVisualFilter(atmosphere.filter, canvas, renderer);
      renderer.setSize(innerWidth, innerHeight);
    });
  }

  function updatePreviewControls(): void {
    const c = activeChar();
    loadVRMAButton.disabled = !c.hasVRM;
    pauseVRMAButton.disabled = !c.previewing;
    stopVRMAButton.disabled = !c.previewing;
    pauseVRMAButton.textContent = c.previewPaused ? '继续' : '暂停';
    vrmaStatus.textContent = c.previewing
      ? `${c.previewPaused ? '已暂停' : '循环播放'}：${c.previewFileName}`
      : c.hasVRM ? '选择 .vrma 应用于当前角色' : '请先载入 VRM 角色';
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
      studio.setPhotoMode(false);
      element('photo-exit-bar').hidden = true;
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
      document.body.classList.add('in-ar');
      nature.group.visible = false;
      builder.root.visible = false;
      balls.root.visible = false;
      wind.fanGroup.visible = false;
      particles.root.visible = false;
      laser.updateHit(null, elapsedTime);
      atmosphere.setARVisibility(true);
      slots.forEach((s, i) => { if (i !== activeSlotIndex) s.controller.root.visible = false; });
      scene.background = null;
      scene.fog = null;
      runtimeLabel.textContent = 'Android WebXR AR';
      startARButton.textContent = '退出 AR';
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
    nature.group.visible = !atmosphere.isStudio && !atmosphere.hasCustomMap;
    builder.root.visible = true;
    balls.root.visible = true;
    wind.fanGroup.visible = wind.fanEnabled;
    particles.root.visible = true;
    slots.forEach(s => { if (s.controller.loaded) s.controller.root.visible = true; });
    activeChar().place(new THREE.Vector3(0, 0, 0));
    queueMicrotask(() => { updateGizmo(); syncOrbitControls(); });
    runtimeLabel.textContent = '桌面调试场景';
    startARButton.textContent = '启动 AR';
    arBadge.textContent = isARSupported ? 'WebXR AR 可用' : '使用调试场景';
    depthBadge.textContent = '调试碰撞场景';
    depthBadge.className = 'badge muted';
  }

  function setupJoystick(): void {
    let pointerId: number | null = null;
    resetJoystick = () => {
      const pointer = pointerId;
      pointerId = null;
      if (pointer !== null && joystickElement.hasPointerCapture(pointer)) joystickElement.releasePointerCapture(pointer);
      activeChar().joystick.set(0, 0);
      joystickKnob.style.transform = 'translate(0, 0)';
    };
    const maxDistance = 38;
    const update = (event: PointerEvent) => {
      const box = joystickElement.getBoundingClientRect();
      let dx = event.clientX - (box.left + box.width / 2);
      let dy = event.clientY - (box.top + box.height / 2);
      const length = Math.hypot(dx, dy);
      if (length > maxDistance) {
        dx = dx / length * maxDistance;
        dy = dy / length * maxDistance;
      }
      activeChar().joystick.set(dx / maxDistance, dy / maxDistance);
      joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    joystickElement.addEventListener('pointerdown', event => {
      if (pointerId !== null || gizmo.dragging || !activeChar().loaded) return;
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
      if (event.code === 'Escape' && gizmo.dragging) { gizmo.reset(); finishInteraction(); event.preventDefault(); return; }
      if (event.code === 'Escape' && studio.photoMode) {
        studio.setPhotoMode(false);
        element('photo-exit-bar').hidden = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'Escape' && !expressionPanel.hidden) {
        setExpressionPanelOpen(false);
        expressionToggle.focus();
        event.preventDefault();
        return;
      }
      if (gizmo.dragging) { if (event.code.startsWith('Arrow')) event.preventDefault(); return; }
      if ((event.target as HTMLElement)?.matches('input, select, button, textarea')) return;

      if (event.code === 'KeyH' && !renderer.xr.isPresenting) {
        const next = !studio.photoMode;
        studio.setPhotoMode(next);
        element('photo-exit-bar').hidden = !next;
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
      if (!event.isPrimary || event.button !== 0) return;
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

  function updateRuntimeStats(delta: number): void {
    const c = activeChar();
    element('character-position').textContent = c.loaded
      ? `${c.displayName} · X ${c.position.x.toFixed(2)} · Y ${c.position.y.toFixed(2)} · Z ${c.position.z.toFixed(2)} m${gizmo.dragging ? ' · 拖动中' : ''}`
      : '尚未载入角色';
    planeCount.textContent = String(xrEnvironment.planeCount);
    depthCount.textContent = String(xrEnvironment.depthTriangleCount);
    motionState.textContent = c.motionState === 'walk' ? (LOCOMOTION_STYLES.find(s => s.id === c.locomotionStyle)?.label ?? 'walk') : c.motionState;
    behaviorSelect.value = c.mode;
    element('task-status').textContent = c.activity + ' · ' + (config.character.moveSpeedMetersPerSecond === 0 ? '速度为 0，运动暂停' : c.navigator.status);
    element('tour-stations').textContent = tour ? '停止巡展' : '全部巡展';
    if (renderer.xr.isPresenting) {
      depthBadge.textContent = xrEnvironment.depthAvailable ? '实时深度启用' : '平面碰撞模式';
      depthBadge.className = xrEnvironment.depthAvailable ? 'badge' : 'badge warn';
    } else {
      depthBadge.textContent = `角色 ${slots.filter(s => s.controller.loaded).length} · 摆件 ${builder.items.length}`;
      depthBadge.className = 'badge muted';
    }
    fpsAccumulator += delta;
    frameCounter += 1;
    if (fpsAccumulator >= 0.5) {
      fpsLabel.textContent = `${Math.round(frameCounter / fpsAccumulator)} FPS`;
      fpsAccumulator = 0;
      frameCounter = 0;
    }
  }
}

bootstrap().catch(error => {
  console.error(error);
  toast(error instanceof Error ? error.message : 'Demo 初始化失败', true);
});
