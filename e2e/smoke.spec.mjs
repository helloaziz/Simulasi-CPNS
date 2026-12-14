import { test, expect } from "@playwright/test";

test.describe("Simulasi CPNS smoke suite", () => {
  test("landing page renders without runtime errors", async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const res = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(res?.status()).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
    expect(pageErrors).toEqual([]);
  });

  test("status page renders SLO table", async ({ page }) => {
    const res = await page.goto("/status", { waitUntil: "domcontentloaded" });
    expect(res?.status()).toBe(200);
    await expect(page.getByText("Simulasi CPNS — System Status")).toBeVisible();
    await expect(page.getByRole("cell", { name: "SLO-01", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "SLO-02", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "SLO-03", exact: true })).toBeVisible();
  });

  test("login page renders form inputs", async ({ page }) => {
    const res = await page.goto("/login", { waitUntil: "domcontentloaded" });
    expect(res?.status()).toBe(200);
    expect(await page.locator("input").count()).toBeGreaterThan(0);
  });

  test("health endpoint exposes valid SRE payload", async ({ request }) => {
    const res = await request.get("/api/health");
    const expectHealthy = process.env.EXPECT_HEALTHY !== "false";

    if (expectHealthy) {
      expect(res.status()).toBe(200);
    } else {
      expect([200, 503]).toContain(res.status());
    }

    expect(res.headers()["x-request-id"]).toBeTruthy();
    const body = await res.json();
    expect(body.service).toBe("simulasi-cpns");
    expect(Array.isArray(body.slo_summary)).toBe(true);
    expect(body.slo_summary.length).toBe(3);

    if (expectHealthy) {
      expect(["healthy", "degraded"]).toContain(body.status);
    }
  });
});
