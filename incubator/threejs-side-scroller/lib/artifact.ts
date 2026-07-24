import { Type, type Static } from "typebox";

const NodeIdSchema = Type.String({
  minLength: 1,
  maxLength: 24,
  pattern: "^[a-z][a-z0-9-]*$",
});

const StartNodeSchema = Type.Object(
  {
    id: NodeIdSchema,
    kind: Type.Literal("start"),
  },
  { additionalProperties: false },
);

const ContactNodeSchema = Type.Object(
  {
    id: NodeIdSchema,
    kind: Type.Literal("contact"),
    x: Type.Number({ minimum: 5, maximum: 9 }),
    width: Type.Number({ minimum: 0.5, maximum: 3 }),
  },
  { additionalProperties: false },
);

const DelayNodeSchema = Type.Object(
  {
    id: NodeIdSchema,
    kind: Type.Literal("delay"),
    input: NodeIdSchema,
    seconds: Type.Number({ minimum: 0, maximum: 1.5 }),
  },
  { additionalProperties: false },
);

const SurfaceNodeSchema = Type.Object(
  {
    id: NodeIdSchema,
    kind: Type.Literal("surface"),
    input: NodeIdSchema,
    x: Type.Number({ minimum: 7, maximum: 15 }),
    y: Type.Number({ minimum: -3, maximum: 1 }),
    width: Type.Number({ minimum: 0.75, maximum: 8 }),
    height: Type.Number({ minimum: 0.2, maximum: 0.8 }),
  },
  { additionalProperties: false },
);

const ImpulseNodeSchema = Type.Object(
  {
    id: NodeIdSchema,
    kind: Type.Literal("impulse"),
    input: NodeIdSchema,
    x: Type.Number({ minimum: 5.5, maximum: 8 }),
    width: Type.Number({ minimum: 0.5, maximum: 3 }),
    velocityX: Type.Number({ minimum: 5, maximum: 10 }),
    velocityY: Type.Number({ minimum: 7, maximum: 15 }),
  },
  { additionalProperties: false },
);

const TranslateNodeSchema = Type.Object(
  {
    id: NodeIdSchema,
    kind: Type.Literal("translate"),
    input: NodeIdSchema,
    x: Type.Number({ minimum: 7, maximum: 14 }),
    y: Type.Number({ minimum: -3, maximum: 0 }),
    width: Type.Number({ minimum: 1, maximum: 4 }),
    height: Type.Number({ minimum: 0.2, maximum: 0.8 }),
    deltaX: Type.Number({ minimum: -7, maximum: 7 }),
    deltaY: Type.Number({ minimum: -2, maximum: 3 }),
    duration: Type.Number({ minimum: 0.4, maximum: 2.5 }),
  },
  { additionalProperties: false },
);

export const MechanicNodeSchema = Type.Union([
  StartNodeSchema,
  ContactNodeSchema,
  DelayNodeSchema,
  SurfaceNodeSchema,
  ImpulseNodeSchema,
  TranslateNodeSchema,
]);

export const MechanicGraphSchema = Type.Object(
  {
    nodes: Type.Array(MechanicNodeSchema, { minItems: 2, maxItems: 8 }),
  },
  { additionalProperties: false },
);

const Vector3Schema = Type.Tuple([
  Type.Number({ minimum: -6, maximum: 6 }),
  Type.Number({ minimum: -3, maximum: 3 }),
  Type.Number({ minimum: -2, maximum: 2 }),
]);

const ScaleSchema = Type.Tuple([
  Type.Number({ minimum: 0.12, maximum: 8 }),
  Type.Number({ minimum: 0.12, maximum: 3 }),
  Type.Number({ minimum: 0.12, maximum: 3 }),
]);

export const ArtifactSpecSchema = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 40 }),
    description: Type.String({ minLength: 1, maxLength: 180 }),
    graph: MechanicGraphSchema,
    parts: Type.Array(
      Type.Object(
        {
          primitive: Type.Union([
            Type.Literal("box"),
            Type.Literal("sphere"),
            Type.Literal("cylinder"),
            Type.Literal("cone"),
            Type.Literal("torus"),
          ]),
          position: Vector3Schema,
          scale: ScaleSchema,
          rotation: Vector3Schema,
          color: Type.String({ pattern: "^#[0-9a-fA-F]{6}$" }),
        },
        { additionalProperties: false },
      ),
      { minItems: 1, maxItems: 10 },
    ),
  },
  { additionalProperties: false },
);

export type MechanicNode = Static<typeof MechanicNodeSchema>;
export type MechanicGraph = Static<typeof MechanicGraphSchema>;
export type ArtifactSpec = Static<typeof ArtifactSpecSchema>;

