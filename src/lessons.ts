export const lessons = [
  [
    "Cloud storage",
    "Public access|Assets bucket|Build worker|Release role|Admin role|Audit log",
    "Separate publishing from administration.",
    "Review role boundaries",
    "Ask the service owner to verify which publishing tasks require privileged approval.",
    "The release role is shared by two example routes. Separation of duties limits the scope of a single approval.",
  ],
  [
    "Identity management",
    "Staff account|Service team|Help desk|Operations|Admin group|Directory log",
    "Distinguish everyday access from privileged work.",
    "Separate admin tiers",
    "Assign separate accounts for administrative work and schedule a membership review.",
    "Reviewing one team alone leaves the other modeled delegation in place.",
  ],
  [
    "Kubernetes",
    "Gateway|API pod|Jobs pod|App identity|Customer DB|Metrics",
    "Understand workload separation.",
    "Limit workload scope",
    "Verify that application identities have only the access required for their own workloads.",
    "Shared application identities complicate independent access reviews.",
  ],
  [
    "Network segmentation",
    "Guest device|Guest zone|Office zone|Boundary|Internal app|Monitor",
    "Document approved communication between zones.",
    "Apply zone separation",
    "Confirm required services with their owners before changing any boundary.",
    "Separate zones allow different business rules to apply to each group of devices.",
  ],
  [
    "Data protection",
    "File intake|Batch copy|Report copy|Retention|Archive|Audit log",
    "Reduce unnecessary copies of sensitive files.",
    "Apply retention policy",
    "Agree on a retention period and confirm deletion obligations with the data owner.",
    "A retention rule needs to cover every copy, including reports.",
  ],
  [
    "Zero trust",
    "Contractor|Managed PC|Mobile|Policy gate|Team files|Device log",
    "Review access using identity and device context.",
    "Require device review",
    "Document exceptions for devices that cannot meet the baseline.",
    "A device check complements identity verification. Neither alone establishes ongoing trust.",
  ],
  [
    "Governance",
    "Request|Team lead|Delegate|Approver|Payroll|Review log",
    "Record who is accountable for a decision.",
    "Require dual approval",
    "Name a second approver and document the review interval.",
    "Independent approval and a record of decisions help reviewers verify accountability.",
  ],
];
const paths = [
  [
    [0, 1, 3, 4],
    [0, 2, 3, 4],
  ],
  [
    [0, 1, 3, 4],
    [0, 2, 4],
  ],
  [
    [0, 1, 3, 4],
    [0, 1, 2, 3, 4],
  ],
  [[0, 1, 3, 4]],
  [
    [0, 1, 4],
    [0, 2, 3, 4],
  ],
  [
    [0, 1, 3, 4],
    [0, 2, 3, 4],
  ],
  [
    [0, 1, 3, 4],
    [0, 2, 3, 4],
    [0, 3, 4],
  ],
];
export function simulate(isolated: number[], control: boolean, index = 0) {
  const all = paths[index],
    live = all.filter((r) => !control && !r.some((i) => isolated.includes(i)));
  const links = Array.from(
    new Set([
      ...all.flatMap((r) => r.slice(1).map((v, j) => r[j] * 10 + v)),
      25,
    ]),
  ).map((i) => [Math.floor(i / 10), i % 10]);
  const counts = [3, 1, 2].map((id) => ({
    id,
    count: live.filter((r) => r.includes(id)).length,
  }));
  return {
    all,
    live,
    links,
    focus: live[0] || [],
    best: live.length ? counts.sort((a, b) => b.count - a.count)[0] : null,
  };
}
