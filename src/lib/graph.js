import { severityWeight } from "./constants.js";

const CANVAS_LEFT = 90;
const CANVAS_RIGHT = 940;
const CANVAS_TOP = 90;
const CANVAS_BOTTOM = 560;

/**
 * Assigns every finding an (x, y) position automatically, based only on
 * the relationships between findings -- no manual coordinates needed.
 *
 * Tier = longest path distance from an entry point (a node with no
 * incoming edges), computed via Kahn's algorithm. This assumes the
 * relationships form a DAG (attack chains shouldn't loop back on
 * themselves). If a cycle is detected, `cyclic: true` is returned so the
 * UI can warn the user -- affected nodes fall back to tier 0 rather than
 * crashing the layout.
 */
export function layerNodes(findings, relationships) {
  const ids = findings.map((f) => f.id);
  const idSet = new Set(ids);
  const adj = Object.fromEntries(ids.map((id) => [id, []]));
  const indeg = Object.fromEntries(ids.map((id) => [id, 0]));
  const validEdges = [];

  for (const r of relationships) {
    if (!idSet.has(r.from) || !idSet.has(r.to)) continue; // skip dangling refs
    adj[r.from].push(r.to);
    indeg[r.to]++;
    validEdges.push(r);
  }

  const tier = Object.fromEntries(ids.map((id) => [id, 0]));
  const indegWork = { ...indeg };
  const queue = ids.filter((id) => indegWork[id] === 0);
  let processed = 0;

  while (queue.length) {
    const n = queue.shift();
    processed++;
    for (const m of adj[n]) {
      tier[m] = Math.max(tier[m], tier[n] + 1);
      indegWork[m]--;
      if (indegWork[m] === 0) queue.push(m);
    }
  }

  const cyclic = processed < ids.length;

  const byTier = {};
  for (const id of ids) (byTier[tier[id]] ??= []).push(id);
  const maxTier = Math.max(0, ...Object.keys(byTier).map(Number));
  const colWidth = maxTier > 0 ? (CANVAS_RIGHT - CANVAS_LEFT) / maxTier : 0;

  const positions = {};
  for (const [t, nodeIds] of Object.entries(byTier)) {
    const x = CANVAS_LEFT + colWidth * Number(t);
    const gap = nodeIds.length > 1 ? (CANVAS_BOTTOM - CANVAS_TOP) / (nodeIds.length - 1) : 0;
    nodeIds.forEach((id, i) => {
      positions[id] = {
        x,
        y: nodeIds.length === 1 ? (CANVAS_TOP + CANVAS_BOTTOM) / 2 : CANVAS_TOP + gap * i,
      };
    });
  }

  return { tier, positions, edges: validEdges, cyclic, tierCount: maxTier + 1 };
}

/**
 * Finds candidate attack paths automatically by walking the graph from
 * every entry point (no incoming edges, or explicit type "entry") to
 * every crown-jewel target (no outgoing edges, or explicit type
 * "target"), then scores each path with a simple heuristic.
 *
 * IMPORTANT: `risk` is average-severity-weighted-by-average-confidence,
 * NOT a verified exploitability score. It's meant to rank paths
 * relative to each other for triage, not to be treated as a calibrated
 * probability. See docs/FINDINGS_FORMAT.md.
 */
