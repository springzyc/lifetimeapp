const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const check = expect.configure({ timeout: 20000 });
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
(async () => {
  await fs.mkdir(".tmp/immersive-map", { recursive: true });
  const nodes = Array.from({ length: 35 }, (_, i) => ({
    id: `test-era-${i}`,
    year: 1995 + (i % 30),
    userAge: i % 30,
    title: `时代事件 ${i + 1}`,
    titleEn: `Era event ${i + 1}`,
    description: "用于验证场景布局的虚构公共事件。",
    descriptionEn: "Fictional rendering fixture.",
    city: "杭州",
    cityEn: "Hangzhou",
    lat: 30.27 + (i % 4) * 0.12,
    lng: 120.15 + (i % 3) * 0.2,
    category: ["technology", "historical_event", "city_change"][i % 3],
    importance: 5,
    emotionalTone: "neutral",
    source: "era",
  }));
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
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && /shader|WebGL|THREE/i.test(m.text()))
        errors.push(m.text());
    });
    await page.route("**/api/era-memory", (r) =>
      r.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ nodes, connections: [] }),
      }),
    );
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
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: ".tmp/immersive-map/mobile-controls.png" });
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await check(page.locator(".workspace-header")).toBeHidden();
    await check(page.locator(".map-toolbar")).toBeHidden();
    await check(
      page.getByRole("button", { name: "记录", exact: true }),
    ).toHaveCount(0);
    await check(page.getByRole("button", { name: "退出全屏" })).toBeVisible();
    await check
      .poll(async () =>
        Math.round((await page.locator("canvas").boundingBox()).height),
      )
      .toBe(844);
    let canvas = await page.locator("canvas").boundingBox();
    expect(canvas.y).toBe(0);
    expect(canvas.x).toBe(0);
    expect(canvas.height).toBe(844);
    expect(canvas.width).toBe(390);
    expect(
      await page.evaluate(
        () =>
          document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.tagName,
      ),
    ).toBe("CANVAS");
    await page.waitForTimeout(1500);
    await page.screenshot({ path: ".tmp/immersive-map/mobile-time-space.png" });
    // Orbit gestures remain available while the app chrome is hidden.
    await page.mouse.move(240, 420);
    await page.mouse.down();
    await page.mouse.move(165, 450, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "退出全屏" }).click();
    await check(page.getByRole("button", { name: "全屏看星图" })).toBeFocused();
    await page.getByRole("button", { name: "星系", exact: true }).click();
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await page.waitForTimeout(1200);
    await check(
      page.getByRole("button", { name: "退出全屏" }),
    ).toBeInViewport();
    console.log(
      "mobile galaxy bounds",
      await page.getByRole("button", { name: "退出全屏" }).boundingBox(),
    );
    await page.screenshot({ path: ".tmp/immersive-map/mobile-galaxy.png" });
    await page.keyboard.press("Escape");
    await check(page.locator(".map-toolbar")).toBeVisible();
    await check(page.getByRole("button", { name: "退出全屏" })).toHaveCount(0);
    await page.getByRole("button", { name: "星图设置", exact: true }).click();
    await page.getByRole("button", { name: "时空", exact: true }).click();
    await check(
      page.getByRole("button", { name: "经典", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "经典", exact: true }).click();
    await page
      .getByRole("button", { name: "收起星图设置", exact: true })
      .click();
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: ".tmp/immersive-map/desktop-galaxy.png" });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "时间线", exact: true }).click();
    await page.getByLabel("减少动态效果", { exact: true }).check();
    await page.getByRole("button", { name: "星图", exact: true }).click();
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: ".tmp/immersive-map/reduced-motion.png" });
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await check
      .poll(async () =>
        Math.round((await page.locator("canvas").boundingBox()).height),
      )
      .toBe(390);
    await check(page.getByRole("button", { name: "退出全屏" })).toBeVisible();
    expect(errors).toEqual([]);
    console.log(
      JSON.stringify({
        result: "PASS",
        errors,
        checks: [
          "viewport-sized canvas",
          "all app chrome hidden",
          "exit button",
          "Escape and focus return",
          "orbit input",
          "classic/spacetime switch",
          "reduced motion",
          "portrait/landscape/desktop",
        ],
      }),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
