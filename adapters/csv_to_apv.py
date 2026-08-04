#!/usr/bin/env python3
"""
CSV to Attack Path Visualizer (APV) Converter
Converts custom CSV finding spreadsheets into APV findings JSON format (docs/FINDINGS_FORMAT.md).
"""

import sys
import csv
import json
from datetime import datetime

def convert_csv(csv_path):
    findings = []
    relationships = []

    with open(csv_path, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for i, row in enumerate(reader):
            # Normalize field names
            r = {k.strip().lower(): v.strip() for k, v in row.items() if k}

            fid = r.get('id', f'f-{i+1}')
            label = r.get('label', f'Finding {i+1}')
            ftype = r.get('type', 'vuln').lower()
            if ftype not in ['entry', 'vuln', 'pivot', 'privesc', 'target']:
                ftype = 'vuln'

            severity = r.get('severity', 'medium').lower()
            if severity not in ['critical', 'high', 'medium', 'low']:
                severity = 'medium'

            description = r.get('description', '')
            next_move = r.get('predictednext', r.get('nextmove', ''))
            confidence = int(r.get('confidence', '75')) if r.get('confidence', '').isdigit() else 75
            remediation = r.get('remediation', None)
            cve = r.get('cve', None)

            findings.append({
                "id": fid,
                "label": label,
                "type": ftype,
                "severity": severity,
                "description": description,
                "predictedNext": next_move,
                "confidence": confidence,
                "remediation": remediation,
                "cve": cve
            })

            connects_to = r.get('connectsto', r.get('target', ''))
            if connects_to:
                for target_id in connects_to.split(';'):
                    t_clean = target_id.strip()
                    if t_clean:
                        relationships.append({"from": fid, "to": t_clean})

    return {
        "schemaVersion": "1.0",
        "generatedAt": datetime.utcnow().isoformat() + "Z",
        "source": f"CSV Adapter ({csv_path})",
        "findings": findings,
        "relationships": relationships
    }

def main():
    if len(sys.argv) < 2:
        print("Usage: python3 csv_to_apv.py <findings.csv> [output.json]")
        print("\nExpected CSV Headers:")
        print("  id, label, type, severity, description, predictedNext, confidence, remediation, connectsTo")
        sys.exit(1)

    inp_path = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else "csv-apv-findings.json"

    data = convert_csv(inp_path)
    with open(out_path, "w") as f:
        json.dump(data, f, indent=2)

    print(f"[+] Converted {len(data['findings'])} findings to {out_path}")

if __name__ == "__main__":
    main()
