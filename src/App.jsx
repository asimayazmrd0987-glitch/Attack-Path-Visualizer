// ============================================================
// src/App.jsx — APV v2 UI (simple version)
// Left: findings | Center: graph | Right: attack paths + detail
// Top: defense switches you can flip
// ============================================================
import { useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck, Upload, Download, RotateCcw, X } from 'lucide-react';
import { resolveGraph, computeLayers, findPaths, blastRadius } from './lib/graph.js';
import demoV1 from './data/demoFindings.json';
import demoV2 from './data/demoFindingsV2.json';

const SEV_COLOR = { critical: '#ef4444', high: '#f97316', medium: '#eab308', low: '#22c55e' };
const short = (s, n = 24) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');

export default function App() {
  const [data, setData] = useState(demoV2);
  const [removed, setRemoved] = useState([]);        // findings marked "fixed"
  const [selected, setSelected] = useState(null);   // node clicked
  const [highlight, setHighlight] = useState(null); // path clicked

  // hide findings marked as fixed
  const effective = useMemo(() => {
    const gone = new Set(removed);
    return {
      ...data,
      findings: (data.findings || []).filter((f) => !gone.has(f.id)),
      relationships: (data.relationships || []).filter((r) => !gone.has(r.from) && !gone.has(r.to)),
    };
  }, [data, removed]);

  // run the engine
  const graph = useMemo(() => resolveGraph(effective), [effective]);
  const { layers, cycle } = useMemo(() => computeLayers(graph.nodes, graph.edges), [graph]);
  const { paths } = useMemo(() => findPaths(graph), [graph]);
  const blast = useMemo(() => blastRadius(graph), [graph]);

  // simple left-to-right layout
  const layout = useMemo(() => {
    const byLayer = new Map();
    for (const [id, l] of layers) {
      if (!byLayer.has(l)) byLayer.set(l, []);
      byLayer.get(l).push(id);
    }
    const pos = new Map();
    let maxRows = 1;
    for (const [l, ids] of byLayer) {
      maxRows = Math.max(maxRows, ids.length);
      ids.forEach((id, i) => pos.set(id, { x: 40 + l * 240, y: 60 + i * 100 }));
    }
    const maxLayer = Math.max(0, ...Array.from(layers.values()));
    return { pos, width: 40 + (maxLayer + 1) * 240 + 160, height: 60 + maxRows * 100 + 60 };
  }, [layers]);

  const topRisk = paths[0]?.risk ?? 0;
  const selNode = selected ? graph.nodes.get(selected) : null;
  const highlighted = highlight != null ? paths[highlight] : null;

  const toggleControl = (cid) =>
    setData((d) => ({
      ...d,
      controls: (d.controls || []).map((c) => (c.id === cid ? { ...c, active: !c.active } : c)),
    }));

  const importJson = async (file) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.findings)) throw new Error('no findings array');
      setData(parsed); setRemoved([]); setSelected(null); setHighlight(null);
    } catch (e) {
      alert('Could not read that file: ' + e.message);
    }
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'apv-findings.json';
    a.click();
  };

  return (
    <div style={S.root}>
      {/* top bar */}
      <header style={S.bar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={18} color="#22c55e" />
          <strong>Attack Path Visualizer</strong>
          <span style={S.muted}>v2</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ ...S.pill, color: topRisk > 60 ? '#ef4444' : topRisk > 25 ? '#f97316' : '#22c55e', borderColor: 'currentcolor' }}>
            <ShieldAlert size={13} /> top path risk: {topRisk}
          </span>
          <label style={S.btn}>
            <Upload size={13} /> Import JSON
            <input hidden type="file" accept=".json" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
          </label>
          <button style={S.btn} onClick={() => { setData(demoV2); setRemoved([]); }}>v2 demo</button>
          <button style={S.btn} onClick={() => { setData(demoV1); setRemoved([]); }}>v1 demo</button>
          <button style={S.btn} onClick={download}><Download size={13} /> Export</button>
        </div>
      </header>

      {/* defense switches */}
      {((data.controls || []).length > 0 || removed.length > 0) && (
        <div style={S.controls}>
          <span style={S.muted}>Your defenses (click to flip):</span>
          {(data.controls || []).map((c) => (
            <button key={c.id} onClick={() => toggleControl(c.id)}
              style={{ ...S.pill, color: c.active ? '#22c55e' : '#9ca3af', borderColor: 'currentcolor', background: 'none', cursor: 'pointer' }}>
              {c.active ? 'ON' : 'OFF'} — {c.label}
            </button>
          ))}
          {removed.map((id) => (
            <button key={id}
              style={{ ...S.pill, color: '#22d3ee', borderColor: 'currentcolor', background: 'none', cursor: 'pointer' }}
              onClick={() => setRemoved(removed.filter((r) => r !== id))}>
              <RotateCcw size={12} /> fixed: {short(id, 16)} <X size={12} />
            </button>
          ))}
        </div>
      )}
       
      {cycle && <div style={S.warn}>Warning: relationships contain a loop. Showing best-effort layout.</div>}

      {/* three panels */}
      <div style={S.main}>
        {/* left: findings */}
        <aside style={S.panel}>
          <h3 style={S.h}>Findings ({effective.findings.length})</h3>
          {effective.findings.map((f) => (
            <button key={f.id} onClick={() => setSelected(f.id)}
              style={{ ...S.row, borderColor: SEV_COLOR[f.severity || 'medium'] }}>
              <span style={{ ...S.dot, background: SEV_COLOR[f.severity || 'medium'] }} />
              <span style={{ flex: 1, textAlign: 'left' }}>{short(f.label, 26)}</span>
            </button>
          ))}
        </aside>

        {/* center: graph */}
        <div style={{ ...S.panel, overflow: 'auto', flex: 1, width: 'auto' }}>
          <svg viewBox={`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="xMinYMid meet"
              style={{ width: '100%', height: '100%', minWidth: 900 }}>
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#9ca3af" />
              </marker>
            </defs>

            {/* lines */}
            {graph.edges.map((e, i) => {
              const a = layout.pos.get(e.from), b = layout.pos.get(e.to);
              if (!a || !b) return null;
              const inPath = highlighted?.edges?.some((pe) => pe.from === e.from && pe.to === e.to);
              const stroke = inPath ? '#22d3ee' : e.status === 'blocked' ? '#ef4444' : e.status === 'unverified' ? '#9ca3af' : '#f97316';
              return (
                <line key={i}
                  x1={a.x + 170} y1={a.y + 28} x2={b.x - 6} y2={b.y + 28}
                  stroke={stroke} strokeWidth={inPath ? 3 : 1.5}
                  strokeDasharray={e.status === 'blocked' ? '6 4' : e.status === 'unverified' ? '2 4' : undefined}
                  opacity={e.status === 'blocked' ? 0.45 : 0.9}
                  markerEnd="url(#arrow)" />
              );
            })}

            {/* boxes */}
            {effective.findings.map((f) => {
              const p = layout.pos.get(f.id);
              if (!p) return null;
              const b = blast.get(f.id);
              return (
                <g key={f.id} transform={`translate(${p.x},${p.y})`} onClick={() => setSelected(f.id)} style={{ cursor: 'pointer' }}>
                  <rect width={170} height={56} rx={10} fill="#1c2230"
                    stroke={selected === f.id ? '#22d3ee' : SEV_COLOR[f.severity || 'medium']}
                    strokeWidth={selected === f.id ? 2.5 : 1.5} />
                  <text x={10} y={22} fill="#e5e7eb" fontSize={11} fontWeight={600}>{short(f.label, 26)}</text>
                  <text x={10} y={40} fill="#9ca3af" fontSize={10}>{f.severity || 'medium'} • blast {b?.pct ?? 0}%</text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* right: paths + detail */}
        <aside style={S.panel}>
          <h3 style={S.h}>Attack paths ({paths.length})</h3>
          {paths.map((p, i) => (
            <button key={i} onClick={() => setHighlight(i)}
              style={{ ...S.row, borderColor: highlight === i ? '#22d3ee' : '#2a3242', flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                <b>#{i + 1} risk {p.risk}</b>
                <span style={S.muted}>{Math.round(p.likelihood * 100)}% likely</span>
              </span>
              <span style={{ color: '#9ca3af', fontSize: 11, textAlign: 'left' }}>
                {p.nodes.map((id) => short(graph.nodes.get(id)?.label || id, 14)).join(' → ')}
              </span>
            </button>
          ))}
          {paths.length === 0 && <p style={S.muted}>No open attack paths. Good.</p>}

          {selNode && (
            <div style={S.detail}>
              <h3 style={S.h}>{short(selNode.label, 30)}</h3>
              <p style={S.p}>{selNode.description || 'No description.'}</p>
              {selNode.remediation && <p style={{ ...S.p, color: '#22c55e' }}>Fix: {selNode.remediation}</p>}
              <p style={S.p}>If this falls, <b>{blast.get(selNode.id)?.pct ?? 0}%</b> of your crown jewels become reachable.</p>
              <button style={{ ...S.btn, color: '#ef4444', borderColor: '#ef4444' }}
                onClick={() => { setRemoved([...removed, selNode.id]); setSelected(null); }}>
                Mark as fixed (removes it)
              </button>
            </div>
          )}
        </aside>
      </div>

      <style>{`
        body { margin: 0; background: #0f1420; color: #e5e7eb; font-family: system-ui, sans-serif; }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}

// simple inline styles
const S = {
  root: { minHeight: '100vh', display: 'flex', flexDirection: 'column' },
  bar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #2a3242', flexWrap: 'wrap', gap: 8 },
  controls: { display: 'flex', gap: 8, alignItems: 'center', padding: '8px 14px', borderBottom: '1px solid #2a3242', flexWrap: 'wrap' },
  warn: { padding: '6px 14px', background: '#7c2d12', color: '#fed7aa', fontSize: 12 },
  main: { display: 'flex', gap: 10, padding: 10, flex: 1, minHeight: 0 },
  panel: { background: '#151b29', border: '1px solid #2a3242', borderRadius: 12, padding: 10, width: 260, overflowY: 'auto' },
  h: { margin: '4px 0 8px', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: '#9ca3af' },
  row: { display: 'flex', gap: 8, alignItems: 'center', background: '#1c2230', border: '1px solid #2a3242', borderLeftWidth: 4, borderRadius: 8, padding: '6px 8px', color: '#e5e7eb', marginBottom: 6, cursor: 'pointer', fontSize: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  btn: { display: 'inline-flex', gap: 6, alignItems: 'center', background: 'none', border: '1px solid #2a3242', color: '#e5e7eb', borderRadius: 8, padding: '5px 10px', fontSize: 12, cursor: 'pointer' },
  pill: { display: 'inline-flex', gap: 6, alignItems: 'center', border: '1px solid', borderRadius: 999, padding: '3px 10px', fontSize: 11 },
  muted: { color: '#9ca3af', fontSize: 12 },
  detail: { marginTop: 12, borderTop: '1px solid #2a3242', paddingTop: 8 },
  p: { fontSize: 12, color: '#cbd5e1', lineHeight: 1.5 },
};