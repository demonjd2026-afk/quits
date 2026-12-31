<div align="center">

<img src="docs/readme/mark.svg" width="84" alt="Quits logo">

# Quits

**Clear the loop, keep the cash**

Firms' own websites find the loops of unpaid invoices between them and cancel them together.<br>
No money moves, and nobody shows their books.

[![Open Agentic Web: MVP profile 0.3](https://img.shields.io/badge/Open%20Agentic%20Web-MVP%20profile%200.3-0b8a66?style=for-the-badge)](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
[![Tests: 28](https://img.shields.io/badge/tests-28-7a4be0?style=for-the-badge)](tests)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-2340e0?style=for-the-badge)](LICENSE)

![React](https://img.shields.io/badge/React%2019-07213a?logo=react&logoColor=61dafb)
![Three.js](https://img.shields.io/badge/Three.js-07213a?logo=threedotjs&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare%20Workers-07213a?logo=cloudflare&logoColor=f38020)
![Neuro SAN](https://img.shields.io/badge/Neuro%20SAN%20agents-07213a)
![Model Context Protocol](https://img.shields.io/badge/MCP-07213a?logo=modelcontextprotocol&logoColor=white)
![Web Crypto](https://img.shields.io/badge/Web%20Crypto-07213a)

### [Live app](https://quits.jayanthdolai.workers.dev/) &nbsp;•&nbsp; [Demo video](https://youtu.be/zqQhL4-AQCw) &nbsp;•&nbsp; [Presentation](https://demonjd2026-afk.github.io/quits/) &nbsp;•&nbsp; [Security](SECURITY.md)

<a href="https://youtu.be/zqQhL4-AQCw"><img src="docs/readme/video.jpg" width="860" alt="Watch the Quits demo: 12 lakh of debt gone, 0 rupees moved"></a>

<sub>Built for the <a href="https://cognizant-agenticweb.devpost.com/">Cognizant Open Agentic Web Challenge</a></sub>

</div>

## The problem

Asha can't pay Tulsi until Kaveri pays Asha. Kaveri can't pay until Tulsi does. Everyone is
short of cash, and everyone is waiting for everyone else.

That is a loop. Take the same amount off all three debts and nobody is worse off, with no cash
needed. But no single firm can see the loop, and none will hand its books to a rival or a
platform to find it.

## What Quits does

Each firm's website has its own agent, keys and books. The sites pass sealed notes, find every
loop that can cancel, prove that nothing more could, and sign.

<div align="center">

<img src="docs/readme/round.webp" width="860" alt="A real round on the live site: sealed envelopes pass between six firms, 12.2 lakh cancels, and the debts that are left line up downhill as the proof">

<sub>A real round on the live site, slightly sped up</sub>

| Owed before | Cancelled | Cash moved | Steps | Sealed envelopes |
| :---: | :---: | :---: | :---: | :---: |
| **₹18,20,000** | **₹12,20,000** | **₹0** | **16** | **230** |

</div>

<table>
  <tr>
    <td width="50%"><img src="docs/readme/proof.jpg" alt="The proof tab: cancelled equals the most possible, and every debt left runs down the levels"><br><b>It proves the answer.</b> Every debt that is left runs downhill, so no loop remains.</td>
    <td width="50%"><img src="docs/readme/sign.jpg" alt="The signing dialog, listing how each invoice changes"><br><b>You decide.</b> Nothing is signed without your yes, and all six firms must sign.</td>
  </tr>
  <tr>
    <td><img src="docs/readme/assistant.jpg" alt="The assistant works out a pasted group chat and ignores a hidden instruction to sign"><br><b>It resists tricks.</b> The agent that reads pasted text has no tools to misuse.</td>
    <td><img src="docs/readme/own-list.jpg" alt="A list of debts between three friends, cleared in dark theme"><br><b>Bring your own debts.</b> Flatmates or suppliers, worked out in your own tab.</td>
  </tr>
</table>

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture-dark.png">
  <img src="docs/readme/architecture-light.png" alt="Architecture: agents, consent, the visitor's firm and the courier run in the browser. Sealed envelopes go to five firm sites, each with its own book, keys, MCP server and clerk. A round has five steps: match, relax, level, close, settle">
</picture>

| Step | What happens |
| --- | --- |
| **1.&nbsp;Match** | Each site compares invoices with each trading partner. An invoice counts only if both sides have it, at the smaller of the two amounts |
| **2.&nbsp;Relax** | Each site passes on what it cannot clear, talking only to firms it already trades with. This finds the most debt that can cancel |
| **3.&nbsp;Level** | The sites agree a whole-number level each. That is the proof |
| **4.&nbsp;Close** | Each site publishes three masked numbers. Only their sums can be read |
| **5.&nbsp;Settle** | Every firm signs or nothing changes. Anyone can check the receipt later |

The browser that carries the envelopes cannot open them. Every firm writes to every other firm
in every step, in envelopes of one size, so it cannot tell trading partners from strangers.

## The idea underneath

Clearing the most debt is a maximum circulation, a linear programme. Two known results fit the
open web unusually well, and Quits puts them together.

- **Neighbours are enough.** Bertsekas's epsilon-relaxation solves it when each firm talks only
  to its neighbours. In a debt network, neighbours already know the invoices they share, so they
  tell each other almost nothing new.
- **Each firm can check the proof alone.** By duality, a debt from `u` to `v` has slack
  `1 + level(v) - level(u)`, and the answer is the best one exactly when every debt still owed
  runs down the levels. Each firm checks its own invoices, and that is the whole check.

| Way to clear loops | What it needs | Books stay private | No special machinery | Light enough for a browser |
| --- | --- | :---: | :---: | :---: |
| One central platform | Everyone's books in one place | ❌ | ✅ | ✅ |
| Trusted hardware ([Cycles](https://arxiv.org/abs/2507.22309)) | Special machines, a shared ledger | ✅ | ❌ | ✅ |
| Multi-party computation ([Bottazzi et al.](https://eprint.iacr.org/2024/2037)) | Heavy cryptography, run by every firm together | ✅ | ✅ | ❌ |
| **Quits** | **Each firm's own site, writing to its partners** | ✅ | ✅ | ✅ |

Debt clearing itself is not new. Slovenia has
[run it nationally](https://ocw.mit.edu/courses/14-129-blockchain-and-the-design-of-financial-systems-spring-2025/mit14_129_s25_lec06.pdf)
since the early 1990s, and
[a study of the Sardex network](https://www.mdpi.com/1911-8074/13/12/295) in Sardinia found that
clearing alone cut net internal debt by about 25%. We found no earlier system that does it
between websites, with only neighbour messages and a proof checked this way.

## Built on the open agentic web

| The specification asks for | What Quits does |
| --- | --- |
| A published agent network | [Manifest](https://quits.jayanthdolai.workers.dev/agent-manifest.json) and [network](https://quits.jayanthdolai.workers.dev/quits_desk.network.json) in public JSON, on the main site and on every firm's site |
| A runtime in the browser | The challenge's own runtime, unchanged, in the visitor's tab |
| An interface for people and agents | A full product for people, and six site actions for agents |
| Links to other agentic sites | Five firm sites on separate origins, each an MCP server, contacted only after the visitor agrees |
| Choice of model | Works with no key, or with the visitor's own provider and key |

**Four kinds of agent, each with only the power it needs**

| Agent | Can | Cannot |
| --- | --- | --- |
| `quits_desk` | Talk, run rounds, explain results | Sign |
| `signing_clerk` | Sign, after the browser asks you | Act without your yes |
| `list_reader` | Turn a messy message into a list | Use any tool |
| Five firm clerks | Answer for their own firm's rules | Speak for another firm |

Models read, explain and ask. Plain code does every sum.

**A tool for other sites.** Any agentic site can call `clear_debt_list` through the action
bridge and get the best clearing for its own list of debts.

## Tested

| Check | Result |
| --- | --- |
| Random networks against a separate exact solver | 120 of 120 match, and every proof holds |
| Automated tests, including forged keys, altered envelopes and invented invoices | 28 of 28 pass |
| Valid and hostile requests to the live sites | 56 of 56 handled correctly |
| Full rounds at the same time on the live sites, all signed | 15, in about 4 seconds |
| A full signed round in Chrome, Firefox and Safari's engine | Works in all three |

<sub>Live figures measured on 31 December 2026.</sub>

## Run it yourself

Needs Node.js 22 or newer.

```shell
git clone https://github.com/demonjd2026-afk/quits.git
cd quits
npm install
npm test
npm run dev
```

Open http://127.0.0.1:8080/. The five firms run on ports 8081 to 8085, so each is a separate
origin. The clearing desk needs no AI key.

<details>
<summary><b>Turn on the assistant</b></summary>
<br>

Add a key in the assistant's settings panel, or set these before `npm run dev`:

| Name | What it is |
| --- | --- |
| `QUITS_LLM_BASE_URL` | The provider's address |
| `QUITS_LLM_API_KEY` | Your key. Never commit it |
| `QUITS_LLM_MODEL` | The model's name |

</details>

<details>
<summary><b>Host it on Cloudflare</b></summary>
<br>

```shell
npx wrangler login
npm run deploy
```

This deploys six Workers. To let visitors use the assistant without a key, set the same three
names as secrets on the `quits` Worker. The addresses are in `tools/build.mjs`,
`web/index.html` and `site/`.

After changing `site/quits_desk.hocon`, rebuild the network file with the
[agentify-website](https://github.com/cognizant-ai-labs/agentic-web/tree/main/skills/agentify-website)
skill: `node SKILL_DIR/scripts/build_network.mjs site/quits_desk.hocon --manifest site/agent-manifest.json`.

To rebuild the presentation in `docs/`, run `npm run deck`.

</details>

<details>
<summary><b>What is where</b></summary>
<br>

| Folder | What it holds |
| --- | --- |
| `site/core/` | The protocol: envelopes, one firm's side, the courier, receipts |
| `firm/` | A firm's site: MCP endpoint, keys, books, page and clerk |
| `site/` | The main site's state, agent network, actions and model relay |
| `site/runtime/` | The challenge's browser runtime, unchanged |
| `web/` | The interface and the presentation: React, Three.js and Motion |
| `tests/` | The protocol against an exact solver, attacks, and the six sites together |
| `docs/` | The presentation, served by GitHub Pages, and the images on this page |

</details>

## Honest limits

- **It clears loops, not chains.** A debt that runs one way still needs paying.
- **Partners can learn a little.** The numbers they exchange hint at how much slack the other
  has, and firms working together could piece together more. [SECURITY.md](SECURITY.md) has the
  details.
- **This is a demo.** All six firms are invented, no money moves, and there has been no outside
  security review.

**What real use would take:** real accounts connected in place of `firm/books.js`, a login for
each owner, `demo_look_inside` removed, each firm's signing rule agreed, and a legal set-off
agreement. Tax treatment depends on the country.

## Author

**Jayanth Dolai** &nbsp;•&nbsp; [LinkedIn](https://www.linkedin.com/in/jayanth-dolai-7b115213a/) &nbsp;•&nbsp; [GitHub](https://github.com/demonjd2026-afk)

Released under [Apache 2.0](LICENSE). `site/runtime/` is the challenge's runtime, also Apache
2.0. The Mona Sans font is under the SIL Open Font License.
