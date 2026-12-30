// Builds and deploys all six Workers. Run "npx wrangler login" once first.
import { execFileSync } from "node:child_process";
import { PEERS } from "../town/directory.js";
import { buildAll } from "./build.mjs";

await buildAll(false);
// The firms go first, so the main site never points at one that is not there yet.
for (const name of [...PEERS.map((firm) => firm.id), "site"]) {
  console.log(`\nDeploying ${name}`);
  execFileSync("npx", ["wrangler", "deploy", "--config", `.build/${name}.wrangler.json`], { stdio: "inherit" });
}