export type AdmissionTrial = {
  id: string;
  approachSpeed: number;
  startDelay: number;
  completed: boolean;
};

export type AdmissionVerdict = {
  accepted: boolean;
  structural: "verified";
  passedTrials: number;
  requiredTrials: number;
  trials: AdmissionTrial[];
};

export type ForgedArtifact = {
  id: string;
  model: string;
  prompt: string;
  spec: ArtifactSpec;
  receipt: {
    createdAt: string;
    specHash: string;
    admission: AdmissionVerdict;
  };
};

function boundedNumber(
  value: unknown,
  minimum: number,
  maximum: number,
  label: string,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }
  if (value < minimum || value > maximum) {
    throw new Error(`${label} must be between ${minimum} and ${maximum}`);
  }
  return value;
}

function boundedString(
  value: unknown,
  minimum: number,
  maximum: number,
  label: string,
  pattern?: RegExp,
): string {
  if (typeof value !== "string") throw new Error(`${label} must be text`);
  const trimmed = value.trim();
  if (trimmed.length < minimum || trimmed.length > maximum) {
    throw new Error(`${label} length must be ${minimum}-${maximum}`);
  }
  if (pattern && !pattern.test(trimmed)) throw new Error(`${label} is invalid`);
  return trimmed;
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function assertOnlyKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  label: string,
) {
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    throw new Error(`${label} has unknown fields: ${unknown.join(", ")}`);
  }
}

function nodeId(value: unknown, label: string) {
  return boundedString(value, 1, 24, label, /^[a-z][a-z0-9-]*$/);
}

function inputNode(
  node: Record<string, unknown>,
  allowed: readonly string[],
  label: string,
) {
  assertOnlyKeys(node, allowed, label);
  return {
    id: nodeId(node.id, `${label}.id`),
    input: nodeId(node.input, `${label}.input`),
  };
}

function validateNode(value: unknown, index: number): MechanicNode {
  const node = record(value, `graph.nodes[${index}]`);
  const label = `graph.nodes[${index}]`;
  const kind = node.kind;
  if (kind === "start") {
    assertOnlyKeys(node, ["id", "kind"], label);
    return { id: nodeId(node.id, `${label}.id`), kind };
  }
  if (kind === "contact") {
    assertOnlyKeys(node, ["id", "kind", "x", "width"], label);
    return {
      id: nodeId(node.id, `${label}.id`),
      kind,
      x: boundedNumber(node.x, 5, 9, `${label}.x`),
      width: boundedNumber(node.width, 0.5, 3, `${label}.width`),
    };
  }
  if (kind === "delay") {
    const base = inputNode(node, ["id", "kind", "input", "seconds"], label);
    return {
      ...base,
      kind,
      seconds: boundedNumber(node.seconds, 0, 1.5, `${label}.seconds`),
    };
  }
  if (kind === "surface") {
    const base = inputNode(
      node,
      ["id", "kind", "input", "x", "y", "width", "height"],
      label,
    );
    return {
      ...base,
      kind,
      x: boundedNumber(node.x, 7, 15, `${label}.x`),
      y: boundedNumber(node.y, -3, 1, `${label}.y`),
      width: boundedNumber(node.width, 0.75, 8, `${label}.width`),
      height: boundedNumber(node.height, 0.2, 0.8, `${label}.height`),
    };
  }
  if (kind === "impulse") {
    const base = inputNode(
      node,
      ["id", "kind", "input", "x", "width", "velocityX", "velocityY"],
      label,
    );
    return {
      ...base,
      kind,
      x: boundedNumber(node.x, 5.5, 8, `${label}.x`),
      width: boundedNumber(node.width, 0.5, 3, `${label}.width`),
      velocityX: boundedNumber(node.velocityX, 5, 10, `${label}.velocityX`),
      velocityY: boundedNumber(node.velocityY, 7, 15, `${label}.velocityY`),
    };
  }
  if (kind === "translate") {
    const base = inputNode(
      node,
      [
        "id",
        "kind",
        "input",
        "x",
        "y",
        "width",
        "height",
        "deltaX",
        "deltaY",
        "duration",
      ],
      label,
    );
    return {
      ...base,
      kind,
      x: boundedNumber(node.x, 7, 14, `${label}.x`),
      y: boundedNumber(node.y, -3, 0, `${label}.y`),
      width: boundedNumber(node.width, 1, 4, `${label}.width`),
      height: boundedNumber(node.height, 0.2, 0.8, `${label}.height`),
      deltaX: boundedNumber(node.deltaX, -7, 7, `${label}.deltaX`),
      deltaY: boundedNumber(node.deltaY, -2, 3, `${label}.deltaY`),
      duration: boundedNumber(node.duration, 0.4, 2.5, `${label}.duration`),
    };
  }
  throw new Error(`${label}.kind is invalid`);
}

