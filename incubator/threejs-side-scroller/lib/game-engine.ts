import {
  validateArtifactSpec,
  type AdmissionTrial,
  type AdmissionVerdict,
  type ArtifactSpec,
  type MechanicNode,
} from "./artifact";

export const WORLD_END = 46;
export const PLAYER_SIZE = 1.15;
export const FLOOR_Y = -2.7;
export const GAP_START = 8;
export const GAP_END = 14;

const GRAVITY = 25;
const RESET_Y = -9;
const TRIAL_SECONDS = 4;
const TRIAL_STEP = 1 / 120;

export type MechanicPlatform = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  deltaX: number;
  deltaY: number;
};

export type MechanicImpulse = {
  velocityX: number;
  velocityY: number;
};

export type MechanicRuntime = {
  nodes: MechanicNode[];
  signals: Map<string, number>;
  usedImpulses: Set<string>;
  previousPlatforms: Map<string, { x: number; y: number }>;
};

export type MechanicStep = {
  platforms: MechanicPlatform[];
  impulse?: MechanicImpulse;
};

export function compileMechanicGraph(spec: ArtifactSpec): MechanicNode[] {
  return spec.graph.nodes.map((node) => ({ ...node }));
}

export function createMechanicRuntime(spec: ArtifactSpec): MechanicRuntime {
  const nodes = compileMechanicGraph(spec);
  return {
    nodes,
    signals: new Map(
      nodes
        .filter((node) => node.kind === "start")
        .map((node) => [node.id, 0] as const),
    ),
    usedImpulses: new Set(),
    previousPlatforms: new Map(),
  };
}

function resolveSignals(
  runtime: MechanicRuntime,
  elapsed: number,
  player: { x: number },
) {
  for (const node of runtime.nodes) {
    if (
      node.kind === "contact" &&
      !runtime.signals.has(node.id) &&
      Math.abs(player.x - node.x) <= node.width / 2
    ) {
      runtime.signals.set(node.id, elapsed);
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const node of runtime.nodes) {
      if (node.kind !== "delay" || runtime.signals.has(node.id)) continue;
      const inputAt = runtime.signals.get(node.input);
      if (inputAt === undefined || elapsed < inputAt + node.seconds) continue;
      runtime.signals.set(node.id, inputAt + node.seconds);
      changed = true;
    }
  }
}

function platformAt(
  runtime: MechanicRuntime,
  node: Extract<MechanicNode, { kind: "surface" | "translate" }>,
  elapsed: number,
): MechanicPlatform | undefined {
  const inputAt = runtime.signals.get(node.input);
  if (inputAt === undefined) return undefined;

  let x = node.x;
  let y = node.y;
  if (node.kind === "translate") {
    const progress = Math.min(1, Math.max(0, (elapsed - inputAt) / node.duration));
    x += node.deltaX * progress;
    y += node.deltaY * progress;
  }
  const previous = runtime.previousPlatforms.get(node.id) ?? { x, y };
  runtime.previousPlatforms.set(node.id, { x, y });
  return {
    id: node.id,
    x,
    y,
    width: node.width,
    height: node.height,
    deltaX: x - previous.x,
    deltaY: y - previous.y,
  };
}

export function stepMechanic(
  runtime: MechanicRuntime,
  elapsed: number,
  player: { x: number; y: number },
): MechanicStep {
  resolveSignals(runtime, elapsed, player);
  const platforms = runtime.nodes.flatMap((node) => {
    if (node.kind !== "surface" && node.kind !== "translate") return [];
    const platform = platformAt(runtime, node, elapsed);
    return platform ? [platform] : [];
  });

  for (const node of runtime.nodes) {
    if (
      node.kind === "impulse" &&
      runtime.signals.has(node.input) &&
      !runtime.usedImpulses.has(node.id) &&
      Math.abs(player.x - node.x) <= node.width / 2 &&
      player.y < FLOOR_Y + 2.5
    ) {
      runtime.usedImpulses.add(node.id);
      return {
        platforms,
        impulse: {
          velocityX: node.velocityX,
          velocityY: node.velocityY,
        },
      };
    }
  }
  return { platforms };
}

type SimulationTrial = {
  id: string;
  approachSpeed: number;
  startDelay: number;
  jumpX: number;
};

