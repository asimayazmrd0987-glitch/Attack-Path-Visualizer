# Attack Path Visualizer • Defense workspace

Standalone React / TypeScript implementation based on the supplied project shell. MIT license retained. The original src folder, route definitions, fixtures and favicon were absent. The uploaded manifest specified React 18, Lucide, Vite 5 and no graph package. This implementation uses SVG, Vite 6, TypeScript and Saxes.

## Run

Use Node 24 and npm. Run these commands from the extracted project.

```
npm ci
npm test
npm run build
npm run dev
```

Open the URL printed by Vite. For a local production preview run npm run preview after building. For Vercel use the Vite preset, npm run build and output directory dist. Use a preview deployment before replacing any existing site. Keep analytics and third-party scripts disabled. Serve through HTTP or HTTPS so module workers load.

## Walkthrough

1. Pick a scenario. Red marks the first open example route. Gray lines show context and alternate dependencies. All three scenarios share a six-node training topology. Severity, CVE labels, technique context and assumptions are illustrative. The simulation uses two authored chains, no exploit scoring. The badge counts open chains interrupted by isolating each intermediate asset. Ties favor the shared boundary.
2. Select an asset or edge. Edge actions affect the destination. Isolate the upper branch and inspect the alternate route. Isolate the shared boundary to interrupt both. Reset with the circular arrow. No infrastructure is touched. Review example configuration with your change owner before any use.
3. Switch between flow and radial presets. Search highlights matches. Enter selects the first. Zoom and scroll to pan. The mini-map navigates the zoomed canvas.
4. Drop one supported file. Search the local inventory, inspect a row or clear it to return to a simulation. Neither scan relationships nor original APV controls are executed. Source fields are untrusted and displayed as text.

## Reader coverage

- Nmap XML reads hosts, IPs and open ports. Only a plain nmaprun doctype is accepted.
- Trivy JSON reads Results[].Vulnerabilities entries, including package, severity, ID and suggested version. Other result classes are omitted.
- Terraform state reads top-level resources, types and instance counts. Attributes and outputs are omitted.
- IAM reads standalone policy Statement entries and action names. Conditions, effective permissions and NotAction semantics are not evaluated.
- BloodHound reads individual meta.type / data files for directory object labels. No archives, memberships or ACL analysis.
- APV reads findings metadata only. No original graph import.

Only supported fields are shown. Empty results do not establish safety. One file at a time, 8 MiB and 20,000 output records maximum. JSON is parsed in memory before the record limit. No telemetry, remote lookups, backend, or persistent storage in application code. The worker sees the full file. Browser extensions, host integrity and clipboard handling remain outside this design. Clear inventory and close the tab after review. Use sanitized samples before any sensitive data. No formal privacy audit, high-volume load test or certification has been performed.

## Source map

- src/model.ts contains training scenarios and isolation calculations.
- src/parser.ts and src/worker.ts handle local normalization.
- src/main.tsx and src/style.css implement the workspace, inspector, search, graph and controls.
- test.mjs covers fixture parsing and training simulation. vercel.json sets production response headers.
