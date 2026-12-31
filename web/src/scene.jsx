// The town as spools of yarn. A debt is a thread that runs from the firm that owes to the
// firm it owes, as thick as the amount. When a loop cancels, its threads thin to nothing.
// In the proof view each spool drops to its level, and every thread left runs downhill.
import { ContactShadows, Environment, Html, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

export const DYES = ["#2340e0", "#0fa37f", "#ff6b5e", "#f2a93b", "#7b4fe0", "#1fa5d8", "#d94f8f", "#5d8a1f", "#4464ff", "#c9512f", "#0c7f8c", "#9a6be8"];
const RAW = "#c3ccd8";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function yarnTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const ink = canvas.getContext("2d");
  ink.fillStyle = "#808080";
  ink.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 8) {
    const shade = ink.createLinearGradient(0, y, 0, y + 8);
    shade.addColorStop(0, "#4a4a4a");
    shade.addColorStop(0.5, "#d8d8d8");
    shade.addColorStop(1, "#4a4a4a");
    ink.fillStyle = shade;
    ink.fillRect(0, y, 64, 8);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1.1);
  return texture;
}

// Slanted stripes, so a thread looks twisted and its movement shows which way it runs.
function twistTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ink = canvas.getContext("2d");
  ink.fillStyle = "#ffffff";
  ink.fillRect(0, 0, 64, 64);
  ink.strokeStyle = "#b4b4b4";
  ink.lineWidth = 9;
  for (let x = -64; x <= 128; x += 32) {
    ink.beginPath();
    ink.moveTo(x, 64);
    ink.lineTo(x + 64, 0);
    ink.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

const FLANGE = [[0, 0], [0.62, 0], [0.66, 0.03], [0.66, 0.11], [0.6, 0.15], [0.3, 0.17], [0, 0.17]].map(([x, y]) => new THREE.Vector2(x, y));
const BODY = [[0, 0.1], [0.5, 0.1], [0.56, 0.24], [0.58, 0.56], [0.56, 0.88], [0.5, 1.02], [0, 1.02]].map(([x, y]) => new THREE.Vector2(x, y));

function Spool({ node, dye, known, label, sub, places, active, wrap, size, aside }) {
  const group = useRef();
  const yarn = useRef();
  const color = useMemo(() => new THREE.Color(), []);
  useFrame((_, delta) => {
    // A firm that has just left the picture is still drawn for one more frame.
    const place = places.current.get(node.id);
    if (!place) {
      return;
    }
    const ease = 1 - Math.exp(-delta * 3.4);
    place.now.lerp(place.goal, ease);
    group.current.position.copy(place.now);
    group.current.scale.setScalar(THREE.MathUtils.lerp(group.current.scale.x, size, ease));
    if (!still()) {
      group.current.rotation.y += delta * (active ? 3.2 : 0.12);
    }
    yarn.current.color.lerp(color.set(known ? dye : RAW), ease);
  });
  return (
    <>
      <group ref={group}>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[FLANGE, 48]} />
          <meshPhysicalMaterial color="#c99b6b" roughness={0.42} clearcoat={0.55} clearcoatRoughness={0.3} />
        </mesh>
        <mesh castShadow position={[0, 1.12, 0]} rotation={[Math.PI, 0, 0]}>
          <latheGeometry args={[FLANGE, 48]} />
          <meshPhysicalMaterial color="#c99b6b" roughness={0.42} clearcoat={0.55} clearcoatRoughness={0.3} />
        </mesh>
        <mesh castShadow>
          <latheGeometry args={[BODY, 64]} />
          <meshPhysicalMaterial ref={yarn} roughness={0.92} sheen={0.25} sheenRoughness={0.6} envMapIntensity={0.55} bumpMap={wrap} bumpScale={3} />
        </mesh>
      </group>
      <Follow id={node.id} places={places} drop={0.3 * size + 0.04} aside={aside ? (0.66 * size + 0.06) * (aside < 0 ? -1 : 1) : 0}>
        <div className={`spool-label ${active ? "is-active" : ""}`}><strong>{label}</strong>{sub ? <span>{sub}</span> : null}</div>
      </Follow>
    </>
  );
}

