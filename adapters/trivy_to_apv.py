#!/usr/bin/env python3
"""
Trivy JSON to Attack Path Visualizer (APV) Converter
Converts Trivy JSON scan output into APV findings JSON format (docs/FINDINGS_FORMAT.md).
"""

import sys
import json
from datetime import datetime

def convert_trivy(trivy_path):
    with open(trivy_path, 'r') as f:
        trivy_data = json.load(f)

    findings = []
    relationships = []

    entry_id = "trivy-entry"
    target_id = "trivy-target-root"

    findings.append({
        "id": entry_id,
        "label": "Container Image Entrypoint",
        "type": "entry",
        "severity": "low",
        "description": f"Container scan target: {trivy_data.get('ArtifactName', 'Image')}",
        "predictedNext": "Exploitation of image vulnerability vulnerabilities",
        "confidence": 95,
        "remediation": "Update base image and rebuild packages."
    })

    findings.append({
        "id": target_id,
        "label": "Container Root RCE",
        "type": "target",
        "severity": "critical",
        "description": "Full container control / host cluster pivot point.",
        "predictedNext": "Kubernetes API token extraction",
        "confidence": 90,
        "remediation": None
    })

    results = trivy_data.get('Results', [])
    for result in results:
        vulns = result.get('Vulnerabilities', [])
        for v in vulns[:20]:  # Cap top vulnerabilities for clear visualization
            cve = v.get('VulnerabilityID', 'UNKNOWN')
            sev = v.get('Severity', 'MEDIUM').lower()
            severity = sev if sev in ["critical", "high", "medium", "low"] else "medium"
            pkg = v.get('PkgName', 'package')
            fixed = v.get('FixedVersion', 'N/A')

            vid = f"trivy-{cve}"
            findings.append({
                "id": vid,
                "label": f"{cve} ({pkg})",
                "type": "vuln" if severity in ["critical", "high"] else "pivot",
                "severity": severity,
                "cve": cve,
                "description": f"{v.get('Title', 'Vulnerability')} in package {pkg}. Installed: {v.get('InstalledVersion')}, Fixed: {fixed}.",
                "predictedNext": "Remote execution or privilege escalation",
                "confidence": 85 if severity == "critical" else 70,
                "remediation": f"Upgrade {pkg} to version {fixed}." if fixed != "N/A" else "Apply workaround."
            })

            relationships.append({"from": entry_id, "to": vid})
            relationships.append({"from": vid, "to": target_id})

    return {
        "schemaVersion": "1.0",
        "generatedAt": datetime.utcnow().isoformat() + "Z",
        "source": f"Trivy Adapter ({trivy_data.get('ArtifactName', 'Container')})",
        "findings": findings,
        "relationships": relationships
    }

def main():
    if len(sys.argv) < 2:
        print("Usage: python3 trivy_to_apv.py <trivy-output.json> [output.json]")
        sys.exit(1)

    inp_path = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else "trivy-apv-findings.json"

    data = convert_trivy(inp_path)
    with open(out_path, "w") as f:
        json.dump(data, f, indent=2)

    print(f"[+] Converted {len(data['findings'])} findings to {out_path}")

if __name__ == "__main__":
    main()
