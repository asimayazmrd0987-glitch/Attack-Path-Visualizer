import type { T } from "./i18n";
import { download } from "./Review";
import { useEffect, useRef, useState } from "react";
import type { Inventory } from "./model";
export const examples = [
  [
    "Trivy",
    "Package vulnerabilities, installed versions and suggested versions. Other categories omitted.",
    {
      Results: [
        {
          Target: "Training image",
          Vulnerabilities: [
            {
              PkgName: "sample-library",
              Severity: "HIGH",
              InstalledVersion: "1.0",
              FixedVersion: "1.1",
              VulnerabilityID: "DEMO-01",
            },
          ],
        },
      ],
    },
  ],
  [
    "Nmap",
    "XML host addresses and reported open ports only.",
    '<nmaprun><host><address addr="192.0.2.3" addrtype="ipv4"/><ports><port protocol="tcp" portid="443"><state state="open"/></port></ports></host></nmaprun>',
  ],
  [
    "Terraform",
    "State resource labels, types and counts only.",
    { resources: [{ type: "demo_storage", name: "Archive", instances: [{}] }] },
  ],
  [
    "IAM",
    "Standalone statement labels and action names. No effective permission evaluation.",
    { Statement: [{ Sid: "Example", Effect: "Allow", Action: "demo:View" }] },
  ],
  [
    "BloodHound",
    "Single JSON object file. Labels only, no relationships or ZIP archives.",
    {
      meta: { type: "users" },
      data: [{ Properties: { name: "Training user" } }],
    },
  ],
  [
    "APV",
    "Finding metadata. Does not restore diagrams or saved sessions.",
    {
      findings: [
        "Identity review",
        "Storage policy",
        "Retention review",
        "Owner check",
        "Access review",
        "Training record",
        "Archive policy",
        "Support coverage",
      ].map((label, i) => ({
        label,
        type: "Fictional example",
        id: "DEMO-0" + (i + 1),
        severity: [
          "high",
          "medium",
          "low",
          "medium",
          "critical",
          "high",
          "low",
          "low",
        ][i],
      })),
    },
  ],
] as const;
function sample(i: number) {
  const [name, , data] = examples[i];
  return new File(
    [typeof data === "string" ? data : JSON.stringify(data, null, 2)],
    name + (i === 1 ? ".xml" : ".json"),
  );
}
export function Guide({ trust }: { trust: boolean }) {
  return trust ? (
    <div className="panel pad">
      <h2>Privacy & data handling</h2>
      <p>
        APV reads one file in a browser worker. The worker sees the whole file.
        The interface retains selected fields in memory. Use sanitized exports,
        especially for Terraform state. No account, analytics, remote lookup or
        application upload is required.
      </p>
      <p>
        Only explicit snapshots persist review data in this browser’s IndexedDB.
        They are unencrypted and available to this browser profile. Delete them
        in Projects. Clearing your session does not remove snapshots, clipboard
        content or downloads. Preferences stay in this tab.
      </p>
      <p>
        The offline cache contains application assets only. Your host may log
        page requests. Extensions, shared devices and modified deployments are
        outside this design.
      </p>
      <h2>Terms of use</h2>
      <p>
        Use only authorized records. Simulation results are fictional. APV does
        not establish effective access or confirm that a system is safe.
        Validate changes with the responsible owner. Software is provided under
        the MIT license without warranty.
      </p>
      <h2>Contact & responsible disclosure</h2>
      <p>
        Contact the operator of your deployment through its private support
        channel. Include the APV version, browser and a sanitized description.
        Never post actual files or sensitive records publicly.
      </p>
      {import.meta.env.VITE_SUPPORT_EMAIL && (
        <p>Private contact · {import.meta.env.VITE_SUPPORT_EMAIL}</p>
      )}
      <h2>Accessibility</h2>
      <p>
        Use Tab and Enter to navigate, Space to select diagram nodes, and Escape
        to dismiss dialogs. A text route list accompanies each lesson. APV
        respects reduced motion. Formal accessibility conformance has not been
        audited.
      </p>
    </div>
  ) : (
    <div className="panel pad">
      <h2>Start a review</h2>
      <ol>
        <li>
          Open the learning lab for fictional examples or import a sanitized
          local file.
        </li>
        <li>
          Check source coverage and omissions before reviewing the inventory.
          Use / to focus search and Enter to select the first match.
        </li>
        <li>
          Assign owners and statuses in Remediation. Use the original source to
          verify outcomes.
        </li>
        <li>
          Save a local snapshot in Projects, or generate a redacted report.
          Compare a saved baseline with the active session using the same
          format.
        </li>
      </ol>
      <h2>Supported formats</h2>
      <p>
        One plain UTF-8 file, up to 8 MiB and 20,000 output records. Long fields
        are shortened. Format recognition checks structure, not complete vendor
        schemas. The parser reads the full file before applying record limits.
      </p>
      {examples.map(([name, desc], i) => (
        <div className="line" key={name}>
          <div>
            <strong>{name}</strong>
            <p>{desc}</p>
          </div>
          <button
            onClick={async () => {
              const f = sample(i);
              download(
                f.name,
                await f.text(),
                i === 1 ? "application/xml" : "application/json",
              );
            }}
          >
            Sample
          </button>
        </div>
      ))}
      <h2>Understanding the diagram</h2>
      <p>
        Animated dashes indicate the selected fictional route. Gray lines
        include alternatives and context. Select a node to read its role and try
        isolation. The shared priority counts modeled routes for intermediate
        nodes. Switches assume complete coverage. A lesson can be marked
        complete once all its example routes are interrupted.
      </p>
      <h2>Release notes · 2.0</h2>
      <p>
        Added separate learning and review workspaces, coverage notices, local
        snapshots, comparison, offline application assets and printable reports.
      </p>
    </div>
  );
}
export function Importer({
  file,
  accept,
  close,
  t,
}: {
  file?: File;
  accept: (p: Inventory, name: string) => void;
  close: () => void;
  t: T;
}) {
  const [error, warn] = useState(""),
    [busy, set] = useState(false),
    ref = useRef<HTMLDialogElement>(null),
    worker = useRef<Worker>(),
    timer = useRef<number>();
  function stop() {
    worker.current?.terminate();
    clearTimeout(timer.current);
    set(false);
  }
  useEffect(() => {
    ref.current?.showModal();
    return () => {
      worker.current?.terminate();
      clearTimeout(timer.current);
    };
  }, []);
  function read(f?: File) {
    if (!f) return;
    stop();
    warn("");
    set(true);
    try {
      const w = new Worker(new URL("./worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onerror = () => {
        stop();
        warn(
          "Reader unavailable. Check that this app is served over HTTP or HTTPS.",
        );
      };
      w.onmessage = (e) => {
        stop();
        if (e.data.error) warn(e.data.error);
        else accept(e.data, f.name);
      };
      timer.current = window.setTimeout(() => {
        stop();
        warn("Processing timed out. Try a smaller export.");
      }, 30000);
      w.postMessage(f);
    } catch {
      stop();
      warn("Local worker unavailable. Try the local server.");
    }
  }
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="bar">
        <b className="tag">{t("Local processing")}</b>
        <button onClick={close}>{t("Cancel")}</button>
      </div>
      <h2>{t("Import file")}</h2>
      <p>
        Choose one JSON, XML or .tfstate file. Up to 8 MiB and 20,000 records.
        Imports create an inventory only. No paths are inferred.
      </p>
      <div className="notice">
        Use sanitized data. Terraform state may contain sensitive values. The
        local worker reads the entire file.
      </div>
      {busy ? (
        <button onClick={stop}>Reading locally… Cancel</button>
      ) : (
        <>
          {file ? (
            <button className="primary" onClick={() => read(file)}>
              Read {file.name}
            </button>
          ) : (
            <input
              aria-label="Select file"
              type="file"
              accept=".json,.xml,.tfstate"
              onChange={(e) => {
                read(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          )}
          <div role="alert">{error}</div>
          <h3>Try a fictional sample</h3>
          <div className="row">
            {examples.map(([name], i) => (
              <button key={name} onClick={() => read(sample(i))}>
                {name}
              </button>
            ))}
          </div>
          <details>
            <summary>What gets imported?</summary>
            {examples.map(([name, desc]) => (
              <p key={name}>
                <b>{name}</b> · {desc}
              </p>
            ))}
          </details>
        </>
      )}
    </dialog>
  );
}
