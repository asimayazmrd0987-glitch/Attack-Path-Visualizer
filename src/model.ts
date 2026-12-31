export type Asset = {
  name: string;
  kind: string;
  detail: string;
  level: string;
  ids: string[];
  fix: string;
  source: string;
};
export type Inventory = { format: string; items: Asset[]; warnings: string[] };
export const stages = ["Open", "In review", "Planned", "Resolved"] as const;
export type Review = {
  owner: string;
  note: string;
  status: (typeof stages)[number];
};
export const blank: Review = { owner: "", note: "", status: "Open" };
export type Project = Inventory & {
  date: number;
  name: string;
  reviews: Record<number, Review>;
};
export function compare(a: Project, b: Project) {
  const group = (p: Project) => {
    const map = new Map<string, number[]>();
    p.items.forEach((x, i) => {
      const k = JSON.stringify([
        x.kind,
        x.name,
        x.kind === "Package" ? x.detail : "",
        x.kind === "Package" || x.kind === "Finding" ? x.ids[0] : "",
      ]);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(i);
    });
    return map;
  };
  const left = group(a),
    right = group(b);
  const changes: { name: string; state: string }[] = [];
  const add = (x: Asset, state: string) =>
    changes.push({
      name: [x.name, x.ids[0]].filter(Boolean).join(" · "),
      state,
    });
  for (const [key, indices] of right)
    for (const i of indices) {
      const j = left.get(key)?.shift(),
        x = b.items[i];
      if (j === undefined) add(x, "Added");
      else {
        const y = a.items[j];
        const diff =
          JSON.stringify([x.detail, x.ids, x.level, x.fix]) !==
          JSON.stringify([y.detail, y.ids, y.level, y.fix]);
        if (diff) add(x, "Changed");
        else if (
          (a.reviews[j]?.status || "Open") !== (b.reviews[i]?.status || "Open")
        )
          add(x, "Status changed");
      }
    }
  for (const ids of left.values())
    for (const j of ids) add(a.items[j], "Absent");
  return changes;
}
export function csv(rows: string[][]) {
  return rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            (/^[\s]*[=+@-]/.test(v) ? "'" : "") +
            v.replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
