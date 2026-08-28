
---

## `CONTRIBUTING.md`

```md
# Contributing to Attack Path Visualizer

Thanks for considering a contribution. The project is early-stage and moving
toward being genuinely useful to blue teams. v2 shipped conditional edges,
identity nodes, controls, blast radius, and a Nmap adapter — and there is
still a lot of high-value room to help.

## Ways to contribute (in priority order)

### 1. Scanner adapters — highest value

The project is only as useful as the real data feeding it.

| Adapter | Status | Notes |
|---|---|---|
| Nmap XML | ✅ built in | `src/adapters/nmapXml.js` |
| Nuclei JSON | wanted | JSON-native output; easy first adapter |
| SharpHound / BloodHound | wanted, high impact | Real ACL-derived **identity/privilege edges** — the biggest capability jump available |
| Trivy / Prowler | wanted | Container + cloud misconfig coverage |
| OpenVAS / Nessus / Qualys | wanted | Classic vuln-scanner coverage |

Adapter ground rules:

- Output **schema v2** (see `docs/FINDINGS_FORMAT.md`).
- **No network calls from the frontend.** If you want EPSS/CVSS enrichment,
  fetch it at *conversion time* in the adapter, never at runtime in the app.
- **Document every heuristic** the way `nmapXml.js` documents its port-risk
  table. An undocumented guess is worse than no data.
- Do not invent edges your source cannot prove (e.g. no cross-host lateral
  movement from a port scan).
- Include a small sample input + expected output pair in your PR so the
  adapter can be tested.

### 2. Tests — best first contribution

There is no test suite yet. Add `vitest` and cover `src/lib/graph.js`:

- `resolveGraph`: live / unverified / blocked edge resolution.
- `classifyEndpoints`: the "blocked-only incoming edges ⇒ unreachable, not
  an entry" rule (this is the tool's honesty core — protect it).
- `findPaths`: likelihood × impact math against fixed fixtures.
- `blastRadius`: weighted reachability.

### 3. Layout & rendering

Fit-to-view exists; pan/zoom and virtualization do not. For hundreds of
real findings, consider `elkjs`/`dagre` or react-flow. Keep the graph
readable at demo size while you scale it.

### 4. Risk scoring

Better-grounded models are very welcome (EPSS-informed priors, chainability
data) — as long as they are documented as clearly as the current one, and
the UI keeps saying what the score is and isn't.

### 5. Accessibility

Severity is color-coded. Add a color-blind-safe palette, severity
iconography, keyboard navigation, and ARIA labels for the graph and path
list. This is required before the tool is production-ready for all users.

### 6. Persistence & reporting

localStorage for imported data / control states / remediations, and a
static HTML report export for audits and air-gapped environments.

### 7. Bug reports / UX feedback

Open an issue. Screenshots help a lot.

## Local setup

```bash
npm install
npm run dev
```

Before opening a PR
Keep the tool's honesty intact. If you add a score, prediction, or
claim, document what it is and isn't — match the tone of the risk-score
section in docs/FINDINGS_FORMAT.md. Overstating what a heuristic can
tell a security team is worse than not having the feature.
If you change the findings JSON shape, update docs/FINDINGS_FORMAT.md
and the sample data files in the same PR.
No network calls to third-party services from the frontend, ever, without
discussion first. This tool processes sensitive vulnerability data; an
undisclosed data path out of a security tool is a real trust problem.
Small, focused PRs are easier to review than large ones. Fork, branch,
and describe what your change does and deliberately does not do.
Security
If you find a security issue in APV itself (not in data imported into it),
open an issue marked security or reach out to the maintainers privately
where a disclosed contact exists — don't post exploit details in a public
issue.
```

---

Commit both, push, and the repository now reads like a project a professional blue teamer would trust on first visit.

The remaining step to make this real in the world is distribution: a Show HN post, an r/netsec write-up, and a 60-second demo script built on the "flip MFA and watch the path die" moment. Say the word and I will draft all three.
```