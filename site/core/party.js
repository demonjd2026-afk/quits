// One firm's side of a clearing round. The same class runs on each firm's own server and,
// for the visitor's firm, in the visitor's tab. It has no network code: it takes sealed
// envelopes in and gives sealed envelopes out, and whoever carries them learns nothing.
//
// The problem. Firms owe each other money in loops. Cancelling the same amount round a
// loop leaves every firm's net position as it was and needs no cash. Clearing the most
// debt this way is a maximum circulation, a linear programme:
//     maximise sum f(e)   with 0 <= f(e) <= d(e)   and, at every firm, in = out.
//
// How it is solved without anyone seeing the network. Each firm keeps a private price and
// talks only to the firms it already trades with, which already know the invoices they
// share. This is Bertsekas's epsilon-relaxation method. With costs scaled by n + 1 and
// epsilon = 1 the result is exactly optimal, to the paisa.
//
// How it is proved. The firms then settle on whole-number levels (Bellman-Ford on what is
// left). A debt from u to v has slack 1 + level(v) - level(u). The result is optimal if and
// only if such levels exist: every debt that still stands runs strictly down the levels,
// so no loop is left. Each firm checks its own invoices, and that is the whole proof.
import { Sealed } from "./sealed.js";

export class Refusal extends Error {}

export class Party {
  static MAX_FIRMS = 24;

  static MAX_AMOUNT = 1e13;

  static PHASES = ["match", "relax", "level", "ready", "voted", "settled"];

  /**
   * :param options.id: This firm's id in the round.
   * :param options.identity: Its key pairs.
   * :param options.book: Its invoices: {ref, from, to, amount, hold}, amounts in paise.
   * :param options.round: The round's id.
   * :param options.roster: Every firm in the round as {id, card}, in one agreed order.
   */
  constructor({ id, identity, book, round, roster }) {
    this.id = id;
    this.identity = identity;
    this.book = book;
    this.round = round;
    this.roster = roster;
    this.links = new Map();
    this.phase = "match";
    this.price = 0;
    this.level = 0;
    this.sweeps = 0;
    this.steps = 0;
    // Per trading partner: what I owe them and they owe me, offered and cleared.
    this.pairs = new Map();
    this.unmatched = [];
  }

  static async open(options) {
    const ids = options.roster.map((firm) => firm.id);
    if (ids.length < 2 || ids.length > Party.MAX_FIRMS || new Set(ids).size !== ids.length || !ids.includes(options.id)) {
      throw new Refusal("The list of firms in this round is not valid.");
    }
    const party = new Party(options);
    await party.connect();
    return party;
  }

  async connect() {
    for (const firm of this.roster) {
      if (firm.id !== this.id) {
        this.links.set(firm.id, await Sealed.pair(this.identity, this.id, firm.id, firm.card, this.round));
      }
    }
  }

  get scale() {
    return this.roster.length + 1;
  }

  /** What this firm must still pass on: cleared in minus cleared out. */
  get surplus() {
    let sum = 0;
    for (const pair of this.pairs.values()) {
      sum += pair.inFlow - pair.outFlow;
    }
    return sum;
  }

  /**
   * Seal one envelope for every other firm. A firm with nothing to say to another sends a
   * decoy of the same size, so the courier cannot tell trading partners from strangers.
   */
  async post(messageFor) {
    const out = [];
    for (const [id, link] of this.links) {
      out.push(await Sealed.seal(link, this.round, this.id, id, messageFor(id) || {}));
    }
    return out;
  }

  async read(mail) {
    const letters = [];
    for (const envelope of mail) {
      const link = this.links.get(envelope?.from);
      if (!link || envelope.to !== this.id) {
        throw new Refusal("An envelope was delivered to the wrong firm.");
      }
      try {
        letters.push([envelope.from, await Sealed.open(link, this.round, envelope)]);
      } catch (error) {
        throw new Refusal(error.message);
      }
    }
    return letters;
  }

