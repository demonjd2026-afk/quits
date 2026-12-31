import assert from "node:assert/strict";
import { test } from "node:test";
import { Courier, LocalSeat } from "../site/core/courier.js";
import { Party } from "../site/core/party.js";
import { Sealed } from "../site/core/sealed.js";
import { Receipt } from "../site/core/receipt.js";
import { exactCleared } from "./exact.mjs";

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const IDENTITIES = await Promise.all(Array.from({ length: 12 }, () => Sealed.newIdentity()));

function network(count, chance, seed) {
  const next = random(seed);
  const debts = [];
  for (let u = 0; u < count; u += 1) {
    for (let v = 0; v < count; v += 1) {
      if (u !== v && next() < chance) {
        debts.push({ from: u, to: v, amount: 1 + Math.floor(next() * 5e7) });
      }
    }
  }
  return debts;
}

async function town(count, debts, edit = () => {}) {
  const name = (index) => `f${index}`;
  const roster = Array.from({ length: count }, (_, index) => ({ id: name(index), card: IDENTITIES[index].card }));
  const parties = [];
  for (let index = 0; index < count; index += 1) {
    const book = debts.map((debt, number) => ({ ref: `I${number}`, from: name(debt.from), to: name(debt.to), amount: debt.amount })).filter((line) => line.from === name(index) || line.to === name(index));
    edit(name(index), book);
    parties.push(await Party.open({ id: name(index), identity: IDENTITIES[index], book: book, round: "test-round", roster: roster }));
  }
  return { parties: parties, courier: new Courier(parties.map((party) => new LocalSeat(party))) };
}

const net = (party) => party.book.reduce((sum, line) => sum + (line.to === party.id ? line.amount : -line.amount), 0);

test("matches an exact solver on 120 random networks, and proves it", async () => {
  for (let seed = 1; seed <= 120; seed += 1) {
    const count = 3 + (seed % 9);
    const debts = network(count, Math.min(0.6, 3 / count), seed);
    const { courier } = await town(count, debts);
    const result = await courier.run();
    assert.equal(result.cleared, exactCleared(count, debts), `seed ${seed}`);
    assert.equal(result.bound, result.cleared, `proof, seed ${seed}`);
    assert.equal(result.owed, debts.reduce((sum, debt) => sum + debt.amount, 0));
  }
});

test("settling changes no firm's net position, and both sides' books still agree", async () => {
  const debts = network(8, 0.4, 77);
  const { parties, courier } = await town(8, debts);
  const before = parties.map(net);
  const result = await courier.run();
  assert.ok(result.cleared > 0);
  await courier.settle();
  assert.deepEqual(parties.map(net), before);
  const left = new Map();
  for (const party of parties) {
    for (const line of party.book) {
      if (left.has(line.ref)) {
        assert.equal(left.get(line.ref), line.amount, line.ref);
      }
      left.set(line.ref, line.amount);
    }
  }
  assert.equal([...left.values()].reduce((a, b) => a + b, 0), result.owed - result.cleared);
});

test("what still stands runs strictly down the levels, so no loop is left", async () => {
  const { parties, courier } = await town(9, network(9, 0.4, 5));
  await courier.run();
  for (const party of parties) {
    for (const partner of party.statement().partners) {
      if (partner.oweAfter > 0) {
        assert.ok(partner.step <= -1);
      }
    }
  }
});

const LOOP = [{ from: 0, to: 1, amount: 500 }, { from: 1, to: 2, amount: 300 }, { from: 2, to: 0, amount: 400 }];

test("an invoice only one side has counts for nothing", async () => {
  const { parties, courier } = await town(3, LOOP, (id, book) => {
    if (id === "f0") {
      book.push({ ref: "FAKE", from: "f1", to: "f0", amount: 9e6 });
    }
  });
  const result = await courier.run();
  assert.equal(result.owed, 1200);
  assert.equal(result.cleared, 900);
  assert.deepEqual(parties[0].unmatched, ["FAKE"]);
});

test("two records of one invoice clear at the smaller amount", async () => {
  const { courier } = await town(3, LOOP, (id, book) => {
    if (id === "f2") {
      book.find((line) => line.ref === "I1").amount = 250;
    }
  });
  assert.equal((await courier.run()).cleared, 750);
});

test("a held invoice stays out", async () => {
  const { courier } = await town(3, LOOP, (id, book) => {
    if (id === "f1") {
      book.find((line) => line.ref === "I1").hold = true;
    }
  });
  assert.equal((await courier.run()).cleared, 0);
});

test("a courier that alters, repeats, drops or redirects an envelope is refused", async () => {
  const attacks = {
    altered: (mail) => { mail[0].data = (mail[0].data[0] === "A" ? "B" : "A") + mail[0].data.slice(1); },
    repeated: (mail) => { mail.push(mail[0]); },
    dropped: (mail) => { mail.pop(); },
    redirected: (mail) => { mail[0] = { ...mail[0], to: "f2" }; },
  };
  for (const [name, attack] of Object.entries(attacks)) {
    const { parties } = await town(3, LOOP);
    const mails = await Promise.all(parties.map((party) => party.offer()));
    const mail = mails.flat().filter((envelope) => envelope.to === "f0");
    attack(mail);
    await assert.rejects(parties[0].match(mail), /altered|repeated|missing|Not every|wrong firm/, name);
  }
});

