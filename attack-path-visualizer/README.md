# Attack Path Visualizer

An interactive graph that renders a predicted exploit chain — from
internet-facing entry points, through lateral movement and privilege
escalation, to crown-jewel assets — so a security team can see which
compromises actually matter before deciding what to patch first.

This is a **frontend prototype with mock scan data**. It does not run real
scans, exploits, or network traffic. It's built to demonstrate the UX of a
continuous attack-path validation tool and to be wired up to a real data
source later (see [Wiring up real data](#wiring-up-real-data)).

![tech](https://img.shields.io/badge/stack-React%2018%20%2B%20Vite-informational)

---

## What it shows

| Concept | In this demo |
|---|---|
| **Tiers** | Entry points -> Initial access -> Lateral movement -> Privilege escalation -> Crown jewels |
| **Nodes** | Individual assets or findings (an exposed port, a leaked key, an over-privileged role, a target database) |
| **Edges** | A directed exploit step from one finding to the next |
| **Predicted paths** | Full entry-to-crown-jewel chains, each with a composite risk score (0-100) |
| **Severity** | `critical` / `high` / `medium`, color-coded per node |
| **Remediation** | Marking a node "remediated" recomputes every path that runs through it as `blocked`, and the header risk score updates live |

The point of the remediation toggle is the core value proposition of this
class of tool: it's not a static report, it's a "what actually breaks the
attacker's chain if I fix this one thing" simulator.

## Quick start

```bash
npm install
npm run dev
```

Open the printed local URL (defaults to `http://localhost:5173`).

```bash
npm run build      # production build to dist/
npm run preview    # serve the production build locally
```

## Project structure

```
attack-path-visualizer/
├── index.html          # Vite entry HTML
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx         # React root mount
    └── App.jsx          # Everything: data, graph rendering, UI state
```

Everything — mock data, SVG graph, side panels — lives in `src/App.jsx` on
purpose, so the whole demo is legible in one file. Split it up once it grows
past a prototype (see below).

## How to read the graph

- **Node ring / pulse** — critical-severity findings pulse to draw the eye.
  This is a visual cue only, not a live status feed.
- **Click a node** (in the graph or the left asset list) to open its detail
  panel: description, a "predicted next move" with a confidence percentage,
  and a remediation toggle.
- **Click a predicted path** in the right-hand list to highlight that
  specific chain through the graph and dim everything else.
- **Mark a node as remediated** to see every path through it flip to
  `BLOCKED` (struck through, dimmed) and watch the composite risk score
  recalculate from only the still-open paths.

## Data model

All demo data is defined as plain arrays/objects at the top of `App.jsx` —
no backend, no fetch calls.

```js
// src/App.jsx
const NODES = [
  {
    id: "e1",                 // unique id, referenced by EDGES and PATHS
    tier: 0,                  // 0=entry .. 4=crown jewel, controls x-position
    x: 90, y: 90,              // manual layout coordinates (SVG viewBox 1020x600)
    label: "Exposed RDP :3389",
    type: "entry",             // entry | vuln | pivot | privesc | target
    severity: "critical",      // critical | high | medium
    desc: "...",                // shown in the detail panel
    predicted: "Credential brute force",  // model's predicted next step
    confidence: 91,             // 0-100, shown next to the prediction
    remediation: "...",         // shown once the node is marked remediated
  },
  // ...
];

const EDGES = [["e1", "a1"], ["a1", "b1"], /* [fromId, toId] */];

const PATHS = [
  {
    id: "p1",
    name: "RDP brute force -> domain admin -> customer PII",
    nodes: ["e1", "a1", "b1", "c1", "d1"],  // ordered chain, must match EDGES
    risk: 92,                                // composite risk score, 0-100
  },
];
```

To add a new finding: add a `NODES` entry, connect it with one or more
`EDGES` tuples, and optionally include it in a `PATHS` chain. Node `x`/`y`
are placed by hand per tier — there's no auto-layout, so keep new nodes
within their tier's x-band and pick a free y-slot.

## Wiring up real data

To move this from prototype to something backed by an actual scanner:

1. Replace the hardcoded `NODES` / `EDGES` / `PATHS` arrays with a fetch (or
   React Query / SWR) call to your scan-results API on mount. Keep the same
   shape, or add a thin adapter function that maps your scanner's output
   (e.g. a CVE list plus a graph of lateral-movement edges) into these three
   arrays.
2. `tier` and `x`/`y` are currently manual — for real, variable-size scan
   results, replace manual placement with a layered graph layout (e.g.
   [dagre](https://github.com/dagrejs/dagre) or
   [elkjs](https://github.com/kieler/elkjs)) keyed off each node's tier.
3. `predicted` / `confidence` are illustrative strings in this demo. A real
   version would come from your prediction model's output — keep the same
   two fields (`predicted`, `confidence`) so the detail panel needs no
   changes.
4. The remediation toggle is local React state (`useState<Set>`). For a
   multi-user tool, promote it to a mutation against your backend (e.g.
   `PATCH /findings/:id { status: "remediated" }`) and recompute path status
   server-side or via a websocket push instead of client-only `useMemo`.
5. `risk` on each path is a static number in the demo. A real composite
   score would typically combine exploitability, asset criticality, and
   exposure — compute it server-side and pass it down rather than
   hardcoding it client-side.

## Stack

- [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- [lucide-react](https://lucide.dev/) for icons
- No CSS framework — inline styles + a small `<style>` block for keyframe
  animations (radar sweep, pulse, dashed-line flow). No external UI kit
  dependency to swap out if you replace the visual design.
- Pure SVG for the graph — no d3/visx/react-flow dependency. Fine at this
  node count (~16); if you're rendering hundreds of findings, consider
  [react-flow](https://reactflow.dev/) for virtualization and pan/zoom.

## Known limitations (by design, for a prototype)

- No auto-layout — node positions are hand-placed.
- No pan/zoom on the graph.
- No persistence — remediation state resets on page reload.
- No auth, no multi-tenant concept, no backend.
- Severity/color is not colorblind-safe on its own (relies on adjacent text
  labels, not color alone, for the detail panel — but the graph's node ring
  color is the only signal at a glance; check this before shipping to
  production).

## Deploy

### Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

### Deploy on Vercel

1. [vercel.com](https://vercel.com) -> **Add New Project**
2. Import the GitHub repo you just pushed
3. Vercel auto-detects Vite - leave defaults:
   - Build command: `npm run build`
   - Output directory: `dist`
4. **Deploy**

## License

Add a license of your choice before publishing (e.g. MIT) — none is
specified here.
