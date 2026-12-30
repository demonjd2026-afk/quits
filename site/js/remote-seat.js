// A firm on its own website, reached through its public MCP endpoint.
export class RemoteSeat {
  static TOOL = { offer: "quits_open", match: "quits_match", relax: "quits_relax", sweep: "quits_sweep", close: "quits_close", vote: "quits_vote", settle: "quits_settle", look: "demo_look_inside" };

  static WRITES = new Set(["vote", "settle"]);

  constructor({ id, name, origin, round, roster }) {
    Object.assign(this, { id: id, name: name, origin: origin, round: round, roster: roster });
    this.count = 0;
  }

  static async readCard(firm) {
    const response = await fetch(`${firm.origin}/.well-known/quits.json`, { credentials: "omit", redirect: "error", signal: AbortSignal.timeout(15000) });
    const card = await response.json();
    if (card.protocol !== "quits/1" || card.firm !== firm.id) {
      throw new Error(`${firm.name}'s site did not give its keys.`);
    }
    return card.keys;
  }

  async call(method, args = {}) {
    const sent = { round: this.round, ...args };
    if (method === "offer") {
      sent.roster = this.roster;
    }
    if (method === "relax") {
      sent.turn = args.turn === true;
    }
    this.count += 1;
    let reply = null;
    try {
      const response = await fetch(`${this.origin}/mcp`, {
        method: "POST",
        credentials: "omit",
        redirect: "error",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: this.count, method: "tools/call", params: { name: RemoteSeat.TOOL[method], arguments: sent } }),
        signal: AbortSignal.timeout(20000),
      });
      reply = await response.json();
    } catch {
      const error = new Error(`${this.name}'s site did not answer.`);
      // Nobody can tell whether a signature or a settlement went through, so say so.
      error.unknown = RemoteSeat.WRITES.has(method);
      throw error;
    }
    if (reply.error || reply.result?.isError) {
      throw new Error(`${this.name} refused: ${reply.error?.message || reply.result.content[0].text}`);
    }
    return reply.result.structuredContent;
  }
}
