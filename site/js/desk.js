// The page's one state object. The page's buttons and the assistant's tools call the same
// methods here, so both follow one set of rules. It is loaded unbundled, by one address, so
// there is only ever one copy.
import { Courier, LocalSeat } from "../core/courier.js";
import { Debts } from "../core/debts.js";
import { ListRound } from "../core/list-round.js";
import { Party } from "../core/party.js";
import { Receipt } from "../core/receipt.js";
import { Sealed } from "../core/sealed.js";
import { ASHA_BOOK } from "./asha-book.js";
import { RemoteSeat } from "./remote-seat.js";
import { FIRMS, ME, nameOf } from "./town.js";

const FRESH = { phase: "idle", progress: null, result: null, mine: null, inside: null, receipt: null, error: null, unknown: false };

export class Desk {
  constructor() {
    this.state = { mode: "town", ...FRESH, book: structuredClone(ASHA_BOOK), list: null, log: [], sites: {}, version: 0 };
    this.listeners = new Set();
    this.watchers = new Set();
  }

  getState = () => this.state;

  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Hear each step of a round as it happens, for the moving picture. */
  watch(watcher) {
    this.watchers.add(watcher);
    return () => this.watchers.delete(watcher);
  }

  set(change) {
    this.state = { ...this.state, ...change, version: this.state.version + 1 };
    this.listeners.forEach((listener) => listener());
  }

  /** Add a line to the activity feed. */
  note(kind, text) {
    this.set({ log: [...this.state.log, { id: this.state.version, at: Date.now(), kind: kind, text: text }].slice(-200) });
  }

  get busy() {
    return ["running", "settling"].includes(this.state.phase);
  }

  static refuse(reason) {
    return { ok: false, reason: reason };
  }

  // The town.

  setHold(ref, hold) {
    if (this.busy) {
      return Desk.refuse("A round is running. Wait for it to finish.");
    }
    if (this.state.phase === "settled") {
      return Desk.refuse("This round is signed. Start again to change your book.");
    }
    if (!this.state.book.some((line) => line.ref === ref)) {
      return Desk.refuse("That invoice is not in your book.");
    }
    // A changed book makes an earlier result out of date.
    this.set({ ...FRESH, mode: "town", book: this.state.book.map((line) => (line.ref === ref ? { ...line, hold: hold } : line)) });
    return { ok: true, invoice: ref, heldBack: hold };
  }

  checkRun() {
    if (this.busy) {
      return Desk.refuse("A round is already running.");
    }
    if (this.state.mode === "town" && this.state.phase === "settled") {
      return Desk.refuse("This round is signed. Start again first.");
    }
    return { ok: true };
  }

  /**
   * Run a round with the five firms. The caller has asked the visitor first.
   */
  async run() {
    const check = this.checkRun();
    if (!check.ok) {
      return check;
    }
    this.set({ ...FRESH, mode: "town", phase: "running", progress: { steps: 0, sweeps: 0, envelopes: 0, stage: "Reading each firm's public keys" } });
    try {
      const round = Sealed.encode(crypto.getRandomValues(new Uint8Array(16)));
      const identity = await Sealed.newIdentity();
      this.note("start", `Round ${round.slice(0, 8)} started`);
      const cards = await Promise.all(FIRMS.map((firm) => this.contact(firm)));
      const roster = [{ id: ME.id, card: identity.card }, ...FIRMS.map((firm, index) => ({ id: firm.id, card: cards[index] }))];
      const book = this.state.book.map((line) => ({ ...line }));
      this.party = await Party.open({ id: ME.id, identity: identity, book: book, round: round, roster: roster });
      this.remote = FIRMS.map((firm) => new RemoteSeat({ ...firm, round: round, roster: roster }));
      this.courier = new Courier([new LocalSeat(this.party), ...this.remote], (event) => this.onEvent(event));
      const result = await this.courier.run();
      this.set({ phase: "ready", result: result, mine: this.party.statement() });
      return this.summary();
    } catch (error) {
      const reason = error.message.includes("Nothing changed") ? error.message : `${error.message} Nothing changed. Try again in a moment.`;
      this.set({ phase: "failed", error: reason });
      this.note("stop", reason);
      return Desk.refuse(reason);
    }
  }

