// One firm's public endpoint: a small MCP server. Any browser may call it. It answers for
// one firm only, and says nothing about that firm's invoices except in envelopes sealed
// for the firm on the other side of each one.
//
// It has no Cloudflare code, so the tests and the local server run this same file.
import { Party, Refusal } from "../site/core/party.js";
import { nameOf, TOWN } from "../town/directory.js";
import { bookOf, HOUSE_RULES } from "./books.js";

const ROUND = { type: "string", pattern: "^[A-Za-z0-9_-]{16,64}$", description: "The round's random id." };
const MAIL = { type: "array", maxItems: Party.MAX_FIRMS, description: "Sealed envelopes addressed to this firm." };

const step = (name, description, more = {}) => ({
  name: name,
  description: `${description} One step of the Quits clearing protocol, called by a page that carries a round, not by an agent.`,
  inputSchema: { type: "object", additionalProperties: false, required: ["round", ...Object.keys(more)], properties: { round: ROUND, ...more } },
});

export class FirmService {
  static PROTOCOL = "2025-06-18";

  static MAX_BODY = 200000;

  static TOOLS = [
    {
      name: "get_house_rules",
      description: "Read how this firm clears invoices: which it accepts, which it keeps out and when it signs. Public. Holds no amounts and no names of who owes whom.",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      annotations: { readOnlyHint: true },
    },
    step("quits_open", "Join a round with this list of firms and offer invoices to each trading partner, sealed.", { roster: { type: "array", minItems: 2, maxItems: Party.MAX_FIRMS } }),
    step("quits_match", "Compare offers with trading partners.", { mail: MAIL }),
    step("quits_relax", "Read mail and, on this firm's turn, pass on a surplus.", { mail: MAIL, turn: { type: "boolean" } }),
    step("quits_sweep", "Settle this firm's level in the proof.", { mail: MAIL }),
    step("quits_close", "Check the result and publish this firm's masked totals.", { mail: MAIL }),
    step("quits_vote", "Sign the set-off if the totals prove it and this firm's net position does not change.", { shares: { type: "array", maxItems: Party.MAX_FIRMS } }),
    step("quits_settle", "Apply the set-off once every firm has signed.", { shares: { type: "array", maxItems: Party.MAX_FIRMS }, votes: { type: "array", maxItems: Party.MAX_FIRMS } }),
    step("demo_look_inside", "Demo only, because this firm is invented: show its own statement for a finished round. A real firm would never share this."),
  ];

  /**
   * :param options.firm: This firm's id.
   * :param options.origins: Each firm's web origin by id.
   * :param options.vault: {identity(), admit()}: the firm's keys, and a limit on new rounds.
   * :param options.rounds: (id) => {load(), save(party)}: one round's state.
   * :param options.fetch: The fetch to read other firms' public keys with.
   */
  constructor({ firm, origins, vault, rounds, fetch }) {
    this.firm = firm;
    this.origins = origins;
    this.vault = vault;
    this.rounds = rounds;
    this.fetch = fetch;
  }

  static headers(type = "application/json") {
    return {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id",
      "Access-Control-Max-Age": "86400",
      "X-Content-Type-Options": "nosniff",
    };
  }

  static json(value, status = 200) {
    return new Response(JSON.stringify(value), { status: status, headers: FirmService.headers() });
  }

  /** The firm's public keys, at an address only the firm controls. */
  async card() {
    return FirmService.json({ protocol: "quits/1", firm: this.firm, name: nameOf(this.firm), keys: (await this.vault.identity()).card });
  }

