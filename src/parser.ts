import { SaxesParser } from "saxes";
import type { Inventory, Asset } from "./model";
export const cap = 20000;
function fail(message: string): never {
  throw Error(message);
}
function object(x: any) {
  if (!x || typeof x !== "object" || Array.isArray(x))
    fail("Expected a record object. Check the source format.");
  return x;
}
export function parse(raw: string): Inventory {
  const warnings = new Set<string>(),
    items: Asset[] = [];
  let format = "";
  function clean(v: unknown) {
    if (typeof v !== "string") return "";
    if (v.length > 240)
      warnings.add("Long fields shortened to 240 characters.");
    return v
      .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, "")
      .trim()
      .slice(0, 240);
  }
  function add(
    source: string,
    kind: string,
    name: unknown,
    detail: string,
    ids: string[] = [],
    level?: unknown,
    fix = "",
  ) {
    if (items.length >= cap)
      fail("More than 20,000 records. Export a smaller selection.");
    const l = clean(level).toLowerCase();
    if (!clean(name)) warnings.add("Missing labels replaced with record type.");
    items.push({
      source,
      kind,
      name: clean(name) || kind,
      detail: clean(detail),
      level: ["critical", "high", "medium", "low"].includes(l) ? l : "Review",
      ids: ids.filter(Boolean),
      fix:
        fix ||
        "Confirm ownership and check the original evidence before deciding on a change.",
    });
  }
  if (!raw.trim()) fail("The selected file is empty.");
  if (raw.trimStart().startsWith("<")) {
    format = "Nmap";
    const p = new SaxesParser();
    let root = "",
      host = false,
      port = "",
      address: string[] = [],
      ports: string[] = [];
    p.on("doctype", (v) => {
      if (v.trim() !== "nmaprun")
        fail("Unsupported XML declaration. Use plain Nmap XML.");
    });
    p.on("error", () =>
      fail("Malformed XML. Export the original Nmap XML again."),
    );
    p.on("opentag", (t) => {
      root ||= t.name;
      const a = t.attributes;
      if (t.name === "host") {
        host = true;
        address = [];
        ports = [];
      }
      if (!host) return;
      if (t.name === "address" && ["ipv4", "ipv6"].includes(a.addrtype))
        address.push(clean(a.addr));
      if (t.name === "port") port = clean(a.portid) + "/" + clean(a.protocol);
      if (t.name === "state" && a.state === "open" && port) ports.push(port);
    });
    p.on("closetag", (t) => {
      if (t.name === "port") port = "";
      if (t.name === "host") {
        host = false;
        add(
          "Host " + (items.length + 1),
          "Server",
          address.join(", "),
          ports.length + " open port" + (ports.length === 1 ? "" : "s"),
          ports,
        );
      }
    });
    p.write(raw).close();
    if (root !== "nmaprun") fail("Expected Nmap XML with an nmaprun root.");
    warnings.add("Only host addresses and reported open ports are shown.");
  } else {
    let j: any;
    try {
      j = JSON.parse(raw);
    } catch {
      fail(
        "Invalid JSON. Choose an uncompressed JSON, state or Nmap XML file.",
      );
    }
    object(j);
    if (Array.isArray(j.Results)) {
      format = "Trivy";
      let omitted = 0;
      for (const [i, r] of j.Results.entries()) {
        object(r);
        for (const [k, v] of Object.entries(r))
          if (k !== "Vulnerabilities" && Array.isArray(v)) omitted += v.length;
        if (r.Vulnerabilities != null && !Array.isArray(r.Vulnerabilities))
          fail("Expected a list of Trivy vulnerabilities.");
        for (const [n, v] of (r.Vulnerabilities || []).entries()) {
          object(v);
          add(
            "Results[" + i + "].Vulnerabilities[" + n + "]",
            "Package",
            v.PkgName,
            r.Target,
            [clean(v.VulnerabilityID), clean(v.InstalledVersion)],
            v.Severity,
            v.FixedVersion
              ? "Check vendor guidance and test version " +
                  clean(v.FixedVersion) +
                  " in staging."
              : "Consult the package maintainer for supported versions.",
          );
        }
      }
      warnings.add(
        "Only vulnerability entries are included." +
          (omitted ? " Other array entries omitted — " + omitted + "." : ""),
      );
    } else if (Array.isArray(j.resources)) {
      format = "Terraform";
      warnings.add(
        "Resource metadata only. Attributes, outputs and instance values omitted.",
      );
      for (const [i, r] of j.resources.entries()) {
        object(r);
        const n = Array.isArray(r.instances) ? r.instances.length : undefined;
        add(
          "resources[" + i + "]",
          "Cloud",
          [clean(r.module), clean(r.name)].filter(Boolean).join("."),
          [
            clean(r.type),
            n === undefined
              ? "Count unknown"
              : n + " instance" + (n === 1 ? "" : "s"),
          ]
            .filter(Boolean)
            .join(" · "),
        );
      }
    } else if (j.Statement) {
      format = "IAM";
      warnings.add(
        "Statement labels only. Conditions, principals, resource scope and effective permissions are unassessed.",
      );
      for (const [i, s] of [j.Statement].flat().entries()) {
        object(s);
        const ids = [s.Action].flat().map(clean).filter(Boolean);
        const skip = "NotAction" in s || !ids.length;
        if (skip)
          warnings.add(
            "NotAction or missing Action encountered. No ordinary action count is available for these statements.",
          );
        add(
          "Statement[" + i + "]",
          "IAM",
          s.Sid || "Statement " + (i + 1),
          clean(s.Effect) +
            " · " +
            (skip
              ? ("NotAction" in s ? "NotAction" : "Action missing") +
                " · unassessed"
              : ids.length + " action" + (ids.length === 1 ? "" : "s")),
          skip ? [] : ids,
        );
      }
    } else if (typeof j.meta?.type === "string" && Array.isArray(j.data)) {
      format = "BloodHound";
      warnings.add(
        "Directory object labels only. Membership and access relationships omitted.",
      );
      j.data.forEach((r: any, i: number) =>
        add(
          "data[" + i + "]",
          "AD",
          object(r).Properties?.name || r.ObjectIdentifier,
          j.meta.type,
        ),
      );
    } else if (Array.isArray(j.findings)) {
      format = "APV";
      warnings.add(
        "Finding metadata only. Original graphs and review history omitted.",
      );
      j.findings.forEach((r: any, i: number) =>
        add(
          "findings[" + i + "]",
          "Finding",
          object(r).label || r.id,
          r.type,
          [clean(r.id)],
          r.severity,
        ),
      );
    } else fail("Unknown format. Check the supported formats and examples.");
  }
  if (!items.length)
    warnings.add(
      "No supported records. This does not establish that the source is free of issues.",
    );
  return { format, items, warnings: [...warnings] };
}