function Follow({ id, places, drop, aside, children }) {
  const anchor = useRef();
  useFrame(() => {
    const now = places.current.get(id)?.now;
    if (!now) {
      return;
    }
    anchor.current.position.set(now.x + aside, aside ? now.y + 0.14 : now.y - drop, now.z + 0.35);
  });
  return <group ref={anchor}><Html center={!aside} className={aside < 0 ? "is-left" : ""} zIndexRange={[8, 7]} style={{ pointerEvents: "none" }}>{children}</Html></group>;
}

const UP = new THREE.Vector3(0, 1, 0);

function Thread({ thread, places, widest, twist, lit, dim, size: spool, at }) {
  const mesh = useRef();
  const tip = useRef();
  const tag = useRef();
  const size = useRef({ now: 0, drawn: -1, key: "" });
  const map = useMemo(() => {
    const copy = twist.clone();
    copy.needsUpdate = true;
    return copy;
  }, [twist]);
  const [from, to, bend, middle, side] = useMemo(() => Array.from({ length: 5 }, () => new THREE.Vector3()), []);
  useEffect(() => () => mesh.current?.geometry.dispose(), []);
  useFrame((_, delta) => {
    const start = places.current.get(thread.from)?.now;
    const end = places.current.get(thread.to)?.now;
    if (!start || !end) {
      return;
    }
    const goal = thread.amount > 0 ? 0.022 + 0.07 * Math.sqrt(thread.amount / widest) : 0;
    const state = size.current;
    state.now += (goal - state.now) * (1 - Math.exp(-delta * 2.6));
    if (Math.abs(goal - state.now) < 0.0006) {
      state.now = goal;
    }
    const shown = state.now > 0.004;
    mesh.current.visible = shown;
    tip.current.visible = shown;
    tag.current.visible = shown;
    if (!shown) {
      return;
    }
    if (!still()) {
      map.offset.x -= delta * (lit ? 0.7 : 0.28);
    }
    const key = `${start.x.toFixed(3)},${start.y.toFixed(3)},${start.z.toFixed(3)},${end.x.toFixed(3)},${end.y.toFixed(3)},${end.z.toFixed(3)},${spool}`;
    if (key === state.key && Math.abs(state.now - state.drawn) < 0.0004) {
      return;
    }
    state.key = key;
    state.drawn = state.now;
    from.copy(start).setY(start.y + 0.56 * spool);
    to.copy(end).setY(end.y + 0.56 * spool);
    side.copy(to).sub(from);
    const length = side.length();
    side.normalize();
    // Threads leave from the rim of each spool, and bow to their own left, so two debts
    // between the same pair never lie on top of each other.
    from.addScaledVector(side, 0.55 * spool);
    to.addScaledVector(side, -0.62 * spool - 0.14);
    middle.crossVectors(UP, side).normalize();
    bend.copy(from).add(to).multiplyScalar(0.5).addScaledVector(middle, 0.13 * length);
    bend.y += 0.16 * length;
    const curve = new THREE.QuadraticBezierCurve3(from.clone(), bend.clone(), to.clone());
    mesh.current.geometry.dispose();
    mesh.current.geometry = new THREE.TubeGeometry(curve, 40, state.now, 12, false);
    map.repeat.set(length * 0.75, 2);
    curve.getTangent(1, side);
    tip.current.position.copy(to).addScaledVector(side, 0.08);
    tip.current.quaternion.setFromUnitVectors(UP, side);
    tip.current.scale.setScalar(0.62 + state.now * 6);
    curve.getPoint(thread.at ?? at, tag.current.position);
  });
  const opacity = dim ? 0.16 : 1;
  return (
    <>
      <mesh ref={mesh} castShadow={!dim}>
        <bufferGeometry />
        <meshStandardMaterial color={thread.color} map={map} roughness={0.7} transparent={dim} opacity={opacity} emissive={thread.color} emissiveIntensity={lit ? 0.5 : 0.08} />
      </mesh>
      <mesh ref={tip}>
        <coneGeometry args={[0.11, 0.26, 20]} />
        <meshStandardMaterial color={thread.color} roughness={0.6} transparent={dim} opacity={opacity} />
      </mesh>
      <group ref={tag}>
        {thread.tag && thread.amount > 0 && !dim ? <Html center zIndexRange={[6, 5]} style={{ pointerEvents: "none" }}><div className="thread-tag">{thread.tag}</div></Html> : null}
      </group>
    </>
  );
}

