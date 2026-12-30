// The signed record of a settled round. Anyone can check it, now or years later, with no
// server: it holds the firms' public keys, the totals and every firm's signature. It holds
// no invoice and does not say who trades with whom.
import { Party } from "./party.js";
import { Sealed } from "./sealed.js";

export class Receipt {
  static KIND = "quits-receipt/1";

  static make({ round, roster, shares, votes, when }) {
    return { kind: Receipt.KIND, settledAt: when, round: round, firms: roster, shares: shares, signatures: votes };
  }

  /**
   * Work every figure out again from the receipt itself.
   *
   * :return: {ok, reason} or {ok, owed, cleared, firms, settledAt, round}.
   */
  static async check(receipt) {
    const bad = (reason) => ({ ok: false, reason: reason });
    try {
      if (receipt?.kind !== Receipt.KIND || !Array.isArray(receipt.firms) || receipt.firms.length > Party.MAX_FIRMS) {
        return bad("This file is not a Quits receipt.");
      }
      const party = new Party({ round: receipt.round, roster: receipt.firms });
      const totals = party.readTotals(receipt.shares);
      const terms = await party.terms(totals);
      for (const firm of receipt.firms) {
        const vote = receipt.signatures.find((entry) => entry.id === firm.id);
        if (!vote || !(await Sealed.verifyText(firm.card, terms, vote.signature))) {
          return bad(`The signature of ${String(firm.id).slice(0, 40)} does not match this receipt.`);
        }
      }
      return { ok: true, owed: totals[0], cleared: totals[1], firms: receipt.firms.length, settledAt: receipt.settledAt, round: receipt.round };
    } catch {
      return bad("This receipt has been changed or is damaged.");
    }
  }
}