const TRIALS: SimulationTrial[] = [
  { id: "steady-early", approachSpeed: 5.2, startDelay: 0, jumpX: 6.2 },
  { id: "steady-late", approachSpeed: 5.2, startDelay: 0.15, jumpX: 6.8 },
  { id: "quick-early", approachSpeed: 6.2, startDelay: 0, jumpX: 6.2 },
  { id: "quick-late", approachSpeed: 6.2, startDelay: 0.15, jumpX: 6.8 },
  { id: "careful-early", approachSpeed: 4.4, startDelay: 0.3, jumpX: 6.2 },
  { id: "careful-late", approachSpeed: 4.4, startDelay: 0.3, jumpX: 6.8 },
];

function runTrial(spec: ArtifactSpec, trial: SimulationTrial): AdmissionTrial {
  const runtime = createMechanicRuntime(spec);
  let x = 5.2;
  let y = FLOOR_Y + PLAYER_SIZE / 2;
  let velocityX = 0;
  let velocityY = 0;
  let grounded = true;
  let groundedPlatform: string | undefined;
  let jumped = false;
  let usedMechanic = false;

  for (let elapsed = 0; elapsed <= TRIAL_SECONDS; elapsed += TRIAL_STEP) {
    const mechanic = stepMechanic(runtime, elapsed, { x, y });
    if (groundedPlatform) {
      const carrier = mechanic.platforms.find(
        (platform) => platform.id === groundedPlatform,
      );
      if (carrier) {
        x += carrier.deltaX;
        y += carrier.deltaY;
      }
    }

    if (elapsed >= trial.startDelay && velocityX === 0) {
      velocityX = trial.approachSpeed;
    }
    if (!jumped && grounded && x >= trial.jumpX) {
      velocityY = 10.5;
      grounded = false;
      groundedPlatform = undefined;
      jumped = true;
    }
    if (mechanic.impulse) {
      usedMechanic = true;
      velocityX = Math.max(velocityX, mechanic.impulse.velocityX);
      velocityY = mechanic.impulse.velocityY;
      grounded = false;
      groundedPlatform = undefined;
    }

    const previousY = y;
    x += velocityX * TRIAL_STEP;
    velocityY -= GRAVITY * TRIAL_STEP;
    y += velocityY * TRIAL_STEP;

    const playerBottom = y - PLAYER_SIZE / 2;
    const previousBottom = previousY - PLAYER_SIZE / 2;
    const overGround =
      x + PLAYER_SIZE * 0.38 < GAP_START ||
      x - PLAYER_SIZE * 0.38 > GAP_END;
    let landing:
      | { y: number; platformId?: string }
      | undefined = overGround ? { y: FLOOR_Y } : undefined;
    for (const platform of mechanic.platforms) {
      const top = platform.y + platform.height / 2;
      const withinX =
        x + PLAYER_SIZE * 0.38 > platform.x - platform.width / 2 &&
        x - PLAYER_SIZE * 0.38 < platform.x + platform.width / 2;
      if (
        withinX &&
        velocityY <= 0 &&
        previousBottom >= top - 0.12 &&
        playerBottom <= top
      ) {
        if (!landing || top > landing.y) {
          landing = { y: top, platformId: platform.id };
        }
      }
    }
    if (landing && playerBottom <= landing.y && velocityY <= 0) {
      y = landing.y + PLAYER_SIZE / 2;
      velocityY = 0;
      grounded = true;
      groundedPlatform = landing.platformId;
      if (landing.platformId) usedMechanic = true;
    } else {
      grounded = false;
      groundedPlatform = undefined;
    }

    if (usedMechanic && x >= GAP_END + PLAYER_SIZE / 2 && y > RESET_Y) {
      return {
        id: trial.id,
        approachSpeed: trial.approachSpeed,
        startDelay: trial.startDelay,
        completed: true,
      };
    }
    if (y < RESET_Y) break;
  }
  return {
    id: trial.id,
    approachSpeed: trial.approachSpeed,
    startDelay: trial.startDelay,
    completed: false,
  };
}

export function evaluateArtifact(input: unknown): AdmissionVerdict {
  const spec = validateArtifactSpec(input);
  const trials = TRIALS.map((trial) => runTrial(spec, trial));
  const passedTrials = trials.filter((trial) => trial.completed).length;
  const requiredTrials = 4;
  return {
    accepted: passedTrials >= requiredTrials,
    structural: "verified",
    passedTrials,
    requiredTrials,
    trials,
  };
}

export function artifactCanClearGap(input: unknown): boolean {
  return evaluateArtifact(input).accepted;
}