  async mcp(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: FirmService.headers() });
    }
    if (request.method !== "POST") {
      return FirmService.json({ error: "Send MCP requests with POST." }, 405);
    }
    const raw = await request.text();
    let call = null;
    try {
      call = raw.length <= FirmService.MAX_BODY ? JSON.parse(raw) : null;
    } catch {
      call = null;
    }
    if (!call || Array.isArray(call) || call.jsonrpc !== "2.0" || typeof call.method !== "string") {
      return FirmService.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Not a valid request." } }, 400);
    }
    if (call.id === undefined) {
      return new Response(null, { status: 202, headers: FirmService.headers() });
    }
    const answer = await this.answer(call);
    return FirmService.json({ jsonrpc: "2.0", id: call.id, ...answer });
  }

  async answer({ method, params }) {
    if (method === "initialize") {
      return { result: { protocolVersion: FirmService.PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: `quits-${this.firm}`, version: "1.0.0" } } };
    }
    if (method === "ping") {
      return { result: {} };
    }
    if (method === "tools/list") {
      return { result: { tools: FirmService.TOOLS } };
    }
    if (method !== "tools/call") {
      return { error: { code: -32601, message: "Unknown method." } };
    }
    const tool = FirmService.TOOLS.find((entry) => entry.name === params?.name);
    if (!tool) {
      return { error: { code: -32602, message: "Unknown tool." } };
    }
    try {
      const args = params.arguments || {};
      FirmService.check(tool.inputSchema, args);
      const value = await this.run(tool.name, args);
      return { result: { content: [{ type: "text", text: JSON.stringify(value) }], structuredContent: value } };
    } catch (error) {
      // A refusal is written for the caller. Anything else stays here, with no detail.
      const message = error instanceof Refusal ? error.message : "This firm could not do that step. Nothing was cleared.";
      if (!(error instanceof Refusal)) {
        console.error(error);
      }
      return { result: { isError: true, content: [{ type: "text", text: message }] } };
    }
  }

  /** Enough of JSON Schema for the schemas above. */
  static check(schema, args) {
    if (typeof args !== "object" || args === null || Array.isArray(args)) {
      throw new Refusal("The arguments must be an object.");
    }
    for (const name of Object.keys(args)) {
      if (!Object.hasOwn(schema.properties, name)) {
        throw new Refusal(`Unknown argument: ${name.slice(0, 40)}.`);
      }
    }
    for (const name of schema.required || []) {
      const rule = schema.properties[name];
      const value = args[name];
      const fits = rule.type === "array"
        ? Array.isArray(value) && value.length <= rule.maxItems && value.length >= (rule.minItems || 0)
        : typeof value === rule.type && (!rule.pattern || new RegExp(rule.pattern).test(value));
      if (!fits) {
        throw new Refusal(`The argument "${name}" is missing or not valid.`);
      }
    }
  }

  async run(name, args) {
    if (name === "get_house_rules") {
      return { firm: nameOf(this.firm), trade: TOWN.find((entry) => entry.id === this.firm).trade, rules: HOUSE_RULES[this.firm], invented: true };
    }
    const room = this.rounds(args.round);
    if (name === "quits_open") {
      return this.openRound(room, args);
    }
    const party = await room.load();
    if (!party) {
      throw new Refusal("This round is not open here. It may have expired. Start again.");
    }
    const value = await this.play(party, name, args);
    if (["quits_close", "quits_vote", "quits_settle"].includes(name)) {
      await room.save(party);
    }
    return value;
  }

  async play(party, name, args) {
    switch (name) {
      case "quits_match": return party.match(args.mail);
      case "quits_relax": return party.relax(args.mail, args.turn);
      case "quits_sweep": return party.sweep(args.mail);
      case "quits_close": return party.close(args.mail);
      case "quits_vote": return party.vote(args.shares);
      case "quits_settle": return party.settle(args.shares, args.votes);
      default:
        if (!["ready", "voted", "settled"].includes(party.phase)) {
          throw new Refusal("The round has not finished.");
        }
        return { ...party.statement(), held: party.book.filter((line) => line.hold).map((line) => ({ ref: line.ref, from: line.from, to: line.to, amount: line.amount, note: line.note })) };
    }
  }

  async openRound(room, { round, roster }) {
    if (await room.load()) {
      throw new Refusal("That round is already open.");
    }
    const clean = roster.map((entry) => ({ id: String(entry?.id), card: { seal: String(entry?.card?.seal), sign: String(entry?.card?.sign) } }));
    if (clean.some((entry) => !TOWN.some((firm) => firm.id === entry.id))) {
      throw new Refusal("The list names a firm this one does not know.");
    }
    if (!(await this.vault.admit())) {
      throw new Refusal("This firm is joining too many rounds right now. Try again in a minute.");
    }
    await this.checkKeys(clean);
    const party = await Party.open({ id: this.firm, identity: await this.vault.identity(), book: bookOf(this.firm), round: round, roster: clean });
    await room.save(party);
    return { mail: await party.offer() };
  }

  /**
   * Never trust the courier's word for a firm's keys: read each one from that firm's own
   * site. The visitor's firm has no site in this demo, so its key is taken as given.
   */
  async checkKeys(roster) {
    await Promise.all(roster.map(async (entry) => {
      const known = entry.id === this.firm ? (await this.vault.identity()).card : await this.readCard(entry.id);
      if (known && (known.seal !== entry.card.seal || known.sign !== entry.card.sign)) {
        throw new Refusal(`The keys given for ${nameOf(entry.id)} are not the ones on its own site.`);
      }
    }));
  }

  async readCard(id) {
    if (!this.origins[id]) {
      return null;
    }
    try {
      const response = await this.fetch(`${this.origins[id]}/.well-known/quits.json`, { redirect: "manual", signal: AbortSignal.timeout(8000) });
      return (await response.json()).keys;
    } catch {
      throw new Refusal(`${nameOf(id)}'s site did not answer, so its keys could not be checked.`);
    }
  }
}
