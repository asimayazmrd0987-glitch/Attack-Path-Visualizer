export type Asset = {
  name: string;
  kind: string;
  detail: string;
  level: string;
  ids?: string[];
  fix?: string;
};
export type Inventory = { format: string; items: Asset[] };
export const scenarios = [
  {
    title: "Public S3 to admin role",
    names: [
      "Public access",
      "Assets bucket",
      "Build worker",
      "Release role",
      "Admin role",
      "Audit archive",
    ],
    types: ["Internet", "S3", "Server", "IAM", "Identity", "Storage"],
    info: [
      "External",
      "assets-demo",
      "192.0.2.14",
      "Release",
      "Platform",
      "logs-demo",
    ],
    control: "Enforce role boundaries",
    fix: "Review the role trust policy. Restrict approved principals and validate required workloads in staging.",
  },
  {
    title: "Active Directory · Kerberoasting",
    names: [
      "Workstation",
      "Service account",
      "Legacy service",
      "Ops group",
      "Domain admins",
      "Event collector",
    ],
    types: ["Server", "AD", "Server", "AD", "Identity", "Storage"],
    info: [
      "192.0.2.20",
      "svc-reports",
      "reports-demo",
      "grp-ops",
      "AD / Tier 0",
      "audit-demo",
    ],
    control: "Separate admin tiers",
    fix: "Review privileged memberships and service owners. Plan a managed service account migration with a rollback window.",
  },
  {
    title: "Vulnerable pod to database",
    names: [
      "Ingress",
      "API pod",
      "Batch pod",
      "Service identity",
      "Customer DB",
      "Metrics store",
    ],
    types: [
      "Internet",
      "Kubernetes",
      "Kubernetes",
      "IAM",
      "Database",
      "Storage",
    ],
    info: [
      "External",
      "ns / frontend",
      "ns / jobs",
      "sa / app",
      "db-prod-demo",
      "metrics-demo",
    ],
    control: "Enforce segmentation",
    fix: "Review workload identity scope and default network policy. Verify allowed service traffic in staging before rollout.",
  },
];
// Immutable teaching fixtures only. Imported inventory has no interface into the simulator.
const routes = [
  [0, 1, 3, 4],
  [0, 2, 3, 4],
];
export const links = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 3],
  [3, 4],
  [2, 5],
];
export function simulate(isolated: number[], control: boolean) {
  const live = routes.filter(
    (r) => !control && !r.some((n) => isolated.includes(n)),
  );
  const counts = [3, 1, 2].map((id) => ({
    id,
    count: live.filter((r) => r.includes(id)).length,
  }));
  return {
    live,
    focus: live[0] ?? [],
    best: live.length ? counts.sort((a, b) => b.count - a.count)[0] : null,
  };
}
export function demo(index: number): Asset[] {
  const s = scenarios[index];
  return s.names.map((name, i) => ({
    name,
    detail: s.info[i],
    kind: s.types[i],
    level: ["Medium", "Critical", "High", "High", "Critical", "Low"][i],
    ids:
      i === 1 ? ["CVE-DEMO-01", "CVE-DEMO-02"] : i === 2 ? ["CVE-DEMO-03"] : [],
    fix:
      i === 1 && index === 0
        ? 'resource "aws_s3_bucket_public_access_block" "assets" {\n  bucket = "assets-demo"\n  block_public_acls = true\n  ignore_public_acls = true\n  block_public_policy = true\n  restrict_public_buckets = true\n}'
        : s.fix,
  }));
}
