import assert from "node:assert/strict";
import { test } from "node:test";
import { registerActions as bridge } from "../site/bridge/bridge-actions.js";
import { Debts } from "../site/core/debts.js";
import { desk, Desk } from "../site/js/desk.js";
import { registerActions } from "../site/site-actions.js";

const collect = (register) => {
  const found = {};
  register({ register: (action) => { found[action.name] = action; } });
  return found;
};

test("reads the ways people write a debt", () => {
  const { debts, names, problems } = Debts.parse("Asha owes Ravi 500\nravi -> Meena: 1,250.50\nMeena owes Asha ₹300\nMeena Rao owes Asha Rs. 20");
  assert.deepEqual(problems, []);
  assert.deepEqual(names, ["Asha", "Ravi", "Meena", "Meena Rao"]);
  assert.deepEqual(debts.map((debt) => debt.amount), [50000, 125050, 30000, 2000]);
});

test("refuses lines it cannot read, and says which", () => {
  assert.match(Debts.parse("Asha paid Ravi").problems[0], /Line 1/);
  assert.match(Debts.parse("Asha owes asha 5").problems[0], /themselves/);
  assert.match(Debts.parse("A owes B 0").problems[0], /Line 1/);
  assert.match(Debts.parse("").problems[0], /at least one/);
});

test("the loops add up to exactly what cancelled", () => {
  const cleared = [{ from: "a", to: "b", amount: 5 }, { from: "b", to: "c", amount: 3 }, { from: "c", to: "a", amount: 3 }, { from: "b", to: "a", amount: 2 }];
  const loops = Debts.loops(cleared);
  assert.equal(loops.reduce((sum, loop) => sum + loop.amount * loop.names.length, 0), 13);
});

test("anything that contacts a firm or signs asks the visitor first", () => {
  const actions = collect(registerActions);
  assert.deepEqual(Object.values(actions).filter((action) => action.effect === "irreversible").map((action) => action.name), ["run_clearing", "sign_and_settle"]);
});

test("nothing can be signed before a round, and a bad invoice is refused", async () => {
  const actions = collect(registerActions);
  assert.equal((await actions.sign_and_settle.execute({})).ok, false);
  assert.equal(actions.hold_invoice.execute({ invoice: "XX-1", hold: true }).ok, false);
  assert.equal(actions.hold_invoice.execute({ invoice: "BB-064", hold: true }).ok, true);
  assert.equal(actions.get_clearing_state.execute({}).book.find((line) => line.invoice === "BB-064").heldBack, true);
  desk.reset();
});

test("a visitor's own list, on the page and through the bridge", async () => {
  const lines = ["Ravi owes Meena 900", "Meena owes Joseph 700", "Joseph owes Ravi 650"];
  const own = await collect(registerActions).clear_debt_list.execute({ lines: lines });
  assert.equal(own.result.cancels, "₹1,950");
  assert.equal(own.result.proved, true);
  const shared = await collect(bridge).clear_debt_list.execute({ lines: lines });
  assert.deepEqual([shared.totalOwed, shared.cancels, shared.mostPossible, shared.proved], [2250, 1950, 1950, true]);
  assert.deepEqual(shared.stillOwed, ["Ravi owes Meena 250", "Meena owes Joseph 50"]);
  desk.reset();
});

test("the page itself words each change, so a model has nothing to work out", () => {
  const partners = [{ id: "tulsi", owe: 42000000, oweAfter: 9000000, owed: 0, owedAfter: 0 }, { id: "kaveri", owe: 0, oweAfter: 0, owed: 17500000, owedAfter: 0 }, { id: "meher", owe: 0, oweAfter: 0, owed: 500, owedAfter: 500 }];
  assert.deepEqual(Desk.sentences(partners, false), [
    "You owe Tulsi Knits ₹4,20,000 now. Once signed, it drops to ₹90,000.",
    "Kaveri Yarns owes you ₹1,75,000 now. Once signed, it drops to ₹0.",
    "Meher Dyeworks owes you ₹5, and this round does not change it.",
  ]);
  assert.equal(Desk.sentences(partners, true)[1], "Kaveri Yarns owes you ₹0. It was ₹1,75,000 before the round.");
});

test("an amount that could be read two ways is refused, not guessed", () => {
  for (const amount of ["1,00", "1,,,2", ",5", "12,34", "1,2345", "5,"]) {
    assert.match(Debts.parse(`A owes B ${amount}`).problems[0] || `read ${amount}`, /Line 1/);
  }
  for (const [amount, paise] of [["1,000", 100000], ["1,20,000", 12000000], ["1,200,000.50", 120000050], ["Rs 1,000/-", 100000], ["100 rupees", 10000], ["100.", 10000], ["१००", 10000]]) {
    assert.equal(Debts.parse(`A owes B ${amount}`).debts[0]?.amount, paise, amount);
  }
});
