import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import Lenis from "lenis";
import { Activity, ArrowDown, ArrowRight, ArrowUpRight, Banknote, BookOpenText, Check, CircleSlash2, Download, Eye, EyeOff, FileJson, FileSignature, Globe, Handshake, Layers3, ListPlus, LoaderCircle, LockKeyhole, Mail, MessageCircle, MessagesSquare, Moon, Network, Play, RefreshCw, RotateCcw, Route, Scale, Server, ShieldCheck, Spool, Sun, TriangleAlert, Trophy, Upload, UserRound, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Receipt } from "@site/core/receipt.js";
import { Debts } from "@site/core/debts.js";
import { desk, Desk } from "@site/js/desk.js";
import { RemoteSeat } from "@site/js/remote-seat.js";
import { FIRMS, ME, nameOf } from "@site/js/town.js";
import { DYES, Town } from "./scene.jsx";

const money = Desk.money;
const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;
const useDesk = () => useSyncExternalStore(desk.subscribe, desk.getState);

// Thread colours for each theme. The stylesheet's --owe, --owed and --other match them.
const THREADS = {
  light: { owe: "#f04a3a", owed: "#0b9a72", other: "#3f5cf5", shadow: "#2c4468" },
  dark: { owe: "#ff7a6e", owed: "#3fd0a0", other: "#a9bbff", shadow: "#000814" },
};

const themeNow = () => document.documentElement.dataset.theme || "light";
const onTheme = (listener) => {
  window.addEventListener("quits:theme", listener);
  return () => window.removeEventListener("quits:theme", listener);
};
const useTheme = () => useSyncExternalStore(onTheme, themeNow);

function ThemeSwitch() {
  const dark = useTheme() === "dark";
  return (
    <button type="button" className="theme" aria-label={dark ? "Use the light theme" : "Use the dark theme"} onClick={() => window.dispatchEvent(new CustomEvent("quits:pick-theme", { detail: dark ? "light" : "dark" }))}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={dark ? "moon" : "sun"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.16 }}>{dark ? <Moon size={20} /> : <Sun size={20} />}</motion.span>
      </AnimatePresence>
    </button>
  );
}

export function Mark({ size = 40 }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <rect width="48" height="48" rx="11" fill="#2340e0" />
      <path d="M33.5 32.5A13 13 0 1 1 37 24c0 3-1 5.600-2.600 7.700" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
      <path d="m27 27 11 11" stroke="#ff6b5e" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

// One thing at a time may move the page. If the browser scrolled while Lenis was still easing
// out of a wheel turn, Lenis would win and the button would seem to do nothing.
let scroller = null;
const go = (id) => (scroller ? scroller.scrollTo(`#${id}`, { force: true }) : document.getElementById(id)?.scrollIntoView());

// Loading: a thread winds into the mark, once, and never holds the page back.
function Loader() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), 1100);
    return () => clearTimeout(timer);
  }, []);
  return (
    <AnimatePresence>
      {gone ? null : (
        <motion.div className="loader" aria-hidden="true" exit={{ clipPath: "circle(0% at 50% 50%)" }} transition={{ duration: 0.6, ease: [0.7, 0, 0.2, 1] }}>
          <svg viewBox="0 0 48 48" width="120" height="120">
            <motion.path d="M33.5 32.5A13 13 0 1 1 37 24c0 3-1 5.600-2.600 7.700" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.75, ease: "easeInOut" }} />
            <motion.path d="m27 27 11 11" stroke="#ff6b5e" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25, delay: 0.7 }} />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const SECTIONS = [["story", "How it works", Route], ["desk", "Clearing desk", Spool], ["assistant", "Assistant", MessageCircle], ["privacy", "Who learns what", LockKeyhole]];

function Nav() {
  const { scrollY, scrollYProgress } = useScroll();
  const [small, setSmall] = useState(false);
  const [here, setHere] = useState("");
  useMotionValueEvent(scrollY, "change", (y) => {
    setSmall(y > 80);
    // The section across the middle of the window is the one being read.
    const passed = SECTIONS.filter(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= window.innerHeight / 2);
    setHere(passed.at(-1)?.[0] || "");
  });
  return (
    <header className={`nav ${small ? "is-small" : ""}`}>
      <a className="brand" href="#top" aria-label="Quits, top of page">
        <Mark size={small ? 38 : 50} />
        <span><b>Quits</b><small>Clear the loop, keep the cash</small></span>
      </a>
      <nav aria-label="Sections">
        {SECTIONS.map(([id, name, Icon]) => (
          <a key={id} href={`#${id}`} aria-current={here === id ? "true" : undefined}>
            {here === id ? <motion.i layoutId="here" className="nav-here" transition={{ type: "spring", stiffness: 420, damping: 36 }} /> : null}
            <Icon size={17} aria-hidden="true" /><span>{name}</span>
          </a>
        ))}
      </nav>
      <ThemeSwitch />
      <button type="button" className="nav-go" onClick={() => go("desk")}><Play size={16} aria-hidden="true" />Clear the loop</button>
      <motion.i className="nav-thread" style={{ scaleX: scrollYProgress }} aria-hidden="true" />
    </header>
  );
}

// A button that leans toward the pointer.
function Pull({ className = "", children, ...rest }) {
  const x = useSpring(0, { stiffness: 260, damping: 18 });
  const y = useSpring(0, { stiffness: 260, damping: 18 });
  const lean = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - box.left - box.width / 2) * 0.16);
    y.set((event.clientY - box.top - box.height / 2) * 0.22);
  };
  return <motion.button type="button" className={`button ${className}`} style={{ x: x, y: y }} whileTap={{ scale: 0.97 }} onPointerMove={lean} onPointerLeave={() => { x.set(0); y.set(0); }} {...rest}>{children}</motion.button>;
}

