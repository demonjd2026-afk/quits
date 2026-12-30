// Carries sealed envelopes between firms and keeps the order of play. It runs in the
// visitor's tab. It learns the list of firms, how many steps the round took, which firm is
// busy, and the three totals the round publishes. It cannot read or change anything else.
import { Party } from "./party.js";

export class Courier {
  static MAX_STEPS = 6000;

  /**
   * :param seats: One per firm: {id, call(method, args)}, wherever that firm runs.
   * :param watch: Called with each event, for the page.
   */
  constructor(seats, watch = () => {}) {
    this.seats = seats;
    this.watch = watch;
    this.boxes = new Map(seats.map((seat) => [seat.id, []]));
    this.envelopes = 0;
    this.bytes = 0;
    this.requests = 0;
  }

  /** Call every firm at once, each with its own mail. */
  async all(method, argsFor = () => ({})) {
    const replies = await Promise.all(this.seats.map((seat) => {
      this.requests += 1;
      return seat.call(method, argsFor(seat.id));
    }));
    for (const reply of replies) {
      this.collect(reply.mail);
    }
    return replies;
  }

  collect(mail) {
    for (const envelope of mail || []) {
      this.boxes.get(envelope.to)?.push(envelope);
      this.envelopes += 1;
      this.bytes += envelope.data.length;
    }
  }

  take(id) {
    const mail = this.boxes.get(id);
    this.boxes.set(id, []);
    return mail;
  }

  async run() {
    await this.all("offer");
    this.watch({ type: "offers" });
    const matched = await this.all("match", (id) => ({ mail: this.take(id) }));
    const busy = new Set(this.seats.filter((seat, index) => matched[index].busy).map((seat) => seat.id));
    let steps = 0;
    let last = -1;
    while (busy.size || [...this.boxes.values()].some((mail) => mail.length)) {
      // The next busy firm in turn. A firm stays busy until it acts, so nobody waits.
      let turn = null;
      for (let i = 1; i <= this.seats.length && turn === null; i += 1) {
        const index = (last + i) % this.seats.length;
        if (busy.has(this.seats[index].id)) {
          turn = this.seats[index].id;
          last = index;
        }
      }
      const replies = await this.all("relax", (id) => ({ mail: this.take(id), turn: id === turn }));
      replies.forEach((reply, index) => busy[reply.busy ? "add" : "delete"](this.seats[index].id));
      if (turn) {
        steps += 1;
        this.watch({ type: "step", firm: turn, steps: steps, envelopes: this.envelopes });
      }
      if (steps > Courier.MAX_STEPS) {
        throw new Error("This round took too many steps and was stopped. Nothing changed.");
      }
    }
    let moved = true;
    let sweeps = 0;
    while (moved) {
      const replies = await this.all("sweep", (id) => ({ mail: this.take(id) }));
      moved = replies.some((reply) => reply.moved);
      sweeps += 1;
      this.watch({ type: "sweep", sweeps: sweeps, envelopes: this.envelopes });
    }
    const closed = await this.all("close", (id) => ({ mail: this.take(id) }));
    this.shares = closed.map((reply) => reply.shares);
    const [owed, cleared, bound] = [0, 1, 2].map((index) => Party.total(this.shares.map((part) => part[index])));
    const result = { owed: owed, cleared: cleared, bound: bound, proved: cleared === bound, steps: steps, sweeps: sweeps, envelopes: this.envelopes, bytes: this.bytes, requests: this.requests };
    this.watch({ type: "closed", ...result });
    return result;
  }

  /** Collect every signature, then deliver all of them to everyone. */
  async settle() {
    const votes = await this.all("vote", () => ({ shares: this.shares }));
    this.votes = votes;
    this.watch({ type: "signed", count: votes.length });
    return this.all("settle", () => ({ shares: this.shares, votes: votes }));
  }
}

/** A firm in this same tab. */
export class LocalSeat {
  constructor(party) {
    this.id = party.id;
    this.party = party;
  }

  async call(method, args) {
    const { party } = this;
    switch (method) {
      case "offer": return { mail: await party.offer() };
      case "match": return party.match(args.mail);
      case "relax": return party.relax(args.mail, args.turn);
      case "sweep": return party.sweep(args.mail);
      case "close": return party.close(args.mail);
      case "vote": return party.vote(args.shares);
      case "settle": return party.settle(args.shares, args.votes);
      default: throw new Error("Unknown step.");
    }
  }
}
