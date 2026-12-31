// The presentation. One town of six spools stays on stage from the first slide to the last,
// and each slide asks it a different question. Its figures come from round.json, which
// tools/deck-data.mjs writes by running a real round.
import { ArrowRight, Banknote, Bot, Calculator, Check, ChevronLeft, ChevronRight, CircleHelp, Contrast, Download, EyeOff, Factory, FileSignature, Flag, Globe, Handshake, IdCard, Landmark, Layers3, Lightbulb, Link2, ListChecks, LockKeyhole, Mail, Maximize, MessageSquareText, MonitorPlay, MousePointerClick, Pause, Play, Rocket, Scale, Server, Share2, ShieldCheck, Store, Trophy, Users, X } from "lucide-react";
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Town } from "../src/scene.jsx";
import round from "./round.json";
import "./deck.css";

const LIVE = "https://quits.jayanthdolai.workers.dev/";
const DYE = { asha: "#4464ff", tulsi: "#0fa37f", kaveri: "#ff6b5e", meher: "#f2a93b", bhairav: "#8d63f0", sarathi: "#1fa5d8" };
const PAINT = {
  dark: { rest: "#35587a", debt: "#ff7a6e", owed: "#3fd0a0", loop: "#ffd166", left: "#a9bbff", shadow: "#000814" },
  light: { rest: "#b9c6d8", debt: "#f04a3a", owed: "#0b9a72", loop: "#e08a00", left: "#3f5cf5", shadow: "#2c4468" },
};
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const money = (paise) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
const nameOf = (id) => round.firms.find((firm) => firm.id === id).name;
const short = (id) => nameOf(id).split(" ")[0];
// This thread runs straight up the middle, so its amount sits low, clear of the name above it.
const MEHER_ASHA = new Set(["meher", "asha"]);
const WIDEST = Math.max(...round.debts.map((debt) => debt.before));
const inLoop = (loop, debt) => loop.names.some((id, at) => id === debt.from && loop.names[(at + 1) % loop.names.length] === debt.to);
/** What is left of a debt once the first few loops have been taken off. */
const leftAfter = (debt, taken) => round.loops.slice(0, taken).reduce((sum, loop) => sum - (inLoop(loop, debt) ? loop.amount : 0), debt.before);

