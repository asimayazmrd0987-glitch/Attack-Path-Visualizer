# Attack Path Visualizer (APV) — Scanner Adapters

This directory contains standalone CLI scripts for converting findings from popular security tools into the standard **[APV Findings Format](../docs/FINDINGS_FORMAT.md)** JSON.

---

## Available Adapters

### 1. Nmap XML Adapter (`nmap_to_apv.py`)
Converts Nmap port scan XML results into APV attack graphs. It creates entry nodes for exposed services (e.g. RDP/SMB/SSH/DB) and links them to host targets.

```bash
python3 adapters/nmap_to_apv.py scan-results.xml output-findings.json
```

### 2. Trivy JSON Adapter (`trivy_to_apv.py`)
Converts Trivy container image / filesystem vulnerability scan reports into APV findings.

```bash
trivy image --format json -o trivy-report.json my-image:latest
python3 adapters/trivy_to_apv.py trivy-report.json output-findings.json
```

### 3. CSV Spreadsheet Adapter (`csv_to_apv.py`)
Converts custom vulnerability spreadsheets into APV JSON format.

```bash
python3 adapters/csv_to_apv.py findings.csv output-findings.json
```

**Expected CSV Header:**
`id, label, type, severity, description, predictedNext, confidence, remediation, connectsTo`

---

## Native In-App Importer

You can also import Nmap XML (`.xml`), Trivy JSON (`.json`), or CSV (`.csv`) files directly inside the Attack Path Visualizer web interface via the **Import findings JSON** button — no CLI required!
