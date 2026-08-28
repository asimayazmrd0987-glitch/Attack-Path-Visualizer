<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=40&duration=3000&pause=1000&color=FFFFFF&center=true&vCenter=true&width=600&lines=Attack+Path+Visualizer;See+the+chain,+not+just+the+list;Free+%7C+Private+%7C+Honest" alt="Typing SVG" />
</p>

**Live demo: https://attack-path-visualizer.vercel.app** — loads a demo
environment. Flip the defense switches at the top and watch attack paths die.

Attack Path Visualizer (APV) is a free, fully client-side attack graph for
blue teams. It takes findings from any scanner and computes the predicted
exploit chains through your environment — from internet-facing entry points,
through lateral movement and privilege escalation, to crown-jewel assets —
so a security team can see **which findings actually chain into real risk**
before deciding what to fix first.

- **Free and open.** MIT licensed, no account, no paywall.
- **Private by architecture.** No backend, no third-party network calls.
  Your scan data never leaves the browser. Works air-gapped.
- **Tool-agnostic.** An open JSON findings format, plus adapters — Nmap is
  built in.
- **Honest by design.** The risk score is a transparent, documented
  heuristic. The docs tell you exactly what it is and isn't.

---

## What it does

| Concept | How it works |
|---|---|
| **Findings** | Individual weaknesses — an exposed port, an unpatched CVE, an over-privileged identity, a misconfig. You supply them (import a scan, or use the bundled demos). |
| **Relationships** | Directed edges: "an attacker can get from A to B." Edges can be *conditional* (see Controls). |
| **Controls** | Defenses you model (WAF, MFA, segmentation). Flip a control ON and every edge it blocks is cut — and paths downstream of it die, not just the first hop. |
| **Layout** | Computed automatically, left-to-right by attack depth. No manual coordinates. |
| **Attack paths** | Every entry-to-target chain, ranked by `risk = likelihood × impact`. |
| **Blast radius** | Per node: the severity-weighted % of crown jewels reachable if that node falls. Answers "what does this exposure actually put at risk?" |
| **Remediation** | Mark a finding fixed and every path through it dies live; the top-risk number recalculates. |

## Quick start

```bash
npm install
npm run dev
```

Open the printed local URL (defaults to http://localhost:5173).
It loads with the v2 demo dataset. npm run build for a production build.
Bringing your own data
1. Nmap — one click
```bash
nmap -oX scan.xml <targets>
```
Then click Import Nmap XML. The built-in adapter turns open ports into
findings using a documented port-risk table, detects likely domain
controllers (Kerberos + LDAP), and chains entry → pivot → target within
each host.
What it deliberately does not do: invent cross-host lateral movement.
Nmap alone cannot prove it, so APV does not pretend. Cross-host and
identity chains arrive with the planned SharpHound/BloodHound adapter
(see CONTRIBUTING.md).
2. Any tool — open JSON format
APV reads a tool-agnostic JSON format (v1 and v2). Full spec in
docs/FINDINGS_FORMAT.md, examples in
sample-data/ and src/data/. In short:
```json
{
  "schemaVersion": "2.0",
  "controls": [ { "id": "ctl-mfa", "label": "MFA enforced on RDP", "kind": "mfa", "active": false } ],
  "findings": [
    { "id": "e1", "label": "Exposed RDP :3389", "type": "entry", "severity": "high",
      "attributes": { "noMfa": true }, "exploitability": { "epss": 0.41 } }
  ],
  "relationships": [
    { "from": "e1", "to": "a1", "kind": "exploit", "requires": ["noMfa"], "blockedBy": ["ctl-mfa"] }
  ]
}
```

v2 adds identity nodes (users, groups, service accounts, roles),
controls (blockedBy), evidence facts (requires), and
exploitability (EPSS/CVSS where you have them). v1 files still load
unchanged.
How to read the UI
Top — your defenses. Switches for each control. Click to flip; paths
recompute instantly.
Left — findings, color-coded by severity.
Center — the graph. Line colors:
solid orange = open step · red dashed = blocked by an active control ·
grey dotted = unverified (evidence missing) · cyan = selected path.
Right — ranked attack paths (risk + likelihood) and the node detail
panel: description, fix guidance, and blast radius.
The risk number — read this before trusting it

``` null
step p      = edge.probability
              ?? EPSS(to)                     (measured 30-day exploitation probability)
              ?? 0.7 × CVSS(to)/10
              ?? 0.7 × severityWeight(to)/100 (exploit edges)
              ?? prior(kind): privilege .9, access .95, lateral .8
likelihood  = Π step p      (independence assumption — a stated simplification)
risk        = round(100 × likelihood × severityWeight(target)/100)
```

Blast radius of a node = severity-weighted share of targets reachable from
it over live edges.
This is a triage heuristic, explicitly not: a verified exploitability
score (nothing here executes exploits, unlike Pentera/NodeZero), a substitute
for a CVSS/EPSS-informed production model, or something validated against
breach data. If you fork this for production, replace or augment the formula
with your own data — and keep that distinction visible in the UI.
Known limitations
No pan/zoom yet — the graph fits-to-view and scrolls; very large datasets
get small. (elkjs/react-flow migration wanted.)
No persistence — imported data, control states, and remediations reset on
reload.
The Nmap adapter builds per-host chains only (by design, see above).
No automated tests yet.
Severity is color-coded; color-blind-friendly palette, icons, and ARIA
labels are still needed.
Single-session, client-only tool: no backend, auth, or multi-user.
Roadmap
Adapters: Nuclei, SharpHound/BloodHound (identity edges), Trivy, Prowler.
Pan/zoom + virtualized layout for hundreds of nodes.
Static HTML report export (offline artifact for audits).
localStorage persistence.
Accessibility pass (palette, iconography, keyboard navigation).
Test suite (vitest) around src/lib/graph.js.
Contributing
Very welcome — from a typo to a full scanner adapter. See
CONTRIBUTING.md for priorities and ground rules.
Scanner adapters and tests are the highest-value contributions right now.
Security
If you find a security issue in APV itself, open an issue marked
security or contact the maintainers privately where a disclosed contact
exists — do not post exploit details in a public issue.
License
MIT

