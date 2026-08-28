// ============================================================
// src/adapters/nmapXml.js — Nmap XML -> APV v2 format
// Turns real Nmap scans into Attack Path graphs.
// ============================================================

<div style={{ display: 'flex', gap: 14, padding: '6px 10px', fontSize: 11, color: '#9ca3af' }}>
  <span><span style={{ color: '#f97316' }}>—</span> open step</span>
  <span><span style={{ color: '#ef4444' }}>– –</span> blocked by your defense</span>
  <span><span style={{ color: '#9ca3af' }}>···</span> unverified</span>
  <span><span style={{ color: '#22d3ee' }}>—</span> selected path</span>
</div>
const PORT_RULES = {
  // port: [type, severity, confidence, predictedNext, remediation]
  21:   ['entry',  'high',     65, 'Anonymous FTP login or brute force', 'Disable anonymous FTP; migrate to SFTP.'],
  22:   ['entry',  'medium',   60, 'SSH credential brute force / key reuse', 'Enforce key-only auth; rate-limit logins.'],
  23:   ['entry',  'high',     80, 'Plaintext credential capture', 'Retire Telnet; migrate to SSH.'],
  80:   ['entry',  'medium',   60, 'Web-app attack surface', 'Run an authenticated web-app scan.'],
  443:  ['entry',  'medium',   60, 'Web-app attack surface', 'Run an authenticated web-app scan.'],
  88:   ['entry',  'medium',   60, 'Kerberos enumeration', 'Audit SPNs; enforce AES.'],
  135:  ['pivot',  'high',     70, 'RPC enumeration and remote execution', 'Restrict RPC to management subnets.'],
  445:  ['pivot',  'high',     75, 'SMB lateral movement / share enumeration', 'Block 445 at segment boundaries.'],
  3389: ['entry',  'high',     80, 'RDP brute force / credential theft', 'VPN-only RDP with MFA.'],
  5985: ['pivot',  'high',     75, 'WinRM remote command execution', 'Constrain WinRM via remoting policies.'],
  389:  ['target', 'high',     70, 'LDAP directory enumeration', 'Disable anonymous LDAP binds.'],
  636:  ['target', 'high',     70, 'LDAP directory enumeration', 'Disable anonymous LDAP binds.'],
  1433: ['target', 'high',     75, 'DB brute force / SQL injection backend', 'Firewall DB to app tier only.'],
  3306: ['target', 'high',     75, 'DB brute force / data exposure', 'Firewall DB to app tier only.'],
  27017:['target', 'critical', 80, 'Unauthenticated Mongo data access', 'Enable auth; bind to private network only.'],
  6379: ['target', 'critical', 80, 'Unauthenticated Redis command access', 'Enable requirepass; bind privately.'],
};
const DEFAULT_RULE = ['entry', 'low', 50, 'Service enumeration', 'Close the port unless a business need is documented.'];

export function nmapXmlToFindings(xmlString) {
  const doc = new DOMParser().parseFromString(xmlString, 'text/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Not valid Nmap XML. Export with: nmap -oX scan.xml <targets>');
  }

  const findings = [];
  const relationships = [];
  const seen = new Set();

  const addFinding = (f) => {
    if (!seen.has(f.id)) {
      seen.add(f.id);
      findings.push(f);
    }
  };
  const addEdge = (from, to, kind) => {
    if (from !== to) relationships.push({ from, to, kind });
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
        attributes: { port: portNo, noMfa: portNo === 3389 }, 
        description: `nmap reports ${product ? `${product} ${version}`.trim() : 'an open service'} on ${ip}:${portNo}.`,
        predictedNext: next, 
        confidence: conf,
        remediation: fix,
      });
      nodes[type].push(id);
    }

    // Kerberos + LDAP = likely Domain Controller
    if (portSet.has(88) && (portSet.has(389) || portSet.has(636))) {
      const dcId = `${ip}:dc`;
      addFinding({
        id: dcId,
        label: `Likely domain controller (${name})`,
        type: 'target',
        severity: 'critical',
        description: `Kerberos + LDAP on ${ip} suggests an Active Directory domain controller.`,
        remediation: 'Tiered AD admin model; disable RC4.',
      });
      nodes.target.push(dcId);
    }

    // Intra-host chains
    const { entry, pivot, target } = nodes;
    for (const e of entry) {
      for (const p of pivot) addEdge(e, p, 'lateral');
      if (!pivot.length) for (const t of target) addEdge(e, t, 'access');
    }
    for (const p of pivot) for (const t of target) addEdge(p, t, 'access');
  }

  return {
    schemaVersion: '2.0',
    generatedAt: new Date().toISOString(),
    source: 'nmap-xml-adapter',
    controls: [
      { id: 'ctl-mfa', label: 'MFA enforced on RDP', kind: 'mfa', active: false }
    ],
    findings,
    relationships,
  };
}