function assertGraphStructure(nodes: MechanicNode[]) {
  const byId = new Map<string, MechanicNode>();
  for (const node of nodes) {
    if (byId.has(node.id)) throw new Error(`graph node id ${node.id} is duplicated`);
    byId.set(node.id, node);
  }

  const actuators = nodes.filter(
    (node) =>
      node.kind === "surface" ||
      node.kind === "impulse" ||
      node.kind === "translate",
  );
  if (actuators.length === 0) throw new Error("graph requires an actuator");
  if (actuators.length > 4) throw new Error("graph actuator budget exceeded");

  let totalSurfaceWidth = 0;
  let totalTranslation = 0;
  for (const node of nodes) {
    if (!("input" in node)) continue;
    const input = byId.get(node.input);
    if (!input) throw new Error(`${node.id}.input references unknown node ${node.input}`);
    if (
      input.kind === "surface" ||
      input.kind === "impulse" ||
      input.kind === "translate"
    ) {
      throw new Error(`${node.id}.input cannot use actuator ${node.input}`);
    }
    if (node.kind === "surface" || node.kind === "translate") {
      totalSurfaceWidth += node.width;
    }
    if (node.kind === "translate") {
      totalTranslation += Math.hypot(node.deltaX, node.deltaY);
    }
  }
  if (totalSurfaceWidth > 12) throw new Error("graph surface budget exceeded");
  if (totalTranslation > 8) throw new Error("graph translation budget exceeded");

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (node: MechanicNode) => {
    if (visited.has(node.id)) return;
    if (visiting.has(node.id)) throw new Error("graph must be acyclic");
    visiting.add(node.id);
    if ("input" in node) visit(byId.get(node.input)!);
    visiting.delete(node.id);
    visited.add(node.id);
  };
  nodes.forEach(visit);
}

function validateParts(value: unknown): ArtifactSpec["parts"] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 10) {
    throw new Error("parts must contain 1-10 items");
  }
  const primitives = new Set(["box", "sphere", "cylinder", "cone", "torus"]);
  return value.map((candidate, index) => {
    const part = record(candidate, `parts[${index}]`);
    assertOnlyKeys(
      part,
      ["primitive", "position", "scale", "rotation", "color"],
      `parts[${index}]`,
    );
    if (typeof part.primitive !== "string" || !primitives.has(part.primitive)) {
      throw new Error(`parts[${index}].primitive is invalid`);
    }
    const tuple = (
      raw: unknown,
      label: string,
      bounds: Array<[number, number]>,
    ) => {
      if (!Array.isArray(raw) || raw.length !== 3) {
        throw new Error(`${label} must have 3 values`);
      }
      return raw.map((entry, axis) =>
        boundedNumber(entry, bounds[axis][0], bounds[axis][1], `${label}[${axis}]`),
      ) as [number, number, number];
    };
    const color = boundedString(part.color, 7, 7, `parts[${index}].color`);
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
      throw new Error(`parts[${index}].color must be #RRGGBB`);
    }
    return {
      primitive: part.primitive as ArtifactSpec["parts"][number]["primitive"],
      position: tuple(part.position, `parts[${index}].position`, [
        [-6, 6],
        [-3, 3],
        [-2, 2],
      ]),
      scale: tuple(part.scale, `parts[${index}].scale`, [
        [0.12, 8],
        [0.12, 3],
        [0.12, 3],
      ]),
      rotation: tuple(part.rotation, `parts[${index}].rotation`, [
        [-6, 6],
        [-6, 6],
        [-2, 2],
      ]),
      color,
    };
  });
}

export function validateArtifactSpec(input: unknown): ArtifactSpec {
  const value = record(input, "artifact");
  assertOnlyKeys(value, ["name", "description", "graph", "parts"], "artifact");
  const graph = record(value.graph, "graph");
  assertOnlyKeys(graph, ["nodes"], "graph");
  if (!Array.isArray(graph.nodes) || graph.nodes.length < 2 || graph.nodes.length > 8) {
    throw new Error("graph.nodes must contain 2-8 nodes");
  }
  const nodes = graph.nodes.map(validateNode);
  assertGraphStructure(nodes);
  return {
    name: boundedString(value.name, 1, 40, "name"),
    description: boundedString(value.description, 1, 180, "description"),
    graph: { nodes },
    parts: validateParts(value.parts),
  };
}
