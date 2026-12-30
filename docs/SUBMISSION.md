# Devpost text

**Name:** Quits

**Tagline:** Cancels loops of unpaid invoices between firms' own websites, with no cash moving and nobody's books shared.

**Inspiration.** India's Economic Survey 2025-26 puts about ₹8.1 lakh crore in delayed payments to small firms. Part of that kind of debt runs in loops, where everyone waits for everyone else. The loop is spread over several firms' books, so no single website can find it. A web where sites have agents can.

**What it does.** You play Asha Garments, one of six invented firms, each on its own website. With your consent, your browser carries sealed envelopes between the sites. In 16 steps they find that ₹12.2 lakh of the ₹18.2 lakh owed cancels, prove that no better answer exists, and sign. No firm shows its books. You can also paste your own debts, between flatmates or suppliers, and the same method works them out in your tab.

**How we built it.** Clearing the most debt is a maximum circulation problem. We solve it with Bertsekas's epsilon-relaxation, which needs each firm to talk only to firms it already trades with, and prove it with linear programming duality, which each firm can check from its own invoices. Envelopes use ECDH and AES-GCM, totals are published under masks that cancel, and settlement needs every firm's signature. The page runs a Neuro SAN network in the browser: a desk agent, a signing clerk that alone can sign, and a list reader with no tools. Each firm has its own site, MCP server, keys and clerk.

**Challenges.** A courier that cannot read envelopes could still learn who trades with whom by watching who writes to whom, so every firm writes to every other firm at every step, in envelopes of one size.

**Accomplishments.** On 120 random networks in the test suite the result equals an exact solver's every time, and the proof always holds.

**What we learned.** What makes this problem hard for a platform, that no one may see the whole network, is what makes it suit the open web: neighbours already know what they share.

**What's next.** Connecting real accounts, and clearing chains with a small amount of cash placed where it settles the most.

## Before submitting

- [ ] Deploy the six Workers and open the live site
- [ ] Set the three `QUITS_LLM_*` secrets with a spending limit on the key, and try the assistant
- [ ] Run the challenge's conformance check on the live address
- [ ] Record the video, under 2 minutes, with your own live voice
- [ ] Add screenshots and `docs/thumbnail.png`
