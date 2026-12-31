// Builds the six sites into .build/. With --local, every origin points at this computer.
//   node tools/build.mjs [--local]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { HOUSE_RULES } from "../firm/books.js";
import { parseHocon } from "../site/runtime/hocon.js";
import { PEERS } from "../town/directory.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, ".build");
const HOME = "https://quits.jayanthdolai.workers.dev";
export const LOCAL_HOME = "http://127.0.0.1:8080";
export const originOf = (firm, local) => (local ? `http://localhost:${firm.port}` : `https://quits-${firm.id}.jayanthdolai.workers.dev`);

const PUBLIC = ["core", "js", "bridge", "runtime", ".well-known", "agent-manifest.json", "agent-mcp.json", "links.json", "quits_desk.hocon", "quits_desk.network.json", "site-actions.js", "site.js", "_headers"];
const HAS_ORIGINS = ["index.html", "js/town.js", "agent-manifest.json", "agent-mcp.json", "quits_desk.hocon", "quits_desk.network.json", "bridge/agent-manifest.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json"];

const read = (...path) => readFileSync(join(...path), "utf8");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

function relocate(text, local) {
  if (!local) {
    return text;
  }
  let moved = text.replaceAll(HOME, LOCAL_HOME);
  for (const firm of PEERS) {
    moved = moved.replaceAll(originOf(firm, false), originOf(firm, true));
  }
  return moved;
}

async function buildSite(local) {
  await build({ configFile: join(ROOT, "vite.config.js"), logLevel: "warn" });
  const site = join(OUT, "site");
  cpSync(join(OUT, "web"), site, { recursive: true });
  for (const name of PUBLIC) {
    cpSync(join(ROOT, "site", name), join(site, name), { recursive: true });
  }
  for (const name of HAS_ORIGINS) {
    writeFileSync(join(site, name), relocate(read(site, name), local));
  }
  writeFileSync(join(OUT, "site.wrangler.json"), json({
    name: "quits",
    compatibility_date: "2026-06-01",
    main: "../site/worker.js",
    assets: { directory: "./site", binding: "ASSETS", html_handling: "none", run_worker_first: ["/v1/*", "/"] },
    durable_objects: { bindings: [{ name: "ALLOWANCE", class_name: "Allowance" }] },
    migrations: [{ tag: "v1", new_sqlite_classes: ["Allowance"] }],
  }));
}

function buildFirm(firm, local) {
  const folder = join(OUT, "firms", firm.id);
  cpSync(join(ROOT, "firm", "page"), folder, { recursive: true });
  const origin = originOf(firm, local);
  const words = { NAME: firm.name, ID: firm.id, TRADE: firm.trade, RULES: HOUSE_RULES[firm.id], HOME: local ? LOCAL_HOME : HOME };
  const fill = (text) => text.replace(/%([A-Z]+)%/g, (all, key) => words[key] ?? all).replaceAll("https://firm.example", origin);
  const net = `${firm.id}_clerk`;
  writeFileSync(join(folder, "index.html"), fill(read(folder, "index.html")));
  const source = fill(read(ROOT, "firm", "clerk.hocon"));
  writeFileSync(join(folder, `${net}.hocon`), source);
  writeFileSync(join(folder, `${net}.network.json`), json(parseHocon(source)));
  writeFileSync(join(folder, "agent-manifest.json"), fill(read(ROOT, "firm", "agent-manifest.json")));
  writeFileSync(join(folder, "links.json"), json({ version: 1, networks: { [net]: {} } }));
  writeFileSync(join(folder, "_headers"), `${["agent-manifest.json", `${net}.network.json`, "links.json"].map((name) => `/${name}\n  Access-Control-Allow-Origin: *\n`).join("")}/index.html\n  Content-Security-Policy: frame-ancestors 'none'\n  X-Frame-Options: DENY\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n`);
  const origins = Object.fromEntries(PEERS.map((peer) => [peer.id, originOf(peer, local)]));
  writeFileSync(join(OUT, `${firm.id}.wrangler.json`), json({
    name: `quits-${firm.id}`,
    compatibility_date: "2026-06-01",
    // Lets one firm's Worker read another's public keys over the open web.
    compatibility_flags: ["global_fetch_strictly_public"],
    main: "../firm/worker.js",
    vars: { FIRM: firm.id, ORIGINS: origins },
    assets: { directory: `./firms/${firm.id}`, binding: "ASSETS", html_handling: "none", run_worker_first: ["/mcp", "/.well-known/quits.json", "/"] },
    durable_objects: { bindings: [{ name: "VAULT", class_name: "Vault" }, { name: "ROUND", class_name: "Round" }] },
    migrations: [{ tag: "v1", new_sqlite_classes: ["Vault", "Round"] }],
  }));
}

export async function buildAll(local) {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  await buildSite(local);
  PEERS.forEach((firm) => buildFirm(firm, local));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const local = process.argv.includes("--local");
  await buildAll(local);
  console.log(`Built six sites into .build/ for ${local ? "this computer" : "hosting"}.`);
}
