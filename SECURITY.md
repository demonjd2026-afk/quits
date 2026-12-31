# Security

## What each party learns

| Party | Learns | Does not learn |
| --- | --- | --- |
| A trading partner | The invoices it already shares with you, how much of them clears, and your price and level during the round | Your other partners or their amounts |
| Any other firm | Who takes part, and the three totals | Whether you trade with anyone |
| The browser that carries the round | Who takes part, the number of steps, whose turn it was, the totals | What any envelope says, or which are decoys |
| The main site's server | Nothing about a round | |

## What is defended, and how

| Attack | Defence | Test |
| --- | --- | --- |
| The courier reads, alters, repeats, drops or redirects an envelope | AES-256-GCM, with a key for each direction and the round, sender, receiver and number bound in | `protocol.test.mjs` |
| The courier swaps in its own keys | Each firm reads the others' keys from their own sites | `firms.test.mjs` |
| The courier maps who trades with whom | Every firm sends every other firm an envelope of one size at each step | `protocol.test.mjs` |
| A firm invents an invoice or inflates one | Both sides must have it, and the smaller amount counts | both |
| Someone passes off a worse result as the best | Each firm checks its own invoices against the levels, and the totals must be equal | `protocol.test.mjs` |
| Some firms settle and others do not | Nobody applies anything until every signature on the same terms checks out | `protocol.test.mjs` |
| A model signs or contacts a firm by itself | Both actions are marked irreversible, so the browser asks. The agent that talks to visitors cannot sign | `page.test.mjs` |
| Someone makes a receipt with invented keys and puts real firms' names on it | The page compares every key in a receipt with the one on that firm's own site before it says "Genuine" | `protocol.test.mjs` |
| Another site frames the page and tricks a visitor into clicking Sign | The page refuses to be framed (`frame-ancestors 'none'`). Only the agent bridge can be | `site/_headers` |
| Instructions hidden in pasted text | It goes to an agent with no tools | |

## What is not defended

- Partners see each other's price and level change, which hints at the slack in the other's
  position. Firms that pool what they saw can work out more, and if all but one pool, the
  totals give away the last one's.
- The visitor's firm has no website in this demo, so the others take its key as given.
- A courier can stop a round at any point. Before signing, nothing changes. After signing, a
  firm waits for the full set of signatures, which any firm that has it can pass on.
- The best result is the best for the invoices offered. A firm can hold any back.
- This is demonstration code and has had no outside security review.

## Keys and data

A firm's private keys are made inside its own Worker's storage and never leave it. The
visitor's are made in the tab and cannot be exported. A round's data is erased after 30
minutes. An AI key the visitor adds stays in their browser and goes only to the provider
they choose. The page loads no third-party script, and a Content Security Policy lists every
address it may contact.