export function findPaths(findings, relationships, opts = {}) {
  const { maxDepth = 8, maxExplored = 8000, maxPaths = 12 } = opts;
  const byId = Object.fromEntries(findings.map((f) => [f.id, f]));
  const adj = Object.fromEntries(findings.map((f) => [f.id, []]));
  const indeg = Object.fromEntries(findings.map((f) => [f.id, 0]));
  const outdeg = Object.fromEntries(findings.map((f) => [f.id, 0]));

  for (const r of relationships) {
    if (!(r.from in adj) || !(r.to in adj)) continue;
    adj[r.from].push(r.to);
    indeg[r.to]++;
    outdeg[r.from]++;
  }

  const entries = findings.filter((f) => f.type === "entry" || indeg[f.id] === 0).map((f) => f.id);
  const targets = new Set(findings.filter((f) => f.type === "target" || outdeg[f.id] === 0).map((f) => f.id));

  const results = [];
  let explored = 0;

  function dfs(node, path, visited) {
    if (explored > maxExplored || path.length > maxDepth) return;
    explored++;
    if (targets.has(node) && path.length > 1) {
      results.push([...path]);
      return; // stop extending once a crown jewel is reached
    }
    for (const next of adj[node]) {
      if (visited.has(next)) continue;
      visited.add(next);
      path.push(next);
      dfs(next, path, visited);
      path.pop();
      visited.delete(next);
    }
  }

  for (const e of entries) dfs(e, [e], new Set([e]));

  const scored = results.map((nodeIds) => {
    const nodes = nodeIds.map((id) => byId[id]).filter(Boolean);
    const sevAvg = nodes.reduce((s, n) => s + severityWeight(n.severity), 0) / nodes.length;
    const confAvg = nodes.reduce((s, n) => s + (typeof n.confidence === "number" ? n.confidence : 60), 0) / nodes.length;
    const risk = Math.round(Math.min(100, sevAvg * (confAvg / 100)));
    return {
      id: nodeIds.join(">"),
      nodes: nodeIds,
      risk,
      name: nodes.map((n) => n.label).join(" \u2192 "),
    };
  });

  scored.sort((a, b) => b.risk - a.risk);
  return scored.slice(0, maxPaths);
}

/**
 * Calculates graph choke points (bottleneck nodes).
 * Returns nodes ordered by how many open attack paths they sever
 * and total risk reduction if remediated.
 */
export function findChokePoints(findings, paths, remediated) {
  const openPaths = paths.filter((p) => !p.nodes.some((nId) => remediated.has(nId)));
  if (openPaths.length === 0) return [];

  const counts = {};
  const riskSum = {};

  openPaths.forEach((path) => {
    // Exclude target nodes from choke points (remediating targets doesn't fix upstream paths)
    path.nodes.forEach((nId) => {
      const f = findings.find((item) => item.id === nId);
      if (f && f.type === "target") return;

      counts[nId] = (counts[nId] || 0) + 1;
      riskSum[nId] = (riskSum[nId] || 0) + path.risk;
    });
  });

  const chokePoints = Object.keys(counts).map((nId) => {
    const finding = findings.find((item) => item.id === nId);
    return {
      id: nId,
      finding,
      pathsBlocked: counts[nId],
      percentageBlocked: Math.round((counts[nId] / openPaths.length) * 100),
      totalRiskEliminated: riskSum[nId],
    };
  });

  // Sort by paths blocked, then total risk eliminated
  chokePoints.sort((a, b) => b.pathsBlocked - a.pathsBlocked || b.totalRiskEliminated - a.totalRiskEliminated);

  return chokePoints;
}

/** Minimal shape validation for an imported findings file. Returns a list
 *  of human-readable error strings; empty array means it's valid enough
 *  to render (individual missing optional fields are tolerated). */
export function validateFindingsFile(data) {
  const errors = [];
  if (!data || typeof data !== "object") return ["File is not a JSON object."];
  if (!Array.isArray(data.findings)) errors.push('Missing or invalid "findings" array.');
  if (!Array.isArray(data.relationships)) errors.push('Missing or invalid "relationships" array.');
  if (errors.length) return errors;

  const ids = new Set();
  data.findings.forEach((f, i) => {
    if (!f.id) errors.push(`findings[${i}] is missing "id".`);
    if (!f.label) errors.push(`findings[${i}] is missing "label".`);
    if (f.id) {
      if (ids.has(f.id)) errors.push(`Duplicate finding id "${f.id}".`);
      ids.add(f.id);
    }
  });
  data.relationships.forEach((r, i) => {
    if (!r.from || !r.to) errors.push(`relationships[${i}] must have "from" and "to".`);
  });
  return errors;
}

