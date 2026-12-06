import type { VRMExpression, VRMExpressionManager } from '@pixiv/three-vrm';

const SYLLABLE_SECONDS = 0.19;
const CUSTOM_MOUTH = /^(?:(?:vrc[._ -]*)?(?:viseme|v|mouth)[._ -]*)?(?:aa|ih|ou|ee|oh|[aiueoあいうえお])$|^(?:mouth[._ -]*open|jaw[._ -]*open|张嘴|張嘴)$/iu;

export class ExpressionPreview {
  readonly keys: readonly { name: string; preset: boolean }[];
  private readonly mouthKeys: string[];
  private readonly weights = new Map<string, number>();
  private readonly externalWeights = new Map<string, number>();
  private speechTime = 0;
  private hadPreview = false;
  speaking = false;
  externalMouthWeight = 0;
  externalMouthIndex = 0;

  constructor(private readonly manager: VRMExpressionManager) {
    const presets = manager.presetExpressionMap;
    this.keys = manager.expressions.map(({ expressionName: name }) => ({ name, preset: Object.hasOwn(presets, name) }));
    const mouthKeys = this.keys.map(key => key.name);
    this.mouthKeys = manager.mouthExpressionNames.filter(name => mouthKeys.includes(name));
    if (!this.mouthKeys.length) this.mouthKeys = mouthKeys.filter(name => CUSTOM_MOUTH.test(name));
  }

  get canSpeak(): boolean { return this.mouthKeys.length > 0; }

  findExpression(candidates: readonly string[]): string | null {
    for (const candidate of candidates) {
      const lower = candidate.toLowerCase();
      const hit = this.keys.find(k => k.name.toLowerCase() === lower);
      if (hit) return hit.name;
    }
    return null;
  }

  setWeight(name: string, weight: number): void {
    if (weight > 0) this.weights.set(name, weight);
    else this.weights.delete(name);
  }

  setExternalWeight(name: string, weight: number): void {
    if (weight > 0.001) this.externalWeights.set(name, Math.min(1, weight));
    else this.externalWeights.delete(name);
  }

  clearExternalWeights(): void {
    this.externalWeights.clear();
    this.externalMouthWeight = 0;
  }

  reset(): void {
    this.weights.clear();
    this.speaking = false;
    this.speechTime = 0;
  }

  update(delta: number): void {
    const speaking = this.speaking && this.canSpeak;
    const extMouth = this.externalMouthWeight > 0.01 && this.canSpeak;
    this.speechTime = speaking ? (this.speechTime + delta) % (SYLLABLE_SECONDS * this.mouthKeys.length) : 0;
    if (!speaking && !extMouth && !this.weights.size && !this.externalWeights.size) {
      if (this.hadPreview) this.manager.update();
      this.hadPreview = false;
      return;
    }

    const syllable = this.speechTime / SYLLABLE_SECONDS;
    const mouth = speaking
      ? this.mouthKeys[Math.floor(syllable)]
      : extMouth
        ? this.mouthKeys[Math.abs(this.externalMouthIndex) % this.mouthKeys.length]
        : undefined;
    const speechWeight = speaking
      ? 0.8 * Math.sin(Math.PI * (syllable % 1))
      : extMouth
        ? Math.min(1, this.externalMouthWeight)
        : 0;
    const baseWeights = new Map<VRMExpression, number>();
    const combined = new Map<string, number>();
    for (const [name, weight] of this.weights) combined.set(name, weight);
    for (const [name, weight] of this.externalWeights) {
      combined.set(name, Math.min(1, Math.max(combined.get(name) ?? 0, weight)));
    }
    const apply = (name: string, weight: number) => {
      const expression = this.manager.getExpression(name);
      if (!expression) return;
      if (!baseWeights.has(expression)) baseWeights.set(expression, expression.weight);
      this.manager.setValue(name, Math.min(1, baseWeights.get(expression)! + weight));
    };
    for (const [name, weight] of combined) {
      if (name !== mouth) apply(name, weight);
    }
    if (mouth) apply(mouth, (combined.get(mouth) ?? 0) + speechWeight);

    // Keep the active test vowel visible while previewing expressions that override VRM mouth weights.
    const mouthExpressionNames = this.manager.mouthExpressionNames;
    if (mouth) this.manager.mouthExpressionNames = mouthExpressionNames.filter(name => name !== mouth);
    try {
      this.manager.update();
    } finally {
      this.manager.mouthExpressionNames = mouthExpressionNames;
      // Leave the animated weights available for the mixer and look-at on the next frame.
      for (const [expression, base] of baseWeights) expression.weight = base;
    }
    this.hadPreview = true;
  }
}
