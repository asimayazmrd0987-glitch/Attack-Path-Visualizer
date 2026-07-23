# APV Findings Format v1

This is the open, tool-agnostic JSON format Attack Path Visualizer (APV)
reads. Any scanner, vulnerability manager, or manual assessment can produce
a file in this format and load it via **Import findings** in the app — APV
does the graph layout and path-finding for you.

There is no official standards body behind this format; it's intentionally
minimal so it's easy for anyone to write an exporter. If your organization
already uses a richer standard internally, write a small adapter script
that maps your data into this shape.

## Top-level shape

```json
{
  "schemaVersion": "1.0",
  "generatedAt": "2026-07-23T00:00:00Z",
  "source": "nmap+manual-review",
  "findings": [ /* Finding objects, see below */ ],
  "relationships": [ /* Relationship objects, see below */ ]
}
```

| Field | Required | Notes |
|---|---|---|
| `schemaVersion` | recommended | Currently only `"1.0"` exists. |
| `generatedAt` | optional | ISO 8601 timestamp of when the scan/export ran. |
| `source` | optional | Free text — what produced this file. |
| `findings` | **required** | Array of Finding objects. |
| `relationships` | **required** | Array of Relationship objects. |

## Finding object

```json
{
  "id": "e1",
  "label": "Exposed RDP :3389",
  "type": "entry",
  "severity": "critical",
  "description": "Remote desktop port reachable from the internet with no MFA.",
  "predictedNext": "Credential brute force",
  "confidence": 91,
  "remediation": "Restrict RDP to VPN-only access and enforce MFA.",
  "cve": "CVE-2026-XXXXX"
}
```

| Field | Required | Type | Notes |
|---|---|---|---|
| `id` | **required** | string | Unique within the file. Referenced by `relationships`. |
| `label` | **required** | string | Short display name, shown on the node and in lists. |
| `type` | optional | `entry` \| `vuln` \| `pivot` \| `privesc` \| `target` | Used as a hint for path-finding: nodes with no incoming edges are treated as entry points even without this field; nodes with no outgoing edges are treated as targets even without this field. Set it explicitly when your graph might not make that obvious (e.g. an isolated node). |
| `severity` | optional (defaults to `medium`) | `critical` \| `high` \| `medium` \| `low` | Drives both node color and the risk-score heuristic. |
| `description` | optional | string | Shown in the detail panel. |
| `predictedNext` | optional | string | Free text describing the likely next attacker action. This is illustrative, not a model guarantee — see [Risk score](#risk-score-and-path-finding) below. |
| `confidence` | optional (defaults to 60) | number 0–100 | How confident the source is in `predictedNext` / the finding overall. Feeds into path risk scoring. |
| `remediation` | optional | string or `null` | Shown once a node is marked remediated in the UI. `target` nodes typically have no remediation of their own — protect them by closing upstream paths instead. |
| `cve` | optional | string | Not currently rendered by the UI, but reserved for future use — include it if you have it. |

## Relationship object

```json
{ "from": "e1", "to": "a1" }
```

A directed edge meaning "the attacker can get from finding `e1` to finding
`a1`." `from` and `to` must reference `id`s in `findings`. Any relationship
referencing an unknown id is silently dropped (not an error) so partial
exports still render.

An optional `technique` string field is accepted but not currently
displayed — reserved for future use.

## What APV computes for you

You do **not** need to specify layout coordinates, tiers, or which chains
are "the" attack paths. APV computes all of that from `findings` +
`relationships`:

- **Layout** — each finding's column position is its longest-path distance
  from an entry point (`src/lib/graph.js:layerNodes`). This assumes your
  relationships form a DAG (no cycles). If a cycle is detected, the app
  shows a warning banner and falls back to a best-effort layout rather than
  crashing.
- **Path-finding** — APV walks every route from an entry point to a target
  and returns up to 12, ranked by risk score (`src/lib/graph.js:findPaths`).

## Risk score and path-finding — read this before trusting the numbers

The risk score shown per path is a **simple, transparent heuristic**, not a
verified exploitability score:

```
risk = round( average(severityWeight of nodes in path) * (average(confidence) / 100) )
```

where severity weights are `critical=100, high=70, medium=40, low=15`.

This is meant to help you **triage and rank** findings relative to each
other in a demo or early-stage tool — it is explicitly **not**:

- A guarantee the path is actually exploitable (nothing in this tool
  executes real exploits or verifies chainability the way tools like
  Pentera or Horizon3.ai's NodeZero do)
- A substitute for a real CVSS/EPSS-informed risk model
- Validated against real breach data

If you fork this for production use, replace or augment this formula with
something backed by your own exploitability data, and say so clearly in
your UI — don't let users mistake a heuristic score for a verified one.

## Example

See [`sample-data/example-findings.json`](../sample-data/example-findings.json)
for a complete working example (the same data the demo loads by default).
