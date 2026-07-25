import { runCli } from "./cli-app.ts";

process.exitCode = await runCli(process.argv.slice(2));
