import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { compileAlignment, serializeBundle } from "./src/compiler.ts";
import type { HumanSession } from "./src/types.ts";

const directory = new URL("./generated/", import.meta.url);
const session = JSON.parse(
  readFileSync(new URL("./human-session.json", import.meta.url), "utf8"),
) as HumanSession;
const artifacts = serializeBundle(compileAlignment(session));

mkdirSync(directory, { recursive: true });
for (const [name, contents] of Object.entries(artifacts)) {
  writeFileSync(new URL(name, directory), contents);
}

process.stdout.write(
  `Generated ${Object.keys(artifacts).length} artifacts from ${session.decisions.length} product decisions.\n`,
);
