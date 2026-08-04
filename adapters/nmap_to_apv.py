#!/usr/bin/env python3
"""
Nmap XML to Attack Path Visualizer (APV) Converter
Converts Nmap XML scan results into APV findings JSON format (docs/FINDINGS_FORMAT.md).
"""

import sys
import json
import xml.etree.ElementTree as ET
from datetime import datetime

def convert_nmap_xml(xml_path):
    tree = ET.parse(xml_path)
    root = tree.getroot()

    findings = []
    relationships = []

    # Internet Entry Point
    internet_id = "entry-internet"
    findings.append({
        "id": internet_id,
        "label": "External Network (Internet)",
        "type": "entry",
        "severity": "low",
        "description": "External network scanning entry point.",
        "predictedNext": "Port & service vulnerability discovery",
        "confidence": 100,
        "remediation": None
    })

    for host in root.findall('host'):
        addr_el = host.find('address[@addrtype="ipv4"]')
        if addr_el is None:
            addr_el = host.find('address')
        ip = addr_el.attrib.get('addr') if addr_el is not None else "Unknown-Host"

        hostname_el = host.find('hostnames/hostname')
        hostname = hostname_el.attrib.get('name') if hostname_el is not None else ip

        ports = host.findall('ports/port')
        open_ports = []

        for port in ports:
            state_el = port.find('state')
            if state_el is None or state_el.attrib.get('state') != 'open':
                continue

            port_id = port.attrib.get('portid')
            proto = port.attrib.get('protocol', 'tcp')

            service_el = port.find('service')
            service_name = service_el.attrib.get('name', 'unknown') if service_el is not None else 'unknown'
            product = service_el.attrib.get('product', '') if service_el is not None else ''

            node_id = f"nmap-{ip.replace('.', '_')}-{port_id}"

            severity = "low"
            node_type = "vuln"
            predicted_next = "Service fingerprinting & exploitation"
            confidence = 75

            if port_id in ["3389", "445", "22", "1433", "3306"]:
                severity = "critical" if port_id in ["3389", "445"] else "high"
                node_type = "entry"
                predicted_next = "Credential brute-forcing or SMB/RDP lateral pivot"
                confidence = 85

            findings.append({
                "id": node_id,
                "label": f"{ip}:{port_id} ({service_name})",
                "type": node_type,
                "severity": severity,
                "description": f"Open port {port_id}/{proto} running {service_name} {product} on {hostname}.",
                "predictedNext": predicted_next,
                "confidence": confidence,
                "remediation": f"Restrict port {port_id} via firewall or VPN access controls."
            })

            relationships.append({"from": internet_id, "to": node_id})
            open_ports.append({"id": node_id, "port": port_id})

        if open_ports:
            target_id = f"target-host-{ip.replace('.', '_')}"
            findings.append({
                "id": target_id,
                "label": f"Host Compromise: {hostname}",
                "type": "target",
                "severity": "high",
                "description": f"Compromise of host {hostname} ({ip}) via exposed services.",
                "predictedNext": "Internal privilege escalation & network discovery",
                "confidence": 90,
                "remediation": None
            })

            for op in open_ports:
                relationships.append({"from": op["id"], "to": target_id})

    return {
        "schemaVersion": "1.0",
        "generatedAt": datetime.utcnow().isoformat() + "Z",
        "source": f"Nmap XML Adapter ({xml_path})",
        "findings": findings,
        "relationships": relationships
    }

def main():
    if len(sys.argv) < 2:
        print("Usage: python3 nmap_to_apv.py <nmap-scan.xml> [output.json]")
        sys.exit(1)

    xml_path = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else "nmap-apv-findings.json"

    data = convert_nmap_xml(xml_path)
    with open(out_path, "w") as f:
        json.dump(data, f, indent=2)

    print(f"[+] Converted {len(data['findings'])} findings to {out_path}")

if __name__ == "__main__":
    main()
