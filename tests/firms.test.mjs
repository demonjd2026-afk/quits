import assert from "node:assert/strict";
import { test } from "node:test";
import { bookOf } from "../firm/books.js";
import { memoryFirm } from "../firm/memory.js";
import { Courier, LocalSeat } from "../site/core/courier.js";
import { Party } from "../site/core/party.js";
import { Sealed } from "../site/core/sealed.js";
import { ASHA_BOOK } from "../site/js/asha-book.js";
import { RemoteSeat } from "../site/js/remote-seat.js";
import { PEERS, TOWN } from "../town/directory.js";
import { exactCleared } from "./exact.mjs";

const origins = Object.fromEntries(PEERS.map((firm) => [firm.id, `https://${firm.id}.test`]));
const services = {};
const seen = [];

async function web(url, init = {}) {
  const target = new URL(url);
  const service = services[target.hostname.split(".")[0]];
  if (target.pathname !== "/mcp") {
    return service.card();
  }
  seen.push(init.body);
  return service.mcp(new Request(url, { method: init.method, headers: init.headers, body: init.body }));
}

for (const firm of PEERS) {
  services[firm.id] = await memoryFirm(firm.id, origins, web);
}
globalThis.fetch = web;

async function round(book = structuredClone(ASHA_BOOK), swap = (roster) => roster) {
  const id = Sealed.encode(crypto.getRandomValues(new Uint8Array(16)));
  const me = await Sealed.newIdentity();
  const firms = PEERS.map((firm) => ({ ...firm, origin: origins[firm.id] }));
  const roster = swap([{ id: "asha", card: me.card }, ...await Promise.all(firms.map(async (firm) => ({ id: firm.id, card: await RemoteSeat.readCard(firm) })))]);
  const mine = await Party.open({ id: "asha", identity: me, book: book, round: id, roster: roster });
  const remote = firms.map((firm) => new RemoteSeat({ ...firm, round: id, roster: roster }));
  return { mine: mine, remote: remote, courier: new Courier([new LocalSeat(mine), ...remote]) };
}

/** Every invoice both sides hold and neither keeps out. */
function truth() {
  const index = Object.fromEntries(TOWN.map((firm, number) => [firm.id, number]));
  const books = { asha: ASHA_BOOK, ...Object.fromEntries(PEERS.map((firm) => [firm.id, bookOf(firm.id)])) };
  const both = (line) => [line.from, line.to].every((id) => books[id].some((entry) => entry.ref === line.ref && !entry.hold));
  const lines = new Map();
  for (const book of Object.values(books)) {
    book.filter(both).forEach((line) => lines.set(line.ref, line));
  }
  return [...lines.values()].map((line) => ({ from: index[line.from], to: index[line.to], amount: line.amount }));
}

test("six firms on six origins clear the most possible, and prove it", async () => {
  const { mine, remote, courier } = await round();
  const result = await courier.run();
  const debts = truth();
  assert.equal(result.owed, debts.reduce((sum, debt) => sum + debt.amount, 0));
  assert.equal(result.cleared, exactCleared(6, debts));
  assert.equal(result.proved, true);
  console.log(`# owed ${result.owed / 100}, cleared ${result.cleared / 100}, steps ${result.steps}, sweeps ${result.sweeps}, requests ${result.requests}`);
  const sarathi = await remote.find((seat) => seat.id === "sarathi").call("look");
  assert.deepEqual(sarathi.unmatched, ["ST-577"], "the made-up claim is dropped");
  const receipts = await courier.settle();
  assert.equal(receipts.length, 6);
  assert.equal(mine.phase, "settled");
});

test("no invoice number, amount or trading partner appears in what the courier carries", async () => {
  seen.length = 0;
  const { courier } = await round();
  await courier.run();
  const traffic = seen.join("\n");
  assert.ok(traffic.length > 100000);
  for (const line of PEERS.flatMap((firm) => bookOf(firm.id))) {
    assert.ok(!traffic.includes(line.ref), line.ref);
    assert.ok(!traffic.includes(String(line.amount)), String(line.amount));
  }
});

test("a courier that swaps in its own key for a firm is caught", async () => {
  const fake = await Sealed.newIdentity();
  const { courier } = await round(undefined, (roster) => roster.map((entry) => (entry.id === "kaveri" ? { ...entry, card: fake.card } : entry)));
  await assert.rejects(courier.run(), /not the ones on its own site/);
});

test("holding an invoice back keeps it out", async () => {
  const book = structuredClone(ASHA_BOOK);
  book.forEach((line) => { line.hold = line.to === "asha"; });
  const { mine, courier } = await round(book);
  await courier.run();
  assert.equal(mine.statement().partners.reduce((sum, partner) => sum + partner.owe - partner.oweAfter, 0), 0);
});

test("the endpoint refuses bad requests in plain words", async () => {
  const ask = async (body) => (await services.tulsi.mcp(new Request("https://tulsi.test/mcp", { method: "POST", body: body }))).json();
  const call = (name, args) => ask(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: name, arguments: args } }));
  assert.equal((await ask("{")).error.code, -32600);
  assert.equal((await call("nope", {})).error.code, -32602);
  assert.match((await call("quits_relax", { round: "x", mail: [], turn: true })).result.content[0].text, /not valid/);
  assert.match((await call("quits_relax", { round: "a".repeat(20), mail: [], turn: true })).result.content[0].text, /not open/);
  assert.match((await call("demo_look_inside", { round: "a".repeat(20), extra: 1 })).result.content[0].text, /Unknown argument/);
  const rules = await call("get_house_rules", {});
  assert.match(rules.result.structuredContent.rules, /both sides/);
  const list = await ask(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }));
  assert.equal(list.result.tools.length, 9);
});

test("with one of the visitor's invoices held back, the result still matches an exact solver", async () => {
  const book = structuredClone(ASHA_BOOK);
  book.find((line) => line.ref === "BB-064").hold = true;
  const { courier } = await round(book);
  const result = await courier.run();
  const index = TOWN.map((firm) => firm.id);
  const debts = truth().filter((debt) => !(debt.from === index.indexOf("asha") && debt.to === index.indexOf("bhairav")));
  assert.equal(result.cleared, exactCleared(6, debts));
  assert.equal(result.proved, true);
});