  /** Read one firm's public keys, and time its answer. */
  async contact(firm) {
    const began = performance.now();
    try {
      const card = await RemoteSeat.readCard(firm);
      const site = { online: true, ms: Math.round(performance.now() - began), key: (await Sealed.digest(card)).slice(0, 10) };
      this.set({ sites: { ...this.state.sites, [firm.id]: site } });
      this.note("site", `${firm.name} is online and gave its keys in ${site.ms} ms`);
      return card;
    } catch {
      this.set({ sites: { ...this.state.sites, [firm.id]: { online: false } } });
      throw new Error(`${firm.name}'s site did not answer. Nothing changed. Try again in a moment.`);
    }
  }

  onEvent(event) {
    this.watchers.forEach((watcher) => watcher(event));
    const progress = { ...this.state.progress };
    if (event.type === "offers") {
      progress.stage = "Comparing invoices, partner by partner";
    } else if (event.type === "step") {
      Object.assign(progress, { stage: `${nameOf(event.firm)} passes on a surplus`, steps: event.steps, envelopes: event.envelopes });
    } else if (event.type === "sweep") {
      Object.assign(progress, { stage: "Agreeing the proof", sweeps: event.sweeps, envelopes: event.envelopes });
    } else if (event.type === "signed") {
      progress.stage = "Every firm has signed";
    }
    this.set({ progress: progress });
    if (event.type === "offers") {
      this.note("sealed", "Every firm sealed its offers");
    } else if (event.type === "step") {
      this.note("step", `${nameOf(event.firm)} passed on a surplus, step ${event.steps}`);
    } else if (event.type === "closed") {
      this.note("proof", `${Desk.money(event.cleared)} cancels. The ceiling is ${Desk.money(event.bound)}, so it is proved`);
    } else if (event.type === "signed") {
      this.note("sign", `${event.count} firms signed`);
    }
  }

  checkSettle() {
    if (this.state.mode !== "town" || this.state.phase !== "ready") {
      return Desk.refuse("There is no finished round to sign. Run one first.");
    }
    if (this.state.result.cleared === 0) {
      return Desk.refuse("Nothing cancels in this round, so there is nothing to sign.");
    }
    return { ok: true, cleared: this.state.result.cleared, changes: this.state.mine.partners };
  }

  async settle() {
    const check = this.checkSettle();
    if (!check.ok) {
      return check;
    }
    this.set({ phase: "settling" });
    try {
      const receipts = await this.courier.settle();
      const file = Receipt.make({ round: this.party.round, roster: this.party.roster, shares: this.courier.shares, votes: this.courier.votes, when: new Date().toISOString() });
      this.set({ phase: "settled", receipt: { firms: receipts.length, file: file, check: await Receipt.check(file) }, book: this.party.book.map((line) => ({ ...line })) });
      this.note("done", "Settled in all six books");
      return { ok: true, ...this.summary() };
    } catch (error) {
      // Once a signature may have left, the honest answer is "unknown", not "failed".
      this.set({ phase: "failed", unknown: Boolean(error.unknown), error: error.unknown ? `${error.message} Your books may or may not have been settled. Do not sign this round again: check with each firm.` : error.message });
      if (error.unknown) {
        throw error;
      }
      return Desk.refuse(error.message);
    }
  }

  /**
   * Demo only: the five firms are invented, so they agree to show their books.
   */
  async lookInside() {
    if (this.state.inside) {
      return { ok: true, ...this.describeInside() };
    }
    if (this.state.mode !== "town" || !["ready", "settled"].includes(this.state.phase)) {
      return Desk.refuse("Run a round first.");
    }
    try {
      const statements = [this.party.statement(), ...await Promise.all(this.remote.map((seat) => seat.call("look")))];
      this.set({ inside: Desk.graph(statements) });
      return { ok: true, ...this.describeInside() };
    } catch (error) {
      return Desk.refuse(error.message);
    }
  }

  // Your own list.

  async loadList(text) {
    if (this.busy) {
      return Desk.refuse("A round is running. Wait for it to finish.");
    }
    const parsed = Debts.parse(text);
    if (parsed.problems.length) {
      this.set({ list: { text: text, problems: parsed.problems } });
      return Desk.refuse(parsed.problems.join(" "));
    }
    this.set({ ...FRESH, mode: "list", phase: "running", list: { text: text, problems: [], names: parsed.names }, progress: { steps: 0, sweeps: 0, envelopes: 0, stage: "Working in this tab" } });
    try {
      const { result, statements } = await ListRound.run(parsed.names, parsed.debts, (event) => this.onEvent(event));
      this.set({ phase: "ready", result: result, inside: Desk.graph(statements) });
      return this.summary();
    } catch (error) {
      this.set({ phase: "failed", error: error.message });
      return Desk.refuse(error.message);
    }
  }

