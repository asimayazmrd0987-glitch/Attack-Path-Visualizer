import test from "node:test";
import assert from "node:assert/strict";
import { parse } from "./src/parser.ts";
import { simulate } from "./src/model.ts";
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
