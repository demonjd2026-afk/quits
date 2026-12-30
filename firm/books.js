// The five firms' books. Server-side only: this file is bundled into each firm's Worker,
// never into a public folder, and a Worker reads only its own firm's lines (bookOf).
// Amounts are in paise. All firms and invoices are invented.
const R = 100;

const INVOICES = {
  tulsi: [
    ["TK-311", "asha", "tulsi", 260000 * R],
    ["TK-326", "asha", "tulsi", 160000 * R],
    ["KY-908", "tulsi", "kaveri", 210000 * R],
    ["KY-921", "tulsi", "kaveri", 170000 * R],
    ["KY-934", "tulsi", "kaveri", 60000 * R],
    ["MD-122", "tulsi", "meher", 90000 * R],
  ],
  kaveri: [
    ["KY-908", "tulsi", "kaveri", 210000 * R],
    ["KY-921", "tulsi", "kaveri", 170000 * R],
    ["KY-934", "tulsi", "kaveri", 60000 * R, "Tulsi says two cones were short. We keep it out until that is settled."],
    ["AG-201", "kaveri", "asha", 175000 * R],
    ["ST-550", "kaveri", "sarathi", 140000 * R],
    ["BB-071", "bhairav", "kaveri", 55000 * R],
  ],
  meher: [
    ["MD-122", "tulsi", "meher", 90000 * R],
    ["MD-130", "bhairav", "meher", 120000 * R],
    ["AG-214", "meher", "asha", 60000 * R],
    ["ST-561", "meher", "sarathi", 110000 * R],
  ],
  bhairav: [
    ["BB-064", "asha", "bhairav", 130000 * R],
    ["BB-080", "sarathi", "bhairav", 45000 * R],
    ["MD-130", "bhairav", "meher", 120000 * R],
    ["BB-071", "bhairav", "kaveri", 55000 * R],
  ],
  sarathi: [
    ["ST-550", "kaveri", "sarathi", 140000 * R],
    ["ST-561", "meher", "sarathi", 110000 * R],
    ["AG-220", "sarathi", "asha", 95000 * R],
    ["BB-080", "sarathi", "bhairav", 45000 * R],
    // A claim Asha Garments has no record of. The match step drops it.
    ["ST-577", "asha", "sarathi", 90000 * R],
  ],
};

/** What each firm publishes about how it clears. Its agent answers from this. */
export const HOUSE_RULES = {
  tulsi: "We clear any invoice both sides have on record. We sign without asking again when our net position does not change.",
  kaveri: "We clear undisputed invoices only. An invoice under dispute stays out until both sides agree it. We sign without asking again when our net position does not change.",
  meher: "We clear any invoice both sides have on record. We sign without asking again when our net position does not change.",
  bhairav: "We clear any invoice both sides have on record, of any size. We sign without asking again when our net position does not change.",
  sarathi: "We clear freight bills both sides have on record. We sign without asking again when our net position does not change.",
};

export function bookOf(firm) {
  return INVOICES[firm].map(([ref, from, to, amount, held]) => ({ ref: ref, from: from, to: to, amount: amount, ...(held ? { hold: true, note: held } : {}) }));
}
