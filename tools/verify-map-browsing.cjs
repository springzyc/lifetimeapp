const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const check = expect.configure({ timeout: 20000 });
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
(async () => {
  const data = JSON.parse(
    await fs.readFile(".tmp/map-browsing/era-result.json", "utf8"),
  );
  const browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : { channel: "chrome" }),
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
      }),
      page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let requests = 0;
    await page.route("**/api/era-memory", (route) => {
      requests++;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(data),
      });
    });
    await page.goto(base + "/zh");
    await page.getByPlaceholder("搜索并选择出生城市").fill("杭州");
    await page
      .getByRole("button", { name: "杭州 Hangzhou", exact: true })
      .click();
    await page
      .getByRole("button", { name: "开始我的人生地图", exact: true })
      .click();
    await check(page.getByText(/个时代节点 · 本次新增/)).toBeVisible();
    await page.getByRole("button", { name: "星图", exact: true }).click();
    await check(page.getByRole("textbox", { name: "搜索记忆" })).toBeHidden();
    await check(page.locator("#map-browse-panel")).toBeHidden();
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(1500);
    let canvas = await page.locator("canvas").boundingBox();
    expect(canvas.height).toBeGreaterThan(600);
    expect(canvas.y).toBeLessThan(180);
    const hit = await page.evaluate(() => {
      const c = document.querySelector("canvas"),
        r = c.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height * 0.5)
        ?.tagName;
    });
    expect(hit).toBe("CANVAS");
    await page.screenshot({ path: ".tmp/map-browsing/mobile-map.png" });
    await page
      .getByRole("button", { name: "搜索 / 筛选", exact: true })
      .click();
    await page
      .getByRole("button", { name: "2008 1", exact: true })
      .count()
      .then(async (count) => {
        if (count)
          await page
            .getByRole("button", { name: "2008 1", exact: true })
            .click();
        else
          await page
            .locator(".year-navigation button")
            .filter({ hasText: "2008" })
            .click();
      });
    await check(
      page.locator("#map-browse-panel .memory-row").first(),
    ).toBeVisible();
    await page.screenshot({ path: ".tmp/map-browsing/mobile-filter-open.png" });
    await page
      .getByRole("button", { name: "收起面板，看星图", exact: true })
      .click();
    await check(page.locator("#map-browse-panel")).toBeHidden();
    await page
      .getByRole("button", { name: "搜索 / 筛选", exact: true })
      .click();
    await check(page.locator(".year-navigation button.active")).toContainText(
      "2008",
    );
    await page.locator("#map-browse-panel .memory-row button").first().click();
    await check(
      page.getByRole("complementary", { name: "记忆详情" }),
    ).toBeVisible();
    await check(page.locator("#map-browse-panel")).toBeHidden();
    await page.getByRole("button", { name: "关闭详情", exact: true }).click();
    await page.getByRole("button", { name: "回到全貌", exact: true }).click();
    await page.getByRole("button", { name: "星系", exact: true }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: ".tmp/map-browsing/mobile-galaxy.png" });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: ".tmp/map-browsing/desktop-galaxy.png" });
    await page
      .getByRole("button", { name: "搜索 / 筛选", exact: true })
      .click();
    await page.keyboard.press("Escape");
    await check(page.locator("#map-browse-panel")).toBeHidden();
    await page.reload();
    await page.waitForLoadState("networkidle");
    await check(
      page.getByRole("button", { name: "记一件事", exact: true }),
    ).toBeVisible();
    await page.waitForTimeout(500);
    expect(requests).toBe(1);
    const record = await page.evaluate(
      () => JSON.parse(localStorage.getItem("startrace-map-v1:guest")).document,
    );
    expect(record.eraContext.key).toContain("era-v3");
    expect(
      record.nodes.filter((n) => n.source === "era").length,
    ).toBeGreaterThan(20);
    expect(
      record.nodes
        .filter((n) => n.source === "era")
        .every((n) => !n.isPersonal),
    ).toBe(true);
    expect(errors).toEqual([]);
    console.log(
      JSON.stringify({
        result: "PASS",
        eraNodes: record.nodes.filter((n) => n.source === "era").length,
        requests,
        checks: [
          "collapsed canvas area",
          "canvas hit target",
          "year filter collapse/reopen",
          "select then close browser",
          "galaxy and desktop",
          "Escape",
          "persisted era stamp avoids repeated generation",
        ],
        errors,
      }),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
