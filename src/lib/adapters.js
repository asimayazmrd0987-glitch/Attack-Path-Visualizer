/**
 * Scanner Adapters for Attack Path Visualizer (APV)
 * Converts third-party vulnerability/scanner formats into the APV Findings Format v1.
 */

/**
 * Parses Nmap XML or Nmap-parsed JS object into APV findings & relationships.
 */
export function parseNmapXml(xmlText) {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, "text/xml");
  const parserError = xmlDoc.querySelector("parsererror");
  if (parserError) {
    throw new Error("Invalid XML file structure.");
  }

  const findings = [];
  const relationships = [];
  const hosts = xmlDoc.querySelectorAll("host");

  if (hosts.length === 0) {
    throw new Error("No <host> tags found in Nmap XML output.");
  }

  // Create an initial entry point for external attacker
  const internetNodeId = "entry-internet";
  findings.push({
    id: internetNodeId,
    label: "External Network (Internet)",
    type: "entry",
    severity: "low",
    description: "External network origin point for internet-facing scanning.",
    predictedNext: "Port scanning & service enumeration",
    confidence: 100,
    remediation: null,
  });

  hosts.forEach((host, hIdx) => {
    const addressEl = host.querySelector('address[addrtype="ipv4"]') || host.querySelector("address");
    const ip = addressEl ? addressEl.getAttribute("addr") : `Host-${hIdx + 1}`;

    const hostnames = Array.from(host.querySelectorAll("hostname"))
      .map((hn) => hn.getAttribute("name"))
      .filter(Boolean);
    const hostLabel = hostnames.length > 0 ? `${hostnames[0]} (${ip})` : ip;

    const ports = host.querySelectorAll("port");
    const openPorts = [];

    ports.forEach((portEl) => {
      const stateEl = portEl.querySelector("state");
      if (!stateEl || stateEl.getAttribute("state") !== "open") return;

      const portNum = portEl.getAttribute("portid");
      const proto = portEl.getAttribute("protocol") || "tcp";
      const serviceEl = portEl.querySelector("service");
      const serviceName = serviceEl ? serviceEl.getAttribute("name") || "unknown" : "unknown";
      const product = serviceEl ? serviceEl.getAttribute("product") || "" : "";
      const version = serviceEl ? serviceEl.getAttribute("version") || "" : "";
      const fullServiceStr = [serviceName, product, version].filter(Boolean).join(" ");

      const portNodeId = `nmap-${ip.replace(/[^a-zA-Z0-9]/g, "_")}-${portNum}`;
      let severity = "low";
      let type = "vuln";
      let predictedNext = "Service exploitation / fingerprinting";
      let confidence = 75;

      // Classify common critical/high risk ports
      if (["3389", "445", "22", "1433", "3306", "5432", "6379", "27017", "9200"].includes(portNum)) {
        severity = ["3389", "445"].includes(portNum) ? "critical" : "high";
        type = "entry";
        predictedNext = portNum === "3389" || portNum === "445" ? "Credential brute-force or lateral pivot" : "Database / Shell access attempt";
        confidence = 85;
      }

      findings.push({
        id: portNodeId,
        label: `${ip}:${portNum} (${serviceName})`,
        type,
        severity,
        description: `Open port ${portNum}/${proto} on ${hostLabel}. Service details: ${fullServiceStr || "No details"}.`,
        predictedNext,
        confidence,
        remediation: `Filter port ${portNum} at firewall or restrict access to trusted IPs.`,
      });

      relationships.push({
        from: internetNodeId,
        to: portNodeId,
      });

      openPorts.push({ portNodeId, portNum, serviceName });
    });

    // If host has multiple open ports, connect them to a host target node
    if (openPorts.length > 0) {
      const hostTargetId = `target-host-${ip.replace(/[^a-zA-Z0-9]/g, "_")}`;
      findings.push({
        id: hostTargetId,
        label: `Host Access: ${hostLabel}`,
        type: "target",
        severity: "high",
        description: `Compromise of internal host ${hostLabel} via open services.`,
        predictedNext: "Internal network privilege escalation & data harvesting",
        confidence: 90,
        remediation: "Harden OS configuration, isolate segment, monitor host logs.",
      });

      openPorts.forEach((p) => {
        relationships.push({
          from: p.portNodeId,
          to: hostTargetId,
        });
      });
    }
  });

  return {
    schemaVersion: "1.0",
    generatedAt: new Date().toISOString(),
    source: "Nmap XML Importer",
    findings,
    relationships,
  };
}

/**
 * Parses Trivy JSON vulnerability report into APV format.
 */
