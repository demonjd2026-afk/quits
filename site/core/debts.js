// Reads a plain list of debts, one per line ("Asha owes Ravi 500"), and splits what a
// round cleared into the loops a person can follow.

export class Debts {
  static MAX_LINES = 60;

  static MAX_NAMES = 12;

  static LINE = /^\s*(.{1,40}?)\s+(?:owes?|->|→|=>)\s+(.{1,40}?)\s*[:,]?\s+(?:₹|rs\.?|inr|\$|€|£)?\s*([\d०-९][\d०-९,]*(?:\.[\d०-९]{1,2})?)\s*(?:\/-|rupees?|rs\.?|inr)?\s*[.;,]?\s*$/iu;

  // Commas must sit where Indian or Western numbers put them. "1,00" could mean 1 or 100,
  // and a guess about money is worse than a question.
  static AMOUNT = /^(?:\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.\d+)?$/;

  /** Digits as typed on an Indian keyboard, such as १२३, as plain digits. */
  static plain(line) {
    return line.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966));
  }

  /**
   * :param text: The list as typed.
   * :return: {names, debts, problems}. Amounts are whole hundredths.
   */
  static parse(text) {
    const names = [];
    const debts = [];
    const problems = [];
    const lines = String(text).split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length > Debts.MAX_LINES) {
      return { names: names, debts: debts, problems: [`Keep the list to ${Debts.MAX_LINES} lines.`] };
    }
    lines.forEach((line, number) => {
      const found = Debts.LINE.exec(line);
      const match = found && Debts.AMOUNT.test(Debts.plain(found[3])) ? found : null;
      const amount = match ? Math.round(Number(Debts.plain(match[3]).replaceAll(",", "")) * 100) : 0;
      if (!match || !Number.isSafeInteger(amount) || amount <= 0 || amount > 1e13) {
        problems.push(`Line ${number + 1} should read like "Asha owes Ravi 500".`);
        return;
      }
      const [from, to] = [match[1], match[2]].map((name) => Debts.known(names, name));
      if (from === to) {
        problems.push(`Line ${number + 1} has someone owing themselves.`);
        return;
      }
      debts.push({ ref: `L${number + 1}`, from: from, to: to, amount: amount });
    });
    if (names.length > Debts.MAX_NAMES) {
      problems.push(`Keep the list to ${Debts.MAX_NAMES} names.`);
    }
    if (!debts.length && !problems.length) {
      problems.push("Type at least one line, such as: Asha owes Ravi 500.");
    }
    return { names: names, debts: debts, problems: problems };
  }

  /** The name as first written, whatever the case of later mentions. */
  static known(names, name) {
    const clean = name.trim().replace(/\s+/g, " ");
    const same = names.find((entry) => entry.toLocaleLowerCase() === clean.toLocaleLowerCase());
    if (!same) {
      names.push(clean);
    }
    return same || clean;
  }

  /**
   * :param cleared: [{from, to, amount}], balanced at every name.
   * :return: Loops as {names, amount}, which add up to exactly what was cleared.
   */
  static loops(cleared) {
    const left = cleared.map((entry) => ({ ...entry })).filter((entry) => entry.amount > 0);
    const loops = [];
    while (left.length) {
      const path = [left[0]];
      const seen = [left[0].from];
      while (!seen.includes(path.at(-1).to)) {
        const at = path.at(-1).to;
        const next = left.find((entry) => entry.from === at);
        if (!next) {
          throw new Error("What was cleared is not balanced.");
        }
        seen.push(at);
        path.push(next);
      }
      const loop = path.slice(seen.indexOf(path.at(-1).to));
      const amount = Math.min(...loop.map((entry) => entry.amount));
      loops.push({ names: loop.map((entry) => entry.from), amount: amount });
      loop.forEach((entry) => { entry.amount -= amount; });
      for (let i = left.length - 1; i >= 0; i -= 1) {
        if (left[i].amount === 0) {
          left.splice(i, 1);
        }
      }
    }
    return loops;
  }
}
