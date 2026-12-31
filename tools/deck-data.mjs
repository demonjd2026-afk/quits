// Runs one real round between the six demo firms and writes what happened to
// web/deck/round.json, so every figure and thread in the presentation is the protocol's own.
//   node tools/deck-data.mjs
import { writeFileSync } from "node:fs";
import { bookOf } from "../firm/books.js";
import { Courier, LocalSeat } from "../site/core/courier.js";
import { Party } from "../site/core/party.js";
import { Sealed } from "../site/core/sealed.js";
import { ASHA_BOOK } from "../site/js/asha-book.js";
import { Desk } from "../site/js/desk.js";
import { TOWN } from "../town/directory.js";

const people = await Promise.all(TOWN.map(async (firm) => ({ id: firm.id, identity: await Sealed.newIdentity() })));
const roster = people.map(({ id, identity }) => ({ id: id, card: identity.card }));
const round = Sealed.encode(crypto.getRandomValues(new Uint8Array(16)));
const parties = await Promise.all(people.map(({ id, identity }) => Party.open({ id: id, identity: identity, round: round, roster: roster, book: id === "asha" ? structuredClone(ASHA_BOOK) : bookOf(id) })));
const result = await new Courier(parties.map((party) => new LocalSeat(party)), () => {}).run();
const held = (id) => (id === "asha" ? [] : bookOf(id).filter((line) => line.hold));
const { firms, debts, loops } = Desk.graph(parties.map((party) => ({ ...party.statement(), held: held(party.id) })));
writeFileSync(new URL("../web/deck/round.json", import.meta.url), `${JSON.stringify({
  owed: result.owed, cleared: result.cleared, bound: result.bound, steps: result.steps, envelopes: result.envelopes,
  firms: firms.map(({ id, level }) => ({ id: id, name: TOWN.find((firm) => firm.id === id).name, level: level })), debts: debts, loops: loops,
}, null, 1)}\n`);
console.log(result.owed / 100, result.cleared / 100, loops.length, "loops");
