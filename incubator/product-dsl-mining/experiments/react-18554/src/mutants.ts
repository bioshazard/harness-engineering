import type {
  EffectCandidate,
  EffectNode,
} from "./types.ts";

export const retainedChainMutant: EffectCandidate = {
  id: "mutant-retained-chain",
  run(batch, observe) {
    const effects: EffectNode[] = [];
    let effect = batch.firstEffect;
    while (effect !== null) {
      effects.push(effect);
      effect = effect.nextEffect;
    }
    for (const current of effects) {
      if (current.hasRelease) {
        observe({ phase: "release", effectId: current.id });
      }
    }
    for (const current of effects) {
      if (current.hasAcquire) {
        observe({ phase: "acquire", effectId: current.id });
      }
    }
  },
};

export const interleavedPhaseMutant: EffectCandidate = {
  id: "mutant-interleaved-phases",
  run(batch, observe) {
    let effect = batch.firstEffect;
    while (effect !== null) {
      const next = effect.nextEffect;
      if (effect.hasRelease) {
        observe({ phase: "release", effectId: effect.id });
      }
      if (effect.hasAcquire) {
        observe({ phase: "acquire", effectId: effect.id });
      }
      effect.nextEffect = null;
      effect = next;
    }
  },
};

export const droppedSiblingMutant: EffectCandidate = {
  id: "mutant-dropped-sibling",
  run(batch, observe) {
    const effects: EffectNode[] = [];
    let effect = batch.firstEffect;
    while (effect !== null) {
      effects.push(effect);
      effect = effect.nextEffect;
    }
    const first = effects[0];
    if (first?.hasRelease) {
      observe({ phase: "release", effectId: first.id });
    }
    if (first?.hasAcquire) {
      observe({ phase: "acquire", effectId: first.id });
    }
    for (const current of effects) {
      current.nextEffect = null;
    }
  },
};
