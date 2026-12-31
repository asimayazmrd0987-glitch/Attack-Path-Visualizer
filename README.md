# Attack Path Visualizer 2.0

APV is a local workspace for fictional defense exercises and inventory reviews. A file import opens a list and summary charts. Only the learning lab uses diagrams. There is no backend, account, scanning service, inferred access analysis or automated infrastructure change.

## Run the included build

Install Node.js 24. Extract the entire ZIP first. On Windows, open Start-APV.cmd. On any platform, open a terminal in the extracted APV-2.0 folder and run the command below. No package installation is needed for the included build.

```sh
node serve.mjs
```

Open http://127.0.0.1:4173/ and leave the terminal running. Press Ctrl+C to stop. Opening dist/index.html directly cannot load the worker. If the default port is occupied, set PORT before running the Node command. Changing port creates a different browser storage origin.

## First five minutes

1. Select **Explore demo**, choose a node and test isolation. Compare the active routes and use Undo. Change the layout or fit the diagram. The download button saves the current teaching diagram as SVG. Example labels, lesson progress and display preferences are temporary.
2. Click **Import file**, then **APV** to load eight fictional records. Other format samples appear in the same dialog. Download examples from Documentation.
3. Check coverage. Review details in Inventory or sort by reported severity in Findings. Open Remediation to see work grouped by status. Select a record to edit its owner, status and notes. Changes stay in memory by default.
4. Save a snapshot. Change one status, then use Projects → Compare on the saved baseline. Comparisons use display keys, with duplicates paired in source order. Changes to owner or notes alone are excluded. An absent record may simply be outside the second export.
5. Open Reports. CSV contains record rows, JSON includes coverage and report metadata, and Print / Save PDF uses your browser. Redaction is on by default. The optional diagram in a report always shows the original fictional lesson, separately from any inventory. Export the SVG from Visualizer to capture your current teaching state.

## Import coverage

Select one uncompressed UTF-8 file up to 8 MiB. The reader stops after 20,000 accepted rows and the UI cancels a job after 30 seconds. JSON is parsed in memory. Text fields are capped at 240 characters. Format recognition is partial. Empty output is inconclusive.

| Source | Retained information |
| --- | --- |
| Nmap XML | IP labels and reported open ports |
| Trivy JSON | Package vulnerability rows only |
| Terraform state | Top-level resource metadata and instance counts |
| IAM JSON | Standalone statement labels and action names. NotAction is marked unassessed |
| BloodHound JSON | Single directory object file, labels only |
| APV JSON | Findings metadata, without original graphs and review history |

## Privacy

Use sanitized material. The local worker reads the entire file. The workspace stores only selected values in memory. Browser downloads, clipboard text and print jobs leave that memory boundary. Inspect reports before sharing.

Snapshots persist in unencrypted IndexedDB on this browser profile and origin, including names, selected fields and notes. Anyone using the same profile can open them. Clear session drops the active review. Use Projects to delete snapshots separately. Browser data removal may erase them. There is no synchronization or recovery service.

The production service worker caches only packaged assets. Check Settings for readiness. Offline reload requires a supported browser and an initial successful visit on localhost or HTTPS. Close all APV tabs to activate an updated worker. Hosting logs and browser extensions are outside the app.

## Develop and verify

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run dev
```

Use a separate browser origin for development. The GitHub workflow runs the build, unit and browser tests. Dependabot is configured for weekly npm checks. The source includes React, TypeScript, Vite, Saxes, Lucide and locally bundled fonts. See LICENSE and THIRD-PARTY.txt.

The browser tests verify mobile layout, controls, offline samples, local storage, comparison, export redaction, print output, diagram downloads and right-to-left navigation. They do not establish accessibility conformance, privacy certification, vendor schema coverage or cross-browser compatibility.

## Deploy

Host dist at the root of a dedicated HTTPS origin. Vercel can build with npm run build and publish dist. For other hosts apply the response headers from public/_headers or vercel.json. The production HTML also blocks document connections. The service worker needs same-origin access to populate its asset cache. Keep third-party scripts disabled.

Set SITE_URL to the actual HTTPS origin at build time to generate the canonical address, social preview URL and sitemap. Set VITE_SUPPORT_EMAIL to an approved public support mailbox to display it in Trust center. Never put credentials in client build variables. Navigation uses URL fragments. Only the public root is listed in the sitemap.

Before public launch, verify the deployment headers and offline behavior, confirm operator contact and privacy terms, test with your intended browsers and review the translations. English, Urdu, Arabic, Spanish, French, German and Portuguese cover navigation, the introduction and frequently used actions. Longer technical text, lessons and reports remain in English. Urdu and Arabic use right-to-left navigation.

## Source map

- src/main.tsx manages routing, application state and workspace navigation.
- src/Info.tsx contains the import dialog, examples and public guidance.
- src/parser.ts and src/worker.ts implement local normalization.
- src/lessons.ts and src/Graph.tsx define fictional exercises and SVG views.
- src/model.ts, src/Review.tsx and src/storage.ts handle review records, reports, comparison and snapshots.
- src/i18n.ts and src/style.css contain translated text and responsive themes.
- postbuild.mjs generates the offline shell and deployment metadata. serve.mjs serves the bundled production build on loopback.
