import { validateArtifactSpec } from "../lib/artifact";
import { forgeWithPi } from "../lib/forge-worker";
import { listArtifacts, saveArtifact } from "../lib/store";

const prompts = [
  "Make a luminous bridge that deploys immediately across the whole gap.",
  "Make a contact-triggered launcher that throws the cube safely across the gap.",
  "Make a moving ferry platform triggered by approach; use translate, not surface or impulse.",
];

const artifacts = process.argv.includes("--existing") ? await listArtifacts(3) : [];
if (artifacts.length === 0) {
  for (const prompt of prompts) {
    const proposal = await forgeWithPi(prompt);
    const spec = validateArtifactSpec(proposal.spec);
    artifacts.push(
      await saveArtifact({ prompt, model: proposal.model, spec }),
    );
  }
}
if (artifacts.length !== 3) {
  throw new Error(`demo check needs three objects; found ${artifacts.length}`);
}

const signatures = artifacts.map((artifact) =>
  [
    ...new Set(
      artifact.spec.graph.nodes
        .map((node) => node.kind)
        .filter(
          (kind) =>
            kind === "surface" ||
            kind === "impulse" ||
            kind === "translate",
        ),
    ),
  ]
    .sort()
    .join("+"),
);
if (new Set(signatures).size !== artifacts.length) {
  throw new Error(`objects were not different: ${signatures.join(", ")}`);
}
if (!signatures.some((signature) => signature.includes("translate"))) {
  throw new Error("Pi made no moving object");
}

process.stdout.write(
  `${JSON.stringify(
    artifacts.map((artifact, index) => ({
      id: artifact.id,
      name: artifact.spec.name,
      mechanic: signatures[index],
      playtest: `${artifact.receipt.playtest.passedRuns}/${artifact.receipt.playtest.runs.length}`,
    })),
    null,
    2,
  )}\n`,
);
