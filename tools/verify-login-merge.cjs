const { chromium, expect, request } = require("@playwright/test");
const { loadEnvConfig } = require("@next/env");
const { Client } = require("pg");
loadEnvConfig(process.cwd());
const slowExpect = expect.configure({ timeout: 25000 });
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3011";
if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw new Error("Local server required");
let browser, userId;
(async () => {
  const email = `startrace-ui-${crypto.randomUUID()}@example.invalid`,
    password = `Test-9-${crypto.randomUUID()}`;
  const api = await request.newContext();
  const created = await api.post(base + "/api/auth/register", {
    data: { email, password },
  });
  expect(created.status()).toBe(200);
  userId = (await created.json()).user.id;
  await api.dispose();
  browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : { channel: "chrome" }),
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(base + "/zh");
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
  console.log("Guest map created");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.getByPlaceholder("邮箱地址").fill(email);
  await page.getByPlaceholder("密码（至少8位，含字母和数字）").fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await slowExpect(
    page.getByRole("dialog", { name: "保留你的记忆" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "合并，保留两边内容", exact: true })
    .click();
  await slowExpect(page.getByText("已同步", { exact: true })).toBeVisible({
    timeout: 20000,
  });
  console.log("Guest-to-account merge and sync passed");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await slowExpect(page.getByText("已同步", { exact: true })).toBeVisible();
  await slowExpect(
    page.getByText("1 条个人记忆 · 覆盖 1 个年份").first(),
  ).toBeVisible();
  // A second clean browser context verifies cross-device restore, without any local map.
  const second = await browser.newContext();
  await second.addCookies(await context.cookies());
  const secondPage = await second.newPage();
  await secondPage.goto(base + "/zh");
  await secondPage
    .getByRole("button", { name: "已有账号？登录找回地图" })
    .click();
  await secondPage.getByPlaceholder("邮箱地址").fill(email);
  await secondPage
    .getByPlaceholder("密码（至少8位，含字母和数字）")
    .fill(password);
  await secondPage.getByRole("button", { name: "登录", exact: true }).click();
  await slowExpect(secondPage.getByText("已同步", { exact: true })).toBeVisible(
    { timeout: 20000 },
  );
  await slowExpect(
    secondPage.getByText("1 条个人记忆 · 覆盖 1 个年份").first(),
  ).toBeVisible();
  console.log(
    "PASS: explicit guest merge, cloud sync, refresh, and clean-device restore",
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    if (userId) {
      const c = new Client({ connectionString: process.env.DATABASE_URL });
      await c.connect();
      try {
        await c.query("DELETE FROM share_links WHERE user_id=$1", [userId]);
        await c.query("DELETE FROM users WHERE id=$1", [userId]);
      } finally {
        await c.end();
      }
    }
  });