function Money({ value }) {
  const raw = useMotionValue(value);
  const [shown, setShown] = useState(value);
  useMotionValueEvent(raw, "change", (next) => setShown(Math.round(next / 100) * 100));
  useEffect(() => {
    const run = animate(raw, value, { duration: 1.1, ease: [0.2, 0.8, 0.2, 1] });
    return () => run.stop();
  }, [raw, value]);
  return <span className={`money ${money(value).length > 13 ? "is-long" : ""}`}>{money(shown === Math.round(value / 100) * 100 ? value : shown)}</span>;
}

// Landing.

const HERO = FIRMS.concat(ME).map((firm) => ({ id: firm.id, label: "" }));
const RING = ["tulsi", "kaveri", "meher", "bhairav", "sarathi", "asha"];

function Hero() {
  const tint = THREADS[useTheme()];
  const { scrollY } = useScroll();
  const drift = useTransform(scrollY, [0, 900], [0, 170]);
  const fade = useTransform(scrollY, [0, 620], [1, 0.1]);
  const [full, setFull] = useState(true);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }
    const timer = setInterval(() => setFull((value) => !value), 5200);
    return () => clearInterval(timer);
  }, []);
  const threads = RING.map((id, index) => ({ from: id, to: RING[(index + 1) % RING.length], amount: full ? 6 : 0, widest: 6, color: tint.owe }));
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <motion.div className="hero-stage" style={{ y: drift, opacity: fade }}>
        <Town nodes={HERO} threads={threads} radius={2.75} distance={9.4} height={5.6} look={0.35} sway={2.2} size={0.92} shadow={tint.shadow} label="Six spools of yarn joined in a ring by red threads. The threads thin away together and come back." />
      </motion.div>
      <div className="hero-copy">
        <h1 id="hero-title">
          {["Everyone owes", "someone. Nobody", "needs the cash."].map((line, index) => (
            <span className="line" key={line}><motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ delay: 0.75 + index * 0.09, duration: 0.85, ease: [0.16, 1, 0.3, 1] }}>{line}</motion.span></span>
          ))}
        </h1>
        <p>Small firms wait on each other's invoices in loops that no single firm can see. Quits finds the loops between their own websites and cancels them. No money moves and nobody shows their books.</p>
        <div className="hero-actions">
          <Pull className="is-dark" onClick={() => go("desk")}><Spool size={20} aria-hidden="true" />Clear the loop</Pull>
          <Pull className="is-line" onClick={() => { go("desk"); window.dispatchEvent(new CustomEvent("quits:tab", { detail: "list" })); }}><ListPlus size={20} aria-hidden="true" />Use my own list</Pull>
        </div>
      </div>
      <div className="hero-foot"><p><b>₹8.1 lakh crore</b> is stuck in late payments to India's small firms, by the Economic Survey 2025-26.</p><a href="#story"><ArrowDown size={18} aria-hidden="true" />See how a loop cancels</a></div>
    </section>
  );
}

// The story: one stage that stays while the text scrolls.

const STORY = [
  { icon: Banknote, title: "Three firms, all short of cash", text: "A garment maker owes a knitter 5 lakh. The knitter owes a spinner 3. The spinner owes the garment maker 4. Each one is waiting to be paid before it pays." },
  { icon: EyeOff, title: "Nobody can see the loop", text: "Each firm knows only its own invoices. The loop is spread over three sets of books, and no firm will hand its books to the others." },
  { icon: Mail, title: "Their websites pass sealed notes", text: "Each site talks only about invoices it already shares with the other side. Your browser carries the envelopes. It cannot open them, and they are all the same size." },
  { icon: Scale, title: "Take 3 lakh off all the way round", text: "Every firm owes 3 lakh less and is owed 3 lakh less. Nobody is better or worse off, and 9 lakh of debt is gone without a rupee moving." },
  { icon: Layers3, title: "What is left only runs downhill", text: "Each firm gets a level, and every debt that is left goes down. A loop would have to climb back up, so there is none. Each firm can check this from its own invoices alone." },
];

const TRIO = [["garment", "Garment maker"], ["knitter", "Knitter"], ["spinner", "Spinner"]];

