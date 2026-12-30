// A round where one person typed everyone's debts. Every firm runs in this one tab, with
// the same protocol and the same proof as a round between websites.
import { Courier, LocalSeat } from "./courier.js";
import { Party } from "./party.js";
import { Sealed } from "./sealed.js";

export class ListRound {
  static async run(names, debts, watch) {
    const round = Sealed.encode(crypto.getRandomValues(new Uint8Array(16)));
    const identities = await Promise.all(names.map(() => Sealed.newIdentity()));
    const roster = names.map((name, index) => ({ id: name, card: identities[index].card }));
    const parties = await Promise.all(names.map((name, index) => Party.open({
      id: name,
      identity: identities[index],
      book: debts.filter((debt) => debt.from === name || debt.to === name).map((debt) => ({ ...debt })),
      round: round,
      roster: roster,
    })));
    const courier = new Courier(parties.map((party) => new LocalSeat(party)), watch);
    const result = await courier.run();
    return { result: result, statements: parties.map((party) => party.statement()) };
  }
}
