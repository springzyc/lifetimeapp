const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const slowExpect = expect.configure({ timeout: 25000 });
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3011";
(async () => {
  await fs.mkdir(".tmp/ui-verification", { recursive: true });
  console.log("Starting isolated test browser");
  const browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : { channel: "chrome" }),
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  console.log("Browser started");
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  console.log("Test page created");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/zh");
  console.log("App loaded");
  await page.getByPlaceholder("搜索并选择出生城市").fill("杭州");
  await page
    .getByRole("button", { name: "杭州 Hangzhou", exact: true })
    .click();
  await page
    .getByRole("button", { name: "开始我的人生地图", exact: true })
    .click();
  await slowExpect(
    page.getByRole("heading", { name: "把走过的路，慢慢记下来" }),
  ).toBeVisible();
  await slowExpect(
    page.getByText("1 条个人记忆 · 覆盖 1 个年份").first(),
  ).toBeVisible();
  await page.screenshot({ path: ".tmp/ui-verification/timeline-desktop.png" });
  console.log("Onboarding passed");
  await page.getByRole("button", { name: "记一件事", exact: true }).click();
  await page
    .getByRole("textbox", { name: /发生了什么/ })
    .fill("测试原文：2018 年在上海开始新工作。");
  await page.route("**/api/add-memory", (r) =>
    r.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "测试：模型暂时不可用，原文已保留。" }),
    }),
  );
  await page.getByRole("button", { name: "存草稿并由 AI 整理" }).click();
  await slowExpect(
    page.getByRole("alert").filter({ hasText: "原文已保留" }),
  ).toContainText("原文已保留");
  await page
    .getByRole("textbox", { name: "标题", exact: true })
    .fill("自动回归 · 第一份工作");
  await page.getByLabel("时间精度", { exact: true }).selectOption("year");
  await page
    .getByRole("spinbutton", { name: "年份", exact: true })
    .fill("2018");
  await page.getByRole("textbox", { name: "城市（可稍后补充）" }).fill("上海");
  await page.getByRole("button", { name: "确认并保存" }).click();
  console.log("Manual fallback passed");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await slowExpect(
    page.getByRole("heading", { name: "自动回归 · 第一份工作", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /2018 我的记录 自动回归/ }).click();
  await page.getByRole("button", { name: "编辑这段记忆" }).click();
  await page
    .getByRole("spinbutton", { name: "年份", exact: true })
    .fill("2019");
  await page.getByRole("button", { name: "确认并保存" }).click();
  await page.getByRole("button", { name: "删除记录（可撤销）" }).click();
  await slowExpect(
    page.getByRole("heading", { name: "自动回归 · 第一份工作" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await slowExpect(
    page.getByRole("heading", { name: "自动回归 · 第一份工作" }),
  ).toBeVisible();
  console.log("Restore, edit and undo passed");
  // Compare both renderer quality modes and keep screenshots for visual inspection.
  await page.getByLabel("星图画质", { exact: true }).selectOption("low");
  await page.getByRole("button", { name: "星图", exact: true }).click();
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: ".tmp/ui-verification/map-low.png" });
  await page.getByRole("button", { name: "时间线", exact: true }).click();
  await page.getByLabel("星图画质", { exact: true }).selectOption("high");
  await page.getByRole("button", { name: "星图", exact: true }).click();
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: ".tmp/ui-verification/map-high.png" });
  await page.getByRole("button", { name: "时间线", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: ".tmp/ui-verification/timeline-mobile.png" });
  await slowExpect(
    page.getByRole("textbox", { name: "搜索记忆" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /2019 我的记录 自动回归/ }).click();
  await page.screenshot({ path: ".tmp/ui-verification/detail-mobile.png" });
  const box = await page
    .getByRole("complementary", { name: "记忆详情" })
    .boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(391);
  expect(box.y + box.height).toBeLessThanOrEqual(845);
  await page.getByRole("button", { name: "关闭详情" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  // Verify guest composer survives a reload before submission.
  await page.getByRole("button", { name: "记一件事", exact: true }).click();
  await page
    .getByRole("textbox", { name: /发生了什么/ })
    .fill("尚未提交的文字草稿");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "记一件事", exact: true }).click();
  await slowExpect(
    page.getByRole("textbox", { name: /发生了什么/ }),
  ).toHaveValue("尚未提交的文字草稿");
  console.log(
    JSON.stringify({
      result:
        "PASS: manual fallback, local restore, year edit, delete/undo, mobile layout, composer recovery",
      pageErrors: errors,
    }),
  );
  expect(errors).toEqual([]);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