function Story() {
  const tint = THREADS[useTheme()];
  const ref = useRef();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [step, setStep] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (value) => setStep(Math.round(value * (STORY.length - 1))));
  const cleared = step >= 3 ? 3 : 0;
  const threads = [["garment", "knitter", 5], ["knitter", "spinner", 3], ["spinner", "garment", 4]].map(([from, to, amount]) => ({
    from: from,
    to: to,
    widest: 5,
    amount: step === 1 && from !== "garment" && to !== "garment" ? 0 : amount - cleared,
    color: tint.owe,
    tag: `${amount - cleared} lakh`,
  }));
  const nodes = TRIO.map(([id, label], index) => ({ id: id, label: label, level: [0, -2, -1][index] }));
  const listeners = useRef(new Set());
  const listen = useCallback((hear) => { listeners.current.add(hear); return () => listeners.current.delete(hear); }, []);
  useEffect(() => {
    if (step !== 2) {
      return undefined;
    }
    let turn = 0;
    const timer = setInterval(() => { listeners.current.forEach((hear) => hear(TRIO[turn % 3][0])); turn += 1; }, 480);
    return () => clearInterval(timer);
  }, [step]);
  return (
    <section className="story" id="story" ref={ref} aria-label="How it works">
      <div className="story-stage">
        <Town nodes={nodes} threads={threads} levels={step === 4} known={(id) => step !== 1 || id === "garment"} listen={listen} radius={2.5} distance={8.6} height={4.4} look={0.35} shadow={tint.shadow} label={`${STORY[step].title}. ${STORY[step].text}`} />
        <div className="story-bar" aria-hidden="true">{STORY.map((entry, index) => <i key={entry.title} className={index <= step ? "is-on" : ""} />)}</div>
      </div>
      <ol className="story-steps">
        {STORY.map(({ icon: Icon, title, text }, index) => (
          <li key={title} className={index === step ? "is-here" : ""}>
            <span className="story-icon"><Icon size={30} aria-hidden="true" /></span>
            <h2>{title}</h2>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// The clearing desk.

const TABS = [["round", "Round", Play], ["book", "My book", BookOpenText], ["proof", "Proof", ShieldCheck], ["live", "Activity", Activity], ["list", "Own list", ListPlus]];

function useStage(view) {
  const tint = THREADS[useTheme()];
  const state = useDesk();
  const { mode, phase, book, mine, inside, list } = state;
  return useMemo(() => {
    const color = (from, to) => (from === ME.id ? tint.owe : to === ME.id ? tint.owed : tint.other);
    if (inside && (view !== "mine" || mode === "list")) {
      const after = view !== "before";
      return {
        nodes: inside.firms.map((firm) => ({ id: firm.id, label: nameOf(firm.id), level: firm.level })),
        threads: inside.debts.map((debt) => ({ from: debt.from, to: debt.to, amount: after ? debt.after : debt.before, widest: debt.before, color: mode === "list" ? tint.other : color(debt.from, debt.to), tag: money(after ? debt.after : debt.before) })),
        levels: view === "levels",
        known: () => true,
      };
    }
    if (mode === "list") {
      const names = list?.names || [];
      return { nodes: names.map((name) => ({ id: name, label: name, level: 0 })), threads: [], levels: false, known: () => true };
    }
    // Before anyone looks inside, the page can only draw the visitor's own invoices.
    const sums = new Map();
    for (const line of book.filter((entry) => !entry.hold && entry.amount > 0)) {
      const key = `${line.from}>${line.to}`;
      sums.set(key, (sums.get(key) || 0) + line.amount);
    }
    let threads = [...sums].map(([key, amount]) => ({ from: key.split(">")[0], to: key.split(">")[1], amount: amount, widest: amount }));
    if (mine && phase !== "settled") {
      threads = mine.partners.flatMap((partner) => [
        { from: ME.id, to: partner.id, amount: partner.oweAfter, widest: partner.owe },
        { from: partner.id, to: ME.id, amount: partner.owedAfter, widest: partner.owed },
      ]).filter((thread) => thread.widest > 0);
    }
    return {
      nodes: [ME, ...FIRMS].map((firm) => ({ id: firm.id, label: firm.id === ME.id ? `${firm.name} (you)` : firm.name, level: 0 })),
      threads: threads.map((thread) => ({ ...thread, color: color(thread.from, thread.to), tag: money(thread.amount) })),
      levels: false,
      known: (id) => id === ME.id,
    };
  }, [mode, phase, book, mine, inside, list, view, tint]);
}

function Consent({ kind, onClose }) {
  const ref = useRef();
  const state = useDesk();
  const agreed = useRef(false);
  // The browser forgets who opened a dialog that is taken off the page, so hand focus back.
  useEffect(() => {
    const opener = document.activeElement;
    ref.current?.showModal();
    return () => (!agreed.current && opener?.isConnected ? opener : document.getElementById("tab-round"))?.focus({ preventScroll: true });
  }, []);
  const agree = () => {
    agreed.current = true;
    onClose();
    (kind === "run" ? desk.run() : desk.settle()).catch(() => {});
  };
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="sheet-title" onClose={onClose} onCancel={onClose}>
      <button type="button" className="sheet-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
      {kind === "run" ? (
        <>
          <Globe size={34} aria-hidden="true" />
          <h2 id="sheet-title" tabIndex={-1} autoFocus>Ask these five sites to join?</h2>
          <p>Your browser will contact each firm's own website and carry sealed envelopes between them. Nothing is signed in this step.</p>
          <ul className="sheet-sites">{FIRMS.map((firm) => <li key={firm.id}><b>{firm.name}</b><span>{new URL(firm.origin).host}</span></li>)}</ul>
          <div className="sheet-actions"><button type="button" className="button is-red" onClick={agree}><Play size={18} aria-hidden="true" />Run the round</button><button type="button" className="button is-line" onClick={onClose}>Not now</button></div>
        </>
      ) : (
        <>
          <FileSignature size={34} aria-hidden="true" />
          <h2 id="sheet-title" tabIndex={-1} autoFocus>Sign for Asha Garments?</h2>
          <p>Each invoice below drops by the amount shown, on both sides. It takes effect only if all six firms sign, and it cannot be undone.</p>
          <table><thead><tr><th>Firm</th><th>You owe</th><th>Owed to you</th></tr></thead>
            <tbody>{state.mine?.partners.map((partner) => <tr key={partner.id}><td>{nameOf(partner.id)}</td><td>{partner.owe ? `${money(partner.owe)} to ${money(partner.oweAfter)}` : "Nothing"}</td><td>{partner.owed ? `${money(partner.owed)} to ${money(partner.owedAfter)}` : "Nothing"}</td></tr>)}</tbody></table>
          <div className="sheet-actions"><button type="button" className="button is-red" onClick={agree}><FileSignature size={18} aria-hidden="true" />Sign and settle</button><button type="button" className="button is-line" onClick={onClose}>Don't sign</button></div>
        </>
      )}
    </dialog>
  );
}

const DYE = Object.fromEntries([ME, ...FIRMS].map((firm, index) => [firm.id, DYES[index]]));

/** A firm's name with its yarn colour, the same colour as its spool. */
function Firm({ id, names, short = false }) {
  const color = DYE[id] || DYES[Math.max(0, names?.indexOf(id) ?? 0) % DYES.length];
  return <span className="firm"><i style={{ background: color }} />{short ? nameOf(id).split(" ")[0] : nameOf(id)}</span>;
}

function Card({ icon: Icon, title, note, tone = "", children }) {
  return (
    <section className={`card ${tone}`}>
      {title ? <header><span className="card-icon"><Icon size={16} aria-hidden="true" /></span><h4>{title}</h4>{note ? <em>{note}</em> : null}</header> : null}
      {children}
    </section>
  );
}

/** How much of the town's debt cancels, as a ring. */
function Ring({ share }) {
  const reach = 2 * Math.PI * 34;
  return (
    <svg className="ring" viewBox="0 0 80 80" width="92" height="92" role="img" aria-label={`${Math.round(share * 100)} percent cancels`}>
      <circle cx="40" cy="40" r="34" fill="none" stroke="rgb(255 255 255 / .2)" strokeWidth="8" />
      <motion.circle cx="40" cy="40" r="34" fill="none" stroke="#ff8579" strokeWidth="8" strokeLinecap="round" transform="rotate(-90 40 40)" strokeDasharray={reach} initial={{ strokeDashoffset: reach }} animate={{ strokeDashoffset: reach * (1 - share) }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} />
      <text x="40" y="45.500" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="700">{Math.round(share * 100)}%</text>
    </svg>
  );
}

const STAGES = [["Match", (progress) => progress.steps === 0 && progress.sweeps === 0], ["Pass on", (progress) => progress.steps > 0 && progress.sweeps === 0], ["Prove", (progress) => progress.sweeps > 0]];

function RoundPanel({ ask, look, looking }) {
  const { phase, mode, progress, result, error, unknown, inside, receipt, book, log } = useDesk();
  if (["running", "settling"].includes(phase)) {
    const now = phase === "settling" ? 3 : STAGES.findIndex(([, test]) => test(progress || { steps: 0, sweeps: 0 }));
    return (
      <div className="panel-body">
        <Card tone="is-hero">
          <h3><LoaderCircle className="spin" size={20} aria-hidden="true" />{phase === "settling" ? "Collecting signatures" : "The round is running"}</h3>
          <p role="status">{progress?.stage || "Starting"}</p>
          <ol className="stages">{[...STAGES.map(([name]) => name), "Sign"].map((name, index) => <li key={name} className={index < now ? "is-done" : index === now ? "is-now" : ""}><i />{name}</li>)}</ol>
        </Card>
        <dl className="stats">
          <div><dt>Steps taken</dt><dd>{progress?.steps || 0}</dd></div>
          <div><dt>Sealed envelopes</dt><dd>{progress?.envelopes || 0}</dd></div>
          <div><dt>Your browser could read</dt><dd>0</dd></div>
        </dl>
        {mode === "town" ? <Card icon={Activity} title="Live" note="As it happens"><Feed log={log.slice(-9)} /></Card> : null}
      </div>
    );
  }
  if (phase === "failed") {
    return (
      <div className="panel-body">
        <Card icon={TriangleAlert} title={unknown ? "The outcome is not known" : "The round stopped"} tone="is-alert"><p role="alert">{error}</p></Card>
        {unknown ? null : <Pull className="is-gold" onClick={() => (mode === "town" ? ask("run") : desk.loadList(desk.getState().list.text))}><RotateCcw size={16} aria-hidden="true" />Try again</Pull>}
      </div>
    );
  }
  if (result) {
    const none = result.cleared === 0;
    return (
      <div className="panel-body">
        <Card tone="is-hero">
          <div className="result">
            <div>
              <p className="big" role="status"><Money value={result.cleared} /></p>
              <h3>{none ? "No loop to cancel here" : phase === "settled" ? "is gone from the books" : "of debt cancels, with no cash"}</h3>
            </div>
            <Ring share={result.owed ? result.cleared / result.owed : 0} />
          </div>
          <p>{none ? "These debts already run one way, so only payment can clear them. Letting in a held invoice may close a loop." : `Out of ${money(result.owed)} owed. The proof says no other way of cancelling could do better.`}</p>
          {phase === "settled" ? <p className="seal"><Check size={16} aria-hidden="true" />Signed by all {receipt.firms} firms. Your net position is unchanged.</p> : null}
        </Card>
        <div className="panel-actions">
          {phase === "ready" && mode === "town" && !none ? <Pull className="is-gold" onClick={() => ask("sign")}><FileSignature size={16} aria-hidden="true" />Review and sign</Pull> : null}
          {phase === "settled" ? <Pull className="is-gold" onClick={() => saveReceipt(receipt.file)}><Download size={16} aria-hidden="true" />Download the receipt</Pull> : null}
          {mode === "town" && !inside ? <Pull className="is-ghost" onClick={look} disabled={looking}><Eye size={16} aria-hidden="true" />{looking ? "Asking the firms" : "Look inside all six"}</Pull> : null}
          {phase === "settled" || mode === "list" ? <Pull className="is-ghost" onClick={() => desk.reset()}><RotateCcw size={16} aria-hidden="true" />Back to the start</Pull> : null}
        </div>
        {inside ? <Loops /> : mode === "town" ? <p className="fine">Looking inside works only because these firms are invented. Real firms would never show you their books.</p> : null}
      </div>
    );
  }
  const partners = (test) => [...new Set(book.filter(test).map((line) => (line.from === ME.id ? line.to : line.from)))];
  return (
    <div className="panel-body">
      <Card tone="is-hero">
        <h3>You run Asha Garments</h3>
        <p>Your own invoices are all you can see. The grey spools are firms whose books are closed to you.</p>
        <Pull className="is-gold" onClick={() => ask("run")}><Play size={16} aria-hidden="true" />Run a clearing round</Pull>
      </Card>
      <div className="pair">
        <Card icon={ArrowUpRight} title="You owe" tone="is-owe"><div className="firms">{partners((line) => line.from === ME.id).map((id) => <Firm key={id} id={id} />)}</div></Card>
        <Card icon={ArrowDown} title="Owe you" tone="is-owed"><div className="firms">{partners((line) => line.to === ME.id).map((id) => <Firm key={id} id={id} />)}</div></Card>
      </div>
      <Card icon={Route} title="What happens next">
        <ol className="next">
          <li><b>You agree</b>Your browser names the five sites before it contacts them.</li>
          <li><b>They look for loops</b>The sites pass sealed envelopes until nothing more can cancel.</li>
          <li><b>You review and sign</b>Nothing changes unless all six firms sign.</li>
        </ol>
      </Card>
    </div>
  );
}

function saveReceipt(file) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: `quits-receipt-${file.round.slice(0, 8)}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const clock = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function Feed({ log }) {
  return <ol className="feed">{[...log].reverse().map((entry) => <li key={entry.id} className={`is-${entry.kind}`}><span>{entry.text}</span><time>{clock(entry.at)}</time></li>)}</ol>;
}

function LivePanel() {
  const { sites, log } = useDesk();
  const [checked, setChecked] = useState(null);
  const read = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    let value = null;
    try {
      value = file.size < 200000 ? JSON.parse(await file.text()) : null;
    } catch {
      value = null;
    }
    const signed = await Receipt.check(value);
    if (!signed.ok) {
      setChecked(signed);
      return;
    }
    setChecked({ waiting: true });
    setChecked({ ...signed, ...await Receipt.confirm(value, FIRMS, ME.id, RemoteSeat.readCard) });
  };
  const up = FIRMS.filter((firm) => sites[firm.id]?.online).length;
  const slowest = Math.max(1, ...FIRMS.map((firm) => sites[firm.id]?.ms || 0));
  return (
    <div className="panel-body">
      <Card icon={Server} title="Firm sites" note={up ? `${up} of ${FIRMS.length} online` : "Not contacted yet"}>
        <ul className="sites">
          {FIRMS.map((firm) => {
            const site = sites[firm.id];
            return (
              <li key={firm.id} className={site ? (site.online ? "is-up" : "is-down") : ""}>
                <div><Firm id={firm.id} /><span>{site?.online ? `Key ${site.key}` : new URL(firm.origin).host}</span></div>
                {site?.online ? <i className="speed" aria-hidden="true"><b style={{ width: `${(site.ms / slowest) * 100}%` }} /></i> : null}
                <em>{site ? (site.online ? `${site.ms} ms` : "No answer") : "Idle"}</em>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card icon={Activity} title="Activity" note={log.length ? `${log.length} events` : ""}>
        {log.length ? <Feed log={log} /> : <p>Nothing yet. No firm is contacted until you agree to a round.</p>}
      </Card>
      <Card icon={ShieldCheck} title="Check a receipt">
        <p>Checks every signature, then compares the keys with the ones on the five firms' own sites. The file stays in this tab.</p>
        <label className="button is-ghost"><Upload size={16} aria-hidden="true" />Choose a receipt<input type="file" accept="application/json,.json" onChange={read} /></label>
        {checked?.waiting ? <p role="status">Asking the firms' sites for their keys</p> : checked ? <p role="status" className={checked.ok ? "signed" : "problem"}>{checked.ok ? `Genuine. ${checked.firms} firms cleared ${money(checked.cleared)} of ${money(checked.owed)}, and ${checked.confirmed} sites confirm their keys.` : checked.reason}</p> : null}
      </Card>
    </div>
  );
}

function Loops() {
  const { inside, mode } = useDesk();
  const names = inside.firms.map((firm) => firm.id);
  if (!inside.loops.length) {
    return null;
  }
  return (
    <Card icon={RefreshCw} title="Loops that cancelled" note={`${inside.loops.length}`}>
      <ul className="loops">{inside.loops.map((loop, index) => (
        <li key={index}>
          <b>{money(loop.amount)}<small>off each of {loop.names.length} debts</small></b>
          <div className="route">{[...loop.names, loop.names[0]].map((id, at) => <span key={at}>{at ? <ArrowRight size={13} aria-label="owes" /> : null}<Firm id={id} names={names} short={mode === "town"} /></span>)}</div>
        </li>
      ))}</ul>
    </Card>
  );
}

function BookPanel({ setFocus }) {
  const { book, phase, mode } = useDesk();
  const locked = ["running", "settling", "settled"].includes(phase) || mode === "list";
  const most = Math.max(1, ...book.map((line) => line.amount));
  const group = (title, icon, tone, test) => {
    const lines = book.filter(test);
    return (
      <Card icon={icon} title={title} tone={tone} note={money(lines.reduce((total, line) => total + line.amount, 0))}>
        <ul className="book">
          {lines.map((line) => (
            <li key={line.ref} className={`${line.hold ? "is-held" : ""} ${line.amount === 0 ? "is-gone" : ""}`} onPointerEnter={() => setFocus({ from: line.from, to: line.to })} onPointerLeave={() => setFocus(null)}>
              <div><Firm id={line.from === ME.id ? line.to : line.from} /><span>{line.what}, {line.ref}</span></div>
              <strong>{line.amount === 0 ? "Cleared" : line.hold ? "Kept out" : money(line.amount)}</strong>
              <button type="button" role="switch" aria-checked={!line.hold} aria-label={`Let ${line.ref} into clearing`} disabled={locked} onClick={() => desk.setHold(line.ref, !line.hold)}><i /></button>
              <i className="weight" aria-hidden="true"><b style={{ width: `${(line.hold ? 0 : line.amount / most) * 100}%` }} /></i>
            </li>
          ))}
        </ul>
      </Card>
    );
  };
  return (
    <div className="panel-body">
      <p className="lead">Switch an invoice off to keep it out, for example while you dispute it. Your book stays in this tab.</p>
      {group("You owe", ArrowUpRight, "is-owe", (line) => line.from === ME.id)}
      {group("Owed to you", ArrowDown, "is-owed", (line) => line.to === ME.id)}
    </div>
  );
}

function ProofPanel() {
  const { result, inside, mine, mode } = useDesk();
  if (!result) {
    return (
      <div className="panel-body">
        <Card icon={ShieldCheck} title="The proof appears after a round">
          <p>Every round ends with two totals: what cancelled, and the most that could have. They come from different sums, and they must be equal.</p>
          <div className="meters is-empty"><div><span>Cancelled</span><i /></div><div><span>Most possible</span><i /></div></div>
        </Card>
      </div>
    );
  }
  const levels = inside ? [...new Set(inside.firms.map((firm) => firm.level))].sort((a, b) => b - a).map((level) => [level, inside.firms.filter((firm) => firm.level === level)]) : [];
  const names = inside?.firms.map((firm) => firm.id);
  const share = (value) => `${result.owed ? (value / result.owed) * 100 : 0}%`;
  return (
    <div className="panel-body">
      <Card tone="is-hero">
        <h3><ShieldCheck size={20} aria-hidden="true" />Nothing better is possible</h3>
        <div className="meters">
          <div><span>Cancelled</span><b>{money(result.cleared)}</b><i><motion.u initial={{ width: 0 }} animate={{ width: share(result.cleared) }} transition={{ duration: 0.9 }} /></i></div>
          <div><span>Most possible</span><b>{money(result.bound)}</b><i><motion.u initial={{ width: 0 }} animate={{ width: share(result.bound) }} transition={{ duration: 0.9, delay: 0.15 }} /></i></div>
        </div>
        <p>The second total is a ceiling worked out from the firms' levels alone. Reaching it means the answer is the best one.</p>
      </Card>
      <Card icon={Layers3} title="Levels">
        {levels.length ? <><p>Every debt that is left runs down this ladder.</p><ol className="levels">{levels.map(([level, firms], index) => <li key={level} style={{ "--step": index }}>{firms.map((firm) => <Firm key={firm.id} id={firm.id} names={names} />)}</li>)}</ol></> : <p>{mode === "town" ? "Look inside all six firms on the Round tab to see every level." : ""}</p>}
        {mine ? <p className="signed"><Check size={16} aria-hidden="true" />{mine.partners.every((partner) => partner.oweAfter === 0 || partner.step <= -1) ? "Your own check passed: every invoice you still owe runs down." : "Your own check failed."}</p> : null}
      </Card>
      {inside ? <Kept /> : null}
    </div>
  );
}

function Kept() {
  const { keptOut } = desk.describeInside();
  return keptOut.length ? <Card icon={CircleSlash2} title="Kept out of the round" note={`${keptOut.length}`}><ul className="kept">{keptOut.map((line) => <li key={line}>{line}</li>)}</ul></Card> : null;
}

const SAMPLE = "Ravi owes Meena 900\nMeena owes Joseph 700\nJoseph owes Ravi 650\nJoseph owes Farah 300\nFarah owes Meena 420\nRavi owes Farah 150";

function ListPanel({ onRun }) {
  const { list, phase } = useDesk();
  const [text, setText] = useState(list?.text || SAMPLE);
  useEffect(() => { if (list?.text) { setText(list.text); } }, [list?.text]);
  const run = async () => { if ((await desk.loadList(text)).ok) { onRun(); } };
  const read = Debts.parse(text);
  const total = read.debts.reduce((sum, debt) => sum + debt.amount, 0);
  return (
    <div className="panel-body">
      <Card icon={ListPlus} title="Who owes whom?" note="Stays in this tab">
        <p>Flatmates, a market, a co-op, a trip. Write one debt on each line.</p>
        <textarea aria-label="Debts, one on each line" value={text} spellCheck={false} onChange={(event) => setText(event.target.value)} rows={7} />
        {read.problems.length && text.trim() ? <p role="alert" className="problem">{read.problems[0]}</p> : null}
        <Pull className="is-gold" onClick={run} disabled={phase === "running" || read.problems.length > 0}><Scale size={16} aria-hidden="true" />Find what cancels</Pull>
      </Card>
      <dl className="stats">
        <div><dt>People</dt><dd>{read.names.length}</dd></div>
        <div><dt>Debts</dt><dd>{read.debts.length}</dd></div>
        <div><dt>Total owed</dt><dd>{money(total)}</dd></div>
      </dl>
    </div>
  );
}

const VIEWS = [["mine", "What you see"], ["before", "All debts before"], ["after", "All debts after"], ["levels", "The proof"]];

function LivePill() {
  const { sites, phase, mode } = useDesk();
  if (mode === "list") {
    return <p className="live is-up"><i />Your own list, worked out in this tab</p>;
  }
  const known = Object.values(sites);
  const up = known.filter((site) => site.online);
  const slow = Math.max(0, ...up.map((site) => site.ms));
  const text = !known.length ? "Ready. No firm contacted yet" : phase === "running" || phase === "settling" ? "Round in progress" : `${up.length} of ${FIRMS.length} firm sites online, slowest ${slow} ms`;
  return <p className={`live ${known.length ? (up.length === known.length ? "is-up" : "is-down") : ""}`}><i />{text}</p>;
}

function DeskSection() {
  const state = useDesk();
  const tint = THREADS[useTheme()];
  const [tab, setTab] = useState("round");
  const [view, setView] = useState("mine");
  const [dialog, setDialog] = useState(null);
  const [focus, setFocus] = useState(null);
  const [active, setActive] = useState(null);
  const [looking, setLooking] = useState(false);
  const stage = useStage(view);
  const { book, phase, result, inside, mode, mine } = state;

  useEffect(() => {
    const change = (event) => setTab(event.detail);
    window.addEventListener("quits:tab", change);
    return () => window.removeEventListener("quits:tab", change);
  }, []);
  useEffect(() => {
    if (!inside) {
      setView(mode === "list" ? "before" : "mine");
      return undefined;
    }
    // Show the whole town as it was, then let the loops go.
    setView("before");
    const timer = setTimeout(() => setView("after"), 2200);
    return () => clearTimeout(timer);
  }, [inside, mode]);
  // Arrow keys, Home and End move between tabs, as in any tab list.
  const steer = (event) => {
    const at = TABS.findIndex(([id]) => id === tab);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: -1 }[event.key];
    if (to === undefined) {
      return;
    }
    event.preventDefault();
    const [id] = TABS.at(to % TABS.length);
    setTab(id);
    document.getElementById(`tab-${id}`).focus();
  };
  const listen = useCallback((hear) => desk.watch((event) => {
    if (event.type === "step") {
      setActive(event.firm);
      hear(event.firm);
    } else if (event.type === "closed") {
      setActive(null);
    }
  }), []);
  const look = async () => { setLooking(true); await desk.lookInside(); setLooking(false); };

  const mineOf = (test, when) => {
    const key = `${test}${when}`;
    const held = book.filter((line) => line.hold && (line.from === ME.id) === (test === "owe")).reduce((total, line) => total + line.amount, 0);
    return mine.partners.reduce((total, partner) => total + partner[key], 0) + held;
  };
  const inBook = (test) => book.filter((line) => (line.from === ME.id) === (test === "owe")).reduce((total, line) => total + line.amount, 0);
  const own = (test, name, icon, idle) => {
    const before = mine ? mineOf(test, "") : inBook(test);
    const now = mine ? mineOf(test, "After") : before;
    const foot = !mine ? idle : now === before ? "This round does not change it" : phase === "settled" ? `Down from ${money(before)}` : `Once signed. Now ${money(before)}`;
    return { name: name, value: now, icon: icon, tone: `is-${test}`, left: before ? now / before : 0, foot: foot };
  };
  const owed = result?.owed || 0;
  const cleared = result?.cleared || 0;
  const part = owed ? cleared / owed : 0;
  const cash = { name: "Cash moved", value: 0, icon: Banknote, tone: "is-cash", left: 0, foot: result ? "Every net position is unchanged" : "None is needed" };
  const tiles = mode === "town"
    ? [
      own("owe", "You owe", ArrowUpRight, "To 2 firms"),
      own("owed", "Owed to you", ArrowDown, "By 3 firms"),
      { name: result && phase !== "settled" ? "Town debt that cancels" : "Town debt cancelled", value: cleared, icon: Scale, tone: "is-main", left: part, foot: result ? `${Math.round(part * 100)}% of ${money(owed)} owed` : "Run a round to find out" },
      cash,
    ]
    : [
      { name: "Owed in your list", value: owed, icon: ListPlus, tone: "is-owe", left: 1, foot: count(inside?.debts.length || 0, "debt") },
      { name: "Cancels", value: cleared, icon: Scale, tone: "is-main", left: part, foot: `${Math.round(part * 100)}% of the total` },
      { name: "Still to pay", value: owed - cleared, icon: ArrowUpRight, tone: "is-owed", left: 1 - part, foot: `${count(inside?.debts.filter((debt) => debt.after > 0).length || 0, "debt")} left` },
      cash,
    ];

  return (
    <section className="desk" id="desk" aria-labelledby="desk-title">
      <div className="desk-head">
        <div className="desk-title"><h2 id="desk-title">The clearing desk</h2><LivePill /></div>
        <dl className="kpis">{tiles.map(({ name, value, icon: Icon, tone, left, foot }) => (
          <div key={name} className={tone}>
            <dt><span className="card-icon"><Icon size={17} aria-hidden="true" /></span>{name}</dt>
            <dd><Money value={value} /></dd>
            <dd className="kpi-foot"><i aria-hidden="true"><motion.b initial={false} animate={{ width: `${left * 100}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} /></i>{foot}</dd>
          </div>
        ))}</dl>
      </div>
      <div className="desk-body">
        <div className="desk-stage">
          {stage.nodes.length ? <Town {...stage} active={active} focus={focus} listen={listen} shadow={tint.shadow} radius={3.35} distance={9} height={5.7} look={0.12} size={0.8} label="The firms as spools of yarn, with a thread for each debt. The panel beside it has the same figures as text." /> : <p className="stage-fallback">Write a list and the people in it appear here.</p>}
          <ul className="legend">{mode === "town" ? <><li><i style={{ background: tint.owe }} />You owe</li><li><i style={{ background: tint.owed }} />Owed to you</li></> : null}{inside ? <li><i style={{ background: tint.other }} />{mode === "town" ? "Between others" : "A debt"}</li> : null}</ul>
          {inside ? (
            <div className="views" role="group" aria-label="What to show">
              {VIEWS.filter(([id]) => id !== "mine" || mode === "town").map(([id, name]) => (
                <button type="button" key={id} aria-pressed={view === id} onClick={() => setView(id)}>{view === id ? <motion.i layoutId="view" transition={{ type: "spring", stiffness: 420, damping: 36 }} /> : null}<span>{name}</span></button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="desk-panel">
          <div className="tabs" role="tablist" aria-label="Clearing desk" onKeyDown={steer}>
            {TABS.map(([id, name, Icon]) => (
              <button type="button" role="tab" key={id} id={`tab-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} aria-controls="desk-tabpanel" onClick={() => setTab(id)}>
                {tab === id ? <motion.i layoutId="tab" transition={{ type: "spring", stiffness: 420, damping: 36 }} /> : null}
                <Icon size={16} aria-hidden="true" /><span>{name}</span>
              </button>
            ))}
          </div>
          <div id="desk-tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === "round" ? <RoundPanel ask={setDialog} look={look} looking={looking} /> : null}
            {tab === "book" ? <BookPanel setFocus={setFocus} /> : null}
            {tab === "proof" ? <ProofPanel /> : null}
            {tab === "live" ? <LivePanel /> : null}
            {tab === "list" ? <ListPanel onRun={() => setTab("round")} /> : null}
          </div>
        </div>
      </div>
      {dialog ? <Consent kind={dialog} onClose={() => setDialog(null)} /> : null}
    </section>
  );
}

export function Top() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }
    const lenis = new Lenis({ autoRaf: true, anchors: true, prevent: (node) => Boolean(node.closest?.("#agent-app, dialog, textarea, .desk-panel")) });
    scroller = lenis;
    return () => { scroller = null; lenis.destroy(); };
  }, []);
  return <><Loader /><Nav /><main><Hero /><Story /><DeskSection /></main></>;
}

// After the assistant.

const LEARNS = [
  ["Your trading partner", "The invoices it already shares with you, and how much of them clears", "Anything about your other partners", Handshake],
  ["Every other firm in the round", "Who is taking part, and the three town totals", "That you trade with anyone, or for how much", Users],
  ["Your browser, which carries the envelopes", "Who is taking part, how many steps it took and whose turn it was", "What any envelope says, or which ones are decoys", Mail],
  ["This website's server", "Nothing: rounds never pass through it", "Your book, the firms you asked and the result", Server],
];

const LIMITS = [
  ["It clears loops, not chains.", "A debt that runs one way still needs paying."],
  ["The best answer is for the invoices offered.", "A firm can always keep one out, and the round works with the rest."],
  ["A partner can learn a little.", "The numbers two partners exchange hint at how much slack the other has. Several firms working together could piece together more."],
  ["Signing here is a demo.", "Real set-off needs an agreement between the firms, and the tax treatment depends on where they are."],
];

const AGENTS = [
  [MessagesSquare, "Desk agent", "Talks to you and runs rounds. It cannot sign."],
  [FileSignature, "Signing clerk", "The only agent that can sign, and your browser asks you first."],
  [ListPlus, "List reader", "Reads pasted messages. It has no tools, so a trick in the text has nothing to use."],
  [Globe, "Five firm clerks", "Live on the firms' own sites and answer for their house rules."],
];

export function Agents() {
  return <ul className="agent-cards">{AGENTS.map(([Icon, name, text]) => <li key={name}><span className="card-icon"><Icon size={18} aria-hidden="true" /></span><div><b>{name}</b>{text}</div></li>)}</ul>;
}

const PEOPLE = [
  ["Jayanth Dolai", "Maker, on LinkedIn", "https://www.linkedin.com/in/jayanth-dolai-7b115213a/", UserRound],
  ["Open Agentic Web Challenge", "The hackathon, on Devpost", "https://cognizant-agenticweb.devpost.com/", Trophy],
];

export function End() {
  return (
    <>
      <section className="privacy" id="privacy" aria-labelledby="privacy-title">
        <h2 id="privacy-title">Who learns what</h2>
        <div className="learns">{LEARNS.map(([who, yes, no, Icon]) => (
          <article key={who} className="learn">
            <span className="card-icon"><Icon size={18} aria-hidden="true" /></span>
            <h3>{who}</h3>
            <dl><dt><Eye size={15} aria-hidden="true" />Learns</dt><dd>{yes}</dd><dt><EyeOff size={15} aria-hidden="true" />Does not learn</dt><dd>{no}</dd></dl>
          </article>
        ))}</div>
        <div className="limits">
          <h2>What it cannot do</h2>
          <ul>{LIMITS.map(([lead, rest]) => <li key={lead}><b>{lead}</b> {rest}</li>)}</ul>
        </div>
      </section>
      <footer className="footer">
        <div className="footer-call">
          <h2>Settle up without paying up.</h2>
          <div><p>Bring the debts between your own flatmates, stalls or suppliers. They are worked out in your browser and sent nowhere.</p><Pull className="is-gold" onClick={() => { go("desk"); window.dispatchEvent(new CustomEvent("quits:tab", { detail: "list" })); }}><ListPlus size={20} aria-hidden="true" />Try your own debts</Pull></div>
        </div>
        <div className="footer-row">
          <ul className="footer-people">{PEOPLE.map(([name, note, href, Icon]) => <li key={name}><a href={href} target="_blank" rel="noreferrer"><span><Icon size={26} aria-hidden="true" /></span><div><b>{name}</b>{note}</div></a></li>)}</ul>
          <nav aria-label="Footer">
            <div><h3>The five firm sites</h3>{FIRMS.map((firm) => <a key={firm.id} href={firm.origin} target="_blank" rel="noreferrer"><Globe size={17} aria-hidden="true" />{firm.name}</a>)}</div>
            <div><h3>For other agents</h3><a href="./agent-manifest.json"><FileJson size={17} aria-hidden="true" />Agent manifest</a><a href="./quits_desk.network.json"><Network size={17} aria-hidden="true" />Agent network</a></div>
          </nav>
        </div>
        <p className="footer-fine">All firms and invoices are invented. No money moves on this site and nothing here is legal advice.</p>
      </footer>
    </>
  );
}
