import type {
  EffectCandidate,
  EffectNode,
} from "./types.ts";

/*
 * Generated from contract.json and the React base tree. The historical target
 * diff was excluded. The contract constrains outcomes; this private algorithm
 * is one candidate realization.
 */
export const llmCandidate: EffectCandidate = {
  id: "llm-two-pass-detach-v1",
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

    for (const current of effects) {
      current.nextEffect = null;
    }
  },
};
