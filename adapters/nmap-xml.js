// ============================================================
// adapters/nmap-xml.js — Nmap XML → APV Findings Format v1
//
// TRANSPARENT HEURISTICS (keep in sync with docs/ADAPTERS.md):
//  • Every open port becomes one finding node.
//  • Node `type` is assigned by the port's typical attack role:
//      TARGET_PORTS (databases, LDAP, caches) → "target"
//      PIVOT_PORTS  (SMB/RPC/WinRM)           → "pivot"
//      all other reachable services           → "entry"
//  • NSE script evidence (--script vuln) creates "vuln" nodes
//    with real CVE ids when output says VULNERABLE; evidence-backed
//    nodes receive higher confidence (90) than port heuristics (50–80).
//  • Edges are created WITHIN a host only (entry→vuln→pivot→target).
//    Nmap alone cannot prove cross-host lateral movement; we do not
//    invent it. Cross-host chaining arrives with EDR/AD adapters.
//  • Severity comes from a fixed port-risk table. It is a triage
//    heuristic, NOT CVSS. The UI must say so.
// ============================================================

const PORT_RULES = {
  // port: [type, severity, baseConfidence, predictedNext, remediation]
  21:   ['entry',  'high',     65, 'Anonymous FTP login or brute force', 'Disable anonymous FTP; migrate to SFTP.'],
  22:   ['entry',  'medium',   60, 'SSH credential brute force / key reuse', 'Enforce key-only auth; rate-limit logins.'],
  23:   ['entry',  'high',     80, 'Plaintext credential capture', 'Retire Telnet; migrate to SSH.'],
  25:   ['entry',  'low',      50, 'Open relay / user enumeration', 'Verify relay is closed; restrict senders.'],
  80:   ['entry',  'medium',   60, 'Web-app attack surface (injection, auth flaws)', 'Run an authenticated web-app scan; enforce TLS.'],
  443:  ['entry',  'medium',   60, 'Web-app attack surface (injection, auth flaws)', 'Run an authenticated web-app scan; harden TLS config.'],
  88:   ['entry',  'medium',   60, 'Kerberos enumeration / kerberoasting', 'Audit SPNs; enforce AES; disable RC4.'],
  135:  ['pivot',  'high',     70, 'RPC enumeration and remote execution', 'Restrict RPC to management subnets.'],
  445:  ['pivot',  'high',     75, 'SMB lateral movement / share enumeration', 'Block 445 at segment boundaries; audit share ACLs.'],
  3389: ['entry',  'high',     80, 'RDP brute force / credential theft', 'VPN-only RDP with MFA; enforce NLA.'],
  5900: ['entry',  'high',     75, 'VNC brute force / weak password', 'Tunnel VNC over SSH; enforce strong credentials.'],
  5985: ['pivot',  'high',     75, 'WinRM remote command execution', 'Constrain WinRM via remoting policies.'],
  5986: ['pivot',  'high',     75, 'WinRM remote command execution', 'Constrain WinRM via remoting policies.'],
  389:  ['target', 'high',     70, 'LDAP directory enumeration', 'Disable anonymous LDAP binds.'],
  636:  ['target', 'high',     70, 'LDAP directory enumeration', 'Disable anonymous LDAP binds.'],
  1433: ['target', 'high',     75, 'DB brute force / SQL injection backend', 'Firewall DB to app tier only; rotate credentials.'],
  3306: ['target', 'high',     75, 'DB brute force / data exposure', 'Firewall DB to app tier only; rotate credentials.'],
  5432: ['target', 'high',     75, 'DB brute force / data exposure', 'Firewall DB to app tier only; rotate credentials.'],
  1521: ['target', 'high',     70, 'Oracle TNS enumeration', 'Restrict listener to app tier; patch TNS flaws.'],
  27017:['target', 'critical', 80, 'Unauthenticated Mongo data access', 'Enable auth; bind to private network only.'],
  6379: ['target', 'critical', 80, 'Unauthenticated Redis command access', 'Enable requirepass; bind privately; disable CONFIG.'],
  9200: ['target', 'critical', 80, 'Elasticsearch data exposure', 'Enable security features; restrict to internal.'],
};
const DEFAULT_RULE = ['entry', 'low', 50, 'Service enumeration / fingerprinting', 'Close the port unless a business need is documented.'];

const CRITICAL_SCRIPTS = new Set([
  'smb-vuln-ms17-010', 'smb-vuln-ms08-067', 'ssl-heartbleed',
  'http-vuln-cve2017-5638', 'smb-vuln-regsvc-dos',
]);