  expect(phase) {
    if (this.phase !== phase) {
      throw new Refusal(`This firm is not at that step: it is at "${this.phase}".`);
    }
  }

  // 1. Match. Each side offers its own record of every shared invoice.

  async offer() {
    this.expect("match");
    return this.post((id) => {
      const lines = this.book.filter((line) => !line.hold && (line.from === id || line.to === id)).map((line) => [line.ref, line.from === this.id ? 1 : 0, line.amount]);
      return { offer: lines };
    });
  }

  /**
   * Keep only invoices both sides have, at the smaller of the two amounts. An invoice one
   * side made up, or holds back, counts for nothing.
   */
  async match(mail) {
    this.expect("match");
    const letters = new Map(await this.read(mail));
    if (letters.size !== this.links.size) {
      throw new Refusal("Not every firm sent its offer.");
    }
    for (const line of this.book) {
      const other = line.from === this.id ? line.to : line.from;
      if (line.hold || !this.links.has(other)) {
        continue;
      }
      const iOwe = line.from === this.id;
      const theirs = (letters.get(other).offer || []).find((entry) => entry[0] === line.ref && entry[1] === (iOwe ? 0 : 1));
      const amount = theirs ? Math.min(line.amount, theirs[2]) : 0;
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > Party.MAX_AMOUNT) {
        this.unmatched.push(line.ref);
        continue;
      }
      const pair = this.pairs.get(other) || { price: 0, level: 0, owe: 0, owed: 0, outFlow: 0, inFlow: 0, lines: [] };
      pair[iOwe ? "owe" : "owed"] += amount;
      pair.lines.push([line.ref, iOwe ? 1 : 0, amount]);
      this.pairs.set(other, pair);
    }
    // Start as if everything could be cleared; the relaxation takes back what cannot.
    for (const pair of this.pairs.values()) {
      pair.outFlow = pair.owe;
      pair.inFlow = pair.owed;
    }
    this.phase = "relax";
    return { busy: this.surplus > 0 };
  }

  // 2. Relax. One firm acts at a time.

  /**
   * Read the mail, then act if it is this firm's turn and it has a surplus.
   */
  async relax(mail, turn) {
    this.expect("relax");
    for (const [id, letter] of await this.read(mail)) {
      if (letter.price === undefined) {
        continue;
      }
      const pair = this.pairs.get(id);
      const [price, theirOut, theirIn] = [letter.price, letter.out, letter.in];
      const whole = [price, theirOut, theirIn].every(Number.isSafeInteger);
      if (!pair || !whole || theirOut < 0 || theirOut > pair.owed || theirIn < 0 || theirIn > pair.owe || price < pair.price) {
        throw new Refusal(`${id} sent a move that does not fit the invoices both sides hold.`);
      }
      pair.price = price;
      pair.inFlow = theirOut;
      pair.outFlow = theirIn;
    }
    if (!turn || this.surplus <= 0) {
      return { busy: this.surplus > 0, mail: [] };
    }
    const touched = this.push();
    this.steps += 1;
    const mailOut = await this.post((id) => {
      const pair = this.pairs.get(id);
      return pair && touched ? { price: this.price, out: pair.outFlow, in: pair.inFlow } : null;
    });
    return { busy: false, mail: mailOut };
  }

  /**
   * Epsilon-relaxation at this firm: raise the price just enough to pass surplus on, first
   * by clearing more of what it owes, or by giving back what others cleared with it.
   */
  push() {
    const cost = this.scale;
    let left = this.surplus;
    while (left > 0) {
      let best = Infinity;
      for (const pair of this.pairs.values()) {
        if (pair.outFlow < pair.owe) {
          best = Math.min(best, pair.price - cost);
        }
        if (pair.inFlow > 0) {
          best = Math.min(best, pair.price + cost);
        }
      }
      this.price = Math.max(this.price, best + 1);
      for (const pair of this.pairs.values()) {
        if (left > 0 && pair.outFlow < pair.owe && this.price >= pair.price - cost + 1) {
          const move = Math.min(left, pair.owe - pair.outFlow);
          pair.outFlow += move;
          left -= move;
        }
        if (left > 0 && pair.inFlow > 0 && this.price >= pair.price + cost + 1) {
          const move = Math.min(left, pair.inFlow);
          pair.inFlow -= move;
          left -= move;
        }
      }
    }
    return true;
  }

  // 3. Level. Agree the proof: a whole-number level for each firm.

  /**
   * One sweep of Bellman-Ford. The levels stop moving within n sweeps if and only if no
   * loop is left to clear. The first sweep takes the last relaxation mail.
   */
  async sweep(mail) {
    if (this.phase === "relax") {
      await this.relax(mail, false);
      if (this.surplus !== 0) {
        throw new Refusal("The clearing is not balanced yet.");
      }
      this.phase = "level";
    } else {
      this.expect("level");
      this.readLevels(await this.read(mail));
    }
    let level = this.level;
    for (const pair of this.pairs.values()) {
      if (pair.inFlow < pair.owed) {
        level = Math.min(level, pair.level - 1);
      }
      if (pair.outFlow > 0) {
        level = Math.min(level, pair.level + 1);
      }
    }
    const moved = level !== this.level;
    this.level = level;
    this.sweeps += 1;
    if (this.sweeps > this.roster.length + 1) {
      throw new Refusal("The levels do not settle, so a loop is still open. This result is not the best one.");
    }
    return { moved: moved, mail: await this.post((id) => (this.pairs.has(id) ? { level: this.level } : null)) };
  }

  readLevels(letters) {
    for (const [id, letter] of letters) {
      const pair = this.pairs.get(id);
      if (letter.level === undefined || !pair) {
        continue;
      }
      if (!Number.isSafeInteger(letter.level) || letter.level > pair.level || letter.level < -Party.MAX_FIRMS) {
        throw new Refusal(`${id} sent a level that cannot be right.`);
      }
      pair.level = letter.level;
    }
  }

  // 4. Check, then publish masked totals.

  /**
   * Every reason this firm would refuse the result, from its own invoices alone.
   */
  problems() {
    const found = [];
    if (this.surplus !== 0) {
      found.push("My net position would change.");
    }
    for (const [id, pair] of this.pairs) {
      if (pair.outFlow < 0 || pair.outFlow > pair.owe || pair.inFlow < 0 || pair.inFlow > pair.owed) {
        found.push(`More would be cleared with ${id} than is owed.`);
      }
      const down = pair.level - this.level;
      // I owe id: any part that still stands must run down a level, and a cleared part
      // must not run down more than one.
      if ((pair.outFlow < pair.owe && down > -1) || (pair.outFlow > 0 && down < -1)) {
        found.push(`What I owe ${id} fails the check.`);
      }
      if ((pair.inFlow < pair.owed && down < 1) || (pair.inFlow > 0 && down > 1)) {
        found.push(`What ${id} owes me fails the check.`);
      }
    }
    return found;
  }

  /**
   * Check the result and publish this firm's part of three totals, each hidden under masks
   * that cancel only when every firm's part is added: owed, cleared, and the upper bound
   * the levels prove. Cleared equal to the bound proves to anyone that no way of clearing
   * could do better.
   */
  async close(mail) {
    this.expect("level");
    this.readLevels(await this.read(mail));
    const problems = this.problems();
    if (problems.length) {
      throw new Refusal(problems.join(" "));
    }
    let [owed, cleared, bound] = [0, 0, 0];
    for (const pair of this.pairs.values()) {
      owed += pair.owe;
      cleared += pair.outFlow;
      bound += pair.owe * Math.max(0, 1 + pair.level - this.level);
    }
    const shares = [owed, cleared, bound].map((value, index) => {
      let share = BigInt(value);
      for (const link of this.links.values()) {
        share += link.masks[index];
      }
      return BigInt.asUintN(64, share).toString();
    });
    this.phase = "ready";
    return { shares: shares };
  }

  static total(shares) {
    return Number(BigInt.asUintN(64, shares.reduce((sum, share) => sum + BigInt(share), 0n)));
  }

  /** This firm's own result, for its owner only. */
  statement() {
    const partners = [...this.pairs].map(([id, pair]) => ({
      id: id,
      owe: pair.owe,
      oweAfter: pair.owe - pair.outFlow,
      owed: pair.owed,
      owedAfter: pair.owed - pair.inFlow,
      step: pair.level - this.level,
    }));
    return { id: this.id, level: this.level, partners: partners, unmatched: [...this.unmatched], steps: this.steps };
  }

  // 5. Settle. All firms or none.

  /** What each firm signs: the round, the exact list of firms and keys, and the totals. */
  async terms(totals) {
    return `quits/1 set-off|${this.round}|${await Sealed.digest(this.roster)}|${totals.join("|")}`;
  }

  /**
   * Sign the set-off. After this the firm keeps its invoices locked until it sees either
   * every signature or proof that one is missing for good: it never decides alone.
   */
  async vote(shares) {
    if (this.phase !== "voted") {
      this.expect("ready");
    }
    const totals = this.readTotals(shares);
    this.phase = "voted";
    return { id: this.id, signature: await Sealed.signText(this.identity, await this.terms(totals)) };
  }

  readTotals(shares) {
    if (!Array.isArray(shares) || shares.length !== this.roster.length) {
      throw new Refusal("A firm's part of the totals is missing.");
    }
    const totals = [0, 1, 2].map((index) => Party.total(shares.map((part) => part[index])));
    if (totals[1] !== totals[2] || totals[1] > totals[0]) {
      throw new Refusal("The totals do not prove the best result, so I will not sign.");
    }
    return totals;
  }

  /**
   * Apply the set-off once every firm's signature checks out. Repeating it changes nothing.
   */
  async settle(shares, votes) {
    if (this.phase === "settled") {
      return this.receipt;
    }
    this.expect("voted");
    const totals = this.readTotals(shares);
    const terms = await this.terms(totals);
    for (const firm of this.roster) {
      const vote = votes?.find((entry) => entry.id === firm.id);
      if (!vote || !(await Sealed.verifyText(firm.card, terms, vote.signature))) {
        throw new Refusal(`${firm.id} has not signed, so nothing is cleared.`);
      }
    }
    const changes = this.applyToBook();
    this.phase = "settled";
    this.receipt = { id: this.id, changes: changes, cleared: totals[1], terms: terms };
    return this.receipt;
  }

  /** Reduce invoices oldest first, up to what was cleared with each partner. */
  applyToBook() {
    const changes = [];
    for (const pair of this.pairs.values()) {
      const left = { 1: pair.outFlow, 0: pair.inFlow };
      for (const [ref, iOwe, offered] of pair.lines) {
        const cut = Math.min(offered, left[iOwe]);
        if (cut > 0) {
          left[iOwe] -= cut;
          const line = this.book.find((entry) => entry.ref === ref);
          line.amount -= cut;
          changes.push({ ref: ref, cut: cut, left: line.amount });
        }
      }
    }
    return changes;
  }

  // Saving, so a firm's server can restart while the owner reads the confirmation.

  save() {
    const { id, book, round, roster, phase, price, level, sweeps, steps, unmatched, receipt } = this;
    const links = [...this.links].map(([key, link]) => [key, link.sent, link.seen]);
    return { id, book, round, roster, phase, price, level, sweeps, steps, unmatched, receipt, links: links, pairs: [...this.pairs] };
  }

  static async restore(saved, identity) {
    const party = await Party.open({ id: saved.id, identity: identity, book: saved.book, round: saved.round, roster: saved.roster });
    for (const key of ["phase", "price", "level", "sweeps", "steps", "unmatched", "receipt"]) {
      party[key] = saved[key];
    }
    party.pairs = new Map(saved.pairs);
    for (const [key, sent, seen] of saved.links) {
      Object.assign(party.links.get(key), { sent: sent, seen: seen });
    }
    return party;
  }
}
