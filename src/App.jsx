import React, { useState, useMemo } from "react";
import { ShieldAlert, ShieldCheck, Radio, Target, Crosshair, X, Check, ChevronRight } from "lucide-react";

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
  critical: "#FF5C5C",
  high: "#FFA53E",
  medium: "#F2D673",
  safe: "#5FBF8F",
};

const SEV_COLOR = { critical: COLORS.critical, high: COLORS.high, medium: COLORS.medium };
const SEV_LABEL = { critical: "Critical", high: "High", medium: "Medium" };

const NODES = [
  { id: "e1", tier: 0, x: 90, y: 90, label: "Exposed RDP :3389", type: "entry", severity: "critical", desc: "Remote desktop port reachable from the internet with no MFA.", predicted: "Credential brute force", confidence: 91, remediation: "Restrict RDP to VPN-only access and enforce MFA." },
  { id: "e2", tier: 0, x: 90, y: 300, label: "Public S3 bucket", type: "entry", severity: "high", desc: "Storage bucket misconfigured with public list/read access.", predicted: "Bulk object enumeration", confidence: 84, remediation: "Set bucket policy to private, enable access logging." },
  { id: "e3", tier: 0, x: 90, y: 510, label: "Phishing-prone users", type: "entry", severity: "medium", desc: "Recent simulated phishing test showed a high click-through rate.", predicted: "Malicious macro delivery", confidence: 67, remediation: "Enroll flagged users in targeted awareness training." },

  { id: "a1", tier: 1, x: 300, y: 90, label: "RDP session hijacked", type: "vuln", severity: "critical", desc: "Weak local admin password allowed brute-force login success.", predicted: "Lateral pivot via SMB", confidence: 88, remediation: "Rotate local admin credentials, enable account lockout." },
  { id: "a2", tier: 1, x: 300, y: 300, label: "Leaked API key found", type: "vuln", severity: "critical", desc: "An access key with broad IAM scope was left in a bucket object.", predicted: "CI/CD runner takeover", confidence: 82, remediation: "Revoke key, scope future keys to least privilege." },
  { id: "a3", tier: 1, x: 300, y: 510, label: "Macro executed", type: "vuln", severity: "medium", desc: "A user opened an attachment that ran a malicious macro.", predicted: "Credential cache dump", confidence: 61, remediation: "Block macros from internet-sourced documents by policy." },

  { id: "b1", tier: 2, x: 510, y: 90, label: "Unpatched SMB jump host", type: "pivot", severity: "critical", desc: "Jump host missing a patch for a known remote-execution flaw.", predicted: "Domain credential harvesting", confidence: 85, remediation: "Apply pending SMB security patch, isolate jump host segment." },
  { id: "b2", tier: 2, x: 510, y: 300, label: "Overprivileged CI/CD runner", type: "pivot", severity: "high", desc: "Build runner's IAM role can assume higher-privilege cloud roles.", predicted: "IAM role chaining", confidence: 79, remediation: "Trim runner IAM policy to only the roles builds require." },
  { id: "b3", tier: 2, x: 510, y: 510, label: "Cached domain creds", type: "pivot", severity: "high", desc: "Stale cached domain credentials found on the compromised workstation.", predicted: "Kerberoasting attempt", confidence: 73, remediation: "Force credential cache clear, shorten cache lifetime." },

  { id: "c1", tier: 3, x: 720, y: 190, label: "Domain admin via Kerberoasting", type: "privesc", severity: "critical", desc: "Weak service account password crackable offline from a ticket request.", predicted: "Full domain compromise", confidence: 90, remediation: "Rotate service account to a long random password, enable AES." },
  { id: "c2", tier: 3, x: 720, y: 410, label: "Cloud admin via role chaining", type: "privesc", severity: "critical", desc: "Chained role assumptions reach an account with org-wide admin scope.", predicted: "Full tenant compromise", confidence: 86, remediation: "Add permission boundaries, alert on cross-role assumption chains." },

  { id: "d1", tier: 4, x: 930, y: 130, label: "Customer PII database", type: "target", severity: "critical", desc: "Crown jewel asset: primary customer records store.", predicted: "Bulk data exfiltration", confidence: 94, remediation: "N/A — protect by closing upstream paths." },
  { id: "d2", tier: 4, x: 930, y: 400, label: "Production secrets vault", type: "target", severity: "critical", desc: "Crown jewel asset: holds production credentials and signing keys.", predicted: "Secrets exfiltration, full compromise", confidence: 92, remediation: "N/A — protect by closing upstream paths." },
];

const EDGES = [
  ["e1", "a1"], ["e2", "a2"], ["e3", "a3"],
  ["a1", "b1"], ["a2", "b2"], ["a3", "b3"],
  ["b1", "c1"], ["b3", "c1"], ["b2", "c2"],
  ["c1", "d1"], ["c1", "d2"], ["c2", "d2"],
];

