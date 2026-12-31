import { useState } from "react";
import {
  ArrowRight,
  FileText,
  Printer,
  Download,
  Check,
  Copy,
} from "lucide-react";
import {
  blank,
  stages,
  csv,
  compare,
  type Review,
  type Project,
} from "./model";
import type { T } from "./i18n";
import { Diagram } from "./Graph";
import { lessons } from "./lessons";
export function download(
  name: string,
  data: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const levels = ["critical", "high", "medium", "low", "Review"];
export function Summary({ p }: { p: Project }) {
  return (
    <div className="grid two">
      <section className="panel pad">
        <h3>Reported severity</h3>
        {levels.map((level, i) => {
          const n = p.items.filter((x) => x.level === level).length;
          return (
            <div className="meter" key={level}>
              <span>{level}</span>
              <div>
                <i
                  style={{
                    background: [
                      "var(--hot)",
                      "#e78a46",
                      "#dbb549",
                      "var(--mint)",
                      "var(--blue)",
                    ][i],
                    width: (n / Math.max(1, p.items.length)) * 100 + "%",
                  }}
                />
              </div>
              {n}
            </div>
          );
        })}
      </section>
      <section className="panel pad">
        <h3>Review progress</h3>
        {stages.map((s) => (
          <div className="line" key={s}>
            {s}
            <strong>
              {
                p.items.filter((_, i) => (p.reviews[i]?.status || "Open") === s)
                  .length
              }
            </strong>
          </div>
        ))}
      </section>
    </div>
  );
}
export function Coverage({ p }: { p: Project }) {
  return (
    <aside className="notice">
      <b>
        {p.format} · {p.items.length.toLocaleString()}{" "}
        {p.items.length === 1 ? "record" : "records"}
      </b>{" "}
      · {new Date(p.date).toLocaleString()}
      <div>
        Source inventory only. Relationships and reachability are unassessed.
      </div>
      {p.warnings.map((w) => (
        <div key={w}>{w}</div>
      ))}
    </aside>
  );
}
export function Records({
  p,
  edit,
  mode,
  t,
}: {
  p: Project;
  edit: (i: number, v: Review) => void;
  mode: string;
  t: T;
}) {
  const [q, search] = useState(""),
    [level, filter] = useState(""),
    [stage, status] = useState(""),
    [page, go] = useState(0),
    [id, pick] = useState(-1),
    [copied, copy] = useState("");
  const items = p.items
    .map((x, i) => i)
    .filter((i) => {
      const x = p.items[i],
        r = p.reviews[i] || blank;
      return (
        (!level || level === x.level) &&
        (!stage || stage === r.status) &&
        (!q ||
          [
            x.name,
            x.kind,
            x.detail,
            x.source,
            x.level,
            ...x.ids,
            r.owner,
            r.note,
          ]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()))
      );
    });
  if (mode === "Findings")
    items.sort(
      (a, b) =>
        levels.indexOf(p.items[a].level) - levels.indexOf(p.items[b].level),
    );
  if (mode === "Remediation")
    items.sort(
      (a, b) =>
        stages.indexOf((p.reviews[a] || blank).status) -
        stages.indexOf((p.reviews[b] || blank).status),
    );
  const x = p.items[id],
    r = p.reviews[id] || blank;
  const n = Math.min(page, Math.max(0, Math.ceil(items.length / 40) - 1));
  function select(i: number) {
    pick(i);
    copy("");
    requestAnimationFrame(() => document.getElementById("inspection")?.focus());
  }
  return (
    <>
      <Coverage p={p} />
      {mode === "Findings" && <Summary p={p} />}
      {mode === "Remediation" && (
        <p>
          Choose a record to assign an owner, add review notes or update its
          status. Resolved is a manual judgment.
        </p>
      )}
      <div className="row">
        <input
          id="search"
          aria-label={t("Search")}
          placeholder={t("Search") + "…"}
          type="search"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && items.length) select(items[0]);
          }}
        />
        <select
          aria-label="Severity"
          value={level}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          <option value="">Severity · {t("All")}</option>
          {levels.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Status"
          value={stage}
          onChange={(e) => {
            status(e.target.value);
            go(0);
          }}
        >
          <option value="">
            {t("Status")} · {t("All")}
          </option>
          {stages.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <small>
          {items.length} / {p.items.length}
        </small>
      </div>
      <div className={x ? "split" : ""}>
        <div>
          {items.slice(n * 40, n * 40 + 40).map((i) => {
            const a = p.items[i],
              v = p.reviews[i] || blank;
            return (
              <button
                className="record"
                key={i}
                aria-pressed={id === i}
                onClick={() => select(i)}
              >
                <span>
                  {a.name}
                  <small>
                    {a.detail} · {a.ids[0] || a.source}
                  </small>
                </span>
                <em className={a.level}>{a.level}</em>
                <span>
                  {v.status}
                  <small>{v.owner}</small>
                </span>
                <ArrowRight />
              </button>
            );
          })}
          {!items.length && (
            <p>No matching records. Check coverage and filters.</p>
          )}
          <div className="row">
            <button disabled={!n} onClick={() => go(n - 1)}>
              Previous
            </button>
            {n + 1} / {Math.max(1, Math.ceil(items.length / 40))}
            <button
              disabled={(n + 1) * 40 >= items.length}
              onClick={() => go(n + 1)}
            >
              Next
            </button>
          </div>
        </div>
        {x && (
          <aside
            className="panel pad inspector"
            id="inspection"
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === "Escape") pick(-1);
            }}
          >
            <button onClick={() => pick(-1)}>{t("Close")}</button>
            <h2>{x.name}</h2>
            <small>
              {x.kind} · {x.source}
            </small>
            <p>{x.detail}</p>
            <pre>{x.ids.join("\n")}</pre>
            <h3>Review guidance</h3>
            <p>{x.fix}</p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(x.fix);
                  copy("Copied");
                } catch {
                  copy("Select the text above");
                }
              }}
            >
              <Copy />
              {copied || "Copy guidance"}
            </button>
            <hr />
            <label>
              {t("Status")}
              <select
                value={r.status}
                onChange={(e) =>
                  edit(id, { ...r, status: e.target.value as Review["status"] })
                }
              >
                {stages.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              {t("Owner")}
              <input
                maxLength={80}
                value={r.owner}
                onChange={(e) => edit(id, { ...r, owner: e.target.value })}
              />
            </label>
            <label>
              {t("Notes")}
              <textarea
                maxLength={1000}
                value={r.note}
                onChange={(e) => edit(id, { ...r, note: e.target.value })}
              />
            </label>
            <small>Held in this tab. Save a snapshot to retain changes.</small>
          </aside>
        )}
      </div>
    </>
  );
}
export function Comparison({ a, b }: { a: Project; b: Project }) {
  const changes = compare(a, b);
  const [max, set] = useState(50);
  return (
    <section className="panel pad">
      <h2>
        {a.name} → {b.name}
      </h2>
      <p>
        Compared by kind and label, plus reported identifier and package target
        where available. Duplicate labels pair in input order. Absence does not
        establish resolution.
      </p>
      <div className="row">
        {["Added", "Absent", "Changed", "Status changed"].map((s) => (
          <b className="tag" key={s}>
            {s} · {changes.filter((c) => c.state === s).length}
          </b>
        ))}
      </div>
      {changes.slice(0, max).map(({ name, state }, i) => (
        <div className="line" key={i}>
          {name}
          <strong>{state}</strong>
        </div>
      ))}
      {max < changes.length && (
        <button onClick={() => set(max + 50)}>More</button>
      )}
    </section>
  );
}
export function Reports({ p, index }: { p: Project | null; index: number }) {
  const [hide, redact] = useState(true),
    [include, toggle] = useState(!p),
    [detail, show] = useState(true);
  const date = new Date().toLocaleString();
  const rows = (p?.items || []).map((x, i) => {
    const r = p!.reviews[i] || blank;
    return {
      label: hide ? "Record " + (i + 1) : x.name,
      type: x.kind,
      severity: x.level,
      status: r.status,
      source: hide ? "" : x.source,
      id: hide ? "" : x.ids.join(" / "),
      detail: hide ? "" : x.detail,
      owner: hide ? "" : r.owner,
      notes: hide ? "" : r.note,
      guidance: hide ? "" : x.fix,
    };
  });
  const project = hide ? "Private review" : p?.name || "Learning lab";
  function save(format: string) {
    const data = {
      project,
      date,
      format: p?.format,
      coverage: p?.warnings,
      limitations: "No reachability assessment. Status is manually assigned.",
      lesson: include ? lessons[index][0] : undefined,
      findings: rows,
    };
    if (format === "json")
      download("APV-report.json", JSON.stringify(data, null, 2));
    else
      download(
        "APV-records.csv",
        "\uFEFF" +
          csv([Object.keys(rows[0]), ...rows.map((x) => Object.values(x))]),
        "text/csv;charset=utf-8",
      );
  }
  return (
    <>
      <div className="noPrint">
        <div className="row">
          <label>
            <input
              type="checkbox"
              checked={hide}
              onChange={() => redact(!hide)}
            />{" "}
            Redact identifying fields
          </label>
          <label>
            <input
              type="checkbox"
              checked={include}
              onChange={() => toggle(!include)}
            />{" "}
            Teaching diagram
          </label>
          <label>
            <input
              type="checkbox"
              checked={detail}
              onChange={() => show(!detail)}
            />{" "}
            Print details
          </label>
        </div>
        {!hide && (
          <p>
            Full exports include source fields, reviewer names and notes. Review
            before sharing.
          </p>
        )}
        <div className="row">
          <button className="primary" onClick={() => window.print()}>
            <Printer />
            Print / Save PDF
          </button>
          <button disabled={!rows.length} onClick={() => save("csv")}>
            <Download />
            CSV
          </button>
          <button onClick={() => save("json")}>
            <FileText />
            JSON
          </button>
        </div>
        <p>
          CSV contains record rows only. JSON includes all rows. Print details
          apply to PDF only.
        </p>
      </div>
      <article className="panel pad">
        <b className="tag">APV · Review report</b>
        <h2>{project}</h2>
        <small>Generated {date}</small>
        {p ? (
          <>
            <Coverage p={p} />
            <h3>Executive summary</h3>
            <p>
              {
                p.items.filter((_, i) => p.reviews[i]?.status !== "Resolved")
                  .length
              }{" "}
              of {p.items.length} records remain open for review. Status
              reflects reviewer decisions. Validate outcomes against the source.
            </p>
            <Summary p={p} />
          </>
        ) : (
          <p>No inventory in this session.</p>
        )}
        {include && (
          <section>
            <h3>Independent teaching example · {lessons[index][0]}</h3>
            <Diagram index={index} />
            <p>Baseline only. {lessons[index][5]}</p>
          </section>
        )}
        {detail &&
          rows.map((x, i) => (
            <section className="reportRow" key={i}>
              <strong>
                {x.label} · {x.type} · {x.severity} · {x.status}
              </strong>
              {!hide && (
                <>
                  <p>
                    {x.source} {x.id} {x.detail}
                  </p>
                  <p>
                    {x.owner} {x.notes}
                  </p>
                  <p>{x.guidance}</p>
                </>
              )}
            </section>
          ))}
      </article>
    </>
  );
}