function Count({ value }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (calm) {
      setShown(value);
      return undefined;
    }
    const start = performance.now();
    const first = from.current;
    let frame = 0;
    const tick = (now) => {
      const part = Math.min(1, (now - start) / 900);
      from.current = first + (value - first) * (1 - (1 - part) ** 3);
      setShown(part === 1 ? value : Math.round(from.current / 100000) * 100000);
      if (part < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{money(shown)}</>;
}

const Tile = ({ icon: Icon, tone = "" }) => <i className={`tile ${tone}`}><Icon aria-hidden="true" /></i>;
const Firm = ({ id }) => <span className="firm"><i style={{ background: DYE[id] }} />{short(id)}</span>;
const Links = ({ first }) => (
  <p className="links">
    <a className="button" href={LIVE} target="_blank" rel="noreferrer"><MousePointerClick aria-hidden="true" />{first}</a>
    <a className="chip" href="https://youtu.be/zqQhL4-AQCw" target="_blank" rel="noreferrer"><Play aria-hidden="true" />Video</a>
    <a className="chip" href="https://github.com/demonjd2026-afk/quits" target="_blank" rel="noreferrer"><Link2 aria-hidden="true" />GitHub</a>
    <a className="chip" href="https://www.linkedin.com/in/jayanth-dolai-7b115213a/" target="_blank" rel="noreferrer"><IdCard aria-hidden="true" />LinkedIn</a>
  </p>
);

const PHASES = [
  ["Match", Handshake, "Two partners compare the invoices they share.", "One counts only if both sides have it, at the smaller of the two amounts. Nobody can invent a debt."],
  ["Pass on", Mail, "Each firm passes on what it cannot clear.", "It writes only to firms it already trades with, yet the town reaches the best answer together. It took 16 steps here."],
  ["Prove", Layers3, "The firms agree a level each.", "Every debt that is left must run down the levels. Each firm checks this from its own invoices."],
  ["Total", LockKeyhole, "Each firm publishes masked numbers.", "Alone they look random. Added up, the masks cancel and only the town's totals appear."],
  ["Sign", FileSignature, "All six sign the same terms.", "If one firm does not sign, nothing changes for anyone. The receipt can be checked later."],
];

const VIEWERS = [
  ["A trading partner", Handshake, "The invoices it already shares with you, and how much of them clears.", "Anything about your other partners."],
  ["Another firm", Users, "Who is taking part, and three totals for the whole town.", "That you trade with anyone, or for how much."],
  ["Your browser", Globe, "Who is taking part, how many steps it took and whose turn it was.", "What any envelope says, or which ones are decoys."],
  ["The Quits server", Server, "Nothing. Rounds never pass through it.", "Your book, the firms you asked, or the result."],
];

// Every slide: its section, its name in the thread, its note, and how the town stands.
const SLIDES = [
  { tab: "Overview", name: "Quits", note: "Live amounts from a real round between six demo firms. All firms and invoices are invented.", view: Cover, town: ({ beat, paint }) => ({ threads: debts((debt) => (beat ? debt.after : debt.before), () => paint.debt, false), shift: [0.245, -0.01], distance: 13.4, height: 8.8, labels: false }) },
  { tab: "Problem", name: "Everyone waits", note: "₹8.1 lakh crore: Economic Survey of India, 2025-26. How much of it runs in loops is not published.", view: Waits, town: ({ paint }) => ({ threads: debts((debt) => debt.before, (debt) => (inLoop(round.loops[0], debt) ? paint.debt : paint.rest), false), shift: [0.24, 0], distance: 13.4, height: 9.4 }) },
  { tab: "Problem", name: "Nobody sees it", note: "Pick a firm to see the town as it does. Grey spools are firms whose books are closed to it.", view: Sees, town: ({ firm, paint }) => ({ threads: debts((debt) => (firm === "all" || debt.from === firm || debt.to === firm ? debt.before : 0), (debt) => (firm === "all" ? paint.debt : debt.from === firm ? paint.debt : paint.owed)), known: (id) => firm === "all" || id === firm, shift: [0.24, 0], distance: 13.4, height: 9.4 }) },
  { tab: "Solution", name: "Undo the loops", note: "The six loops a real round cancelled. Each one takes the same amount off every debt in it, so nobody's net position moves.", view: Undo, town: ({ taken, paint }) => ({ threads: debts((debt) => leftAfter(debt, taken), (debt) => (taken && inLoop(round.loops[taken - 1], debt) ? paint.loop : paint.debt), (debt) => taken > 0 && inLoop(round.loops[taken - 1], debt)), shift: [0.24, 0], distance: 13.4, height: 9.4 }) },
  { tab: "Solution", name: "The live site", note: "Screenshot of the live site after a round. A full signed round takes about 4 seconds.", view: Product, town: () => null },
  { tab: "Solution", name: "What is new", note: "Compared with Cycles (arXiv 2507.22309) and Bottazzi and others (ePrint 2024/2037). New as far as our search found.", view: Newness, town: () => null },
  { tab: "Technology", name: "One round", note: "Bertsekas's epsilon-relaxation finds the answer, and linear programming duality proves it. Both are known results. Running them between websites this way is what is new here.", view: Round, town: ({ phase, paint }) => ({ threads: debts((debt) => (phase < 2 ? debt.before : debt.after), () => (phase < 2 ? paint.debt : paint.left), phase === 2), levels: phase === 2, busy: phase === 1 || phase === 3 || phase === 0, shift: phase === 2 ? [0.225, 0.04] : [0.24, 0], distance: phase === 2 ? 12.4 : 13.4, height: 9.4 }) },
  { tab: "Technology", name: "The proof", note: "The second total is worked out from the levels alone. Any valid levels give a ceiling, so meeting it proves the answer is the best one.", view: Proof, town: ({ paint }) => ({ threads: debts((debt) => debt.after, () => paint.left), levels: true, shift: [0.225, 0.04], distance: 12.4 }) },
  { tab: "Technology", name: "The agents", note: "The network runs in the visitor's browser on the challenge's own runtime. Each firm's clerk runs from that firm's own site.", view: Agents, town: () => null },
  { tab: "Trust", name: "Who learns what", note: "Pick who is looking. Envelopes are all one size, and every firm writes to every other at each step, so traffic gives nothing away.", view: Privacy, town: ({ viewer, paint }) => ({ threads: debts((debt) => (viewer === 0 && [debt.from, debt.to].sort().join() === "asha,tulsi" ? debt.before : 0), () => paint.debt), known: (id) => viewer === 0 && ["asha", "tulsi"].includes(id), busy: viewer === 2, faint: viewer === 3, shift: [0.24, 0], distance: 13.4, height: 9.4 }) },
  { tab: "Trust", name: "Tested", note: "Random networks are checked against a separate exact solver. Live figures measured on 31 December 2026.", view: Tested, town: () => null },
  { tab: "Trust", name: "Honest limits", note: "More detail is in SECURITY.md in the repository.", view: Limits, town: () => null },
  { tab: "Impact", name: "Who gains", note: "Slovenia: T. Fleischman, MIT lecture on multilateral trade credit set-off, 2025. Sardinia: Fleischman, Dini and Littera, Journal of Risk and Financial Management, 2020.", view: Gains, town: () => null },
  { tab: "Impact", name: "What comes next", note: "These are plans. No firm, bank or accountant has partnered with Quits yet.", view: Next, town: () => null },
  { tab: "Challenge", name: "Meets the spec", note: "Open Agentic Web MVP specification, profile 0.3. The organisers' conformance check passes; its optional real-model step was not run.", view: Spec, town: () => null },
  { tab: "Challenge", name: "Four criteria", note: "The four judging criteria are equally weighted. Press a slide name to jump to the evidence.", view: Criteria, town: () => null },
  { tab: "Challenge", name: "Try it", note: "All six firms are invented, no money moves on the site, and nothing here is legal advice.", view: End, town: ({ paint }) => ({ threads: debts((debt) => debt.after, () => paint.left, false), shift: [0.245, -0.01], distance: 13.4, height: 8.8, labels: false }) },
];
const TABS = [["Overview", Globe], ["Problem", CircleHelp], ["Solution", Scale], ["Technology", Layers3], ["Trust", ShieldCheck], ["Impact", Flag], ["Challenge", Trophy]];

function debts(amount, color, tags = true) {
  return round.debts.map((debt) => ({ from: debt.from, to: debt.to, amount: amount(debt), widest: WIDEST, color: color(debt), tag: (typeof tags === "function" ? tags(debt) : tags) ? money(amount(debt)) : null, at: MEHER_ASHA.has(debt.from) && MEHER_ASHA.has(debt.to) ? (debt.from === "meher" ? 0.7 : 0.3) : undefined }));
}

function Cover({ beat }) {
  return (
    <>
      <div className="words cover">
        <p className="for"><Trophy aria-hidden="true" /><a href="https://cognizant-agenticweb.devpost.com/" target="_blank" rel="noreferrer">Open Agentic Web Challenge</a></p>
        <h1>Everyone owes someone. Nobody needs the cash.</h1>
        <p className="lead">Quits lets firms' own websites find the loops of unpaid invoices between them, and cancel them together.</p>
        <Links first="Try it live" />
      </div>
      <p className="under"><b>{money(beat ? round.owed - round.cleared : round.owed)}</b><span>{beat ? "left after the loops cancel" : "owed between six firms"}</span></p>
    </>
  );
}

function Waits() {
  return (
    <div className="words">
      <h2>Small firms wait for each other, and nobody gets paid</h2>
      <p className="huge">₹8.1 lakh crore</p>
      <p className="lead">is stuck in late payments to India's small firms. Some of that kind of debt runs in circles.</p>
      <ul className="points">
        <li><Tile icon={ArrowRight} tone="is-red" /><p><b>Asha can't pay Tulsi</b>until Kaveri pays Asha.</p></li>
        <li><Tile icon={ArrowRight} tone="is-red" /><p><b>Tulsi can't pay Kaveri</b>until Asha pays Tulsi.</p></li>
        <li><Tile icon={ArrowRight} tone="is-red" /><p><b>Kaveri can't pay Asha</b>until Tulsi pays Kaveri.</p></li>
      </ul>
    </div>
  );
}

function Sees({ firm, setFirm }) {
  const seen = round.debts.filter((debt) => firm === "all" || debt.from === firm || debt.to === firm);
  return (
    <div className="words">
      <h2>The loop is there. No firm can see it</h2>
      <p className="lead">Each firm knows only its own invoices, and none will hand its books to a rival.</p>
      <div className="choices" role="group" aria-label="See the town as one firm does">
        {round.firms.map(({ id }) => <button key={id} type="button" aria-pressed={firm === id} onClick={() => setFirm(id)}><i style={{ background: DYE[id] }} />{short(id)}</button>)}
        <button type="button" aria-pressed={firm === "all"} onClick={() => setFirm("all")}>Everything</button>
      </div>
      <p className="say" aria-live="polite">{firm === "all" ? <><b>12 debts, {money(round.owed)}.</b> No one in the town has ever had this view.</> : <><b>{nameOf(firm)} sees {seen.length} of 12 debts.</b> It cannot tell that they are part of a loop.</>}</p>
      <ul className="key"><li><i className="is-owe" />{firm === "all" ? "A debt" : `${short(firm)} owes`}</li>{firm === "all" ? null : <li><i className="is-owed" />Owes {short(firm)}</li>}</ul>
    </div>
  );
}

function Undo({ taken, setTaken, playing, setPlaying }) {
  const loop = taken ? round.loops[taken - 1] : null;
  const gone = round.loops.slice(0, taken).reduce((sum, item) => sum + item.amount * item.names.length, 0);
  return (
    <div className="words">
      <h2>Take the same amount off all the way round</h2>
      <dl className="tally"><div><dt>Still owed</dt><dd className="is-red"><Count value={round.owed - gone} /></dd></div><div><dt>Cancelled</dt><dd className="is-gold"><Count value={gone} /></dd></div><div><dt>Cash moved</dt><dd>₹0</dd></div></dl>
      <div className="winder">
        <button type="button" className="button" onClick={() => { if (!playing && taken === round.loops.length) { setTaken(0); } setPlaying(!playing); }}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{playing ? "Pause" : taken === round.loops.length ? "Play again" : "Undo all six"}</button>
        <div role="group" aria-label="Loops taken off">{[0, ...round.loops.map((_, at) => at + 1)].map((at) => <button key={at} type="button" aria-pressed={at === taken} className={at <= taken ? "is-done" : ""} aria-label={at ? `Loop ${at}` : "Before"} onClick={() => { setPlaying(false); setTaken(at); }}>{at || "Start"}</button>)}</div>
      </div>
      <div className="card loop" aria-live="polite">
        {loop ? <><p><b>Loop {taken}: {money(loop.amount)}</b> off each of {loop.names.length} debts</p><p className="route">{[...loop.names, loop.names[0]].map((id, at) => <span key={at}>{at ? <ArrowRight aria-hidden="true" /> : null}<Firm id={id} /></span>)}</p></> : <p><b>Six loops are hiding in these 12 debts.</b> Press Undo, or pick a loop, and watch the threads thin.</p>}
      </div>
      <p className="say">{taken === round.loops.length ? <><b>Six debts are left, and none of them form a loop.</b> Two in three rupees are gone.</> : "Everyone owes less and is owed less by the same amount, so nobody is worse off."}</p>
    </div>
  );
}

function Product() {
  return (
    <>
      <h2 className="wide">Press one button and see it happen between six websites</h2>
      <figure className="window"><div aria-hidden="true"><i /><i /><i /><span>quits.jayanthdolai.workers.dev</span></div><img src="deck/after.jpg" width="1800" height="1200" alt="The clearing desk after a round. Six spools are joined by the debts that are left, and ₹12,20,000 is marked as cancelled." /></figure>
      <div className="aside">
        <ul className="points">
          <li><Tile icon={MousePointerClick} /><p><b>You run Asha Garments</b>You owed ₹5,50,000. After the round you owe ₹2,20,000, and your net position is the same.</p></li>
          <li><Tile icon={ShieldCheck} /><p><b>It asks you twice</b>Once before it contacts any firm, and again before it signs.</p></li>
          <li><Tile icon={MessageSquareText} /><p><b>Or just ask</b>The assistant runs a round, explains the proof, or sorts out a messy group chat.</p></li>
          <li><Tile icon={ListChecks} /><p><b>Bring your own debts</b>Flatmates, market stalls or suppliers. The list never leaves your tab.</p></li>
        </ul>
        <a className="chip" href={LIVE} target="_blank" rel="noreferrer"><MonitorPlay aria-hidden="true" />Open the live site</a>
      </div>
    </>
  );
}

function Round({ phase, setPhase }) {
  const [, , lead, text] = PHASES[phase];
  return (
    <div className="words">
      <h2>Your browser is the postman, and it can't read the post</h2>
      <ol className="phases">{PHASES.map(([name, Icon], at) => <li key={name}><button type="button" aria-pressed={at === phase} className={at < phase ? "is-done" : ""} onClick={() => setPhase(at)}><i><Icon aria-hidden="true" /></i>{name}</button></li>)}</ol>
      <div className="card" aria-live="polite"><h3>{lead}</h3><p>{text}</p></div>
      <ul className="facts"><li><b>6</b>separate web addresses</li><li><b>230</b>sealed envelopes</li><li><b>1 KB</b>each, so size says nothing</li></ul>
    </div>
  );
}

function Proof() {
  return (
    <div className="words">
      <h2>Every debt that is left runs downhill</h2>
      <p className="lead">A loop would have to climb back up. There is no way up, so there is no loop left to cancel.</p>
      <div className="card meters">
        <div><span>What cancelled</span><b>{money(round.cleared)}</b><i><u style={{ width: `${(round.cleared / round.owed) * 100}%` }} /></i></div>
        <div><span>The most that could</span><b>{money(round.bound)}</b><i><u className="is-top" style={{ width: `${(round.bound / round.owed) * 100}%` }} /></i></div>
      </div>
      <ul className="points">
        <li><Tile icon={Check} /><p><b>Two sums, one answer</b>They are worked out in different ways and must be equal. If they are not, nobody signs.</p></li>
        <li><Tile icon={EyeOff} /><p><b>Checked without trust</b>Each firm looks at its own invoices and levels, and at nobody else's books.</p></li>
      </ul>
    </div>
  );
}

function Agents() {
  return (
    <>
      <h2 className="wide">Agents talk, code does the sums, and you decide</h2>
      <svg className="wires" viewBox="0 0 1600 900" aria-hidden="true"><path d="M330 412H440M790 380C860 380 860 290 930 290M790 412H930M790 444C860 444 860 640 930 640" /><path className="is-gate" d="M790 412H930" /></svg>
      <div className="node visitor"><Tile icon={Users} /><h3>You</h3><p>Ask in plain words, in your own language.</p></div>
      <div className="node desk"><Tile icon={Bot} /><h3>Desk agent</h3><p>Runs rounds and explains them. It repeats figures the code wrote and never adds them up.</p><p className="no">Cannot sign</p></div>
      <div className="node reader"><Tile icon={MessageSquareText} /><h3>List reader</h3><p>Turns a messy message into a list of debts.</p><p className="no">Has no tools, so a hidden trick has nothing to use</p></div>
      <div className="node clerk"><Tile icon={FileSignature} tone="is-red" /><h3>Signing clerk</h3><p>The only agent that can sign, and only after you say yes in the browser.</p></div>
      <div className="node clerks"><Tile icon={Globe} /><h3>Five firm clerks</h3><p>Each lives on its own firm's website and answers for that firm's rules.</p><p className="route">{["tulsi", "kaveri", "meher", "bhairav", "sarathi"].map((id) => <Firm key={id} id={id} />)}</p></div>
      <div className="node code"><Tile icon={Scale} tone="is-gold" /><h3>Plain code</h3><p>Every sum, every envelope and every signature. No model touches them.</p></div>
    </>
  );
}

function Privacy({ viewer, setViewer }) {
  const [who, , yes, no] = VIEWERS[viewer];
  return (
    <div className="words">
      <h2>What does each one get to see?</h2>
      <div className="viewers" role="group" aria-label="Who is looking">{VIEWERS.map(([name, Icon], at) => <button key={name} type="button" aria-pressed={at === viewer} onClick={() => setViewer(at)}><Icon aria-hidden="true" />{name}</button>)}</div>
      <div className="card learn" aria-live="polite">
        <h3>{who}</h3>
        <p><span className="is-yes">Learns</span>{yes}</p>
        <p><span className="is-no">Never learns</span>{no}</p>
      </div>
    </div>
  );
}

function Tested() {
  return (
    <>
      <h2 className="wide">Checked against an exact solver, attackers and a crowd</h2>
      <div className="dots"><p><b>120 of 120</b>random networks match the exact best answer</p><div role="img" aria-label="120 dots, all filled">{Array.from({ length: 120 }, (_, at) => <i key={at} style={{ background: Object.values(DYE)[at % 6] }} />)}</div></div>
      <ul className="proofs">
        <li><b>15</b><p><strong>full rounds at once</strong>on the live sites, each signed by all six firms in about 4 seconds</p></li>
        <li><b>56</b><p><strong>requests to the live sites</strong>valid and hostile, all handled correctly</p></li>
        <li><b>28</b><p><strong>automated tests</strong>including forged keys, altered envelopes and invented invoices</p></li>
        <li><b>3</b><p><strong>browser engines</strong>Chrome, Firefox and Safari's all run a full signed round</p></li>
      </ul>
    </>
  );
}

function Limits() {
  return (
    <>
      <h2 className="wide">What Quits can't do yet</h2>
      <table className="limits"><thead><tr><th>The limit</th><th>What that means</th><th>What we do about it</th></tr></thead><tbody>
        <tr><th>It clears loops, not chains</th><td>A debt that runs one way still needs paying.</td><td>The page says so, and shows exactly what is left.</td></tr>
        <tr><th>Partners can learn a little</th><td>The numbers two firms exchange hint at how much room the other has.</td><td>Only existing partners exchange them. The limit is written down in the open.</td></tr>
        <tr><th>Signing here is a demo</th><td>Real set-off needs an agreement, and tax treatment depends on the country.</td><td>The assistant gives no legal advice and points to an accountant.</td></tr>
        <tr><th>No outside security review</th><td>The code is tested but has not been audited.</td><td>It uses standard browser cryptography, and the source is open.</td></tr>
      </tbody></table>
    </>
  );
}

function Newness() {
  const rows = [
    ["One central platform", "Everyone's books, held in one place", false, true, true],
    ["Trusted hardware", "Special machines or a shared ledger", true, false, true],
    ["General secret computing", "Heavy cryptography, run by every firm together", true, true, false],
    ["Quits", "Each firm's site, writing to its partners", true, true, true],
  ];
  const mark = (yes) => <span className={yes ? "yes" : "nope"}>{yes ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}{yes ? "Yes" : "No"}</span>;
  return (
    <>
      <h2 className="wide">The maths is old. Running it between websites is new</h2>
      <table className="versus"><thead><tr><th>Way to clear the loops</th><th>What it needs</th><th>Books stay private</th><th>No special machinery</th><th>Light enough for a browser</th></tr></thead><tbody>
        {rows.map(([name, needs, ...marks]) => <tr key={name} className={name === "Quits" ? "is-us" : ""}><th>{name}</th><td>{needs}</td>{marks.map((yes, at) => <td key={at}>{mark(yes)}</td>)}</tr>)}
      </tbody></table>
      <p className="goal is-low"><b>The insight:</b> two firms that trade already know the invoices they share. So neighbours can solve the whole town's problem by telling each other nothing new.</p>
    </>
  );
}

function Gains() {
  return (
    <>
      <h2 className="wide">It already works at national scale. It has needed a central office</h2>
      <ul className="evidence">
        <li><b>30 years</b><p><strong>Slovenia</strong>has cleared company debts through a national set-off since the early 1990s.</p></li>
        <li><b>About 25%</b><p><strong>Sardinia</strong>Real data from the Sardex network show clearing alone cut net internal debt by about a quarter.</p></li>
        <li><b>67%</b><p><strong>Our demo town</strong>built to be full of loops, so a real town would clear less.</p></li>
      </ul>
      <ul className="gainers">
        <li><Tile icon={Factory} /><h3>Small suppliers</h3><p>Owe less without borrowing to pay a bill that was going to cancel.</p></li>
        <li><Tile icon={Store} /><h3>Market towns</h3><p>Textiles, parts and food: clusters where firms buy from each other are full of loops.</p></li>
        <li><Tile icon={Calculator} /><h3>Accountants</h3><p>Run a round for their clients, with a receipt anyone can check.</p></li>
        <li><Tile icon={Users} /><h3>Friends and co-ops</h3><p>Paste a group chat and settle up in seconds. This works today.</p></li>
      </ul>
    </>
  );
}

function Spec() {
  const rows = [
    ["Published agent network", "A manifest and a network file in JSON, at public addresses. The same goes for each of the five firms.", "agent-manifest.json"],
    ["Runtime in the browser", "The challenge's own runtime, unchanged. The whole network runs in the visitor's tab.", "runtime/index.js"],
    ["A page for people, tools for agents", "A full interface for visitors. Six site actions for agents, and an MCP server on every firm's site.", ""],
    ["Talks to other agentic sites", "Five separate origins, each contacted only after the visitor agrees.", ""],
    ["Bring your own model", "Works with no key. Visitors can also use their own provider and key.", ""],
  ];
  return (
    <>
      <h2 className="wide">Built on the open agentic web, not beside it</h2>
      <ul className="spec">{rows.map(([name, text, file]) => <li key={name}><i className="tick"><Check aria-hidden="true" /></i><h3>{name}</h3><p>{text}</p>{file ? <a href={`${LIVE}${file}`} target="_blank" rel="noreferrer">{file.startsWith("runtime") ? "Runtime" : "Manifest"}</a> : <span />}</li>)}</ul>
      <div className="card shared"><Tile icon={Share2} tone="is-gold" /><p><b>Shared with everyone.</b> Any agentic site can call our <em>clear_debt_list</em> tool, and the protocol is open source.</p></div>
    </>
  );
}

function Criteria({ jump }) {
  const rows = [
    ["Technological implementation", Layers3, "Six origins, two kinds of agent call and real cryptography. Matches an exact solver on 120 of 120 random networks.", ["One round", "The proof", "Tested"]],
    ["Design", MonitorPlay, "A finished product: dark and light, phone to wide screen, usable by keyboard, and it still works without 3D or AI.", ["The live site", "Undo the loops"]],
    ["Potential impact", Flag, "Small firms short of cash. The method has decades of national use behind it, with its limits in the open.", ["Who gains", "Honest limits"]],
    ["Quality of the idea", Lightbulb, "It needs each firm's site to act for itself. One central website would have to hold everyone's books.", ["Nobody sees it", "What is new"]],
  ];
  return (
    <>
      <h2 className="wide">Where to find the evidence for each criterion</h2>
      <ul className="criteria">{rows.map(([name, Icon, text, links]) => <li key={name}><Tile icon={Icon} /><h3>{name}</h3><p>{text}</p><div>{links.map((link) => <button key={link} type="button" onClick={() => jump(link)}>{link}<ArrowRight aria-hidden="true" /></button>)}</div></li>)}</ul>
    </>
  );
}

function Next() {
  return (
    <>
      <h2 className="wide">From six invented firms to a real market town</h2>
      <ol className="road">
        <li><Tile icon={Landmark} /><h3>Connect real accounts</h3><p>Read invoices from the accounting software a firm already uses, in place of the demo books.</p></li>
        <li><Tile icon={Handshake} /><h3>Sign a set-off agreement</h3><p>One short contract, checked by a lawyer, that makes each signed round binding.</p></li>
        <li><Tile icon={Rocket} /><h3>Pilot with one cluster</h3><p>One textile town or market association, with a round every week.</p></li>
        <li><Tile icon={Banknote} /><h3>Clear chains as well</h3><p>A little cash, placed where it settles the most debt.</p></li>
      </ol>
      <p className="goal"><b>How we'll know it works:</b> firms in the pilot need less short-term credit to pay the same bills.</p>
    </>
  );
}

function End() {
  return (
    <>
      <div className="words cover">
        <h2 className="h1">Settle up without paying up.</h2>
        <p className="lead">A central platform would need everyone's books to do this. The open web doesn't. Each site keeps its secrets, and together they still find the answer.</p>
        <Links first="Run a round" />
      </div>
      <p className="under"><b>{money(round.cleared)}</b><span>cancelled, with no cash and no books shown</span></p>
    </>
  );
}

const fromHash = () => Math.min(SLIDES.length, Math.max(1, Number.parseInt(window.location.hash.slice(1), 10) || 1)) - 1;
const query = new URLSearchParams(window.location.search);

function Deck() {
  const [at, setAt] = useState(fromHash);
  const [theme, setTheme] = useState(() => { try { return query.get("theme") || localStorage.getItem("quits-deck-theme") || "dark"; } catch { return "dark"; } });
  const [beat, setBeat] = useState(false);
  const [firm, setFirm] = useState("asha");
  const [taken, setTaken] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState(1);
  const [viewer, setViewer] = useState(0);
  const slide = SLIDES[at];
  const paint = PAINT[theme];
  const go = useCallback((to) => {
    const next = Math.min(SLIDES.length - 1, Math.max(0, to));
    setAt(next);
    setPlaying(false);
    window.history.replaceState(null, "", `#${next + 1}`);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector("meta[name=theme-color]").content = theme === "dark" ? "#071a2d" : "#f4f7fc";
    try { localStorage.setItem("quits-deck-theme", theme); } catch { /* The choice then lasts for this visit. */ }
  }, [theme]);
  useEffect(() => { document.title = at ? `${slide.name} | Quits` : "Quits: clear the loop, keep the cash"; document.querySelector("main").scrollTop = 0; window.scrollTo(0, 0); }, [at, slide]);
  useEffect(() => {
    const onHash = () => setAt(fromHash());
    const onKey = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const section = TABS[Number(event.key) - 1];
      const to = { ArrowRight: at + 1, PageDown: at + 1, ArrowLeft: at - 1, PageUp: at - 1, Home: 0, End: SLIDES.length - 1 }[event.key] ?? (section ? SLIDES.findIndex((item) => item.tab === section[0]) : undefined);
      if (to !== undefined) {
        event.preventDefault();
        go(to);
      }
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("hashchange", onHash); window.removeEventListener("keydown", onKey); };
  }, [at, go]);
  useEffect(() => {
    if (at || calm || query.has("still")) {
      return undefined;
    }
    const timer = setInterval(() => setBeat((value) => !value), 4600);
    return () => clearInterval(timer);
  }, [at]);
  useEffect(() => {
    if (!playing) {
      return undefined;
    }
    if (taken === round.loops.length) {
      setPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => setTaken(taken + 1), taken ? 2100 : 500);
    return () => clearTimeout(timer);
  }, [playing, taken]);
  const touch = useRef(null);
  const swipe = (event) => {
    const [x, y] = [event.changedTouches[0].clientX, event.changedTouches[0].clientY];
    const start = touch.current;
    if (start && Math.abs(x - start[0]) > 70 && Math.abs(x - start[0]) > 2 * Math.abs(y - start[1])) {
      go(at + (x < start[0] ? 1 : -1));
    }
  };

  const phone = usePhone();
  const state = { beat, firm, setFirm, taken, setTaken, playing, setPlaying, phase, setPhase, viewer, setViewer, paint, jump: (name) => go(SLIDES.findIndex((item) => item.name === name)) };
  const last = useRef(null);
  const now = slide.town(state);
  const scene = now || last.current || SLIDES[0].town(state);
  useEffect(() => { if (now) { last.current = now; } });
  const nodes = useMemo(() => round.firms.map((item) => ({ id: item.id, label: scene.labels === false ? "" : short(item.id), level: item.level })), [scene.labels]);
  const listen = useCallback((hear) => {
    let turn = 0;
    const timer = setInterval(() => { hear(round.firms[(turn * 5) % 6].id); turn += 1; }, 620);
    return () => clearInterval(timer);
  }, []);
  const View = slide.view;
  const all = SLIDES.map((item, index) => ({ ...item, index })).filter((item) => item.tab === slide.tab);
  return (
    <div className={`deck ${phone ? "is-phone" : ""} ${now ? "" : "is-plain"}`} onTouchStart={(event) => { touch.current = event.target.closest("header") ? null : [event.touches[0].clientX, event.touches[0].clientY]; }} onTouchEnd={swipe}>
      <div className="stage">
        <header>
          <a className="brand" href="#1"><img src="deck/mark.svg" alt="" width="44" height="44" /><span><b>Quits</b><small>Clear the loop, keep the cash</small></span></a>
          <nav aria-label="Sections">
            {TABS.map(([name, Icon]) => {
              const mine = SLIDES.map((item, index) => ({ ...item, index })).filter((item) => item.tab === name);
              const here = name === slide.tab;
              return (
                <div key={name} className={here ? "is-here" : mine[0].index < at ? "is-past" : ""} style={{ flexGrow: mine.length + 1.6 }}>
                  <button type="button" aria-current={here ? "true" : undefined} onClick={() => go(mine[0].index)} ref={(node) => { if (here && phone) { node?.scrollIntoView({ inline: "center", block: "nearest" }); } }}><Icon aria-hidden="true" />{name}</button>
                  <span className="thread">{mine.map((item) => <button key={item.index} type="button" tabIndex={-1} aria-label={`${item.name}, slide ${item.index + 1}`} title={item.name} className={item.index === at ? "is-on" : item.index < at ? "is-past" : ""} onClick={() => go(item.index)} />)}</span>
                </div>
              );
            })}
          </nav>
          <div className="tools">
            <button type="button" title="Light or dark" aria-label={`Use the ${theme === "dark" ? "light" : "dark"} theme`} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}><Contrast aria-hidden="true" /></button>
            <a title="Download the PDF" aria-label="Download the PDF" href="quits-deck.pdf" download><Download aria-hidden="true" /></a>
            <button type="button" title="Full screen" aria-label="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {})}><Maximize aria-hidden="true" /></button>
          </div>
        </header>
        <div className={`town ${now ? "" : "is-away"} ${scene.faint ? "is-faint" : ""}`}>
          <Town nodes={nodes} threads={scene.threads} levels={Boolean(scene.levels)} known={scene.known || (() => true)} listen={scene.busy ? listen : undefined} radius={3.35} distance={phone ? 9.4 : scene.distance} height={scene.height || 5.7} look={0.2} size={0.9} sway={1.2} shift={phone ? [0, 0] : scene.shift} shadow={paint.shadow} label="Six spools of yarn, one for each firm, joined by a thread for each debt" />
        </div>
        <main><section key={at} aria-label={slide.name}><View {...state} /></section></main>
        <footer>
          <p>{slide.note}</p>
          <div role="group" aria-label={`Slides in ${slide.tab}`}>{all.length > 1 ? all.map((item) => <button key={item.index} type="button" aria-current={item.index === at ? "true" : undefined} onClick={() => go(item.index)}>{item.name}</button>) : null}</div>
          <span>{at + 1} of {SLIDES.length}</span>
          <button type="button" className="turn" aria-label="Previous slide" disabled={!at} onClick={() => go(at - 1)}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" className="turn" aria-label="Next slide" disabled={at === SLIDES.length - 1} onClick={() => go(at + 1)}><ChevronRight aria-hidden="true" /></button>
        </footer>
      </div>
    </div>
  );
}

function usePhone() {
  const test = () => window.innerWidth < 820 && window.innerHeight > window.innerWidth * 0.9;
  const [phone, setPhone] = useState(test);
  useEffect(() => {
    // One rem is a tenth of a slide unit: 160 by 90 rem always fills the window.
    const fit = () => {
      const small = test();
      setPhone(small);
      document.documentElement.style.fontSize = small ? "10px" : `${Math.min(window.innerWidth / 160, window.innerHeight / 90)}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return phone;
}

createRoot(document.getElementById("deck")).render(<StrictMode><Deck /></StrictMode>);
