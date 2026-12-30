// An independent exact solver, for tests only: maximum circulation by cancelling negative
// cycles, with the whole network in view. It shares no code with the protocol.
export function exactCleared(count, debts) {
  const flow = debts.map(() => 0);
  for (;;) {
    const distance = Array(count).fill(0);
    const via = Array(count).fill(null);
    let last = -1;
    for (let sweep = 0; sweep < count; sweep += 1) {
      last = -1;
      debts.forEach((debt, index) => {
        if (flow[index] < debt.amount && distance[debt.from] - 1 < distance[debt.to]) {
          distance[debt.to] = distance[debt.from] - 1;
          via[debt.to] = [index, 1, debt.from];
          last = debt.to;
        }
        if (flow[index] > 0 && distance[debt.to] + 1 < distance[debt.from]) {
          distance[debt.from] = distance[debt.to] + 1;
          via[debt.from] = [index, -1, debt.to];
          last = debt.from;
        }
      });
    }
    if (last < 0) {
      return flow.reduce((sum, value) => sum + value, 0);
    }
    for (let i = 0; i < count; i += 1) {
      last = via[last][2];
    }
    const loop = [];
    let at = last;
    do {
      loop.push(via[at]);
      at = via[at][2];
    } while (at !== last);
    const room = Math.min(...loop.map(([index, sign]) => (sign > 0 ? debts[index].amount - flow[index] : flow[index])));
    loop.forEach(([index, sign]) => { flow[index] += sign * room; });
  }
}
