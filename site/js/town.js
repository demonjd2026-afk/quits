// The five firm sites this page may contact. tools/build.mjs rewrites the origins for a
// local run.
export const FIRMS = [
  { id: "tulsi", name: "Tulsi Knits", trade: "Knits fabric", origin: "https://quits-tulsi.jayanthdolai.workers.dev" },
  { id: "kaveri", name: "Kaveri Yarns", trade: "Spins cotton yarn", origin: "https://quits-kaveri.jayanthdolai.workers.dev" },
  { id: "meher", name: "Meher Dyeworks", trade: "Dyes fabric and trims", origin: "https://quits-meher.jayanthdolai.workers.dev" },
  { id: "bhairav", name: "Bhairav Buttons", trade: "Makes buttons and thread", origin: "https://quits-bhairav.jayanthdolai.workers.dev" },
  { id: "sarathi", name: "Sarathi Transport", trade: "Moves goods between the mills", origin: "https://quits-sarathi.jayanthdolai.workers.dev" },
];

export const ME = { id: "asha", name: "Asha Garments", trade: "Stitches school uniforms" };

export const nameOf = (id) => [ME, ...FIRMS].find((firm) => firm.id === id)?.name || id;
