import test from "node:test";
import assert from "node:assert/strict";
import { parse } from "./src/parser.ts";
import { simulate } from "./src/lessons.ts";
test("isolation and alternate route", () => {
  assert.equal(simulate([], false).best.count, 2);
  assert.deepEqual(simulate([1], false).focus, [0, 2, 3, 4]);
  for (const blocked of [[3], [1, 2], [4]])
    assert.equal(simulate(blocked, false).live.length, 0);
  assert.equal(simulate([], true).best, null);
});
for (const [format, obj] of Object.entries({
  Terraform: {
    resources: [{ name: "example", instances: [{ secret: "hidden" }] }],
  },
  Trivy: {
    Results: [{ Vulnerabilities: [{ PkgName: "test", Severity: "HIGH" }] }],
  },
  IAM: { Statement: { Effect: "Allow", Action: "a" } },
  BloodHound: {
    meta: { type: "users" },
    data: [{ Properties: { name: "test" } }],
  },
  APV: { findings: [{ label: "test" }] },
}))
  test(format, () => {
    const result = parse(JSON.stringify(obj));
    assert.equal(result.format, format);
    assert.equal(result.items.length, 1);
    assert.ok(!JSON.stringify(result).includes("hidden"));
  });
test("Nmap", () =>
  assert.deepEqual(
    parse(
      '<!DOCTYPE nmaprun><nmaprun><host><ports><port portid="443" protocol="tcp"><state state="open"/></port></ports></host></nmaprun>',
    ).items[0].ids,
    ["443/tcp"],
  ));
test("invalid input", () => {
  for (const bad of ["{}", "<x/>", "<!DOCTYPE x><x/>", "<nmaprun>"])
    assert.throws(() => parse(bad));
});
import { compare, csv } from "./src/model.ts";
import { lessons } from "./src/lessons.ts";
test("unsupported statements are unassessed", () => {
  const p = parse(
    JSON.stringify({ Statement: { NotAction: "example", Effect: "Allow" } }),
  );
  assert.match(p.items[0].detail, /unassessed/);
  assert.equal(p.items[0].ids.length, 0);
});
test("Trivy omissions explained", () => {
  const p = parse(JSON.stringify({ Results: [{ Misconfigurations: [{}] }] }));
  assert.equal(p.items.length, 0);
  assert.match(p.warnings.join(" "), /omitted/);
});
test("all lessons have a modeled control", () =>
  lessons.forEach((_, i) => {
    assert.ok(simulate([], false, i).live.length);
    assert.equal(simulate([], true, i).live.length, 0);
  }));
test("input boundaries", () => {
  assert.throws(
    () => parse(JSON.stringify({ findings: Array(20001).fill({}) })),
    /20,000/,
  );
  assert.throws(() => parse('{"Statement":[null]}'));
  assert.throws(() => parse(""), /empty/);
});
test("duplicate-aware comparison", () => {
  const item = {
    name: "sample",
    kind: "Cloud",
    detail: "1",
    level: "Review",
    ids: [],
  };
  const a = { items: [item, item], reviews: {} },
    b = { items: [{ ...item, detail: "2" }], reviews: {} };
  assert.deepEqual(
    compare(a, b).map((c) => c.state),
    ["Changed", "Absent"],
  );
});
test("CSV identifiers are text", () =>
  assert.equal(csv([["=demo", 'a"b']]), '"\'=demo","a""b"'));
