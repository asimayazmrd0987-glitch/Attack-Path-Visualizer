// Severity weighting used by the heuristic risk score in lib/graph.js,
// and the colors used throughout the UI. `weight` is 0-100 and is a
// simple illustrative heuristic, not a calibrated risk model -- see
// docs/FINDINGS_FORMAT.md for the full explanation of how risk scores
// are computed and their limitations.
export const SEVERITY = {
  critical: { color: "#FF5C5C", symbol: "▲", pattern: "grid", weight: 100, label: "Critical" },
  high: { color: "#FFA53E", symbol: "◆", pattern: "slash", weight: 70, label: "High" },
  medium: { color: "#F2D673", symbol: "■", pattern: "dots", weight: 40, label: "Medium" },
  low: { color: "#8FB6D9", symbol: "●", pattern: "solid", weight: 15, label: "Low" },
};

export const DEFAULT_SEVERITY = "medium";

export function severityColor(sev) {
  return (SEVERITY[sev] || SEVERITY[DEFAULT_SEVERITY]).color;
}

export function severitySymbol(sev) {
  return (SEVERITY[sev] || SEVERITY[DEFAULT_SEVERITY]).symbol;
}

export function severityWeight(sev) {
  return (SEVERITY[sev] || SEVERITY[DEFAULT_SEVERITY]).weight;
}

