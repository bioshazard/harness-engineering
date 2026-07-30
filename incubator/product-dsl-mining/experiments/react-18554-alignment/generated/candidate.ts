import type {
  EffectCandidate,
  EffectNode,
} from "../../react-18554/src/types.ts";

/*
 * Generated from human-session.json by alignment-clamp-compiler-v1.
 * Do not edit: regenerate with bun generate.ts.
 */
export const generatedCandidate: EffectCandidate = {
  id: "generated-from-three-product-decisions",
  run(batch, observe) {
    const effects: EffectNode[] = [];
    let effect = batch.firstEffect;
    while (effect !== null) {
      effects.push(effect);
      effect = effect.nextEffect;
    }

    for (const effect of effects) {
      if (effect.hasRelease) {
        observe({ phase: "release", effectId: effect.id });
      }
    }
    for (const effect of effects) {
      if (effect.hasAcquire) {
        observe({ phase: "acquire", effectId: effect.id });
      }
    }

    for (const effect of effects) {
      effect.nextEffect = null;
    }
  },
};
