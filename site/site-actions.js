// The page's operations, as actions the agents can call. Each wraps a method the page's own
// buttons use (js/desk.js). The two that reach other firms or sign are "irreversible", so
// the browser asks the visitor first and the model cannot skip that.
import { desk } from "./js/desk.js";
import { ASHA_BOOK } from "./js/asha-book.js";

const NOTHING = { type: "object", additionalProperties: false, properties: {} };

class SiteActions {
  static registerActions(actions) {
    SiteActions.all().forEach((action) => actions.register(action));
  }

  static all() {
    return [
      {
        name: "get_clearing_state",
        description: "Read the visitor's book, the current round, what cancels, the proof and what is still owed. Call it first in every turn: the visitor also uses the page.",
        effect: "read",
        inputSchema: NOTHING,
        execute: () => desk.summary(),
      },
      {
        name: "hold_invoice",
        description: "Keep one of the visitor's invoices out of clearing, or let it back in. Only when the visitor asks. It clears an earlier unsigned result, so a round must be run again.",
        effect: "write",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["invoice", "hold"],
          properties: {
            invoice: { type: "string", enum: ASHA_BOOK.map((line) => line.ref), description: "The invoice number." },
            hold: { type: "boolean", description: "true to keep it out, false to let it in." },
          },
        },
        execute: ({ invoice, hold }) => desk.setHold(invoice, hold),
      },
      {
        name: "run_clearing",
        description: "Run a clearing round with the five demo firms' websites. The browser asks the visitor first and names every site. Signs nothing. Returns what cancels and the proof.",
        effect: "irreversible",
        inputSchema: NOTHING,
        execute: () => desk.run(),
      },
      {
        name: "sign_and_settle",
        description: "Sign the finished round for the visitor's firm and settle it with every firm. The browser asks the visitor first. Cannot be undone.",
        effect: "irreversible",
        inputSchema: NOTHING,
        execute: () => desk.settle(),
      },
      {
        name: "look_inside_demo",
        description: "After a round with the demo firms, show which loops cancelled, what is still owed and which invoices were kept out, across all six. Only possible because the firms are invented.",
        effect: "read",
        inputSchema: NOTHING,
        execute: () => desk.lookInside(),
      },
      {
        name: "clear_debt_list",
        description: "Work out what cancels in the visitor's own list of debts, in this tab. Contacts nobody and signs nothing. Replaces the demo town on the page.",
        effect: "write",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["lines"],
          properties: {
            lines: { type: "array", minItems: 1, maxItems: 60, items: { type: "string", maxLength: 120 }, description: "One debt per line, exactly as: Name owes Name 500" },
          },
        },
        execute: ({ lines }) => desk.loadList(lines.join("\n")),
      },
    ];
  }
}

export const registerActions = SiteActions.registerActions;