// Sealed envelopes: all the same size, from the firm that moved to every other firm.
function Envelopes({ places, listen }) {
  const mesh = useRef();
  const flights = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => listen?.((from) => {
    for (const id of places.current.keys()) {
      if (id !== from) {
        flights.current.push({ from: from, to: id, age: 0 });
      }
    }
    flights.current = flights.current.slice(-140);
  }), [listen, places]);
  useFrame((_, delta) => {
    let shown = 0;
    flights.current = flights.current.filter((flight) => flight.age < 1);
    for (const flight of flights.current) {
      flight.age += delta * 1.7;
      const from = places.current.get(flight.from)?.now;
      const to = places.current.get(flight.to)?.now;
      if (from && to && flight.age < 1) {
        const t = flight.age * flight.age * (3 - 2 * flight.age);
        dummy.position.lerpVectors(from, to, t);
        dummy.position.y += 0.9 + Math.sin(t * Math.PI) * 1.1;
        dummy.lookAt(to.x, dummy.position.y, to.z);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(shown, dummy.matrix);
        shown += 1;
      }
    }
    mesh.current.count = shown;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 160]} frustumCulled={false}>
      <boxGeometry args={[0.26, 0.02, 0.17]} />
      <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.35} />
    </instancedMesh>
  );
}

