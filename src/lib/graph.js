// ============================================================
// src/lib/graph.js — APV engine v2
// Conditional edges, probabilistic risk (likelihood × impact),
// blast radius, remediation simulation.
// Risk model is a transparent triage heuristic — see docs/FINDINGS_FORMAT.md.
// ============================================================

export const SEVERITY_WEIGHT = { critical: 100, high: 70, medium: 40, low: 15 };

const KIND_PRIOR = { privilege: 0.9, access: 0.95, lateral: 0.8, exploit: 0.6 };
const MAX_PATHS = 12;
const MAX_EXPANSIONS = 5000;

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function stepProbability(edge, toNode) {
  if (typeof edge.probability === 'number') return clamp01(edge.probability);
  const kind = edge.kind || 'exploit';
  if (kind !== 'exploit') return KIND_PRIOR[kind] ?? 0.8;
  const ex = toNode?.exploitability || {};
  if (typeof ex.epss === 'number') return clamp01(ex.epss);
  if (typeof ex.cvss === 'number') return clamp01((ex.cvss / 10) * 0.7);
  return clamp01(((SEVERITY_WEIGHT[toNode?.severity || 'medium'] || 40) / 100) * 0.7);
}

// ---- Resolution: live / unverified / blocked ----------------
function factHolds(nodes, edge, key) {
  const a = nodes.get(edge.from)?.attributes || {};
  const b = nodes.get(edge.to)?.attributes || {};
  return Boolean(a[key] ?? b[key]);
}

export function resolveGraph(data) {
  const nodes = new Map((data.findings || []).map((f) => [f.id, f]));
  const controls = new Map((data.controls || []).map((c) => [c.id, c]));
  const edges = (data.relationships || [])
    .filter((r) => nodes.has(r.from) && nodes.has(r.to))
    .map((r) => {
      const blocked = (r.blockedBy || []).some((id) => controls.get(id)?.active);
      const unverified = !blocked && (r.requires || []).some((k) => !factHolds(nodes, r, k));
      return { ...r, status: blocked ? 'blocked' : unverified ? 'unverified' : 'live' };
    });
  return { nodes, controls, edges };
}

export function classifyEndpoints(nodes, edges) {
  const liveIn = new Map(); const liveOut = new Map(); const anyIn = new Map();
  for (const [id] of nodes) { liveIn.set(id, 0); liveOut.set(id, 0); anyIn.set(id, 0); }
  for (const e of edges) {
    anyIn.set(e.to, anyIn.get(e.to) + 1);
    if (e.status === 'live') {
      liveOut.set(e.from, liveOut.get(e.from) + 1);
      liveIn.set(e.to, liveIn.get(e.to) + 1);
    }
  }
  const entries = []; const targets = [];
  for (const [id, f] of nodes) {
    // A node whose ONLY incoming edges are blocked is unreachable —
    // it must NOT become a phantom entry point.
    const unreachable = anyIn.get(id) > 0 && liveIn.get(id) === 0 && f.type !== 'entry';
    if (!unreachable && liveOut.get(id) > 0 && (f.type === 'entry' || anyIn.get(id) === 0)) entries.push(id);
    if (f.type === 'target' || (liveOut.get(id) === 0 && liveIn.get(id) > 0)) targets.push(id);
  }
  return { entries, targets };
}

// ---- Layout layering (longest-path; cycle-safe) -------------
export function computeLayers(nodes, edges) {
  const usable = edges.filter((e) => e.status !== 'blocked');
  const layer = new Map([...nodes.keys()].map((id) => [id, 0]));
  const n = layer.size;
  let cycle = false;
  for (let i = 0; i < n; i++) {
    let changed = false;
    for (const e of usable) {
      const l = (layer.get(e.from) || 0) + 1;
      if (l > (layer.get(e.to) || 0)) { layer.set(e.to, l); changed = true; }
    }
    if (!changed) break;
    if (i === n - 1) cycle = true;
  }
  return { layers: layer, cycle };
}

// ---- Path-finding: likelihood × impact ----------------------
export function findPaths(graph, { maxPaths = MAX_PATHS } = {}) {
  const { nodes, edges } = graph;
  const { entries, targets } = classifyEndpoints(nodes, edges);
  const targetSet = new Set(targets);
  const adj = new Map();
  for (const e of edges) {
    if (e.status !== 'live') continue;
    if (!adj.has(e.from)) adj.set(e.from, []);
    adj.get(e.from).push(e);
  }

  const paths = [];
  let expansions = 0;

  const walk = (id, visited, prob, nodeChain, edgeChain) => {
    if (expansions++ > MAX_EXPANSIONS) return;
    if (targetSet.has(id) && nodeChain.length > 1) {
      const impact = (SEVERITY_WEIGHT[nodes.get(id).severity || 'medium'] || 40) / 100;
      paths.push({
        nodes: [...nodeChain],
        edges: [...edgeChain],
        likelihood: Number(prob.toFixed(3)),
        risk: Math.round(100 * prob * impact),
      });
    }
    for (const e of adj.get(id) || []) {
      if (visited.has(e.to)) continue;
      visited.add(e.to);
      nodeChain.push(e.to); edgeChain.push({ from: e.from, to: e.to });
      walk(e.to, visited, prob * stepProbability(e, nodes.get(e.to)), nodeChain, edgeChain);
      nodeChain.pop(); edgeChain.pop();
      visited.delete(e.to);
    }
  };

  for (const en of entries) walk(en, new Set([en]), 1, [en], []);
  paths.sort((a, b) => b.risk - a.risk);
  return { paths: paths.slice(0, maxPaths), entries, targets, truncated: expansions > MAX_EXPANSIONS };
}

// ---- Blast radius: severity-weighted target reachability ----
export function blastRadius(graph) {
  const { nodes, edges } = graph;
  const { targets } = classifyEndpoints(nodes, edges);
  const targetSet = new Set(targets);
  const total = targets.reduce((s, t) => s + (SEVERITY_WEIGHT[nodes.get(t).severity || 'medium'] || 0), 0) || 1;
  const adj = new Map();
  for (const e of edges) {
    if (e.status !== 'live') continue;
    if (!adj.has(e.from)) adj.set(e.from, []);
    adj.get(e.from).push(e);
  }
  const out = new Map();
  for (const [id] of nodes) {
    const seen = new Set([id]);
    const stack = [id];
    let w = 0; const hit = [];
    while (stack.length) {
      for (const e of adj.get(stack.pop()) || []) {
        if (seen.has(e.to)) continue;
        seen.add(e.to); stack.push(e.to);
        if (targetSet.has(e.to)) { w += SEVERITY_WEIGHT[nodes.get(e.to).severity || 'medium'] || 0; hit.push(e.to); }
      }
    }
    out.set(id, { pct: Math.round((100 * w) / total), targets: hit });
  }
  return out;
}

// ---- Remediation simulation ---------------------------------
export function simulateRemediation(data, nodeId) {
  const key = (p) => p.nodes.join('>');
  const before = findPaths(resolveGraph(data));
  const pruned = {
    ...data,
    findings: (data.findings || []).filter((f) => f.id !== nodeId),
    relationships: (data.relationships || []).filter((r) => r.from !== nodeId && r.to !== nodeId),
  };
  const after = findPaths(resolveGraph(pruned));
  const surviving = new Set(after.paths.map(key));
  return {
    killedPaths: before.paths.filter((p) => !surviving.has(key(p))),
    riskBefore: before.paths[0]?.risk ?? 0,
    riskAfter: after.paths[0]?.risk ?? 0,
  };
}