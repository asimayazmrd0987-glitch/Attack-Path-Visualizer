import { SaxesParser } from "saxes";
import type { Inventory, Asset } from "./model";
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const clean = (v: unknown) =>
  typeof v === "string"
    ? v.replace(/[\u0000-\u001f\u202a-\u202e]/g, "").slice(0, 140)
    : "";
function xml(raw: string) {
  const p = new SaxesParser(),
    items: Asset[] = [];
  let root = "",
    host = false,
    address = "",
    ports: string[] = [];
  let port = "";
  p.on("doctype", (value) => {
    if (value.trim() === "nmaprun") return;
    throw Error();
  });
  p.on("opentag", (tag) => {
    root ||= tag.name;
    const a = tag.attributes;
    if (tag.name === "host") {
      host = true;
      address = "";
      ports = [];
    }
    if (host && tag.name === "address" && ["ipv4", "ipv6"].includes(a.addrtype))
      address = clean(a.addr);
    if (host && tag.name === "port")
      port = clean(a.portid) + "/" + clean(a.protocol);
    if (port && tag.name === "state" && a.state === "open") ports.push(port);
  });
  p.on("closetag", (t) => {
    if (t.name === "port") port = "";
    if (t.name === "host") {
      host = false;
      items.push({
        name: address || "Host " + (items.length + 1),
        kind: "Server",
        level: "Review",
        detail: ports.length + " reported ports",
        ids: ports,
      });
    }
  });
  p.write(raw).close();
  if (root !== "nmaprun") throw Error();
  return items;
}
export function parse(raw: string): Inventory {
  let format = "",
    items: Asset[] = [];
  if (raw.trimStart().startsWith("<")) {
    format = "Nmap";
    items = xml(raw);
  } else {
    const j = JSON.parse(raw);
    function add(
      name: string,
      kind: string,
      detail: string,
      level = "Review",
      ids: string[] = [],
      fix = "",
    ) {
      items.push({
        name: clean(name) || kind,
        kind,
        detail: clean(detail),
        level: ["critical", "high", "medium", "low"].includes(
          clean(level).toLowerCase(),
        )
          ? level.toLowerCase()
          : "Review",
        ids,
        fix,
      });
    }
    if (Array.isArray(j.Results)) {
      format = "Trivy";
      for (const r of j.Results)
        for (const v of list(r.Vulnerabilities))
          add(
            v.PkgName,
            "Package",
            r.Target,
            v.Severity,
            [clean(v.VulnerabilityID), clean(v.InstalledVersion)],
            v.FixedVersion
              ? "Test an upgrade to " + clean(v.FixedVersion) + " and rescan."
              : "Check the vendor advisory for a supported release.",
          );
    } else if (Array.isArray(j.resources)) {
      format = "Terraform";
      for (const r of j.resources)
        add(
          r.name,
          "Cloud",
          clean(r.type) + " · " + list(r.instances).length + " instances",
        );
    } else if (j.Statement) {
      format = "IAM";
      for (const [i, s] of (Array.isArray(j.Statement)
        ? j.Statement
        : [j.Statement]
      ).entries()) {
        const actions = [s.Action].flat().map(clean);
        add(
          s.Sid || "Statement " + (i + 1),
          "IAM",
          clean(s.Effect) + " · " + actions.length + " actions",
          "Review",
          actions,
          "Validate scope with the policy owner and test least-privilege changes before rollout.",
        );
      }
    } else if (j.meta?.type && Array.isArray(j.data)) {
      format = "BloodHound";
      for (const r of j.data)
        add(r.Properties?.name || r.ObjectIdentifier, "AD", j.meta.type);
    } else if (Array.isArray(j.findings)) {
      format = "APV";
      for (const r of j.findings)
        add(r.label || r.id, "Finding", r.type, r.severity, [clean(r.id)]);
    } else throw Error();
  }
  if (items.length > 20000) throw Error();
  return { items, format };
}