export function parseTrivyJson(trivyData) {
  if (!trivyData || !Array.isArray(trivyData.Results)) {
    throw new Error("Invalid Trivy JSON structure: expected 'Results' array.");
  }

  const findings = [];
  const relationships = [];
  const entryId = "trivy-entry";

  findings.push({
    id: entryId,
    label: "Container / Application Image",
    type: "entry",
    severity: "low",
    description: `Image Target: ${trivyData.ArtifactName || "Unknown Image"}`,
    predictedNext: "Exploitation of unpatched CVE vulnerabilities",
    confidence: 95,
    remediation: "Rebuild container image with updated base packages.",
  });

  const targetId = "trivy-target-root";
  findings.push({
    id: targetId,
    label: "Container Root Shell / RCE",
    type: "target",
    severity: "critical",
    description: "Arbitrary code execution inside container / host compromise.",
    predictedNext: "Container escape or cluster pivot",
    confidence: 90,
    remediation: "Enforce read-only root filesystem and non-root user execution.",
  });

  let vulnIdx = 0;
  trivyData.Results.forEach((result) => {
    const vulns = result.Vulnerabilities || [];

    vulns.slice(0, 15).forEach((v) => {
      vulnIdx++;
      const id = `trivy-${v.VulnerabilityID || vulnIdx}`;
      const sevLower = (v.Severity || "MEDIUM").toLowerCase();
      const severity = ["critical", "high", "medium", "low"].includes(sevLower) ? sevLower : "medium";

      findings.push({
        id,
        label: `${v.VulnerabilityID || "VULN"} (${v.PkgName || "pkg"})`,
        type: severity === "critical" ? "vuln" : "pivot",
        severity,
        cve: v.VulnerabilityID,
        description: `${v.Title || v.Description || "Vulnerability"} in ${v.PkgName} version ${v.InstalledVersion}. Fixed in ${v.FixedVersion || "N/A"}.`,
        predictedNext: severity === "critical" ? "Remote Code Execution (RCE)" : "Denial of Service or Memory Corruption",
        confidence: severity === "critical" ? 90 : 70,
        remediation: v.FixedVersion ? `Upgrade ${v.PkgName} to ${v.FixedVersion}.` : "Apply vendor mitigation workarounds.",
      });

      relationships.push({ from: entryId, to: id });
      relationships.push({ from: id, to: targetId });
    });
  });

  return {
    schemaVersion: "1.0",
    generatedAt: new Date().toISOString(),
    source: `Trivy (${trivyData.ArtifactName || "Container Scan"})`,
    findings,
    relationships,
  };
}

/**
 * Parses generic CSV text (headers: id, label, type, severity, description, connectsTo)
 */
export function parseCsvFindings(csvText) {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    throw new Error("CSV file must contain a header row and at least one data row.");
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/^["']|["']$/g, ""));
  const getCol = (row, name) => {
    const idx = headers.indexOf(name);
    return idx >= 0 && row[idx] ? row[idx].trim().replace(/^["']|["']$/g, "") : "";
  };

  const findings = [];
  const relationships = [];

  for (let i = 1; i < lines.length; i++) {
    // Basic CSV row split handling quotes
    const row = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || lines[i].split(",");
    const cleanedRow = row.map((r) => r.replace(/^["']|["']$/g, "").trim());

    const id = getCol(cleanedRow, "id") || `f-${i}`;
    const label = getCol(cleanedRow, "label") || `Finding ${i}`;
    const type = getCol(cleanedRow, "type") || "vuln";
    const severity = (getCol(cleanedRow, "severity") || "medium").toLowerCase();
    const description = getCol(cleanedRow, "description") || "";
    const predictedNext = getCol(cleanedRow, "predictednext") || getCol(cleanedRow, "nextmove") || "";
    const confidence = parseInt(getCol(cleanedRow, "confidence") || "75", 10);
    const remediation = getCol(cleanedRow, "remediation") || null;
    const cve = getCol(cleanedRow, "cve") || null;
    const connectsTo = getCol(cleanedRow, "connectsto") || getCol(cleanedRow, "target") || "";

    findings.push({
      id,
      label,
      type: ["entry", "vuln", "pivot", "privesc", "target"].includes(type) ? type : "vuln",
      severity: ["critical", "high", "medium", "low"].includes(severity) ? severity : "medium",
      description,
      predictedNext,
      confidence: isNaN(confidence) ? 70 : confidence,
      remediation,
      cve,
    });

    if (connectsTo) {
      connectsTo.split(";").forEach((targetId) => {
        const cleanTarget = targetId.trim();
        if (cleanTarget) {
          relationships.push({ from: id, to: cleanTarget });
        }
      });
    }
  }

  return {
    schemaVersion: "1.0",
    generatedAt: new Date().toISOString(),
    source: "CSV Importer",
    findings,
    relationships,
  };
}
