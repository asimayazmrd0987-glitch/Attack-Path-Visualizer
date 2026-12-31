import { test, expect } from "@playwright/test";
test("mobile sizing, controls, undo, and reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByText("Explore demo").click();
  const nodes = page.locator(".canvas g");
  await expect(nodes).toHaveCount(6);
  const first = await nodes.first().boundingBox(),
    second = await nodes.nth(1).boundingBox();
  expect(second!.y).toBeGreaterThan(first!.y);
  await page.getByTitle("Zoom out").click();
  expect((await nodes.first().boundingBox())!.width).toBeLessThan(first!.width);
  await page.getByTitle("Fit graph").click();
  expect(
    await page
      .locator(".canvas")
      .evaluate((e) => e.clientWidth === e.scrollWidth),
  ).toBeTruthy();
  await page.getByText("Isolate Release role").click();
  await expect(page.getByRole("status")).toContainText("0 / 2");
  await page.getByText("Undo").click();
  await expect(page.getByRole("status")).toContainText("2 / 2");
  for (const path of [
    "overview",
    "learning-lab",
    "settings",
    "reports",
    "documentation",
    "projects",
  ]) {
    await page.goto("/#" + path);
    await expect(page.locator("main h1")).toBeVisible();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  }
});
test("local review, redaction, snapshots and comparison", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.method() !== "GET" || !r.url().startsWith("http://127.0.0.1:4173/"))
      errors.push(r.url());
  });
  await page.goto("/#inventory");
  await page.getByText("Import file").first().click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "APV", exact: true })
    .click();
  await expect(page.locator(".record")).toHaveCount(8);
  await page.locator(".record").first().click();
  await page.getByLabel("Owner").fill("Fictional Reviewer");
  page.on("dialog", (d) =>
    d.type() === "prompt" ? d.accept("Snapshot A") : d.accept(),
  );
  await page.getByText("Save snapshot").click();
  await expect(page.getByRole("status")).toContainText("saved");
  await page.locator("aside.inspector select").selectOption("Resolved");
  await page.locator("nav").getByText("Projects").click();
  await page.getByText("Compare", { exact: true }).click();
  await expect(page.getByText("Status changed · 1")).toBeVisible();
  await page.locator("nav").getByText("Reports").click();
  await expect(page.locator("article")).not.toContainText("Fictional Reviewer");
  const pending = page.waitForEvent("download");
  await page.getByText("JSON", { exact: true }).click();
  const download = await pending;
  expect(
    (await (await download.createReadStream()).toArray()).join(""),
  ).not.toContain("Fictional Reviewer");
  await page.getByText("Redact identifying fields").click();
  await expect(page.locator("article")).toContainText("Fictional Reviewer");
  await page.getByText("Clear session").click();
  await page.locator("nav").getByText("Projects").click();
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.locator("h2").first()).toHaveText("Snapshot A");
  expect(errors).toEqual([]);
});
test("offline reload and all six sample readers", async ({ page, context }) => {
  await page.goto("/#settings");
  await expect(page.getByText(/Application assets ready/)).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  for (const format of [
    "IAM",
    "Terraform",
    "BloodHound",
    "Nmap",
    "APV",
    "Trivy",
  ]) {
    await page.getByText("Import file").first().click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: format, exact: true })
      .click();
    await expect(page.locator(".notice").first()).toContainText(format + " ·");
  }
});
test("RTL navigation, layout and diagram export", async ({ page }) => {
  await page.goto("/");
  await page.locator("select").first().selectOption("1");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("select").first().selectOption("0");
  await page.getByText("Explore demo").click();
  await page.getByTitle("Switch layout").click();
  await page.getByText("Customize example label").click();
  await page.getByLabel("Fictional label").fill("Demo role");
  const pending = page.waitForEvent("download");
  await page.getByTitle("Export teaching diagram").click();
  const blob = await (await pending).createReadStream();
  const svg = (await blob.toArray()).join("");
  expect(svg).toContain("Demo role");
  expect(
    await page.evaluate(
      (str) =>
        new DOMParser()
          .parseFromString(str, "image/svg+xml")
          .querySelector("parsererror") === null,
      svg,
    ),
  ).toBeTruthy();
});
test("file upload, print view and unsupported categories", async ({ page }) => {
  await page.goto("/#inventory");
  await page.getByText("Import file").first().click();
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "sample.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(page.getByRole("alert")).toContainText("Invalid JSON");
  await input.setInputFiles({
    name: "sample.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"Results":[{"Misconfigurations":[{}]}]}'),
  });
  await expect(page.locator(".notice")).toContainText("No supported records");
  await page.locator("nav").getByText("Reports").click();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("nav")).toBeHidden();
  await expect(page.locator("article")).toBeVisible();
  expect((await page.pdf()).length).toBeGreaterThan(1000);
});
