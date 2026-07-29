import type {
  EffectCandidate,
  EffectNode,
} from "./types.ts";

export const reverseWithinPhaseCandidate: EffectCandidate = {
  id: "acceptable-reverse-within-phase",
  run(batch, observe) {
    const effects: EffectNode[] = [];
    for (let effect = batch.firstEffect; effect; effect = effect.nextEffect) {
      effects.push(effect);
    }
    for (const effect of [...effects].reverse()) {
      if (effect.hasRelease) {
        observe({ phase: "release", effectId: effect.id });
      }
    }
    for (const effect of [...effects].reverse()) {
      if (effect.hasAcquire) {
        observe({ phase: "acquire", effectId: effect.id });
      }
    }
    for (const effect of effects) {
      effect.nextEffect = null;
    }
  },
};