function Rig({ sway, distance, height, look, shift }) {
  const { camera, size } = useThree();
  const moved = useRef([0, 0]);
  const pointer = useRef([0, 0]);
  useEffect(() => {
    const move = (event) => { pointer.current = [event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5]; };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  useFrame((_, delta) => {
    const ease = 1 - Math.exp(-delta * 2.5);
    // A narrow stage steps back, so all the spools stay in view.
    const far = distance * Math.max(1, 1.35 / (size.width / size.height));
    const [x, y] = still() ? [0, 0] : pointer.current;
    camera.position.x += (x * sway - camera.position.x) * ease;
    camera.position.y += (height * (far / distance) - y * sway * 0.6 - camera.position.y) * ease;
    camera.position.z += (far - camera.position.z) * ease;
    camera.lookAt(0, look, 0);
    // The presentation slides the town aside to make room for words.
    if (shift) {
      const slide = still() ? 1 : 1 - Math.exp(-delta * 3.4);
      moved.current = moved.current.map((value, index) => value + (shift[index] - value) * slide);
      camera.setViewOffset(size.width, size.height, -moved.current[0] * size.width, -moved.current[1] * size.height, size.width, size.height);
    }
  });
  return null;
}

class Guard extends Component {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    return this.state.broken ? <p className="stage-fallback">The 3D view needs WebGL, which this browser has switched off. Every figure is in the tables too.</p> : this.props.children;
  }
}

/**
 * :param nodes: [{id, label, sub, level}] in ring order.
 * :param threads: [{from, to, amount, color, tag, at}]; at, from 0 to 1, moves the tag along the thread.
 * :param levels: True to drop each spool to its level.
 * :param shift: [right, down] as shares of the stage, or nothing to stay in the middle.
 */
export function Town({ nodes, threads, levels = false, known = () => true, active = null, focus = null, listen, radius = 3.1, distance = 9.2, height = 5, look = 0.4, sway = 1.6, shadow = "#2c4468", size = 1, shift, label }) {
  const [wrap, twist] = useMemo(() => [yarnTexture(), twistTexture()], []);
  const places = useRef(new Map());
  const [seen, setSeen] = useState(true);
  const holder = useRef();
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { rootMargin: "120px" });
    watcher.observe(holder.current);
    return () => watcher.disconnect();
  }, []);

  const lowest = Math.min(0, ...nodes.map((node) => node.level || 0));
  const deep = Math.max(1, -lowest);
  const spool = levels && deep > 2 ? size * 0.68 : size;
  const goals = new Map();
  // In the proof view the first firm of a shared level has its name on the left.
  const sides = new Map();
  if (levels) {
    const rows = new Map();
    nodes.forEach((node) => rows.set(node.level || 0, [...(rows.get(node.level || 0) || []), node]));
    for (const [level, row] of rows) {
      row.forEach((node, index) => {
        sides.set(node.id, row.length > 1 && index === 0 ? -1 : 1);
        const spread = Math.min(3.1, 8 / Math.max(1, row.length));
        goals.set(node.id, [(index - (row.length - 1) / 2) * spread + (level % 2 ? 0.95 : -0.95) * (rows.size > 1 ? 1 : 0) - 0.1, 2.3 - ((-level) / deep) * (deep > 2 ? 4.1 : 3.9), 0.5 * (level % 2)]);
      });
    }
  } else {
    nodes.forEach((node, index) => {
      const angle = (index / nodes.length) * Math.PI * 2 + Math.PI / 2;
      goals.set(node.id, [Math.cos(angle) * radius * 1.22, 0, Math.sin(angle) * radius * 0.86]);
    });
  }
  for (const id of [...places.current.keys()]) {
    if (!goals.has(id)) {
      places.current.delete(id);
    }
  }
  for (const [id, goal] of goals) {
    const place = places.current.get(id);
    if (place) {
      place.goal.set(...goal);
    } else {
      places.current.set(id, { now: new THREE.Vector3(...goal), goal: new THREE.Vector3(...goal) });
    }
  }
  const widest = Math.max(1, ...threads.map((thread) => thread.widest || thread.amount));
  const touches = (thread) => focus && (thread.from === focus.from && thread.to === focus.to);

  return (
    <div className="stage-canvas" ref={holder} role="img" aria-label={label}>
      <Guard>
        <Canvas shadows="percentage" dpr={[1, 1.75]} camera={{ fov: 38, position: [0, height, distance] }} frameloop={seen ? "always" : "never"} gl={{ antialias: true, alpha: true }}>
          <ambientLight intensity={0.55} />
          <directionalLight castShadow position={[4.5, 9, 5]} intensity={2.4} shadow-mapSize={[1024, 1024]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-bias={-0.0004} />
          <Environment resolution={128}>
            <Lightformer intensity={2.2} position={[0, 6, 4]} scale={[10, 4, 1]} />
            <Lightformer intensity={1.1} color="#ffffff" position={[-6, 2, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 3, 1]} />
            <Lightformer intensity={0.9} color="#b9c8ff" position={[6, 1, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 3, 1]} />
          </Environment>
          {/* The first Html on a page mounts empty, so this blank one goes first and no name is lost. */}
          <Html style={{ display: "none" }} />
          {nodes.map((node, index) => (
            <Spool key={node.id} node={node} dye={DYES[index % DYES.length]} known={known(node.id)} label={node.label} sub={node.sub} places={places} active={active === node.id} wrap={wrap} size={spool} aside={levels ? sides.get(node.id) : 0} />
          ))}
          {threads.map((thread, index) => (
            <Thread key={`${thread.from}>${thread.to}`} thread={thread} places={places} widest={widest} twist={twist} lit={touches(thread)} dim={Boolean(focus) && !touches(thread)} size={spool} at={[0.48, 0.6, 0.54][index % 3]} />
          ))}
          {listen ? <Envelopes places={places} listen={listen} /> : null}
          {levels ? null : <ContactShadows position={[0, -0.01, 0]} scale={16} blur={2.4} opacity={0.5} far={3} color={shadow} resolution={512} />}
          <Rig sway={sway} distance={distance} height={levels ? 1.2 : height} look={levels ? 0.62 : look} shift={shift} />
        </Canvas>
      </Guard>
    </div>
  );
}
