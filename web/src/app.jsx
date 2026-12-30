import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import Lenis from "lenis";
import { Activity, ArrowDown, ArrowUpRight, Banknote, BookOpenText, Check, CircleSlash2, Download, Eye, EyeOff, FileJson, FileSignature, Globe, Layers3, ListPlus, LoaderCircle, LockKeyhole, Mail, MessageCircle, Moon, Network, Play, RotateCcw, Route, Scale, Server, ShieldCheck, Spool, Sun, TriangleAlert, Trophy, Upload, UserRound, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Receipt } from "@site/core/receipt.js";
import { desk, Desk } from "@site/js/desk.js";
import { FIRMS, ME, nameOf } from "@site/js/town.js";
import { Town } from "./scene.jsx";

const money = Desk.money;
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

const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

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
  useMotionValueEvent(scrollY, "change", (y) => setSmall(y > 80));
  useEffect(() => {
    const watcher = new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && setHere(entry.target.id)), { rootMargin: "-45% 0px -50% 0px" });
    const timer = setTimeout(() => ["top", ...SECTIONS.map(([id]) => id)].forEach((id) => document.getElementById(id) && watcher.observe(document.getElementById(id))), 300);
    return () => { clearTimeout(timer); watcher.disconnect(); };
  }, []);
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
  return <span className="money">{money(shown === Math.round(value / 100) * 100 ? value : shown)}</span>;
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
  useEffect(() => { ref.current?.showModal(); }, []);
  const agree = () => {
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

function RoundPanel({ ask, look, looking }) {
  const { phase, mode, progress, result, error, unknown, inside, receipt } = useDesk();
  if (["running", "settling"].includes(phase)) {
    return (
      <div className="panel-body">
        <h3><LoaderCircle className="spin" size={26} aria-hidden="true" />{phase === "settling" ? "Collecting signatures" : "The round is running"}</h3>
        <p role="status">{progress?.stage || "Starting"}</p>
        <dl className="counts"><div><dt>Steps taken</dt><dd>{progress?.steps || 0}</dd></div><div><dt>Sealed envelopes</dt><dd>{progress?.envelopes || 0}</dd></div><div><dt>Notes your browser could read</dt><dd>0</dd></div></dl>
      </div>
    );
  }
  if (phase === "failed") {
    return (
      <div className="panel-body">
        <h3><TriangleAlert size={26} aria-hidden="true" />{unknown ? "The outcome is not known" : "The round stopped"}</h3>
        <p role="alert">{error}</p>
        {unknown ? null : <Pull className="is-gold" onClick={() => (mode === "town" ? ask("run") : desk.loadList(desk.getState().list.text))}><RotateCcw size={18} aria-hidden="true" />Try again</Pull>}
      </div>
    );
  }
  if (result) {
    const none = result.cleared === 0;
    return (
      <div className="panel-body">
        <p className="big" role="status"><Money value={result.cleared} /></p>
        <h3>{none ? "No loop to cancel here" : phase === "settled" ? "is gone from the town's books" : "of debt cancels, with no cash"}</h3>
        <p>{none ? "These debts already run one way, so only payment can clear them. Letting in a held invoice may close a loop." : `Out of ${money(result.owed)} owed. The proof says no other way of cancelling could do better.`}</p>
        <div className="panel-actions">
          {phase === "ready" && mode === "town" && !none ? <Pull className="is-gold" onClick={() => ask("sign")}><FileSignature size={18} aria-hidden="true" />Review and sign</Pull> : null}
          {phase === "settled" ? <p className="signed"><Check size={20} aria-hidden="true" />Signed by all {receipt.firms} firms. Your net position is unchanged.</p> : null}
          {phase === "settled" ? <Pull className="is-gold" onClick={() => saveReceipt(receipt.file)}><Download size={18} aria-hidden="true" />Download the receipt</Pull> : null}
          {mode === "town" && !inside ? <Pull className="is-ghost" onClick={look} disabled={looking}><Eye size={18} aria-hidden="true" />{looking ? "Asking the firms" : "Look inside all six"}</Pull> : null}
          {phase === "settled" || mode === "list" ? <Pull className="is-ghost" onClick={() => desk.reset()}><RotateCcw size={18} aria-hidden="true" />Back to the start</Pull> : null}
        </div>
        {inside ? <Loops /> : mode === "town" ? <p className="fine">Looking inside works only because these firms are invented. Real firms would never show you their books.</p> : null}
      </div>
    );
  }
  return (
    <div className="panel-body">
      <h3>You run Asha Garments</h3>
      <p>You owe two firms and three owe you. That is all you can see: the grey spools are firms whose books are closed to you. Ask their websites to look for loops.</p>
      <Pull className="is-gold" onClick={() => ask("run")}><Play size={18} aria-hidden="true" />Run a clearing round</Pull>
      <p className="fine">Six invented firms, each on its own website with its own keys and books.</p>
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
    setChecked(await Receipt.check(value));
  };
  return (
    <div className="panel-body">
      <h3>Firm sites</h3>
      <ul className="sites">
        {FIRMS.map((firm) => {
          const site = sites[firm.id];
          return <li key={firm.id} className={site ? (site.online ? "is-up" : "is-down") : ""}><Server size={18} aria-hidden="true" /><div><b>{firm.name}</b><span>{site?.online ? `Key ${site.key}` : new URL(firm.origin).host}</span></div><em>{site ? (site.online ? `${site.ms} ms` : "No answer") : "Not contacted"}</em></li>;
        })}
      </ul>
      <h3>Activity</h3>
      {log.length ? <ol className="feed">{[...log].reverse().map((entry) => <li key={entry.id} className={`is-${entry.kind}`}><time>{clock(entry.at)}</time><span>{entry.text}</span></li>)}</ol> : <p>Nothing yet. No firm is contacted until you agree to a round.</p>}
      <h3>Check a receipt</h3>
      <p>Anyone holding a receipt can check all its signatures here. The file stays in this tab.</p>
      <label className="button is-ghost"><Upload size={18} aria-hidden="true" />Choose a receipt<input type="file" accept="application/json,.json" onChange={read} /></label>
      {checked ? <p role="status" className={checked.ok ? "signed" : "problem"}>{checked.ok ? `Genuine. ${checked.firms} firms cleared ${money(checked.cleared)} of ${money(checked.owed)}.` : checked.reason}</p> : null}
    </div>
  );
}

function Loops() {
  const { inside } = useDesk();
  if (!inside.loops.length) {
    return null;
  }
  return (
    <div className="loops">
      <h4>The loops that cancelled</h4>
      <ul>{inside.loops.map((loop, index) => <li key={index}><b>{money(loop.amount)}</b><span>{[...loop.names, loop.names[0]].map((id) => nameOf(id).split(" ")[0]).join(" owes ")}</span></li>)}</ul>
    </div>
  );
}

function BookPanel({ setFocus }) {
  const { book, phase, mode } = useDesk();
  const locked = ["running", "settling", "settled"].includes(phase) || mode === "list";
  return (
    <div className="panel-body">
      <h3>Invoices in your book</h3>
      <p>Switch one off to keep it out, for example while you dispute it. Your book stays in this tab.</p>
      <ul className="book">
        {book.map((line) => {
          const owe = line.from === ME.id;
          const other = nameOf(owe ? line.to : line.from);
          return (
            <li key={line.ref} className={`${line.hold ? "is-held" : ""} ${line.amount === 0 ? "is-gone" : ""}`} onPointerEnter={() => setFocus({ from: line.from, to: line.to })} onPointerLeave={() => setFocus(null)}>
              <div><b>{owe ? `You owe ${other}` : `${other} owes you`}</b><span>{line.what}, invoice {line.ref}</span></div>
              <strong className={owe ? "owe" : "owed"}>{line.amount === 0 ? "Cleared" : money(line.amount)}</strong>
              <button type="button" role="switch" aria-checked={!line.hold} aria-label={`Let ${line.ref} into clearing`} disabled={locked} onClick={() => desk.setHold(line.ref, !line.hold)}><i /></button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ProofPanel() {
  const { result, inside, mine, mode } = useDesk();
  if (!result) {
    return <div className="panel-body"><h3>The proof appears after a round</h3><p>Every round ends with two totals: what cancelled, and the most that could have. They come from different sums, and they must be equal.</p></div>;
  }
  const levels = inside ? [...Map.groupBy(inside.firms, (firm) => firm.level)].sort((a, b) => b[0] - a[0]) : [];
  return (
    <div className="panel-body">
      <h3><ShieldCheck size={26} aria-hidden="true" />Nothing better is possible</h3>
      <div className="scales">
        <div><span>Cancelled</span><b>{money(result.cleared)}</b></div>
        <i aria-label="equals">=</i>
        <div><span>Most possible</span><b>{money(result.bound)}</b></div>
      </div>
      <p>The second total is a ceiling worked out from the firms' levels alone. Reaching the ceiling means the answer is the best one.</p>
      {levels.length ? (
        <ol className="levels">{levels.map(([level, firms]) => <li key={level}>{firms.map((firm) => <span key={firm.id}>{nameOf(firm.id)}</span>)}</li>)}</ol>
      ) : <p className="fine">{mode === "town" ? "Look inside all six firms on the Round tab to see every level." : ""}</p>}
      {mine ? <p>Your own check: {mine.partners.every((partner) => partner.oweAfter === 0 || partner.step <= -1) ? "every invoice you still owe runs down at least one level." : "failed."}</p> : null}
      {inside ? <Kept /> : null}
    </div>
  );
}

function Kept() {
  const { keptOut } = desk.describeInside();
  return keptOut.length ? <div className="loops"><h4>Kept out of the round</h4><ul>{keptOut.map((line) => <li key={line}><CircleSlash2 size={18} aria-hidden="true" /><span>{line}</span></li>)}</ul></div> : null;
}

const SAMPLE = "Ravi owes Meena 900\nMeena owes Joseph 700\nJoseph owes Ravi 650\nJoseph owes Farah 300\nFarah owes Meena 420\nRavi owes Farah 150";

function ListPanel({ onRun }) {
  const { list, phase } = useDesk();
  const [text, setText] = useState(list?.text || SAMPLE);
  useEffect(() => { if (list?.text) { setText(list.text); } }, [list?.text]);
  const run = async () => { if ((await desk.loadList(text)).ok) { onRun(); } };
  return (
    <div className="panel-body">
      <h3>Who owes whom?</h3>
      <p>Flatmates, a market, a co-op, a trip. Write one debt on each line. It is worked out in this tab and sent nowhere.</p>
      <textarea aria-label="Debts, one on each line" value={text} spellCheck={false} onChange={(event) => setText(event.target.value)} rows={8} />
      {list?.problems?.length ? <p role="alert" className="problem">{list.problems.join(" ")}</p> : null}
      <Pull className="is-gold" onClick={run} disabled={phase === "running"}><Scale size={18} aria-hidden="true" />Find what cancels</Pull>
    </div>
  );
}

const VIEWS = [["mine", "What you see"], ["before", "All debts before"], ["after", "All debts after"], ["levels", "The proof"]];

function LivePill() {
  const { sites, phase } = useDesk();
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
  const listen = useCallback((hear) => desk.watch((event) => {
    if (event.type === "step") {
      setActive(event.firm);
      hear(event.firm);
    } else if (event.type === "closed") {
      setActive(null);
    }
  }), []);
  const look = async () => { setLooking(true); await desk.lookInside(); setLooking(false); };

  const sum = (test) => (mine && phase !== "settled"
    ? mine.partners.reduce((total, partner) => total + (test === "owe" ? partner.oweAfter : partner.owedAfter), 0) + book.filter((line) => line.hold && (line.from === ME.id) === (test === "owe")).reduce((total, line) => total + line.amount, 0)
    : book.filter((line) => (line.from === ME.id) === (test === "owe")).reduce((total, line) => total + line.amount, 0));
  const tiles = mode === "town"
    ? [["You owe", sum("owe"), ArrowUpRight, "owe"], ["Owed to you", sum("owed"), ArrowDown, "owed"], ["Town debt cancelled", result?.cleared || 0, Scale, ""], ["Cash moved", 0, Banknote, ""]]
    : [["Owed in your list", result?.owed || 0, ListPlus, ""], ["Cancels", result?.cleared || 0, Scale, "owed"], ["Still to pay", (result?.owed || 0) - (result?.cleared || 0), ArrowUpRight, "owe"], ["Cash moved", 0, Banknote, ""]];

  return (
    <section className="desk" id="desk" aria-labelledby="desk-title">
      <div className="desk-head">
        <div className="desk-title"><h2 id="desk-title">The clearing desk</h2><LivePill /></div>
        <dl className="tiles">{tiles.map(([name, value, Icon, tone]) => <div key={name} className={tone}><dt><Icon size={18} aria-hidden="true" />{name}</dt><dd><Money value={value} /></dd></div>)}</dl>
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
          <div className="tabs" role="tablist" aria-label="Clearing desk">
            {TABS.map(([id, name, Icon]) => (
              <button type="button" role="tab" key={id} id={`tab-${id}`} aria-selected={tab === id} aria-controls="desk-tabpanel" onClick={() => setTab(id)}>
                {tab === id ? <motion.i layoutId="tab" transition={{ type: "spring", stiffness: 420, damping: 36 }} /> : null}
                <Icon size={18} aria-hidden="true" /><span>{name}</span>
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
    return () => lenis.destroy();
  }, []);
  return <><Loader /><Nav /><main><Hero /><Story /><DeskSection /></main></>;
}

// After the assistant.

const LEARNS = [
  ["Your trading partner", "The invoices it already shares with you, and how much of them clears", "Anything about your other partners"],
  ["Every other firm in the round", "Who is taking part, and the three town totals", "That you trade with anyone, or for how much"],
  ["Your browser, which carries the envelopes", "Who is taking part, how many steps it took and whose turn it was", "What any envelope says, or which ones are decoys"],
  ["This website's server", "Nothing: rounds never pass through it", "Your book, the firms you asked and the result"],
];

const LIMITS = [
  ["It clears loops, not chains.", "A debt that runs one way still needs paying."],
  ["The best answer is for the invoices offered.", "A firm can always keep one out, and the round works with the rest."],
  ["A partner can learn a little.", "The numbers two partners exchange hint at how much slack the other has. Several firms working together could piece together more."],
  ["Signing here is a demo.", "Real set-off needs an agreement between the firms, and the tax treatment depends on where they are."],
];

const PEOPLE = [
  ["Jayanth Dolai", "Maker, on LinkedIn", "https://www.linkedin.com/in/jayanth-dolai-7b115213a/", UserRound],
  ["Open Agentic Web Challenge", "The hackathon, on Devpost", "https://cognizant-agenticweb.devpost.com/", Trophy],
];

export function End() {
  return (
    <>
      <section className="privacy" id="privacy" aria-labelledby="privacy-title">
        <h2 id="privacy-title">Who learns what</h2>
        <div className="learns">
          <table>
            <thead><tr><th>Who</th><th><Eye size={18} aria-hidden="true" />Learns</th><th><EyeOff size={18} aria-hidden="true" />Does not learn</th></tr></thead>
            <tbody>{LEARNS.map(([who, yes, no]) => <tr key={who}><th scope="row">{who}</th><td>{yes}</td><td>{no}</td></tr>)}</tbody>
          </table>
        </div>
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
