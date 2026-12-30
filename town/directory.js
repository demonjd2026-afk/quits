// The demo town's public directory: who the firms are and what they do. Everything here is
// shown on a public page. All six firms are invented. What they owe is not here: each
// firm's book stays on its own server (firm/books.js).
export const TOWN = [
  { id: "asha", name: "Asha Garments", trade: "Stitches school uniforms", visitor: true },
  { id: "tulsi", name: "Tulsi Knits", trade: "Knits fabric", port: 8081 },
  { id: "kaveri", name: "Kaveri Yarns", trade: "Spins cotton yarn", port: 8082 },
  { id: "meher", name: "Meher Dyeworks", trade: "Dyes fabric and trims", port: 8083 },
  { id: "bhairav", name: "Bhairav Buttons", trade: "Makes buttons and thread", port: 8084 },
  { id: "sarathi", name: "Sarathi Transport", trade: "Moves goods between the mills", port: 8085 },
];

export const PEERS = TOWN.filter((firm) => !firm.visitor);

export const nameOf = (id) => TOWN.find((firm) => firm.id === id)?.name || id;
