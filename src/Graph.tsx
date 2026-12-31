import { useEffect, useRef, useState } from "react";
import {
  Globe,
  Database,
  Server,
  KeyRound,
  Crown,
  FileText,
  Plus,
  Minus,
  Scan,
  Maximize,
  Minimize,
  RotateCcw,
  Undo2,
  ShieldCheck,
  Check,
  GitBranch,
  Map,
  Download,
} from "lucide-react";
import { lessons, simulate } from "./lessons";
import type { T } from "./i18n";
const icons = [Globe, Database, Server, KeyRound, Crown, FileText];
const flow = [
  [83, 184],
  [275, 81],
  [275, 287],
  [468, 184],
  [662, 184],
  [522, 340],
];
const radial = [
  [85, 183],
  [273, 67],
  [273, 292],
  [463, 125],
  [658, 69],
  [652, 309],
];
const vertical = [
  [170, 47],
  [84, 169],
  [256, 169],
  [170, 297],
  [84, 425],
  [256, 425],
];
const names = (index: number) => lessons[index][1].split("|");
export function Diagram({
  index = 0,
  blocks = [],
  control = false,
  pick,
  selected = -1,
  alt = false,
  portrait = false,
  query = "",
  route = 0,
  labels = names(index),
}: {
  labels?: string[];
  index?: number;
  blocks?: number[];
  control?: boolean;
  pick?: (i: number) => void;
  selected?: number;
  alt?: boolean;
  portrait?: boolean;
  query?: string;
  route?: number;
}) {
  const { live, links } = simulate(blocks, control, index),
    focus = live[route] || live[0] || [],
    pos = portrait ? vertical : alt ? radial : flow;
  return (
    <svg
      style={{ direction: "ltr" }}
      className="net"
      viewBox={portrait ? "0 0 340 480" : "0 0 745 405"}
      aria-label="Fictional training diagram"
    >
      <defs>
        {["hot", "cold"].map((c) => (
          <marker
            id={c}
            key={c}
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <path
              fill={c === "hot" ? "var(--hot)" : "var(--wire)"}
              d="M0 0L7 3.5L0 7Z"
            />
          </marker>
        ))}
      </defs>
      {links.map(([u, v]) => {
        const [x, y] = pos[u],
          [a, b] = pos[v],
          on = focus.some((n, i) => n === u && focus[i + 1] === v);
        const down = portrait ? y !== b : x === a;
        const d =
          portrait && u === 2 && v === 4
            ? "M256 202 V358 Q256 370 244 370 H96 Q84 370 84 389"
            : portrait && u === 1 && v === 4
              ? "M84 202 V246 Q84 254 75 254 H52 Q42 254 42 264 V368 Q42 380 84 389"
              : !portrait && u === 1 && v === 4
                ? "M" +
                  x +
                  " " +
                  (y - 33) +
                  " Q" +
                  x +
                  " 13 " +
                  (x + 40) +
                  " 13 H" +
                  (a - 32) +
                  " Q" +
                  a +
                  " 13 " +
                  a +
                  " " +
                  (b - 36)
                : !portrait && u === 2 && v === 4
                  ? "M" +
                    (x + 71) +
                    " " +
                    y +
                    " C570 280 " +
                    a +
                    " 258 " +
                    a +
                    " " +
                    (b + 36)
                  : down
                    ? "M" +
                      x +
                      " " +
                      (y + 33) +
                      " C" +
                      x +
                      " " +
                      (y + b) / 2 +
                      " " +
                      a +
                      " " +
                      (y + b) / 2 +
                      " " +
                      a +
                      " " +
                      (b - 36)
                    : "M" +
                      (x + 71) +
                      " " +
                      y +
                      " C" +
                      (x + a) / 2 +
                      " " +
                      y +
                      " " +
                      (x + a) / 2 +
                      " " +
                      b +
                      " " +
                      (a - 74) +
                      " " +
                      b;
        return (
          <path
            key={u + "-" + v}
            d={d}
            className={on ? "pulse" : "wire"}
            markerEnd={"url(#" + (on ? "hot" : "cold") + ")"}
          >
            <title>
              {labels[u]} → {labels[v]}
            </title>
          </path>
        );
      })}
      {pos.map(([x, y], i) => {
        const Icon = icons[i],
          blocked = blocks.includes(i),
          on = focus.includes(i),
          tone = blocked
            ? "var(--mint)"
            : i === 4
              ? "#e9ac51"
              : on
                ? "var(--hot)"
                : "var(--blue)";
        return (
          <g
            role={pick ? "button" : undefined}
            tabIndex={pick ? 0 : undefined}
            key={i}
            aria-label={
              (labels[i] || "Node " + (i + 1)) + (blocked ? " isolated" : "")
            }
            transform={"translate(" + x + "," + y + ")"}
            opacity={
              labels[i].toLowerCase().includes(query.trim().toLowerCase())
                ? 1
                : 0.35
            }
            onClick={() => pick?.(i)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                pick?.(i);
              }
            }}
          >
            <rect
              className="node"
              x="-71"
              y="-33"
              width="142"
              height="66"
              rx="12"
              stroke={selected === i ? "var(--text)" : tone}
              strokeWidth={selected === i ? 2.5 : 1.15}
            />
            <rect
              x="-61"
              y="-19"
              width="34"
              height="38"
              rx="9"
              fill={tone}
              opacity=".12"
            />
            <Icon x="-54" y="-10" width="20" height="20" color={tone} />
            <text
              x="-19"
              y="-3"
              fill="var(--text)"
              fontSize={labels[i].length > 11 ? 10.4 : 11.7}
              fontWeight="650"
            >
              {labels[i]}
            </text>
            <text
              x="-19"
              y="14"
              fill={tone}
              fontSize="9.5"
              fontFamily="monospace"
            >
              {blocked
                ? "ISOLATED"
                : i === 4
                  ? "PROTECTED"
                  : i === 0
                    ? "START"
                    : i === 5
                      ? "CONTEXT"
                      : on
                        ? "ON ROUTE"
                        : "STANDBY"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
export function Lab({
  index,
  choose,
  t,
  done,
  finish,
  initial,
}: {
  initial: number;
  index: number;
  choose: (i: number) => void;
  t: T;
  done: number[];
  finish: () => void;
}) {
  const [title, , goal, action, guidance, why] = lessons[index];
  const [history, set] = useState([{ blocks: [] as number[], control: false }]),
    { blocks, control } = history[history.length - 1];
  const [selected, pick] = useState(initial),
    [zoom, scale] = useState(1),
    [alt, layout] = useState(false),
    [map, toggle] = useState(false),
    [full, expand] = useState(false),
    [query, search] = useState(""),
    [route, focus] = useState(0);
  const [small, size] = useState(window.innerWidth < 650),
    canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new ResizeObserver(([entry]) =>
      size(entry.contentRect.width < 580),
    );
    obs.observe(canvas.current!);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", key);
    return () => {
      obs.disconnect();
      window.removeEventListener("keydown", key);
    };
  }, []);
  const [labels, rename] = useState(() => names(index));
  const res = simulate(blocks, control, index),
    blocked = blocks.includes(selected);
  function saveDiagram() {
    const svg = canvas
      .current!.querySelector("svg.net")!
      .cloneNode(true) as SVGSVGElement;
    const theme = getComputedStyle(document.documentElement);
    for (const token of ["panel", "text", "hot", "wire", "mint", "blue"])
      svg.style.setProperty("--" + token, theme.getPropertyValue("--" + token));
    const style = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "style",
    );
    style.textContent =
      ".node{fill:var(--panel)}.pulse,.wire{fill:none;stroke-width:2;stroke:var(--wire)}.pulse{stroke:var(--hot);stroke-dasharray:6 4}text{font-family:sans-serif}";
    svg.prepend(style);
    svg.style.background = theme.getPropertyValue("--panel");
    const stamp = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "text",
    );
    stamp.setAttribute("x", "12");
    stamp.setAttribute("y", small ? "476" : "396");
    stamp.setAttribute("font-size", "10");
    stamp.setAttribute("fill", "var(--text)");
    stamp.textContent = "APV · Fictional simulation";
    svg.append(stamp);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: "image/svg+xml",
      }),
    );
    a.download = "APV-teaching-example.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function update(b: number[], c: boolean) {
    set([...history.slice(-39), { blocks: b, control: c }]);
    focus(0);
  }
  function fit() {
    scale(1);
    canvas.current?.scrollTo(0, 0);
  }
  const distance = useRef(0);
  return (
    <div className={full ? "expanded" : ""}>
      <div className="row">
        <select
          aria-label="Lesson"
          value={index}
          onChange={(e) => choose(+e.target.value)}
        >
          {lessons.map(([v], i) => (
            <option key={v} value={i}>
              {v}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search nodes"
          placeholder={t("Search")}
          value={query}
          onChange={(e) => {
            search(e.target.value);
            const found = labels.findIndex((l) =>
              l.toLowerCase().includes(e.target.value.toLowerCase()),
            );
            if (found >= 0) pick(found);
          }}
        />
        <button
          onClick={() => {
            focus(0);
            set(history.slice(0, -1));
          }}
          disabled={history.length === 1}
        >
          <Undo2 /> Undo
        </button>
        <button
          onClick={() => {
            rename(names(index));
            set([history[0]]);
            focus(0);
            fit();
            search("");
            layout(false);
            pick(3);
          }}
        >
          <RotateCcw />
          {t("Reset")}
        </button>
        <button
          title={full ? "Exit full screen" : "Full screen"}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      </div>
      <div className="lab">
        <div className="panel dots">
          <div className="bar">
            <b className="tag">Simulation · {index + 1}</b>
            <strong role="status">
              {res.live.length} / {res.all.length} routes open
            </strong>
          </div>
          <div
            className="canvas"
            ref={canvas}
            onTouchStart={(e) => {
              const [a, b] = Array.from(e.touches);
              if (b)
                distance.current =
                  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) /
                  zoom;
            }}
            onTouchMove={(e) => {
              const [a, b] = Array.from(e.touches);
              if (b && distance.current)
                scale(
                  Math.max(
                    0.6,
                    Math.min(
                      3,
                      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) /
                        distance.current,
                    ),
                  ),
                );
            }}
          >
            <div style={{ width: 100 * zoom + "%", margin: "auto" }}>
              <Diagram
                {...{
                  index,
                  blocks,
                  control,
                  pick,
                  selected,
                  query,
                  route,
                  labels,
                }}
                alt={alt}
                portrait={small}
              />
            </div>
          </div>
          <div className="row tools">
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
            <button title="Fit graph" onClick={fit}>
              <Scan />
            </button>
            {!small && (
              <button
                title="Switch layout"
                aria-pressed={alt}
                onClick={() => layout(!alt)}
              >
                <GitBranch />
              </button>
            )}
            <button title="Export teaching diagram" onClick={saveDiagram}>
              <Download />
            </button>
            <button
              title="Mini-map"
              aria-pressed={map}
              onClick={() => toggle(!map)}
            >
              <Map />
            </button>
            {map && (
              <button
                className="mini"
                title="Center diagram"
                onClick={(e) => {
                  const c = canvas.current!,
                    r = e.currentTarget.getBoundingClientRect();
                  c.scrollTo(
                    c.scrollWidth *
                      (e.detail ? (e.clientX - r.left) / r.width : 0.5) -
                      c.clientWidth / 2,
                    c.scrollHeight *
                      (e.detail ? (e.clientY - r.top) / r.height : 0.5) -
                      c.clientHeight / 2,
                  );
                }}
              >
                <svg viewBox={small ? "0 0 340 480" : "0 0 745 405"}>
                  {(small ? vertical : alt ? radial : flow).map(([x, y], i) => (
                    <rect
                      key={i}
                      x={x - 60}
                      y={y - 30}
                      width={120}
                      height={60}
                      fill={
                        blocks.includes(i)
                          ? "var(--mint)"
                          : res.focus.includes(i)
                            ? "var(--hot)"
                            : "var(--blue)"
                      }
                    />
                  ))}
                </svg>
              </button>
            )}
          </div>
          <div className="pad">
            <b>{title}</b>
            <p>{goal}</p>
            {res.live.map((path, i) => (
              <button
                className="path"
                key={i}
                aria-pressed={route === i}
                onClick={() => focus(i)}
              >
                {path.map((n) => labels[n]).join(" → ")}
              </button>
            ))}
            {!res.live.length && (
              <p className="green">All fictional routes interrupted. {why}</p>
            )}
          </div>
        </div>
        <div className="panel pad">
          <span className="tag">Inspector</span>
          <h2>{labels[selected]}</h2>
          <details>
            <summary>Customize example label</summary>
            <input
              aria-label="Fictional label"
              maxLength={12}
              value={labels[selected]}
              onChange={(e) =>
                rename(
                  labels.map((v, i) => (i === selected ? e.target.value : v)),
                )
              }
            />
            <small>
              Use fictional names only. Labels appear in SVG exports and reset
              when you leave this lesson.
            </small>
          </details>
          <p>
            Appears in {res.live.filter((r) => r.includes(selected)).length}{" "}
            open routes in this example.{" "}
            {res.best?.id === selected &&
              "Shared priority in this exercise. Ties favor the common boundary."}
          </p>
          <button
            aria-pressed={blocked}
            onClick={() =>
              update(
                blocked
                  ? blocks.filter((i) => i !== selected)
                  : [...blocks, selected],
                control,
              )
            }
          >
            {blocked ? "Restore" : "Isolate"} {labels[selected]}
          </button>
          <hr />
          <h3>Try a control</h3>
          <p>{guidance}</p>
          <button
            aria-pressed={control}
            onClick={() => update(blocks, !control)}
          >
            <ShieldCheck />
            {action} · {control ? "On" : "Off"}
          </button>
          <p>
            This teaching switch assumes full coverage. It changes no
            infrastructure.
          </p>
          <button
            className="primary"
            disabled={!!res.live.length || done.includes(index)}
            onClick={finish}
          >
            <Check />
            {done.includes(index) ? "Completed" : "Complete lesson"}
          </button>
        </div>
      </div>
    </div>
  );
}
