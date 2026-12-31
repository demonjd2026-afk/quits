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
   * Work every figure out again from the receipt itself. This shows that the holders of the
   * keys in the file signed these totals. It does not show whose keys they are: anyone can
   * make keys and put a firm's name on them, so follow it with confirm().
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

  /**
   * Compare the keys in a receipt with the ones each firm publishes on its own site.
   *
   * :param receipt: A receipt that check() accepted.
   * :param firms: The firms with a site of their own, as {id, name}.
   * :param visitor: The id of the firm played by a visitor. It has no site to ask.
   * :param readCard: (firm) => its published keys. Throws when the site does not answer.
   * :return: {ok, reason} or {ok, confirmed}: how many firms' keys their sites confirm.
   */
  static async confirm(receipt, firms, visitor, readCard) {
    const others = receipt.firms.filter((entry) => entry.id !== visitor);
    const known = others.map((entry) => firms.find((firm) => firm.id === entry.id));
    if (!others.length || known.includes(undefined)) {
      return { ok: false, reason: "The signatures match, but this file names a firm with no site to confirm its key." };
    }
    const problems = await Promise.all(others.map(async (entry, index) => {
      try {
        const card = await readCard(known[index]);
        return card.seal === entry.card.seal && card.sign === entry.card.sign ? null : `Not genuine. The key given for ${known[index].name} is not the one on its own site.`;
      } catch {
        return `Not confirmed. ${known[index].name}'s site did not answer, so its key could not be checked.`;
      }
    }));
    const reason = problems.find((problem) => problem?.startsWith("Not genuine")) || problems.find(Boolean);
    return reason ? { ok: false, reason: reason } : { ok: true, confirmed: others.length };
  }
}
