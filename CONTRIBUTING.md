# Contributing to Attack Path Visualizer

Thanks for considering a contribution. This project is early-stage — it
started as a prototype and is moving toward being genuinely useful to blue
teams, so there's a lot of room to help.

## Ways to contribute

- **Scanner adapters** — a script/plugin that exports another tool's
  findings (Nmap, Nessus, Qualys, cloud config scanners, EDR, etc.) into
  the [findings format](docs/FINDINGS_FORMAT.md). This is currently the
  highest-value contribution: the project is only as useful as the real
  data feeding it.
- **Layout & rendering** — the current layout (`src/lib/graph.js`) is a
  from-scratch layered DAG algorithm. For large real-world graphs (hundreds
  of findings), it likely needs to be swapped for something like
  [dagre](https://github.com/dagrejs/dagre)/[elkjs](https://github.com/kieler/elkjs),
  plus pan/zoom on the SVG canvas.
- **Risk scoring** — the current risk score is an intentionally simple,
  documented heuristic (see [`docs/FINDINGS_FORMAT.md`](docs/FINDINGS_FORMAT.md#risk-score-and-path-finding)).
  If you have a better-grounded model (CVSS/EPSS-informed, or backed by
  real chainability data), that's a very welcome contribution — as long as
  it's documented as clearly as the current one.
- **Bug reports / UX feedback** — open an issue. Screenshots help a lot.
- **Accessibility** — severity is currently color-coded on the graph with
  no text fallback at a glance; that needs fixing before this is
  production-ready for all users.

## Local setup

```bash
npm install
npm run dev
```

## Before opening a PR

- Keep the tool's honesty intact: if you add a score, prediction, or
  claim, document what it is and isn't (see the risk-score section of
  `docs/FINDINGS_FORMAT.md` for the tone to match). This project is meant
  to help security teams make real decisions — overstating what a heuristic
  can tell you is worse than not having the feature.
- If you change the findings JSON shape, update
  `docs/FINDINGS_FORMAT.md` and `sample-data/example-findings.json` in the
  same PR.
- No network calls to third-party services from the frontend without
  discussion first — this tool may end up processing sensitive
  vulnerability data, and adding an undisclosed data path out of a
  security tool is a real trust problem.

## Security

If you find a security issue in APV itself (not in data you've imported
into it), please open an issue marked `security` or reach out to the
maintainers privately if the project has a disclosed contact by the time
you're reading this — don't post exploit details in a public issue.
