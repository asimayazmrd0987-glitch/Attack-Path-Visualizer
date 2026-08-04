import React, { useState, useMemo, useRef } from "react";
import { X, ChevronRight, Upload, RotateCcw, AlertTriangle, Download, ShieldCheck, FileText, Crosshair, Filter } from "lucide-react";
import { SEVERITY, DEFAULT_SEVERITY, severityColor, severitySymbol } from "./lib/constants.js";
import { layerNodes, findPaths, findChokePoints, validateFindingsFile } from "./lib/graph.js";
import { parseNmapXml, parseTrivyJson, parseCsvFindings } from "./lib/adapters.js";
import demoData from "./data/demoFindings.json";

const COLORS = {
  bg: "#0B141B",
  panel: "#101A22",
  panel2: "#141F28",
  grid: "#182530",
  border: "#233240",
  borderStrong: "#33475A",
  textPrimary: "#DCE6EC",
  textMuted: "#6E828F",
  textFaint: "#4A5A66",
  accent: "#3DDBD9",
  accentDim: "#3DDBD933",
  warn: "#FFA53E",
  safe: "#5FBF8F",
};

function edgeKey(a, b) {
  return a + "->" + b;
}

export default function App() {
  const [findings, setFindings] = useState(demoData.findings);
  const [relationships, setRelationships] = useState(demoData.relationships);
  const [source, setSource] = useState(demoData.source || "demo data");
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedPath, setSelectedPath] = useState(null);
  const [remediated, setRemediated] = useState(new Set());
  const [importError, setImportError] = useState(null);
  const [activeTab, setActiveTab] = useState("all"); // all | entry | vuln | pivot | target
  const fileInputRef = useRef(null);

  const findingById = useMemo(() => Object.fromEntries(findings.map((f) => [f.id, f])), [findings]);

  const filteredFindings = useMemo(() => {
    if (activeTab === "all") return findings;
    return findings.filter((f) => f.type === activeTab);
  }, [findings, activeTab]);

  const layout = useMemo(() => layerNodes(findings, relationships), [findings, relationships]);

  const paths = useMemo(
    () => findPaths(findings, relationships),
    [findings, relationships]
  );

  const chokePoints = useMemo(
    () => findChokePoints(findings, paths, remediated),
    [findings, paths, remediated]
  );

  const pathStatus = useMemo(() => {
    const status = {};
    for (const p of paths) status[p.id] = p.nodes.some((n) => remediated.has(n)) ? "blocked" : "open";
    return status;
  }, [paths, remediated]);

  const openRisk = useMemo(() => {
    const open = paths.filter((p) => pathStatus[p.id] === "open");
    if (open.length === 0) return 0;
    return Math.round(open.reduce((s, p) => s + p.risk, 0) / open.length);
  }, [paths, pathStatus]);

  const highlightNodeSet = useMemo(() => {
    if (!selectedPath) return null;
    const p = paths.find((p) => p.id === selectedPath);
    return p ? new Set(p.nodes) : null;
  }, [selectedPath, paths]);

  const highlightEdgeSet = useMemo(() => {
    if (!selectedPath) return null;
    const p = paths.find((p) => p.id === selectedPath);
    if (!p) return null;
    const set = new Set();
    for (let i = 0; i < p.nodes.length - 1; i++) set.add(edgeKey(p.nodes[i], p.nodes[i + 1]));
    return set;
  }, [selectedPath, paths]);

  function toggleRemediated(id) {
    setRemediated((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleImportClick() {
    fileInputRef.current?.click();
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const rawContent = String(reader.result).trim();
        let data;

        if (file.name.endsWith(".xml") || rawContent.startsWith("<")) {
          data = parseNmapXml(rawContent);
        } else if (file.name.endsWith(".csv") || (!rawContent.startsWith("{") && rawContent.includes(","))) {
          data = parseCsvFindings(rawContent);
        } else {
          const parsed = JSON.parse(rawContent);
          if (parsed.Results && Array.isArray(parsed.Results)) {
            data = parseTrivyJson(parsed);
          } else {
            const errors = validateFindingsFile(parsed);
            if (errors.length) {
              setImportError(errors.slice(0, 4).join(" "));
              return;
            }
            data = parsed;
          }
        }

        setFindings(data.findings);
        setRelationships(data.relationships);
        setSource(data.source || file.name);
        setSelectedNode(null);
        setSelectedPath(null);
        setRemediated(new Set());
        setImportError(null);
      } catch (err) {
        setImportError("Import failed: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }


  function loadDemo() {
    setFindings(demoData.findings);
    setRelationships(demoData.relationships);
    setSource(demoData.source || "demo data");
    setSelectedNode(null);
    setSelectedPath(null);
    setRemediated(new Set());
    setImportError(null);
  }

  function downloadExample() {
    const blob = new Blob([JSON.stringify(demoData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "example-findings.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const selected = selectedNode ? findingById[selectedNode] : null;
  const critCount = findings.filter((n) => n.severity === "critical" && !remediated.has(n.id)).length;
  const openPaths = paths.filter((p) => pathStatus[p.id] === "open").length;

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", fontFamily: "'IBM Plex Sans', sans-serif", color: COLORS.textPrimary, padding: "28px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        @keyframes pulseGlow { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }
        @keyframes dashFlow { to { stroke-dashoffset: -24; } }
        .pulseCrit circle.ring { animation: pulseGlow 1.8s ease-in-out infinite; }
        .flowEdge { stroke-dasharray: 6 6; animation: dashFlow 1.1s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .pulseCrit circle.ring { animation: none; }
          .flowEdge { animation: none; }
        }
        .nodeGroup { cursor: pointer; }
        .pathRow:hover { border-color: ${COLORS.borderStrong} !important; }
        .toolbarBtn { display: flex; align-items: center; gap: 6px; font-size: 11.5px; padding: 7px 11px; border-radius: 6px; cursor: pointer; font-family: 'IBM Plex Mono', monospace; border: 1px solid ${COLORS.border}; background: ${COLORS.panel2}; color: ${COLORS.textMuted}; }
        .toolbarBtn:hover { border-color: ${COLORS.borderStrong}; color: ${COLORS.textPrimary}; }
      `}</style>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "14px", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "12px", letterSpacing: "2px", color: COLORS.accent, marginBottom: "6px" }}>
            ATTACK SURFACE // {source.toUpperCase()}
          </div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "22px", fontWeight: 600 }}>Attack path visualizer</div>
          <div style={{ fontSize: "13px", color: COLORS.textMuted, marginTop: "4px" }}>
            Import your own findings, or explore the bundled demo data below.
          </div>
        </div>
        <div style={{ display: "flex", gap: "14px" }}>
          <StatCard label="Composite risk" value={openRisk} accent={openRisk > 80 ? COLORS.warn : openRisk > 60 ? "#FF5C5C" : COLORS.safe} />
          <StatCard label="Open critical vulns" value={critCount} accent="#FF5C5C" />
          <StatCard label="Active predicted paths" value={openPaths + " / " + paths.length} accent={COLORS.accent} />
        </div>
      </div>

      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
        <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleFile} style={{ display: "none" }} />
        <button className="toolbarBtn" onClick={handleImportClick}><Upload size={13} /> Import findings JSON</button>
        <button className="toolbarBtn" onClick={loadDemo}><RotateCcw size={13} /> Load demo data</button>
        <button className="toolbarBtn" onClick={downloadExample}><Download size={13} /> Download example format</button>
      </div>

      {importError && (
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-start", background: "#3A1F1F", border: "1px solid #5C2E2E", color: "#FFB4B4", borderRadius: "6px", padding: "10px 12px", fontSize: "12px", marginBottom: "14px" }}>
          <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: "1px" }} />
          <div>Import failed: {importError} See docs/FINDINGS_FORMAT.md for the expected shape.</div>
        </div>
      )}
      {layout.cyclic && (
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-start", background: "#3A311A", border: "1px solid #5C4E2E", color: "#F2D673", borderRadius: "6px", padding: "10px 12px", fontSize: "12px", marginBottom: "14px" }}>
          <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: "1px" }} />
          <div>This dataset contains a relationship cycle. Layout for the affected nodes is a best-effort fallback, not a precise attack order.</div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "260px 1fr 300px", gap: "16px" }}>
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px", maxHeight: "640px", overflowY: "auto" }}>
          <SectionLabel>Discovered assets ({filteredFindings.length}/{findings.length})</SectionLabel>
          <div style={{ display: "flex", gap: "4px", marginTop: "8px", marginBottom: "8px", flexWrap: "wrap" }}>
            {["all", "entry", "vuln", "pivot", "target"].map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                style={{
                  padding: "3px 6px", fontSize: "10px", borderRadius: "4px",
                  background: activeTab === t ? COLORS.accentDim : "transparent",
                  border: `1px solid ${activeTab === t ? COLORS.accent : COLORS.border}`,
                  color: activeTab === t ? COLORS.accent : COLORS.textMuted,
                  cursor: "pointer", fontFamily: "'IBM Plex Mono', monospace"
                }}
              >
                {t.toUpperCase()}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "6px" }}>
            {filteredFindings.map((n) => (
              <div
                key={n.id}
                onClick={() => setSelectedNode(n.id)}
                style={{
                  display: "flex", alignItems: "center", gap: "8px", padding: "7px 8px",
                  borderRadius: "6px", cursor: "pointer",
                  background: selectedNode === n.id ? COLORS.panel2 : "transparent",
                  border: `1px solid ${selectedNode === n.id ? COLORS.borderStrong : "transparent"}`,
                  opacity: remediated.has(n.id) ? 0.45 : 1,
                }}
              >
                <span
                  title={`${n.severity} severity`}
                  style={{
                    fontSize: "10px", width: "12px", height: "12px", display: "inline-flex",
                    alignItems: "center", justifyContent: "center",
                    color: remediated.has(n.id) ? COLORS.safe : severityColor(n.severity), flexShrink: 0
                  }}
                >
                  {remediated.has(n.id) ? "✓" : severitySymbol(n.severity)}
                </span>
                <span style={{ fontSize: "12px", lineHeight: 1.3 }}>{n.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px", position: "relative", overflow: "hidden" }}>
          <SectionLabel>Auto-generated exploit chain ({layout.tierCount} stage{layout.tierCount === 1 ? "" : "s"})</SectionLabel>
          <svg viewBox="0 0 1020 600" width="100%" style={{ display: "block", marginTop: "10px" }}>
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M2 1L8 5L2 9" fill="none" stroke={COLORS.borderStrong} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
              <marker id="arrowActive" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M2 1L8 5L2 9" fill="none" stroke={COLORS.accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
            </defs>

            {Array.from({ length: 18 }).map((_, i) =>
              Array.from({ length: 11 }).map((_, j) => (
                <circle key={i + "-" + j} cx={30 + i * 58} cy={30 + j * 58} r="1" fill={COLORS.grid} />
              ))
            )}

            {layout.edges.map(({ from, to }) => {
              const a = layout.positions[from], b = layout.positions[to];
              if (!a || !b) return null;
              const active = highlightEdgeSet && highlightEdgeSet.has(edgeKey(from, to));
              const dimmed = highlightEdgeSet && !active;
              const blocked = remediated.has(from) || remediated.has(to);
              const midx = (a.x + b.x) / 2 + 40;
              return (
                <path
                  key={from + to}
                  d={`M${a.x + 26} ${a.y} C ${midx} ${a.y}, ${midx} ${b.y}, ${b.x - 26} ${b.y}`}
                  fill="none"
                  stroke={active ? COLORS.accent : blocked ? COLORS.textFaint : COLORS.borderStrong}
                  strokeWidth={active ? 2 : 1.2}
                  strokeDasharray={blocked ? "3 4" : undefined}
                  opacity={dimmed ? 0.18 : blocked ? 0.35 : 0.85}
                  className={active ? "flowEdge" : undefined}
                  markerEnd={active ? "url(#arrowActive)" : "url(#arrow)"}
                />
              );
            })}

            {findings.map((n) => {
              const pos = layout.positions[n.id];
              if (!pos) return null;
              const isSelected = selectedNode === n.id;
              const isRemediated = remediated.has(n.id);
              const dimmed = highlightNodeSet && !highlightNodeSet.has(n.id);
              const color = isRemediated ? COLORS.safe : severityColor(n.severity);
              const isTarget = n.type === "target";
              return (
                <g
                  key={n.id}
                  className={"nodeGroup" + (n.severity === "critical" && !isRemediated ? " pulseCrit" : "")}
                  opacity={dimmed ? 0.25 : 1}
                  onClick={() => setSelectedNode(n.id)}
                >
                  {n.severity === "critical" && !isRemediated && (
                    <circle className="ring" cx={pos.x} cy={pos.y} r="20" fill="none" stroke={color} strokeWidth="1" opacity="0.5" />
                  )}
                  <circle
                    cx={pos.x} cy={pos.y} r={isTarget ? 22 : 18}
                    fill={COLORS.panel2}
                    stroke={isSelected ? COLORS.accent : color}
                    strokeWidth={isSelected ? 2.5 : isTarget ? 2 : 1.5}
                  />
                  {isRemediated ? (
                    <path d={`M${pos.x - 6} ${pos.y} l4 4 l8 -9`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <text
                      x={pos.x} y={pos.y + 4} textAnchor="middle"
                      fontSize="11" fontWeight="bold" fill={color}
                      fontFamily="'IBM Plex Mono', monospace"
                    >
                      {severitySymbol(n.severity)}
                    </text>
                  )}
                  <text x={pos.x} y={pos.y + (isTarget ? 38 : 34)} textAnchor="middle" fontSize="11" fill={dimmed ? COLORS.textFaint : COLORS.textPrimary} fontFamily="'IBM Plex Mono', monospace">
                    {n.label.length > 20 ? n.label.slice(0, 19) + "\u2026" : n.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px", minHeight: "180px" }}>
            <SectionLabel>Node detail</SectionLabel>
            {!selected ? (
              <div style={{ fontSize: "12px", color: COLORS.textMuted, marginTop: "10px", lineHeight: 1.5 }}>
                Select a node in the graph or asset list to inspect it.
              </div>
            ) : (
              <div style={{ marginTop: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ fontSize: "13px", fontWeight: 500, lineHeight: 1.3, maxWidth: "200px" }}>{selected.label}</div>
                  <X size={14} color={COLORS.textMuted} style={{ cursor: "pointer", flexShrink: 0 }} onClick={() => setSelectedNode(null)} />
                </div>
                <Badge color={remediated.has(selected.id) ? COLORS.safe : severityColor(selected.severity)} text={remediated.has(selected.id) ? "Remediated" : (SEVERITY[selected.severity]?.label || SEVERITY[DEFAULT_SEVERITY].label)} />
                <div style={{ fontSize: "12px", color: COLORS.textMuted, marginTop: "10px", lineHeight: 1.5 }}>{selected.description || "No description provided."}</div>

                <div style={{ marginTop: "12px", padding: "10px", background: COLORS.panel2, borderRadius: "6px", border: `1px solid ${COLORS.border}` }}>
                  <div style={{ fontSize: "10px", color: COLORS.accent, fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "1px" }}>PREDICTED NEXT MOVE</div>
                  <div style={{ fontSize: "12px", marginTop: "4px" }}>{selected.predictedNext || "Not provided in this dataset."}</div>
                  {typeof selected.confidence === "number" && (
                    <div style={{ fontSize: "11px", color: COLORS.textMuted, marginTop: "3px" }}>Confidence: {selected.confidence}%</div>
                  )}
                </div>

                {selected.type !== "target" && (
                  <button
                    onClick={() => toggleRemediated(selected.id)}
                    style={{
                      marginTop: "12px", width: "100%", padding: "8px", borderRadius: "6px",
                      border: `1px solid ${remediated.has(selected.id) ? COLORS.border : COLORS.accent}`,
                      background: remediated.has(selected.id) ? "transparent" : COLORS.accentDim,
                      color: remediated.has(selected.id) ? COLORS.textMuted : COLORS.accent,
                      fontSize: "12px", cursor: "pointer", fontFamily: "'IBM Plex Sans', sans-serif",
                    }}
                  >
                    {remediated.has(selected.id) ? "Undo remediation" : "Mark as remediated"}
                  </button>
                )}
                {remediated.has(selected.id) && selected.remediation && (
                  <div style={{ fontSize: "11px", color: COLORS.textMuted, marginTop: "8px", lineHeight: 1.4 }}>{selected.remediation}</div>
                )}
              </div>
            )}
          </div>

          <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px" }}>
            <SectionLabel>Predicted attack paths ({paths.length})</SectionLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px", maxHeight: "220px", overflowY: "auto" }}>
              {paths.length === 0 && (
                <div style={{ fontSize: "12px", color: COLORS.textMuted, lineHeight: 1.5 }}>
                  No entry-to-target paths found in this dataset.
                </div>
              )}
              {paths.map((p) => {
                const blocked = pathStatus[p.id] === "blocked";
                const isSel = selectedPath === p.id;
                return (
                  <div
                    key={p.id}
                    className="pathRow"
                    onClick={() => setSelectedPath(isSel ? null : p.id)}
                    style={{
                      padding: "9px", borderRadius: "6px", cursor: "pointer",
                      border: `1px solid ${isSel ? COLORS.accent : COLORS.border}`,
                      background: isSel ? COLORS.panel2 : "transparent",
                      opacity: blocked ? 0.5 : 1,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "11px", fontFamily: "'IBM Plex Mono', monospace", color: blocked ? COLORS.safe : "#FF5C5C" }}>
                        {blocked ? "BLOCKED" : "RISK " + p.risk}
                      </span>
                      {!blocked && <ChevronRight size={13} color={COLORS.textMuted} />}
                    </div>
                    <div style={{ fontSize: "11.5px", marginTop: "4px", lineHeight: 1.4, textDecoration: blocked ? "line-through" : "none" }}>
                      {p.name}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px" }}>
            <SectionLabel>High-impact choke points</SectionLabel>
            <div style={{ fontSize: "11px", color: COLORS.textMuted, marginTop: "4px", marginBottom: "8px" }}>
              Nodes that block the maximum number of attack paths when remediated:
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "180px", overflowY: "auto" }}>
              {chokePoints.length === 0 ? (
                <div style={{ fontSize: "11px", color: COLORS.safe }}>All identified attack paths are currently remediated!</div>
              ) : (
                chokePoints.slice(0, 3).map((cp) => (
                  <div
                    key={cp.id}
                    onClick={() => setSelectedNode(cp.id)}
                    style={{
                      padding: "8px", borderRadius: "6px", background: COLORS.panel2,
                      border: `1px solid ${selectedNode === cp.id ? COLORS.accent : COLORS.border}`,
                      cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center"
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "11.5px", fontWeight: 500, color: COLORS.textPrimary }}>
                        {cp.finding?.label}
                      </div>
                      <div style={{ fontSize: "10px", color: COLORS.accent, fontFamily: "'IBM Plex Mono', monospace" }}>
                        Blocks {cp.pathsBlocked} path{cp.pathsBlocked > 1 ? "s" : ""} ({cp.percentageBlocked}%)
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleRemediated(cp.id);
                      }}
                      style={{
                        padding: "4px 8px", fontSize: "10px", borderRadius: "4px",
                        background: remediated.has(cp.id) ? "transparent" : COLORS.accentDim,
                        border: `1px solid ${COLORS.accent}`, color: COLORS.accent, cursor: "pointer",
                        fontFamily: "'IBM Plex Mono', monospace"
                      }}
                    >
                      {remediated.has(cp.id) ? "Undo" : "Remediate"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "10px 16px", minWidth: "110px" }}>
      <div style={{ fontSize: "10px", color: COLORS.textMuted, fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "1px" }}>{label.toUpperCase()}</div>
      <div style={{ fontSize: "20px", fontWeight: 600, color: accent, fontFamily: "'IBM Plex Mono', monospace", marginTop: "2px" }}>{value}</div>
    </div>
  );
}

function SectionLabel({ children }) {
  return (
    <div style={{ fontSize: "10px", color: COLORS.textMuted, fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "1.5px" }}>
      {String(children).toUpperCase()}
    </div>
  );
}

function Badge({ color, text }) {
  return (
    <span style={{
      display: "inline-block", marginTop: "8px", fontSize: "10px", padding: "2px 8px",
      borderRadius: "4px", background: color + "22", color: color, fontFamily: "'IBM Plex Mono', monospace",
      letterSpacing: "0.5px",
    }}>
      {text.toUpperCase()}
    </span>
  );
}
