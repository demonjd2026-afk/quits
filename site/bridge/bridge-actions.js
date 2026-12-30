// What Quits shares with every other agent site: one read that works out what cancels in a
// list of debts. It runs in a hidden frame on this origin, contacts nobody and keeps nothing.
import { Debts } from "../core/debts.js";
import { ListRound } from "../core/list-round.js";

class BridgeActions {
  static registerActions(actions) {
    actions.register({
      name: "clear_debt_list",
      description: "Work out the most debt that cancels in a list without any cash, with proof. Give one debt per line, as: Name owes Name 500. Returns the total owed, what cancels, the loops, and what is still owed. Saves nothing and signs nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: ["*"],
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["lines"],
        properties: {
          lines: { type: "array", minItems: 1, maxItems: 60, items: { type: "string", maxLength: 120 }, description: "One debt per line, exactly as: Name owes Name 500" },
        },
      },
      execute: BridgeActions.clear,
    });
  }

  static async clear({ lines }) {
    const parsed = Debts.parse(lines.join("\n"));
    if (parsed.problems.length) {
      return { ok: false, reason: parsed.problems.join(" ") };
    }
    const { result, statements } = await ListRound.run(parsed.names, parsed.debts);
    const pairs = statements.flatMap((statement) => statement.partners.map((partner) => ({ from: statement.id, to: partner.id, amount: partner.owe - partner.oweAfter, left: partner.oweAfter })));
    return {
      ok: true,
      totalOwed: result.owed / 100,
      cancels: result.cleared / 100,
      mostPossible: result.bound / 100,
      proved: result.proved,
      loops: Debts.loops(pairs).map((loop) => ({ between: loop.names, amount: loop.amount / 100 })),
      stillOwed: pairs.filter((pair) => pair.left > 0).map((pair) => `${pair.from} owes ${pair.to} ${pair.left / 100}`),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