  reset() {
    if (this.busy) {
      return Desk.refuse("A round is running. Wait for it to finish.");
    }
    this.set({ mode: "town", ...FRESH, book: structuredClone(ASHA_BOOK) });
    return { ok: true };
  }

  // Plain views of the state.

  static graph(statements) {
    const debts = statements.flatMap((statement) => statement.partners.filter((partner) => partner.owe > 0).map((partner) => ({ from: statement.id, to: partner.id, before: partner.owe, after: partner.oweAfter })));
    const cleared = debts.map((debt) => ({ from: debt.from, to: debt.to, amount: debt.before - debt.after }));
    return {
      firms: statements.map((statement) => ({ id: statement.id, level: statement.level, unmatched: statement.unmatched, held: statement.held || [] })),
      debts: debts,
      loops: Debts.loops(cleared),
    };
  }

  static money(amount) {
    const paise = amount % 100 ? 2 : 0;
    return `₹${(amount / 100).toLocaleString("en-IN", { minimumFractionDigits: paise, maximumFractionDigits: paise })}`;
  }

  /** The visitor's result in plain sentences, so a model repeats them and works out nothing. */
  static sentences(partners, settled) {
    const line = (who, before, after) => {
      if (before === after) {
        return `${who} ${Desk.money(before)}, and this round does not change it.`;
      }
      return settled ? `${who} ${Desk.money(after)}. It was ${Desk.money(before)} before the round.` : `${who} ${Desk.money(before)} now. Once signed, it drops to ${Desk.money(after)}.`;
    };
    return partners.flatMap((partner) => [
      ...(partner.owe ? [line(`You owe ${nameOf(partner.id)}`, partner.owe, partner.oweAfter)] : []),
      ...(partner.owed ? [line(`${nameOf(partner.id)} owes you`, partner.owed, partner.owedAfter)] : []),
    ]);
  }

  describeInside() {
    const { inside } = this.state;
    return {
      loopsCancelled: inside.loops.map((loop) => `${[...loop.names, loop.names[0]].map(nameOf).join(" > ")}: ${Desk.money(loop.amount)} comes off each of its ${loop.names.length} debts, so ${Desk.money(loop.amount * loop.names.length)} cancels in this loop`),
      stillOwed: inside.debts.filter((debt) => debt.after > 0).map((debt) => `${nameOf(debt.from)} owes ${nameOf(debt.to)} ${Desk.money(debt.after)}`),
      // An invoice one firm holds back looks unmatched to the other: say it once.
      keptOut: inside.firms.flatMap((firm) => [
        ...firm.held.map((line) => `${line.ref}, held by ${nameOf(firm.id)}: ${line.note}`),
        ...firm.unmatched.filter((ref) => !inside.firms.some((other) => other.held.some((line) => line.ref === ref))).map((ref) => `${ref}, in ${nameOf(firm.id)}'s book only`),
      ]),
    };
  }

  /** What the assistant reads. */
  summary() {
    const { mode, phase, result, mine, book, error, receipt } = this.state;
    const view = { ok: phase !== "failed", mode: mode === "town" ? "six demo firms" : "the visitor's own list", phase: phase };
    if (mode === "town") {
      view.visitorPlays = ME.name;
      view.bookNote = phase === "ready" ? "These are the amounts before signing. See visitorPartners for what the round changes." : "These are the current amounts.";
      view.book = book.map((line) => ({ invoice: line.ref, what: line.what, line: `${nameOf(line.from)} owes ${nameOf(line.to)} ${Desk.money(line.amount)}`, heldBack: Boolean(line.hold) }));
    }
    if (result) {
      view.result = { totalOwed: Desk.money(result.owed), cancels: Desk.money(result.cleared), mostPossible: Desk.money(result.bound), proved: result.proved, cashMoved: "₹0", steps: result.steps, sealedEnvelopes: result.envelopes };
    }
    if (mine) {
      view.visitorPartners = Desk.sentences(mine.partners, phase === "settled");
    }
    if (this.state.inside) {
      Object.assign(view, this.describeInside());
    }
    if (receipt) {
      view.signedBy = `${receipt.firms} firms`;
    }
    if (error) {
      view.problem = error;
    }
    return view;
  }
}

export const desk = new Desk();
