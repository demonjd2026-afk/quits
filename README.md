# Quits

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-2340e0.svg)](LICENSE)
[![Open Agentic Web: MVP Profile 0.3](https://img.shields.io/badge/open%20agentic%20web-MVP%20profile%200.3-0b9a72.svg)](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
[![Tests: 28](https://img.shields.io/badge/tests-28-07213a.svg)](tests)

**Clear the loop, keep the cash.** An entry for the
[Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/).

[Live app](https://quits.jayanthdolai.workers.dev/) | [Presentation](https://demonjd2026-afk.github.io/quits/)

Small firms often owe each other money in loops: A owes B, B owes C, C owes A. Taking the
same amount off all three costs nobody anything and needs no cash. No single firm can see
the loop, though, and none will hand over its books. Quits lets the firms' own websites find
and cancel the loops together, without any of them showing its books.

![Architecture](docs/architecture.png)

## What happens in a round

1. **Match.** Each site compares invoices with each trading partner, in sealed envelopes. An
   invoice counts only if both sides have it, at the smaller of the two amounts.
2. **Relax.** Each site passes on what it cannot clear, talking only to firms it already
   trades with. This finds the most debt that can cancel.
3. **Level.** The sites agree a whole-number level each. That is the proof.
4. **Close.** Each site publishes three masked numbers. Only their sums can be read.
5. **Settle.** Every firm signs or nothing changes. Anyone can check the receipt later.

The visitor's browser carries the envelopes. It cannot open them, and every firm writes to
every other firm in every step, so it cannot tell trading partners from strangers.

## The idea underneath

Clearing the most debt is a maximum circulation, a linear programme. Two known results fit
the open web unusually well, and Quits puts them together:

- **Bertsekas's epsilon-relaxation** solves it when each firm talks only to its neighbours.
  In a debt network the neighbours already know the invoices they share, so solving it this
  way needs no coordinator, trusted hardware, blockchain or general multi-party computation.
- **Duality gives a proof each firm can check alone.** A debt from u to v has slack
  `1 + level(v) - level(u)`. The answer is the best one exactly when every debt still owed
  runs down the levels. Each firm checks its own invoices, and that is the whole check. The
  public version is that two masked totals, the amount cancelled and its ceiling, are equal.

What is not new: debt clearing itself (Slovenia runs it nationally), and private clearing
([Cycles](https://arxiv.org/abs/2507.22309) uses trusted hardware and zero-knowledge proofs,
[Bottazzi and others](https://eprint.iacr.org/2024/2037) use multi-party computation). We
found no earlier system that does it between websites with only neighbour messages and a
proof checked this way.

## How it uses the open agentic web

| | |
| --- | --- |
| **Six origins** | The main site and five firm sites, each with its own manifest, agent network, keys and books |
| **Agents** | `quits_desk` talks and runs rounds. `signing_clerk` alone can sign. `list_reader` reads pasted text and has no tools. Each firm has its own clerk |
| **Division of work** | Models read, explain and ask. Code does every sum, and the browser asks before any firm is contacted or anything is signed |
| **MCP** | Each firm's site is an MCP server that any browser can call |
| **Shared tool** | Any agent site can call `clear_debt_list` through the action bridge |

## Run it

Needs Node.js 22 or newer.

```shell
npm install
npm test
npm run dev
```

Open http://127.0.0.1:8080/. The five firms run on ports 8081 to 8085, so each is a separate
origin. The clearing desk needs no AI key. For the assistant, add a key in its settings
panel, or set `QUITS_LLM_BASE_URL`, `QUITS_LLM_API_KEY` and `QUITS_LLM_MODEL` first.

## Host it

```shell
npx wrangler login
npm run deploy
```

This deploys six Cloudflare Workers. To let visitors use the assistant without a key, set the
same three names as secrets on the `quits` Worker. The addresses are in `tools/build.mjs`,
`web/index.html` and `site/`.

After changing `site/quits_desk.hocon`, rebuild the network file with the
[agentify-website](https://github.com/cognizant-ai-labs/agentic-web/tree/main/skills/agentify-website)
skill: `node SKILL_DIR/scripts/build_network.mjs site/quits_desk.hocon --manifest site/agent-manifest.json`.

## What is where

| Folder | What it holds |
| --- | --- |
| `site/core/` | The protocol: envelopes, one firm's side, the courier, receipts |
| `firm/` | A firm's site: MCP endpoint, keys, books, page and clerk |
| `site/` | The main site's state, agent network, actions and model relay |
| `site/runtime/` | The challenge's browser runtime, unchanged |
| `web/` | The interface: React, Three.js and Motion |
| `tests/` | The protocol against an exact solver, attacks, and the six sites together |

## Limits

- It clears loops, not chains. A debt that runs one way still needs paying.
- The numbers two partners exchange hint at how much slack the other has, and several firms
  working together could piece together more. See [SECURITY.md](SECURITY.md).
- All six firms are invented and no money moves. Real set-off needs an agreement between the
  firms, and its tax treatment depends on the country.

## From demo to real use

The protocol, keys, signatures and receipts are the real thing. A real firm would need its
accounts connected in place of `firm/books.js`, a login for its owner, `demo_look_inside`
removed, its standing rule for signing agreed, and a legal set-off agreement.

## Licence

Apache-2.0. `site/runtime/` is the challenge's runtime, also Apache-2.0. The Mona Sans font
is under the SIL Open Font License.
