const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const check = expect.configure({ timeout: 20000 });
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const nodes = Array.from({ length: 80 }, (_, i) => {
  const year = 1995 + (i % 31),
    t = year - 1995;
  return {
    id: `context-${i}`,
    year,
    userAge: t,
    title: `时代线索 ${i + 1}`,
    titleEn: `Context ${i + 1}`,
    description: "用于验证密度的合成测试数据。",
    descriptionEn: "Synthetic fixture.",
    city: "杭州",
    cityEn: "Hangzhou",
    lat: 30.27,
    lng: 120.15,
    category: ["technology", "historical_event", "city_change"][i % 3],
    importance: 3 + (i % 6),
    emotionalTone: "neutral",
    source: "era",
    position: [
      Math.sin(t * 0.28) * 3.8,
      37 + (t / 31) * 40,
      Math.cos(t * 0.28) * 3.8,
    ],
  };
});
[
  [1995, "出生在杭州"],
  [2008, "全家第一次远行"],
  [2013, "一个人去上大学"],
  [2018, "在上海安顿下来"],
  [2022, "和朋友去看海"],
  [2026, "开始新的生活"],
].forEach(([year, title], i) => {
  const t = year - 1995;
  nodes.push({
    ...nodes[i],
    id: `personal-${i}`,
    year,
    userAge: t,
    title,
    titleEn: title,
    source: "user",
    category: "personal",
    importance: 9,
    position: [
      Math.sin(t * 0.28) * 3.8,
      37 + (t / 31) * 40,
      Math.cos(t * 0.28) * 3.8,
    ],
  });
});
(async () => {
  await fs.mkdir(".tmp/scene-density", { recursive: true });
  const browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
      "/Users/zyc/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell",
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    await context.addInitScript((nodes) => {
      if (localStorage.getItem("startrace-map-v1:guest")) return;
      localStorage.setItem(
        "startrace-map-v1:guest",
        JSON.stringify({
          document: {
            version: 1,
            profile: {
              birthYear: 1995,
              birthCity: "杭州",
              currentCity: "上海",
              birthCityLat: 30.27,
              birthCityLng: 120.15,
            },
            nodes,
            connections: [],
            branches: [],
            composer: "",
            locale: "zh",
          },
          mapId: null,
          revision: 0,
          dirty: true,
        }),
      );
    }, nodes);
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && /shader|WebGL|THREE/i.test(m.text()))
        errors.push(m.text());
    });
    await page.route("**/api/era-memory", (r) =>
      r.fulfill({ json: { nodes: [], connections: [] } }),
    );
    await page.goto(base + "/zh");
    await page.getByRole("button", { name: "星图", exact: true }).click();
    const controls = page.locator(".map-context-controls");
    async function openSettings() {
      if (!(await page.locator("#map-settings-panel").isVisible()))
        await page
          .getByRole("button", { name: "星图设置", exact: true })
          .click();
    }
    async function resetView() {
      await openSettings();
      await page
        .getByRole("button", { name: "回到全貌", exact: true })
        .last()
        .click();
    }

    await check(controls).toHaveAttribute("data-visible-era", "10");
    await check(controls).toHaveAttribute("data-visible-nodes", "16");
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(2000);
    const canvasBox = await page.locator("canvas").boundingBox();
    expect(canvasBox.height).toBe(844);
    expect(canvasBox.y).toBe(0);
    expect(
      (await page.locator(".map-toolbar").boundingBox()).height,
    ).toBeLessThanOrEqual(56);
    expect(
      (await page.locator(".map-action-dock").boundingBox()).height,
    ).toBeLessThanOrEqual(56);
    await check(page.locator(".workspace-header")).toHaveCount(0);
    await check(page.locator("#map-settings-panel")).toBeHidden();
    const resolution = await page.locator("canvas").evaluate((c) => ({
      width: c.width,
      cssWidth: c.getBoundingClientRect().width,
    }));
    expect(resolution.width / resolution.cssWidth).toBeGreaterThanOrEqual(1.95);
    for (const caption of await page
      .locator(".constellation-caption:not(.is-era):visible")
      .all()) {
      expect(
        Number(await caption.getAttribute("data-star-radius")),
      ).toBeGreaterThanOrEqual(17.9);
    }
    await page.screenshot({ path: ".tmp/scene-density/mobile-map.png" });
    await page.getByRole("button", { name: "拾光", exact: true }).click();
    await check(page.getByRole("region", { name: "拾光问题" })).toBeVisible();
    await page.screenshot({
      path: ".tmp/scene-density/rediscovery-question.png",
    });
    const firstDiscovery = await page
      .locator(".memory-detail")
      .getAttribute("data-memory-id");
    expect(firstDiscovery.startsWith("personal-")).toBe(true);
    await page.getByRole("button", { name: "再拾一颗", exact: true }).click();
    await check
      .poll(() => page.locator(".memory-detail").getAttribute("data-memory-id"))
      .not.toBe(firstDiscovery);
    const discoveryId = await page
      .locator(".memory-detail")
      .getAttribute("data-memory-id");
    await page.getByRole("button", { name: "补一段回忆", exact: true }).click();
    await check(page.locator(".memory-detail .memory-form")).toBeVisible();
    await page.screenshot({
      path: ".tmp/scene-density/rediscovery-editor.png",
    });
    const prose = page.getByRole("textbox", { name: "这段记忆", exact: true });
    const originalProse = await prose.inputValue();
    await prose.fill(originalProse + "\n拾光时想起的一个新细节。");
    await page.getByRole("button", { name: "确认并保存", exact: true }).click();
    await check(
      page.getByText("这颗记忆星球已更新。", { exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: ".tmp/scene-density/rediscovery-mobile.png",
    });
    await check
      .poll(async () =>
        page.evaluate((id) => {
          const raw = localStorage.getItem("startrace-map-v1:guest");
          if (!raw) return "";
          return (
            JSON.parse(raw).document.nodes.find((n) => n.id === id)
              ?.description ?? ""
          );
        }, discoveryId),
      )
      .toContain("拾光时想起的一个新细节。");
    await page.getByRole("button", { name: "关闭详情", exact: true }).click();
    await page.reload();
    await check(
      page.getByText("拾光时想起的一个新细节。", { exact: false }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "星图", exact: true }).click();
    await resetView();
    await openSettings();
    await page.getByRole("button", { name: "丰富", exact: true }).click();
    await check(controls).toHaveAttribute("data-visible-era", "16");
    await page.getByRole("button", { name: "隐藏", exact: true }).click();
    await check(controls).toHaveAttribute("data-visible-nodes", "6");
    await page.getByRole("button", { name: "查看全部", exact: true }).click();
    await check(page.locator(".memory-row")).toHaveCount(80);
    await page.locator(".memory-row").first().getByRole("button").click();
    await check(controls).toHaveAttribute("data-visible-era", "1");
    await check(page.locator(".map-browser")).toBeHidden();
    await resetView();
    await openSettings();
    await page.getByRole("button", { name: "精选", exact: true }).click();
    await page
      .getByRole("button", { name: "收起星图设置", exact: true })
      .click();
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await check(
      page.getByRole("button", { name: "退出全屏" }),
    ).toBeInViewport();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: ".tmp/scene-density/mobile-immersive.png" });
    const label = page.locator('[data-node-id="personal-5"]');
    await check(label).toBeVisible();
    const canvasBounds = await page.locator("canvas").boundingBox();
    const starX = Number(await label.getAttribute("data-star-x"));
    const starY = Number(await label.getAttribute("data-star-y"));
    const radius = Number(await label.getAttribute("data-star-radius"));
    expect(radius).toBeGreaterThanOrEqual(17.9);
    await page.screenshot({
      path: ".tmp/scene-density/sphere-lighting.png",
      clip: {
        x: canvasBounds.x + starX - radius,
        y: canvasBounds.y + starY - radius,
        width: radius * 2,
        height: radius * 2,
      },
    });
    await page.mouse.click(canvasBounds.x + starX, canvasBounds.y + starY);
    await check(page.locator(".memory-detail")).toBeVisible();
    await page.keyboard.press("Escape");
    await resetView();
    await page.getByRole("button", { name: "全屏看星图" }).click();
    const orbit = page.getByRole("button", { name: "环游视角", exact: true });
    await orbit.click();
    await check(orbit).toHaveAttribute("aria-pressed", "true");
    await check(page.locator(".planet-tour-card")).toBeVisible();
    const firstStop = await page
      .locator(".planet-tour-card")
      .getAttribute("data-tour-node");
    await check
      .poll(
        () => page.locator(".planet-tour-card").getAttribute("data-tour-node"),
        { timeout: 20000 },
      )
      .not.toBe(firstStop);
    await page.waitForTimeout(800);
    await page.screenshot({
      path: ".tmp/scene-density/mobile-camera-orbit.png",
    });
    await page.getByRole("button", { name: "进入星球", exact: true }).click();
    await check(page.locator(".memory-detail")).toBeVisible();
    await check(
      page.getByRole("button", { name: "环游视角", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");
    await resetView();
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await page.getByRole("button", { name: "环游视角", exact: true }).click();
    await page.mouse.move(290, 410);
    await page.mouse.down();
    await page.mouse.move(220, 445, { steps: 15 });
    await page.mouse.up();
    await check(orbit).toHaveAttribute("aria-pressed", "false");
    await page.waitForTimeout(600);
    await page.screenshot({ path: ".tmp/scene-density/mobile-orbit.png" });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "星系", exact: true }).click();
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await page.waitForTimeout(1800);
    await page.screenshot({ path: ".tmp/scene-density/mobile-galaxy.png" });
    for (const caption of await page
      .locator(".constellation-caption:visible")
      .all()) {
      const box = await caption.boundingBox();
      if (box.x > -500) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(390);
      }
    }
    await page.setViewportSize({ width: 1440, height: 960 });
    await check(controls).toHaveAttribute("data-visible-era", "10");
    await page.waitForTimeout(1800);
    await page.screenshot({ path: ".tmp/scene-density/desktop-galaxy.png" });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "星图", exact: true }).click();
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: ".tmp/scene-density/desktop-map.png" });
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 844, height: 390 });
    await check
      .poll(async () =>
        Math.round((await page.locator("canvas").boundingBox()).height),
      )
      .toBe(390);
    expect(
      (await page.locator(".map-toolbar").boundingBox()).height,
    ).toBeLessThanOrEqual(56);
    await page.screenshot({ path: ".tmp/scene-density/compact-landscape.png" });
    await page.setViewportSize({ width: 320, height: 700 });
    await check
      .poll(async () =>
        Math.round((await page.locator("canvas").boundingBox()).width),
      )
      .toBe(320);
    const topbar = await page.locator(".map-toolbar").boundingBox();
    expect(topbar.x).toBeGreaterThanOrEqual(0);
    expect(topbar.x + topbar.width).toBeLessThanOrEqual(320);
    await page.goto(base + "/en");
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await check(
      page.getByRole("button", { name: "Rediscover a memory", exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: ".tmp/scene-density/compact-english.png" });
    expect(errors).toEqual([]);
    console.log(
      JSON.stringify({
        result: "PASS",
        errors,
        checks: [
          "80 context nodes retained; 10 mobile / 10 desktop displayed",
          "6 personal nodes always visible",
          "expanded / hidden modes",
          "search reveals hidden era node",
          "full screen and orbit gestures",
          "orbit starts; manual drag stops it",
          "chronological planet highlight advances; enter-planet opens details",
          "sphere click opens details",
          "actual personal sphere diameter >= 36 CSS px",
          "retina phone canvas renders at 2x resolution",
          "canvas fills viewport; 52px top bar and 54px dock",
          "rediscovery uses real personal memories, avoids repeat, saves edited detail",
          "settings and search open on demand; captions stay inside viewport",
          "axis and galaxy shader compilation",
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
