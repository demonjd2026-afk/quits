// Runs all six sites on this computer: npm run dev, then open http://127.0.0.1:8080/.
// Each firm has its own port, so each is a separate origin, as when hosted.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { memoryFirm } from "../firm/memory.js";
import { AllowanceBook } from "../site/server/allowance-book.js";
import { Relay } from "../site/server/relay.js";
import { PEERS } from "../town/directory.js";
import { buildAll, LOCAL_HOME, originOf } from "./build.mjs";

const OUT = fileURLToPath(new URL("../.build/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".hocon": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8" };

function serve(port, folder, special) {
  createServer(async (incoming, outgoing) => {
    const url = new URL(incoming.url, `http://${incoming.headers.host}`);
    const chunks = [];
    for await (const chunk of incoming) {
      chunks.push(chunk);
    }
    const hasBody = !["GET", "HEAD"].includes(incoming.method);
    let response = await special(url, () => new Request(url, { method: incoming.method, headers: incoming.headers, body: hasBody ? Buffer.concat(chunks) : undefined }));
    if (!response) {
      const path = normalize(url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname));
      const data = path.includes("..") ? null : await readFile(join(folder, path)).catch(() => null);
      response = data ? new Response(data, { headers: { "Content-Type": TYPES[extname(path)] || "application/octet-stream", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" } }) : new Response("Not found", { status: 404 });
    }
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  }).listen(port, port === 8080 ? "127.0.0.1" : "localhost");
}

if (!process.argv.includes("--no-build")) {
  await buildAll(true);
}
const origins = Object.fromEntries(PEERS.map((firm) => [firm.id, originOf(firm, true)]));
for (const firm of PEERS) {
  const service = await memoryFirm(firm.id, origins);
  serve(firm.port, join(OUT, "firms", firm.id), (url, request) => (url.pathname === "/mcp" ? service.mcp(request()) : url.pathname === "/.well-known/quits.json" ? service.card() : null));
}
const counters = new Map();
const allowance = new AllowanceBook({ get: async (key) => counters.get(key), put: async (entries) => Object.entries(entries).forEach(([key, value]) => counters.set(key, value)), deleteAll: async () => counters.clear() });
const relay = new Relay({ origins: [LOCAL_HOME], config: { baseUrl: process.env.QUITS_LLM_BASE_URL, apiKey: process.env.QUITS_LLM_API_KEY, model: process.env.QUITS_LLM_MODEL }, allowance: allowance, fetch: fetch });
serve(8080, join(OUT, "site"), (url, request) => (url.pathname === Relay.PATH ? relay.handle(request()) : null));
console.log(`Quits is at ${LOCAL_HOME}/ and the five firms are on ports 8081 to 8085. Stop with Ctrl+C.`);