export function nmapXmlToFindings(xmlString) {
  const doc = new DOMParser().parseFromString(xmlString, 'text/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Not valid Nmap XML. Export with: nmap -oX scan.xml <targets>');
  }

  const findings = [];
  const relationships = [];
  const seen = new Set();
  const addFinding = (f) => { if (!seen.has(f.id)) { seen.add(f.id); findings.push(f); } };
  const addEdge = (from, to, technique) => {
    if (from !== to) relationships.push({ from, to, technique });
  };

  for (const host of Array.from(doc.querySelectorAll('host'))) {
    const status = host.querySelector('status')?.getAttribute('state');
    if (status && status !== 'up') continue;

    const ip = host.querySelector('address')?.getAttribute('addr') || 'unknown';
    const name = host.querySelector('hostname')?.getAttribute('name') || ip;

    const openPorts = Array.from(host.querySelectorAll('port'))
      .filter((p) => p.querySelector('state')?.getAttribute('state') === 'open');
    if (!openPorts.length) continue;

    const portSet = new Set(openPorts.map((p) => Number(p.getAttribute('portid'))));
    const nodes = { entry: [], pivot: [], target: [] };
    const vulnByPort = {};

    for (const port of openPorts) {
      const portNo = Number(port.getAttribute('portid'));
      const svc = port.querySelector('service');
      const svcName = svc?.getAttribute('name') || `tcp/${portNo}`;
      const product = svc?.getAttribute('product') || '';
      const version = svc?.getAttribute('version') || '';
      const [type, severity, conf, next, fix] = PORT_RULES[portNo] || DEFAULT_RULE;

      const id = `${ip}:${portNo}`;
      addFinding({
        id,
        label: `${svcName} :${portNo} (${name})`,
        type,
        severity,
        description: `nmap reports ${product ? `${product} ${version}`.trim() : 'an open service'} on ${ip}:${portNo}. Heuristic attack role: ${type}.`,
        predictedNext: next,
        confidence: conf,
        remediation: fix,
      });
      nodes[type].push(id);

      // ---- NSE evidence → vuln nodes (higher confidence: real evidence) ----
      for (const script of Array.from(port.querySelectorAll('script'))) {
        const sid = script.getAttribute('id') || '';
        const out = script.getAttribute('output') || '';
        if (!(/vuln/.test(sid) || out.includes('VULNERABLE'))) continue;

        const cve = (out.match(/CVE-\d{4}-\d{4,}/i) || [])[0] ||
          ((sid.match(/cve-?(\d{4})-?(\d+)/i) || []).slice(1).length === 2
            ? `CVE-${sid.match(/cve-?(\d{4})-?(\d+)/i)[1]}-${sid.match(/cve-?(\d{4})-?(\d+)/i)[2]}`
            : undefined);

        const vid = `${id}:${sid}`;
        addFinding({
          id: vid,
          label: `${sid} (${name})`,
          type: 'vuln',
          severity: CRITICAL_SCRIPTS.has(sid) ? 'critical' : 'high',
          description: `NSE script "${sid}" reported: ${out.slice(0, 220)}`,
          predictedNext: 'Remote exploitation attempt',
          confidence: 90,
          remediation: 'Patch or mitigate per vendor advisory.',
          ...(cve ? { cve } : {}),
        });
        addEdge(id, vid, 'exploitation');
        (vulnByPort[id] ||= []).push(vid);
      }
    }

    // ---- Kerberos + LDAP co-location → likely domain controller ----
    if (portSet.has(88) && (portSet.has(389) || portSet.has(636))) {
      const dcId = `${ip}:dc`;
      addFinding({
        id: dcId,
        label: `Likely domain controller (${name})`,
        type: 'target',
        severity: 'critical',
        description: `Kerberos (88) + LDAP (389/636) on ${ip} suggests an Active Directory domain controller.`,
        predictedNext: 'Kerberoasting / AS-REP roasting / ticket abuse',
        confidence: 70,
        remediation: 'Tiered AD admin model; disable RC4; audit SPNs.',
      });
      nodes.target.push(dcId);
    }

    // ---- Intra-host chains only. We never invent cross-host pivots. ----
    const { entry, pivot, target } = nodes;
    for (const e of entry) {
      const vulns = vulnByPort[e] || [];
      const sources = vulns.length ? vulns : [e];
      for (const s of sources) {
        for (const p of pivot) addEdge(s, p, 'lateral-movement');
        if (!pivot.length) for (const t of target) addEdge(s, t, 'direct-access');
      }
    }
    for (const p of pivot) for (const t of target) addEdge(p, t, 'lateral-movement');
  }

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    source: 'nmap-xml-adapter v1',
    findings,
    relationships,
  };
}