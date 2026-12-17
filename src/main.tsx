import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Network,
  Upload,
  Search,
  Globe,
  Database,
  Server,
  Box,
  KeyRound,
  Users,
  ShieldCheck,
  Scan,
  Minus,
  Plus,
  Map,
  Crown,
  X,
  Copy,
  RotateCcw,
  Waypoints,
  GitBranch,
  Lock,
  Container,
  Cloud,
} from "lucide-react";
import {
  scenarios,
  demo,
  simulate,
  links,
  type Inventory,
  type Asset,
} from "./model";
import "./style.css";
const icons: Record<string, typeof Box> = {
  Internet: Globe,
  Database,
  Server,
  Storage: Database,
  S3: Box,
  IAM: KeyRound,
  AD: Users,
  Identity: ShieldCheck,
  Kubernetes: Container,
  Cloud,
};
const flow = [
  [125, 237],
  [416, 107],
  [416, 367],
  [700, 237],
  [985, 237],
  [700, 485],
];
const radial = [
  [127, 279],
  [374, 92],
  [374, 463],
  [640, 279],
  [948, 145],
  [948, 417],
];
function Card({
  a,
  active,
  fixed,
  crown,
  best,
  open,
}: {
  a: Asset;
  active: boolean;
  fixed?: boolean;
  crown?: boolean;
  best?: number;
  open: () => void;
}) {
  const Icon = icons[a.kind] || Box;
  return (
    <button
      className={"card " + (fixed ? "fixed" : active ? "hot" : "")}
      onClick={open}
    >
      {best ? (
        <small className="flag">
          <Waypoints size={13} /> #1 CHOKE POINT
        </small>
      ) : null}
      <span className="row">
        <i>
          <Icon size={20} />
        </i>
        <strong>{a.name}</strong>
        {crown && <Crown color="#ffc979" />}
      </span>
      <span className="meta">
        {a.kind} · {a.detail}
      </span>
      <span className="row">
        <em className={a.level.toLowerCase()}>
          {fixed ? "Isolated" : a.level}
        </em>
        <small>{a.ids?.length || 0} CVEs</small>
      </span>
    </button>
  );
}
function App() {
  const [scenario, setScenario] = useState(0),
    [data, setData] = useState<Inventory | null>(null),
    [selected, select] = useState<number | null>(null),
    [isolated, setIso] = useState<number[]>([]),
    [control, toggle] = useState(false),
    [ring, layout] = useState(false),
    [zoom, scale] = useState(1),
    [map, show] = useState(true),
    [query, search] = useState(""),
    [msg, note] = useState(""),
    [limit, more] = useState(80),
    [copied, copy] = useState("");
  const input = useRef<HTMLInputElement>(null),
    worker = useRef<Worker | null>(null),
    canvas = useRef<HTMLDivElement>(null);
  const s = scenarios[scenario],
    assets = data?.items ?? demo(scenario),
    res = simulate(isolated, control),
    pos = ring ? radial : flow;
  const edge = selected !== null && selected < 0 ? links[-selected - 1] : null;
  const id = edge ? edge[1] : (selected ?? -1),
    a = assets[id];
  const match = (v: Asset) =>
    [v.kind, v.name, v.detail, v.level, ...(v.ids || [])]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  const filtered = assets.map((_, i) => i).filter((i) => match(assets[i]));
  function reset() {
    setIso([]);
    toggle(false);
    select(null);
    scale(1);
    search("");
    more(80);
    note("");
    layout(false);
  }
  function change(i: number) {
    worker.current?.terminate();
    reset();
    setScenario(i);
    setData(null);
  }
  function load(file?: File) {
    if (!file) return;
    worker.current?.terminate();
    note("Reading locally…");
    const w = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    function fail() {
      w.terminate();
      note(
        "Unable to read file. Check format and limits (8 MiB, 20,000 records).",
      );
    }
    w.onerror = fail;
    w.onmessage = (e) => {
      w.terminate();
      if (!e.data) return fail();
      reset();
      setData(e.data);
    };
    w.postMessage(file);
  }
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") select(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => copy(""), [selected]);
  const fix =
    a?.fix ||
    "Confirm ownership, review the source record and validate any change in a test environment. Reimport updated evidence.";
  return (
    <main
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        load(e.dataTransfer.files[0]);
      }}
    >
      <header>
        <b className="brand">
          <Network /> Attack Path <span>Visualizer</span>
        </b>
        <select
          aria-label="Scenario"
          value={data ? -1 : scenario}
          onChange={(e) => change(+e.target.value)}
        >
          {data && (
            <option value="-1" disabled>
              {data.format} inventory
            </option>
          )}
          {scenarios.map((v, i) => (
            <option key={i} value={i}>
              {v.title}
            </option>
          ))}
        </select>
        <div className="spacer" />
        <small className="private">
          <Lock /> Local processing
        </small>
        <input
          hidden
          ref={input}
          type="file"
          accept=".xml,.json,.tfstate"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button className="primary" onClick={() => input.current?.click()}>
          <Upload />
          Drop scan file
        </button>
      </header>
      {msg && (
        <button role="status" onClick={() => note("")}>
          {msg}
          <X />
        </button>
      )}
      <div className="workspace">
        <section>
          <div className="toolbar">
            <label>
              <Search />
              <input
                type="search"
                value={query}
                placeholder="Search CVE, IP, role…"
                onChange={(e) => {
                  search(e.target.value);
                  more(80);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered.length) select(filtered[0]);
                }}
              />
            </label>
            {query && <small>{filtered.length} matches</small>}
            <div className="spacer" />
            {data ? (
              <button onClick={() => change(scenario)}>Clear inventory</button>
            ) : (
              <>
                <button title="Switch layout" onClick={() => layout(!ring)}>
                  {ring ? <Waypoints /> : <GitBranch />}
                  {ring ? "Radial" : "Flow"}
                </button>
                <button title="Reset simulation" onClick={reset}>
                  <RotateCcw />
                </button>
              </>
            )}
          </div>
          {data ? (
            <div className="inventory">
              <h2>{data.format} inventory</h2>
              <p>
                {filtered.length} records · Source data only · Relationships and
                reachability unassessed
              </p>
              {filtered.slice(0, limit).map((i) => (
                <button className="record" key={i} onClick={() => select(i)}>
                  <Box />
                  <strong>{assets[i].name}</strong>
                  <span>{assets[i].detail}</span>
                  <em>{assets[i].level}</em>
                </button>
              ))}
              {limit < filtered.length && (
                <button onClick={() => more(limit + 80)}>Load more</button>
              )}
            </div>
          ) : (
            <>
              <div className="summary">
                <small>SIMULATION / 0{scenario + 1}</small>
                <h1>
                  {res.live.length
                    ? "Crown jewel reachable"
                    : "No modeled route remains"}
                </h1>
                <p>
                  <Activity /> {res.live.length} of 2 routes open &nbsp; ·
                  &nbsp; {isolated.length} isolated
                </p>
              </div>
              <div className="canvas" ref={canvas}>
                <svg
                  className="diagram"
                  style={{ width: zoom * 100 + "%", height: zoom * 100 + "%" }}
                  viewBox="0 0 1110 560"
                >
                  <defs>
                    {["#ff4969", "#536581"].map((c, i) => (
                      <marker
                        key={i}
                        id={"tip" + i}
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto"
                      >
                        <path fill={c} d="M0 0 L10 5 L0 10Z" />
                      </marker>
                    ))}
                  </defs>
                  {links.map(([u, v], i) => {
                    const [x, y] = pos[u],
                      [xx, yy] = pos[v],
                      on = res.focus.some(
                        (n, j) => n === u && res.focus[j + 1] === v,
                      );
                    const d =
                      "M" +
                      (x + 101) +
                      " " +
                      y +
                      " C" +
                      (x + xx) / 2 +
                      " " +
                      y +
                      " " +
                      (x + xx) / 2 +
                      " " +
                      yy +
                      " " +
                      (xx - 105) +
                      " " +
                      yy;
                    return (
                      <g
                        key={i}
                        role="button"
                        tabIndex={0}
                        aria-label={assets[u].name + " to " + assets[v].name}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") select(-1 - i);
                        }}
                        onClick={() => select(-1 - i)}
                      >
                        <path
                          d={d}
                          stroke="transparent"
                          strokeWidth="20"
                          fill="none"
                        />
                        <path
                          d={d}
                          className={on ? "live" : "wire"}
                          markerEnd={"url(#tip" + (on ? 0 : 1) + ")"}
                        />
                      </g>
                    );
                  })}
                  {assets.map((v, i) => (
                    <foreignObject
                      key={i}
                      x={pos[i][0] - 101}
                      y={pos[i][1] - 56}
                      width="202"
                      height="112"
                      style={{
                        overflow: "visible",
                        opacity: query
                          ? match(v)
                            ? 1
                            : 0.24
                          : res.focus.includes(i) ||
                              isolated.includes(i) ||
                              i === 4
                            ? 1
                            : 0.66,
                      }}
                    >
                      <Card
                        a={v}
                        active={res.focus.includes(i)}
                        open={() => select(i)}
                        crown={i === 4}
                        best={res.best?.id === i ? res.best.count : 0}
                        fixed={isolated.includes(i)}
                      />
                    </foreignObject>
                  ))}
                </svg>
              </div>
              <div className="dock">
                <button
                  title="Zoom out"
                  onClick={() => scale(Math.max(0.6, zoom - 0.2))}
                >
                  <Minus />
                </button>
                {Math.round(zoom * 100)}%
                <button
                  title="Zoom in"
                  onClick={() => scale(Math.min(3, zoom + 0.2))}
                >
                  <Plus />
                </button>
                <button
                  title="Fit graph"
                  onClick={() => {
                    scale(1);
                    canvas.current?.scrollTo(0, 0);
                  }}
                >
                  <Scan />
                </button>
                <button
                  title="Mini-map"
                  aria-pressed={map}
                  onClick={() => show(!map)}
                >
                  <Map />
                </button>
              </div>
              {map && (
                <svg
                  className="mini"
                  viewBox="0 0 1110 560"
                  onClick={(e) => {
                    const c = canvas.current!,
                      r = e.currentTarget.getBoundingClientRect();
                    c.scrollTo(
                      ((e.clientX - r.left) / r.width) * c.scrollWidth -
                        c.clientWidth / 2,
                      ((e.clientY - r.top) / r.height) * c.scrollHeight -
                        c.clientHeight / 2,
                    );
                  }}
                >
                  {links.map(([u, v], i) => (
                    <line
                      key={i}
                      x1={pos[u][0]}
                      y1={pos[u][1]}
                      x2={pos[v][0]}
                      y2={pos[v][1]}
                      stroke="#536581"
                      strokeWidth="10"
                    />
                  ))}
                  {pos.map(([x, y], i) => (
                    <rect
                      key={i}
                      x={x - 70}
                      y={y - 34}
                      width="140"
                      height="68"
                      rx="14"
                      fill={
                        isolated.includes(i)
                          ? "#42deaa"
                          : res.focus.includes(i)
                            ? "#ff4969"
                            : "#586782"
                      }
                    />
                  ))}
                </svg>
              )}
              <footer>
                <span className="legend">● &nbsp; Highlighted route</span>
                <div className="spacer" />
                <button aria-pressed={control} onClick={() => toggle(!control)}>
                  <ShieldCheck />
                  {s.control} · {control ? "On" : "Off"}
                </button>
              </footer>
            </>
          )}
        </section>
        {a && (
          <aside>
            <div className="row">
              <small>TACTICAL INSPECTOR</small>
              <div className="spacer" />
              <button aria-label="Close" onClick={() => select(null)}>
                <X />
              </button>
            </div>
            <h2>
              {edge ? assets[edge[0]].name + " → " : ""}
              {a.name}
            </h2>
            <p>
              {a.kind} · {a.detail}
            </p>
            {!data && (
              <>
                <button
                  className="switch"
                  role="switch"
                  aria-checked={isolated.includes(id)}
                  onClick={() =>
                    setIso(
                      isolated.includes(id)
                        ? isolated.filter((i) => i !== id)
                        : [...isolated, id],
                    )
                  }
                >
                  Isolate {a.name}
                  <i />
                </button>
                <h3>Simulation evidence</h3>
                <p>
                  {edge
                    ? "This fictional dependency represents an assumed trust relationship. Review access boundaries at the destination."
                    : "This asset appears in " +
                      res.live.filter((r) => r.includes(id)).length +
                      " open demo routes."}{" "}
                  {res.best?.id === id
                    ? "Isolation interrupts " +
                      res.best.count +
                      " routes. Ties favor the shared boundary."
                    : ""}
                </p>
                <p>
                  Training context ·{" "}
                  {scenario === 1
                    ? "T1558.003 · Kerberoasting"
                    : scenario === 2
                      ? "T1190 · Exploit Public-Facing Application"
                      : "T1078.004 · Cloud Accounts"}
                </p>
              </>
            )}
            {!!a.ids?.length && (
              <>
                <h3>Source details</h3>
                <pre>{a.ids.join("\n")}</pre>
              </>
            )}
            <h3>{data ? "Review guidance" : "Example remediation"}</h3>
            <pre>{fix}</pre>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(fix);
                  copy("Copied");
                } catch {
                  copy("Select text above");
                }
              }}
            >
              <Copy />
              {copied || "Copy guidance"}
            </button>
            <p>
              {data
                ? "Only selected source fields are displayed."
                : "Simulation only. No changes are applied to infrastructure."}
            </p>
          </aside>
        )}
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
