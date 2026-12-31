import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Waypoints,
  GraduationCap,
  Boxes,
  ListChecks,
  ClipboardCheck,
  FileBarChart2,
  Folder,
  BookOpen,
  ShieldCheck,
  Settings,
  LockKeyhole,
  ArrowRight,
  Upload,
  Menu,
  X,
  Play,
  Sun,
  Moon,
  CheckCircle2,
  Network,
  ChevronRight,
  Save,
  Trash2,
  Languages,
  Monitor,
} from "lucide-react";
import { Lab, Diagram } from "./Graph";
import { lessons } from "./lessons";
import { Coverage, Summary, Comparison, Records, Reports } from "./Review";
import { Importer, Guide } from "./Info";
import { db, type Saved } from "./storage";
import { translator, languages, codes } from "./i18n";
import type { Project, Review } from "./model";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/500.css";
import "./style.css";
const pages = [
  "Overview",
  "Visualizer",
  "Learning lab",
  "Inventory",
  "Findings",
  "Remediation",
  "Reports",
  "Projects",
  "Documentation",
  "Trust center",
  "Settings",
];
const icons = [
  LayoutDashboard,
  Waypoints,
  GraduationCap,
  Boxes,
  ListChecks,
  ClipboardCheck,
  FileBarChart2,
  Folder,
  BookOpen,
  ShieldCheck,
  Settings,
];
function route() {
  return (
    pages.find(
      (v) => v.toLowerCase().replace(" ", "-") === location.hash.slice(1),
    ) || "Home"
  );
}
function go(page: string) {
  location.hash = page.toLowerCase().replace(" ", "-");
}
function App() {
  const [page, view] = useState(route),
    [menu, open] = useState(false),
    [theme, mode] = useState("dark"),
    [lang, language] = useState(0),
    [index, lesson] = useState(0),
    [done, finish] = useState<number[]>([]),
    [file, importing] = useState<File | null | false>(false);
  const [p, set] = useState<Project | null>(null),
    [base, compare] = useState<Project | null>(null),
    [saved, list] = useState<Saved[]>([]),
    [msg, alert] = useState(""),
    [dirty, change] = useState(false),
    [offline, cache] = useState(false);
  const t = translator(lang),
    home = page === "Home";
  useEffect(() => {
    function update() {
      view(route());
      open(false);
      alert("");
      window.scrollTo(0, 0);
      requestAnimationFrame(() =>
        document.getElementById("main")?.focus({ preventScroll: true }),
      );
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") open(false);
      if (
        e.key === "/" &&
        !document.querySelector("dialog") &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement).tagName,
        )
      ) {
        e.preventDefault();
        document.getElementById("search")?.focus();
      }
    }
    window.addEventListener("hashchange", update);
    window.addEventListener("keydown", key);
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then(() => cache(true))
        .catch(() => cache(false));
    refresh();
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = codes[lang];
    document.documentElement.dir = [1, 2].includes(lang) ? "rtl" : "ltr";
    document.documentElement.dataset.theme = theme;
    document.title = (home ? "" : t(page) + " · ") + "Attack Path Visualizer";
  }, [page, theme, lang]);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function refresh() {
    try {
      list(await db("list"));
    } catch {
      alert("Snapshots unavailable. You can still review in memory.");
    }
  }
  function replace(next: Project | null) {
    if (dirty && !confirm("Discard unsaved review edits?")) return false;
    set(next);
    change(false);
    compare(null);
    alert("");
    return true;
  }
  async function save() {
    if (!p) return;
    const name = prompt(
      "Snapshot name · Records and notes will persist unencrypted in this browser.",
      p.name,
    );
    if (!name?.trim()) return;
    try {
      await db("save", 0, { ...p, name: name.trim().slice(0, 120) });
      change(false);
      alert("Snapshot saved on this device.");
      refresh();
    } catch {
      alert("Could not save. Check browser storage space and permissions.");
    }
  }
  async function load(id: number, diff = false) {
    try {
      const data = await db("get", id);
      if (!data) throw Error();
      if (diff) compare(data);
      else if (replace(data)) go("Overview");
    } catch {
      alert("Snapshot unavailable.");
      refresh();
    }
  }
  async function remove(id?: number) {
    if (
      !confirm(
        id
          ? "Delete this snapshot?"
          : "Delete all saved snapshots from this browser?",
      )
    )
      return;
    try {
      await db(id ? "remove" : "clear", id);
      compare(null);
      refresh();
    } catch {
      alert("Could not remove snapshot.");
    }
  }
  function edit(i: number, r: Review) {
    if (p) {
      set({ ...p, reviews: { ...p.reviews, [i]: r } });
      change(true);
    }
  }
  const [initial, select] = useState(3);
  function start(i = 0, node = 3) {
    select(node);
    lesson(i);
    go("Visualizer");
  }
  const [narrow, resize] = useState(innerWidth < 700);
  useEffect(() => {
    const update = () => resize(innerWidth < 700);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const logo = (
    <button
      className="logo"
      aria-label="Attack Path Visualizer home"
      onClick={() => go("Home")}
    >
      <img src="/mark.svg" alt="" />
      APV <small>2.0</small>
    </button>
  );
  const local = (
    <span className="local">
      <LockKeyhole />
      {t("Local processing")}
    </span>
  );
  const locale = (
    <label className="locale">
      <Languages />
      <select
        aria-label={t("Language")}
        value={lang}
        onChange={(e) => language(+e.target.value)}
      >
        {languages.map((l, i) => (
          <option key={l} value={i}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
  const appearance = (
    <button
      title={t("Appearance")}
      onClick={() => mode(theme === "dark" ? "light" : "dark")}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </button>
  );
  const upload = (
    <button className="primary" onClick={() => importing(null)}>
      <Upload />
      {t("Import file")}
    </button>
  );
  const action = (
    <button className="primary" onClick={() => go("Overview")}>
      {t("Open workspace")}
      <ArrowRight />
    </button>
  );
  const features = [
    [
      "Learning lab",
      "Practice control decisions across seven fictional environments.",
      GraduationCap,
    ],
    [
      "Inventory",
      "Review six export formats in your browser, with clear coverage notes.",
      Boxes,
    ],
    [
      "Reports",
      "Share a redacted review or compare saved snapshots over time.",
      FileBarChart2,
    ],
  ] as const;
  const cards = (
    <div className="grid cards">
      {features.map(([v, desc, Icon]) => (
        <button key={v} className="panel feature" onClick={() => go(v)}>
          <i>
            <Icon />
          </i>
          <h3>
            {t(v)} <ArrowRight />
          </h3>
          <span>{desc}</span>
        </button>
      ))}
    </div>
  );
  const nav = (
    <nav>
      {pages.map((v, i) => {
        const Icon = icons[i];
        return (
          <button
            key={v}
            aria-current={page === v ? "page" : undefined}
            onClick={() => {
              go(v);
              open(false);
            }}
          >
            <Icon />
            {t(v)}
          </button>
        );
      })}
    </nav>
  );
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (file === false && e.dataTransfer.files.length === 1)
          importing(e.dataTransfer.files[0]);
        else if (e.dataTransfer.files.length > 1)
          window.alert("Choose one file at a time.");
      }}
    >
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to content
      </a>
      {home ? (
        <div className="home">
          <header>
            <div className="wrap bar">
              {logo}
              <div className="row links">
                {["Learning lab", "Documentation", "Trust center"].map((v) => (
                  <button key={v} onClick={() => go(v)}>
                    {t(v)}
                  </button>
                ))}
              </div>
              <div className="row">
                {locale}
                {appearance}
                {action}
              </div>
            </div>
          </header>
          <main className="wrap" id="main" tabIndex={-1}>
            <div className="hero">
              <div>
                <div className="tag">
                  <span className="led" /> {t("Local processing")}
                </div>
                <h1>
                  Attack Path
                  <br />
                  <span>Visualizer</span>
                </h1>
                <p>
                  {t(
                    "Learn how defensive controls change a simulated path. Review your own inventory privately in the browser.",
                  )}
                </p>
                <div className="row">
                  {action}
                  <button onClick={() => start()}>
                    <Play />
                    {t("Explore demo")}
                  </button>
                </div>
              </div>
              <div className="preview panel dots" dir="ltr">
                <div className="bar">
                  <b>
                    <Network /> Cloud storage
                  </b>
                  <span className="tag">Simulation</span>
                </div>
                <Diagram portrait={narrow} pick={(i) => start(0, i)} />
                <div className="bar">
                  <small>
                    <span className="dash" /> Highlighted route
                  </small>
                  <button onClick={() => start()}>
                    Open diagram <ChevronRight />
                  </button>
                </div>
              </div>
            </div>
            {cards}
            <footer className="bar">
              {local}
              <div className="row">
                {["Documentation", "Trust center", "Settings"].map((v) => (
                  <button key={v} onClick={() => go(v)}>
                    {t(v)}
                  </button>
                ))}
              </div>
            </footer>
          </main>
        </div>
      ) : (
        <div className="shell">
          <aside className={"sidebar " + (menu ? "show" : "")}>
            {logo}
            {nav}
            {local}
          </aside>
          {menu && (
            <button
              aria-label="Close navigation"
              className="shade"
              onClick={() => open(false)}
            />
          )}
          <div className="body">
            <header className="bar">
              <button
                className="hamburger"
                aria-label="Menu"
                onClick={() => open(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </button>
              {local}
              <div className="row">
                {locale}
                {appearance}
                {upload}
              </div>
            </header>
            <main id="main" tabIndex={-1}>
              <div className="bar">
                <div>
                  <small className="tag">{t("Workspace")} / APV</small>
                  <h1>{t(page)}</h1>
                </div>
                {p && (
                  <div className="row">
                    <button onClick={save}>
                      <Save />
                      {t("Save snapshot")}
                      {dirty ? " *" : ""}
                    </button>
                    <button onClick={() => replace(null)}>
                      {t("Clear session")}
                    </button>
                  </div>
                )}
              </div>
              {msg && (
                <div className="notice" role="status">
                  {msg} <button onClick={() => alert("")}>{t("Close")}</button>
                </div>
              )}
              {page === "Overview" && (
                <>
                  {p ? (
                    <>
                      <h2>{p.name}</h2>
                      <Coverage p={p} />
                      <Summary p={p} />
                      <div className="row">
                        <button onClick={() => go("Inventory")}>
                          {t("Inventory")} <ArrowRight />
                        </button>
                        <button onClick={() => go("Remediation")}>
                          {t("Remediation")}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="panel dots welcome">
                      <div>
                        <span className="tag">01 / 07 · Cloud storage</span>
                        <h2>Try your first simulation</h2>
                        <p>
                          Explore a fictional environment or drop a file
                          anywhere for a separate inventory review.
                        </p>
                        <div className="row">
                          <button className="primary" onClick={() => start()}>
                            <Play />
                            {t("Explore demo")}
                          </button>
                          {upload}
                        </div>
                      </div>
                      <Diagram portrait={narrow} pick={(i) => start(0, i)} />
                    </div>
                  )}
                  {cards}
                </>
              )}
              {page === "Learning lab" && (
                <>
                  <p>
                    {done.length} / {lessons.length} lessons completed this
                    session. Select a lesson, try a control, then mark it
                    complete.
                  </p>
                  <div className="grid cards">
                    {lessons.map(([v, , goal], i) => (
                      <button
                        className="panel feature"
                        key={v}
                        onClick={() => start(i)}
                      >
                        <b className="tag">
                          {done.includes(i) ? <CheckCircle2 /> : "0" + (i + 1)}{" "}
                          / 07
                        </b>
                        <h3>
                          {v}
                          <ArrowRight />
                        </h3>
                        <span>{goal}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {page === "Visualizer" && (
                <Lab
                  key={index}
                  {...{ index, t, done, initial }}
                  choose={(i) => {
                    select(3);
                    lesson(i);
                  }}
                  finish={() => finish([...done, index])}
                />
              )}
              {["Inventory", "Findings", "Remediation"].includes(page) &&
                (p ? (
                  <Records
                    key={page + p.date}
                    p={p}
                    mode={page}
                    edit={edit}
                    t={t}
                  />
                ) : (
                  <div className="panel pad">
                    <Boxes />
                    <h2>No active inventory</h2>
                    <p>
                      Choose a sanitized file or try a fictional sample. File
                      contents stay in this browser.
                    </p>
                    {upload}
                  </div>
                ))}
              {page === "Reports" && <Reports p={p} index={index} />}
              {page === "Projects" && (
                <>
                  <p>
                    Snapshots persist in this browser only. Open a project to
                    restore a copy, or compare a baseline with the active
                    inventory.
                  </p>
                  {base && p && (
                    <Comparison key={base.name + base.date} a={base} b={p} />
                  )}
                  {!saved.length && <p>No saved snapshots.</p>}
                  {saved.map((s) => (
                    <div className="line" key={s.id}>
                      <div>
                        <b>{s.name}</b>
                        <small>
                          {s.format} · {s.count} ·{" "}
                          {new Date(s.date).toLocaleString()}
                        </small>
                      </div>
                      <div className="row">
                        <button onClick={() => load(s.id)}>Open</button>
                        <button
                          disabled={s.format !== p?.format}
                          onClick={() => load(s.id, true)}
                        >
                          Compare
                        </button>
                        <button title="Delete" onClick={() => remove(s.id)}>
                          <Trash2 />
                        </button>
                      </div>
                    </div>
                  ))}
                  {!!saved.length && (
                    <button onClick={() => remove()}>
                      Delete all snapshots
                    </button>
                  )}
                </>
              )}
              {["Trust center", "Documentation"].includes(page) && (
                <Guide trust={page === "Trust center"} />
              )}
              {page === "Settings" && (
                <section className="panel pad">
                  <h3>{t("Appearance")}</h3>
                  <div className="row">
                    {["dark", "light", "system"].map((v) => (
                      <button
                        key={v}
                        aria-pressed={theme === v}
                        onClick={() => mode(v)}
                      >
                        <Monitor />
                        {v}
                      </button>
                    ))}
                  </div>
                  <h3>{t("Language")}</h3>
                  {locale}
                  <p>
                    Navigation, introduction and core actions are localized.
                    Technical content and lessons are in English.
                  </p>
                  <h3>Offline access</h3>
                  <p>
                    {offline
                      ? "Application assets ready for offline use."
                      : "Requires a production build on HTTPS or localhost and a supported browser."}{" "}
                    Imported files are excluded from the application cache.
                  </p>
                  {local}
                </section>
              )}
              {page === "Overview" && !!saved.length && (
                <>
                  <h2>Recent snapshots</h2>
                  {saved.slice(0, 3).map((s) => (
                    <button
                      className="path"
                      key={s.id}
                      onClick={() => load(s.id)}
                    >
                      {s.name} · {new Date(s.date).toLocaleString()}
                    </button>
                  ))}
                </>
              )}
            </main>
          </div>
        </div>
      )}
      {file !== false && (
        <Importer
          t={t}
          file={file || undefined}
          close={() => importing(false)}
          accept={(data, name) => {
            if (replace({ ...data, name, reviews: {}, date: Date.now() })) {
              importing(false);
              go("Inventory");
            }
          }}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
