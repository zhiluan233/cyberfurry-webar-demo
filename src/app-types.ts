import type * as THREE from 'three';

export type MotionState = 'idle' | 'walk' | 'jump';
export type MovementMode = import('./behaviors').BehaviorMode;

export interface AnimationClipConfig {
  url: string;
  loop: boolean;
  fadeSeconds: number;
  label?: string;
  description?: string;
  speedScale?: number;
  playbackRate?: number;
  moveSpeedMultiplier?: number;
  rootmotion?: boolean;
  rootMotion?: boolean;
  locomotion?: boolean;
}

export interface DemoConfig {
  character: {
    visualHeightMeters: number;
    spawnLiftMeters: number;
    moveSpeedMetersPerSecond: number;
    turnSpeed: number;
    gravityMetersPerSecondSquared: number;
    jumpVelocityMetersPerSecond: number;
    followDistanceMeters: number;
    arrivalDistanceMeters: number;
    maxStepHeightMeters: number;
    capsule: {
      radiusMeters: number;
      heightMeters: number;
    };
  };
  animations: Record<string, AnimationClipConfig>;
  environment: {
    occlusion: boolean;
    planeDetection: boolean;
    depthMesh: {
      enabled: boolean;
      sampleColumns: number;
      sampleRows: number;
      updateIntervalMilliseconds: number;
      maximumDepthMeters: number;
      maximumEdgeDeltaMeters: number;
      retainWorldMesh: boolean;
      snapshotTranslationMeters: number;
      snapshotRotationDegrees: number;
      retentionDistanceMeters: number;
      maximumRetainedAreaSquareMeters: number;
      maximumSnapshots: number;
      overlapRemovalEnabled: boolean;
      overlapDistanceMeters: number;
      overlapNormalAngleDegrees: number;
      overlapSpatialCellMeters: number;
    };
  };
}

export interface CursorHit {
  valid: boolean;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  xrHitResult?: XRHitTestResult;
}

export interface CollisionWorld {
  meshes: THREE.Mesh[];
  nearby?(position: THREE.Vector3, horizontalReach: number): THREE.Mesh[];
}