test("every envelope is the same size, trading partner or stranger", async () => {
  // f3 trades with nobody.
  const { parties } = await town(4, LOOP);
  const sizes = new Set();
  for (const party of parties) {
    for (const envelope of await party.offer()) {
      sizes.add(envelope.data.length);
    }
  }
  assert.equal(sizes.size, 1);
});

test("one published share says nothing without all the others", async () => {
  const { courier } = await town(3, LOOP);
  await courier.run();
  const partial = Party.total(courier.shares.slice(1).map((part) => part[1]));
  assert.ok(partial > 1e12, "a partial sum is a masked 64-bit number");
});

test("nothing clears unless every firm signs the same terms", async () => {
  const { parties, courier } = await town(3, LOOP);
  await courier.run();
  const votes = await Promise.all(parties.map((party) => party.vote(courier.shares)));
  const before = JSON.stringify(parties[0].book);
  await assert.rejects(parties[0].settle(courier.shares, votes.slice(0, 2)), /has not signed/);
  const forged = votes.map((vote) => (vote.id === "f2" ? { id: "f2", signature: votes[1].signature } : vote));
  await assert.rejects(parties[0].settle(courier.shares, forged), /has not signed/);
  assert.equal(JSON.stringify(parties[0].book), before);
  await parties[0].settle(courier.shares, votes);
  const once = JSON.stringify(parties[0].book);
  await parties[0].settle(courier.shares, votes);
  assert.equal(JSON.stringify(parties[0].book), once, "a repeat changes nothing");
});

test("a firm refuses changed totals, and a result that is not the best", async () => {
  const { parties, courier } = await town(3, LOOP);
  await courier.run();
  const shares = structuredClone(courier.shares);
  shares[1][1] = (BigInt(shares[1][1]) - 3n).toString();
  await assert.rejects(parties[0].vote(shares), /do not prove/);
  // Someone returns 10 round the loop: still balanced, no longer the best.
  for (const party of parties) {
    for (const pair of party.pairs.values()) {
      pair.outFlow = Math.max(0, pair.outFlow - 10);
      pair.inFlow = Math.max(0, pair.inFlow - 10);
    }
  }
  assert.ok(parties.some((party) => party.problems().length > 0));
});

test("a round survives a restart between the result and the signature", async () => {
  const { parties, courier } = await town(3, LOOP);
  await courier.run();
  const saved = JSON.parse(JSON.stringify(parties[1].save()));
  courier.seats[1] = new LocalSeat(await Party.restore(saved, IDENTITIES[1]));
  const receipts = await courier.settle();
  assert.equal(receipts[1].cleared, 900);
});

test("a receipt can be checked by anyone, and any change to it shows", async () => {
  const { parties, courier } = await town(3, LOOP);
  await courier.run();
  await courier.settle();
  const receipt = Receipt.make({ round: parties[0].round, roster: parties[0].roster, shares: courier.shares, votes: courier.votes, when: "2027-01-01T00:00:00Z" });
  assert.deepEqual(await Receipt.check(JSON.parse(JSON.stringify(receipt))), { ok: true, owed: 1200, cleared: 900, firms: 3, settledAt: "2027-01-01T00:00:00Z", round: "test-round" });
  const changes = [
    (copy) => { copy.round = "other"; },
    (copy) => { copy.firms[1].card = IDENTITIES[5].card; },
    (copy) => { copy.signatures.pop(); },
    (copy) => { copy.shares[0][1] = "5"; },
    (copy) => { copy.kind = "x"; },
  ];
  for (const change of changes) {
    const copy = structuredClone(receipt);
    change(copy);
    assert.equal((await Receipt.check(copy)).ok, false);
  }
});

test("a receipt signed with invented keys is not called genuine", async () => {
  const { parties, courier } = await town(3, LOOP);
  await courier.run();
  await courier.settle();
  const receipt = Receipt.make({ round: parties[0].round, roster: parties[0].roster, shares: courier.shares, votes: courier.votes, when: "2027-01-01T00:00:00Z" });
  const [visitor, ...rest] = receipt.firms;
  const firms = rest.map((entry) => ({ id: entry.id, name: entry.id }));
  const published = (firm) => rest.find((entry) => entry.id === firm.id).card;
  assert.deepEqual(await Receipt.confirm(receipt, firms, visitor.id, async (firm) => published(firm)), { ok: true, confirmed: 2 });
  // The forger's file is consistent, so only the firms' own sites give it away.
  assert.equal((await Receipt.check(receipt)).ok, true);
  const forged = await Receipt.confirm(receipt, firms, visitor.id, async () => IDENTITIES[5].card);
  assert.match(forged.reason, /^Not genuine/);
  assert.match((await Receipt.confirm(receipt, firms, visitor.id, async () => { throw new Error("down"); })).reason, /^Not confirmed/);
  assert.equal((await Receipt.confirm(receipt, firms.slice(1), visitor.id, async (firm) => published(firm))).ok, false);
});