const PATHS = [
  { id: "p1", name: "RDP brute force \u2192 domain admin \u2192 customer PII", nodes: ["e1", "a1", "b1", "c1", "d1"], risk: 92 },
  { id: "p2", name: "Bucket key leak \u2192 role chaining \u2192 secrets vault", nodes: ["e2", "a2", "b2", "c2", "d2"], risk: 87 },
  { id: "p3", name: "Phishing \u2192 cached creds \u2192 domain admin \u2192 secrets vault", nodes: ["e3", "a3", "b3", "c1", "d2"], risk: 78 },
];

const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]));

function edgeKey(a, b) {
  return a + "->" + b;
}

export default function AttackPathVisualizer() {
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedPath, setSelectedPath] = useState(null);
  const [remediated, setRemediated] = useState(new Set());

  const pathStatus = useMemo(() => {
    const status = {};
    for (const p of PATHS) {
      status[p.id] = p.nodes.some((n) => remediated.has(n)) ? "blocked" : "open";
    }
    return status;
  }, [remediated]);

  const openRisk = useMemo(() => {
    const open = PATHS.filter((p) => pathStatus[p.id] === "open");
    if (open.length === 0) return 0;
    return Math.round(open.reduce((s, p) => s + p.risk, 0) / open.length);
  }, [pathStatus]);

  const highlightNodeSet = useMemo(() => {
    if (!selectedPath) return null;
    const p = PATHS.find((p) => p.id === selectedPath);
    return p ? new Set(p.nodes) : null;
  }, [selectedPath]);

  const highlightEdgeSet = useMemo(() => {
    if (!selectedPath) return null;
    const p = PATHS.find((p) => p.id === selectedPath);
    if (!p) return null;
    const set = new Set();
    for (let i = 0; i < p.nodes.length - 1; i++) set.add(edgeKey(p.nodes[i], p.nodes[i + 1]));
    return set;
  }, [selectedPath]);

  function toggleRemediated(id) {
    setRemediated((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selected = selectedNode ? nodeById[selectedNode] : null;
  const critCount = NODES.filter((n) => n.severity === "critical" && !remediated.has(n.id)).length;
  const openPaths = PATHS.filter((p) => pathStatus[p.id] === "open").length;

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", fontFamily: "'IBM Plex Sans', sans-serif", color: COLORS.textPrimary, padding: "28px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        @keyframes sweep { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulseGlow { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }
        @keyframes dashFlow { to { stroke-dashoffset: -24; } }
        .sweepWrap { animation: sweep 14s linear infinite; transform-origin: center; }
        .pulseCrit circle.ring { animation: pulseGlow 1.8s ease-in-out infinite; }
        .flowEdge { stroke-dasharray: 6 6; animation: dashFlow 1.1s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .sweepWrap { animation: none; }
          .pulseCrit circle.ring { animation: none; }
          .flowEdge { animation: none; }
        }
        .nodeGroup { cursor: pointer; }
        .pathRow:hover { border-color: ${COLORS.borderStrong} !important; }
      `}</style>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "22px", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "12px", letterSpacing: "2px", color: COLORS.accent, marginBottom: "6px" }}>
            ATTACK SURFACE // SIMULATED SCAN
          </div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "22px", fontWeight: 600 }}>Attack path visualizer</div>
          <div style={{ fontSize: "13px", color: COLORS.textMuted, marginTop: "4px" }}>
            Demo data \u2014 illustrates chained exploit paths from entry points to crown-jewel assets.
          </div>
        </div>
        <div style={{ display: "flex", gap: "14px" }}>
          <StatCard label="Composite risk" value={openRisk} accent={openRisk > 80 ? COLORS.critical : openRisk > 60 ? COLORS.high : COLORS.safe} />
          <StatCard label="Open critical vulns" value={critCount} accent={COLORS.critical} />
          <StatCard label="Active predicted paths" value={openPaths + " / " + PATHS.length} accent={COLORS.accent} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "260px 1fr 300px", gap: "16px" }}>
        {/* Left: asset list */}
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px" }}>
          <SectionLabel>Discovered assets</SectionLabel>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "10px" }}>
            {NODES.map((n) => (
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
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: remediated.has(n.id) ? COLORS.safe : SEV_COLOR[n.severity], flexShrink: 0 }} />
                <span style={{ fontSize: "12px", lineHeight: 1.3 }}>{n.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Center: graph */}
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px", position: "relative", overflow: "hidden" }}>
          <SectionLabel>Predicted exploit chain</SectionLabel>
          <div style={{ position: "relative", height: "16px", marginTop: "10px", fontSize: "11px", color: COLORS.textFaint, fontFamily: "'IBM Plex Mono', monospace" }}>
            <TierLabel x={90}>Entry</TierLabel>
            <TierLabel x={300}>Initial access</TierLabel>
            <TierLabel x={510}>Lateral movement</TierLabel>
            <TierLabel x={720}>Privilege escalation</TierLabel>
            <TierLabel x={930}>Crown jewels</TierLabel>
          </div>
          <svg viewBox="0 0 1020 600" width="100%" style={{ display: "block", marginTop: "8px" }}>
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M2 1L8 5L2 9" fill="none" stroke={COLORS.borderStrong} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
              <marker id="arrowActive" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M2 1L8 5L2 9" fill="none" stroke={COLORS.accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
            </defs>

            {/* radar sweep, subtle */}
            <g className="sweepWrap" style={{ transformBox: "fill-box" }} opacity="0.12">
              <line x1="930" y1="265" x2="930" y2="40" stroke={COLORS.accent} strokeWidth="60" strokeLinecap="round" />
            </g>

            {/* grid dots */}
            {Array.from({ length: 18 }).map((_, i) =>
              Array.from({ length: 11 }).map((_, j) => (
                <circle key={i + "-" + j} cx={30 + i * 58} cy={30 + j * 58} r="1" fill={COLORS.grid} />
              ))
            )}

            {/* edges */}
            {EDGES.map(([from, to]) => {
              const a = nodeById[from], b = nodeById[to];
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

            {/* nodes */}
            {NODES.map((n) => {
              const isSelected = selectedNode === n.id;
              const isRemediated = remediated.has(n.id);
              const dimmed = highlightNodeSet && !highlightNodeSet.has(n.id);
              const color = isRemediated ? COLORS.safe : SEV_COLOR[n.severity] || COLORS.accent;
              const isTarget = n.type === "target";
              return (
                <g
                  key={n.id}
                  className={"nodeGroup" + (n.severity === "critical" && !isRemediated ? " pulseCrit" : "")}
                  opacity={dimmed ? 0.25 : 1}
                  onClick={() => setSelectedNode(n.id)}
                >
                  {n.severity === "critical" && !isRemediated && (
                    <circle className="ring" cx={n.x} cy={n.y} r="20" fill="none" stroke={color} strokeWidth="1" opacity="0.5" />
                  )}
                  <circle
                    cx={n.x} cy={n.y} r={isTarget ? 22 : 18}
                    fill={COLORS.panel2}
                    stroke={isSelected ? COLORS.accent : color}
                    strokeWidth={isSelected ? 2.5 : isTarget ? 2 : 1.5}
                  />
                  {isRemediated ? (
                    <path d={`M${n.x - 6} ${n.y} l4 4 l8 -9`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <circle cx={n.x} cy={n.y} r="4" fill={color} />
                  )}
                  <text x={n.x} y={n.y + (isTarget ? 38 : 34)} textAnchor="middle" fontSize="11" fill={dimmed ? COLORS.textFaint : COLORS.textPrimary} fontFamily="'IBM Plex Mono', monospace">
                    {n.label.length > 20 ? n.label.slice(0, 19) + "\u2026" : n.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: detail + paths */}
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
                <Badge color={remediated.has(selected.id) ? COLORS.safe : SEV_COLOR[selected.severity]} text={remediated.has(selected.id) ? "Remediated" : SEV_LABEL[selected.severity]} />
                <div style={{ fontSize: "12px", color: COLORS.textMuted, marginTop: "10px", lineHeight: 1.5 }}>{selected.desc}</div>

                <div style={{ marginTop: "12px", padding: "10px", background: COLORS.panel2, borderRadius: "6px", border: `1px solid ${COLORS.border}` }}>
                  <div style={{ fontSize: "10px", color: COLORS.accent, fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "1px" }}>PREDICTED NEXT MOVE</div>
                  <div style={{ fontSize: "12px", marginTop: "4px" }}>{selected.predicted}</div>
                  <div style={{ fontSize: "11px", color: COLORS.textMuted, marginTop: "3px" }}>Confidence: {selected.confidence}%</div>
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
                {remediated.has(selected.id) && (
                  <div style={{ fontSize: "11px", color: COLORS.textMuted, marginTop: "8px", lineHeight: 1.4 }}>{selected.remediation}</div>
                )}
              </div>
            )}
          </div>

          <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: "8px", padding: "14px" }}>
            <SectionLabel>Predicted attack paths</SectionLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px" }}>
              {PATHS.map((p) => {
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
                      <span style={{ fontSize: "11px", fontFamily: "'IBM Plex Mono', monospace", color: blocked ? COLORS.safe : COLORS.critical }}>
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

function TierLabel({ x, children }) {
  return <div style={{ position: "absolute", left: (x / 1020) * 100 + "%", top: 0, transform: "translateX(-50%)", whiteSpace: "nowrap" }}>{children}</div>;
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
