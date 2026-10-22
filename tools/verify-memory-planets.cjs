const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const executablePath =
  process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
  "/Users/zyc/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const titles = [
  "出生在杭州",
  "第一次搬家",
  "考上大学，离开家",
  "一个人去敦煌",
  "毕业那天下了雨",
  "在上海安顿下来",
  "换了一份喜欢的工作",
  "一个人的春天",
  "开始记下这些事",
  "开始新的生活",
];
function fixture(count = 10, coeval = false) {
  const years = [1995, 2003, 2008, 2011, 2013, 2015, 2016, 2020, 2022, 2026];
  const personal = Array.from({ length: count }, (_, i) => ({
    id: `personal-${i}`,
    title: titles[i % 10] + (i >= 10 ? ` ${i + 1}` : ""),
    titleEn: `Memory ${i + 1}`,
    description: "合成测试记忆，验证用。",
    descriptionEn: "Synthetic fixture.",
    year: coeval
      ? 2010
      : count === 10
        ? years[i]
        : 1995 + Math.floor((i * 31) / Math.max(1, count - 1)),
    userAge: coeval
      ? 15
      : count === 10
        ? years[i] - 1995
        : Math.floor((i * 31) / Math.max(1, count - 1)),
    city: i < 3 ? "杭州" : "上海",
    cityEn: i < 3 ? "Hangzhou" : "Shanghai",
    lat: 30.27,
    lng: 120.15,
    category: "personal",
    importance: 6 + (i % 5),
    source: "user",
    emotionalTone: ["warm", "cool", "exciting", "neutral"][i % 4],
    timePrecision: "year",
    people: i % 3 === 0 ? ["小林", "小陈", "阿青", "小周"] : [],
    position: [0, 37 + i, 0],
  }));
  const era = Array.from({ length: 40 }, (_, i) => ({
    ...personal[0],
    id: `era-${i}`,
    title: `时代线索 ${i + 1}`,
    titleEn: `Era ${i + 1}`,
    source: "era",
    category: "technology",
    year: 1995 + (i % 31),
    userAge: i % 31,
    emotionalTone: "neutral",
    importance: 3 + (i % 5),
  }));
  return {
    version: 1,
    profile: {
      birthYear: 1995,
      birthCity: "杭州",
      currentCity: "上海",
      birthCityLat: 30.27,
      birthCityLng: 120.15,
    },
    nodes: [...personal, ...era],
    connections: [],
    branches: [],
    composer: "",
    locale: "zh",
  };
}
(async () => {
  await fs.mkdir(".tmp/memory-planets", { recursive: true });
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const errors = [],
    results = [];
  async function open(
    doc,
    viewport = { width: 390, height: 844 },
    reducedMotion = "no-preference",
  ) {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      reducedMotion,
    });
    await context.addInitScript((doc) => {
      localStorage.setItem(
        "startrace-map-v1:guest",
        JSON.stringify({
          document: doc,
          mapId: null,
          revision: 0,
          dirty: true,
        }),
      );
    }, doc);
    const page = await context.newPage();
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
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(1500);
    return { context, page };
  }
  try {
    const { context, page } = await open(fixture());
    await page.screenshot({ path: ".tmp/memory-planets/mobile-story.png" });
    expect((await page.locator("canvas").boundingBox()).height).toBe(844);
    expect(
      (await page.locator(".map-action-dock").boundingBox()).height,
    ).toBeLessThanOrEqual(56);
    await expect(page.locator(".life-replay")).toHaveCount(0);
    const labels = page.locator(".constellation-caption:not(.is-era):visible");
    expect(await labels.count()).toBeGreaterThanOrEqual(4);
    const typography = await labels.first().evaluate((el) => ({
      size: parseFloat(getComputedStyle(el).fontSize),
      height: el.getBoundingClientRect().height,
    }));
    expect(typography.size).toBeGreaterThanOrEqual(13);
    for (const l of await labels.all())
      expect(
        Number(await l.getAttribute("data-star-radius")),
      ).toBeGreaterThanOrEqual(17.9);
    await page.getByRole("button", { name: "人生回放", exact: true }).click();
    const replay = page.locator(".life-replay");
    await expect(replay).toHaveAttribute("data-playing", "true");
    await expect(page.locator(".map-action-dock")).toHaveCount(0);
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: "暂停回放", exact: true }).click();
    const pausedYear = await replay.getAttribute("data-year");
    await page.waitForTimeout(500);
    expect(await replay.getAttribute("data-year")).toBe(pausedYear);
    expect(Number(pausedYear)).toBeLessThan(2005);
    await expect(page.locator(".memory-detail")).toHaveCount(0);
    const slider = page.getByRole("slider", { name: "回放年份", exact: true });
    await slider.focus();
    await slider.press("Home");
    await expect(replay).toHaveAttribute("data-playing", "false");
    await slider.press("End");
    await expect(replay).toHaveAttribute("data-complete", "true");
    await expect(replay).toContainText("10 段个人经历 · 留下 2 座城市的记忆");
    await page.screenshot({ path: ".tmp/memory-planets/replay-complete.png" });
    const before = Date.now();
    await page.getByRole("button", { name: "重新播放", exact: true }).click();
    await expect(replay).toHaveAttribute("data-complete", "true", {
      timeout: 20000,
    });
    const duration = Date.now() - before;
    expect(duration).toBeGreaterThanOrEqual(14500);
    expect(duration).toBeLessThan(19000);
    results.push({ replayDurationMs: duration });
    await page.getByRole("button", { name: "退出回放", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "人生回放", exact: true }),
    ).toBeFocused();
    await page.getByRole("button", { name: "星系", exact: true }).click();
    await page.waitForTimeout(1400);
    await page.screenshot({ path: ".tmp/memory-planets/mobile-galaxy.png" });
    await page.getByRole("button", { name: "人生回放", exact: true }).click();
    await page.getByRole("button", { name: "全屏看星图", exact: true }).click();
    await expect(page.locator(".map-toolbar")).toBeHidden();
    await expect(replay).toBeVisible();
    await page.getByRole("button", { name: "暂停回放", exact: true }).click();
    await page.screenshot({ path: ".tmp/memory-planets/immersive-replay.png" });
    await page.getByRole("button", { name: "退出回放", exact: true }).click();
    await page.getByRole("button", { name: "退出全屏", exact: true }).click();
    await context.close();
    const reduced = await open(
      fixture(3),
      { width: 320, height: 700 },
      "reduce",
    );
    await reduced.page
      .getByRole("button", { name: "人生回放", exact: true })
      .click();
    await expect(reduced.page.locator(".life-replay")).toHaveAttribute(
      "data-playing",
      "false",
    );
    await expect(
      reduced.page.getByRole("button", { name: "播放回放", exact: true }),
    ).toBeDisabled();
    const scrub = reduced.page.getByRole("slider", {
      name: "回放年份",
      exact: true,
    });
    await scrub.focus();
    await scrub.press("End");
    await expect(reduced.page.locator(".life-replay")).toContainText(
      "3 段个人经历",
    );
    await reduced.page.screenshot({
      path: ".tmp/memory-planets/reduced-320.png",
    });
    await reduced.context.close();
    for (const count of [30, 100]) {
      const dense = await open(fixture(count), { width: 1440, height: 1000 });
      await dense.page.screenshot({
        path: `.tmp/memory-planets/dense-${count}.png`,
      });
      const boxes = await dense.page
        .locator(".constellation-caption:visible")
        .evaluateAll((els) =>
          els.map((e) => {
            const b = e.getBoundingClientRect();
            return { x: b.x, y: b.y, w: b.width, h: b.height };
          }),
        );
      for (const a of boxes)
        for (const b of boxes.filter((b) => b !== a))
          expect(
            a.x + a.w <= b.x ||
              b.x + b.w <= a.x ||
              a.y + a.h <= b.y ||
              b.y + b.h <= a.y,
          ).toBe(true);
      const chapter = dense.page
        .locator(
          '.constellation-caption:not(.is-era):not([data-chapter-size="1"]):visible',
        )
        .first();
      const chapterSize = Number(
        await chapter.getAttribute("data-chapter-size"),
      );
      expect(chapterSize).toBeGreaterThan(1);
      await chapter.click();
      await expect(dense.page.locator(".map-browser")).toBeVisible();
      await expect(dense.page.locator(".map-browser .memory-row")).toHaveCount(
        chapterSize,
      );
      await expect(dense.page.locator(".map-browser")).toContainText(
        `这个阶段 · ${chapterSize} 段记忆`,
      );
      await dense.page
        .getByRole("button", { name: "查看全部记忆", exact: true })
        .click();
      await expect(dense.page.locator(".map-browser .memory-row")).toHaveCount(
        count + 40,
      );
      results.push({
        records: count,
        visibleCaptions: boxes.length,
        chapterSize,
      });
      await dense.context.close();
    }
    const sharedYear = await open(fixture(5, true));
    await sharedYear.page
      .getByRole("button", { name: "人生回放", exact: true })
      .click();
    await sharedYear.page
      .getByRole("button", { name: "暂停回放", exact: true })
      .click();
    const target = sharedYear.page
      .locator(".constellation-caption:not(.is-era):visible")
      .first();
    const targetId = await target.getAttribute("data-node-id");
    await target.click();
    await expect(sharedYear.page.locator(".life-replay")).toHaveAttribute(
      "data-current-node",
      targetId,
    );
    await sharedYear.page
      .getByRole("button", { name: "进入星球", exact: true })
      .click();
    await expect(sharedYear.page.locator(".memory-detail")).toHaveAttribute(
      "data-memory-id",
      targetId,
    );
    await sharedYear.context.close();
    const coeval = await open(fixture(100, true));
    await coeval.page.screenshot({
      path: ".tmp/memory-planets/coeval-100-mobile.png",
    });
    const chapter = coeval.page
      .locator(".constellation-caption:not(.is-era):visible")
      .first();
    const chapterSize = Number(await chapter.getAttribute("data-chapter-size"));
    await chapter.click();
    await expect(coeval.page.locator(".map-browser .memory-row")).toHaveCount(
      chapterSize,
    );
    await coeval.page
      .getByRole("button", { name: "查看全部记忆", exact: true })
      .click();
    await expect(coeval.page.locator(".map-browser .memory-row")).toHaveCount(
      140,
    );
    await coeval.context.close();
    expect(errors).toEqual([]);
    console.log(
      JSON.stringify({
        result: "PASS",
        results,
        errors,
        checks: [
          "full viewport and compact controls",
          "personal titles readable",
          "explicit 15-second replay",
          "pause, keyboard scrub, restart, focus return",
          "correct personal-only statistics",
          "galaxy and immersive replay",
          "reduced motion static scrubbing",
          "30/100 records and label collision avoidance",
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
