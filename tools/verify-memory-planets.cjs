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
function referenceFixture() {
  const rows = [
    [1995, "出生在杭州", "杭州", "warm", 10, 2],
    [2003, "第一次搬家", "宁波", "cool", 7, 3],
    [2008, "考上大学，离开家", "北京", "exciting", 10, 4],
    [2011, "一个人去敦煌", "敦煌", "warm", 10, 1],
    [2013, "毕业那天下了雨", "北京", "neutral", 7, 5],
    [2015, "在上海安顿下来", "上海", "warm", 7, 2],
    [2016, "换了一份喜欢的工作", "上海", "exciting", 7, 3],
    [2019, "搬进有阳台的房子", "上海", "warm", 4, 1],
    [2020, "一个人的春天", "上海", "cool", 7, 0],
    [2022, "开始记下这些事", "上海", "warm", 7, 1],
    [2026, "开始新的生活", "杭州", "exciting", 10, 2],
  ];
  const doc = fixture();
  doc.nodes = rows.map(
    ([year, title, city, emotionalTone, importance, count], i) => ({
      ...doc.nodes[0],
      id: `reference-${i}`,
      year,
      userAge: year - 1995,
      title,
      titleEn: title,
      city,
      cityEn: city,
      emotionalTone,
      importance,
      people: Array.from({ length: count }, (_, j) => `同行者 ${j + 1}`),
    }),
  );
  doc.nodes.push({
    ...doc.nodes[0],
    id: "reference-era",
    year: 1997,
    userAge: 2,
    title: "香港回归那天",
    source: "era",
    category: "historical_event",
    importance: 4,
  });
  return doc;
}
function sparseFixture(count = 2) {
  const doc = fixture(10);
  doc.profile = {
    ...doc.profile,
    birthCity: "武汉",
    currentCity: "武汉",
    birthCityLat: 30.59,
    birthCityLng: 114.3,
  };
  const rows = [
    [1995, "出生在武汉", "武汉"],
    [1995, "1995年上大学", "哈尔滨"],
    [2008, "留在记忆里的一天", "武汉"],
    [2015, "搬到另一座城市", "上海"],
    [2020, "和朋友的一次旅行", "杭州"],
  ];
  const personal = rows.slice(0, count).map(([year, title, city], i) => ({
    ...doc.nodes[0],
    id: `sparse-personal-${i}`,
    year,
    userAge: year - 1995,
    title,
    titleEn: title,
    city,
    cityEn: city,
    source: i === 0 ? "confirmed" : "user",
    emotionalTone: "neutral",
    importance: 7,
    people: [],
  }));
  const era = doc.nodes.filter((n) => n.source === "era");
  const capsule = {
    ...doc.nodes[0],
    id: "sparse-capsule",
    year: 2031,
    userAge: 36,
    title: "时间胶囊 2031",
    titleEn: "Time capsule 2031",
    city: "武汉",
    cityEn: "Wuhan",
    capsule: true,
    capsuleUnlockYear: 2031,
    importance: 7,
    emotionalTone: "warm",
    people: [],
  };
  return { ...doc, nodes: [...personal, ...era, capsule] };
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
    options = {},
  ) {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: options.mobile ? 921 / 393 : 2,
      reducedMotion,
      ...(options.mobile
        ? {
            isMobile: true,
            hasTouch: true,
            userAgent:
              "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.49",
          }
        : {}),
    });
    await context.addInitScript(
      ({ doc, density }) => {
        if (density)
          localStorage.setItem(
            "startrace-display",
            JSON.stringify({
              state: {
                eraDensity: density,
                quality: "auto",
                spaceTime: true,
                reducedMotion: false,
              },
              version: 0,
            }),
          );
        localStorage.setItem(
          "startrace-map-v1:guest",
          JSON.stringify({
            document: doc,
            mapId: null,
            revision: 0,
            dirty: true,
          }),
        );
      },
      { doc, density: options.density },
    );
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
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".constellation-caption")].some(
        (el) =>
          el.dataset.starX && getComputedStyle(el).visibility === "visible",
      ),
    );
    await page.waitForTimeout(1500);
    return { context, page };
  }
  try {
    if (process.argv.includes("--motion")) {
      const sharp = require("sharp");
      await fs.mkdir(".tmp/planet-motion", { recursive: true });
      const raw = (buffer) =>
        sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      for (const reduced of [false, true]) {
        const { context, page } = await open(
          sparseFixture(2),
          { width: 393, height: 772 },
          reduced ? "reduce" : "no-preference",
          { mobile: true, density: "curated" },
        );
        const stars = await page
          .locator(".constellation-caption")
          .evaluateAll((els) =>
            els.map((el) => ({
              id: el.dataset.nodeId,
              x: Number(el.dataset.starX),
              y: Number(el.dataset.starY),
              r: Number(el.dataset.starRadius),
            })),
          );
        expect(
          stars.find((s) => s.id === "sparse-personal-0").r,
        ).toBeGreaterThan(27);
        expect(
          Math.min(
            ...stars.filter((s) => s.id.startsWith("era-")).map((s) => s.r),
          ),
        ).toBeGreaterThan(9);
        const frames = [];
        const capture = !reduced ? await context.newCDPSession(page) : null;
        if (capture) {
          capture.on("Page.screencastFrame", (frame) => {
            frames.push({ data: frame.data, time: frame.metadata.timestamp });
            capture
              .send("Page.screencastFrameAck", { sessionId: frame.sessionId })
              .catch(() => {});
          });
          await capture.send("Page.startScreencast", {
            format: "jpeg",
            quality: 85,
            maxWidth: 393,
            maxHeight: 772,
            everyNthFrame: 1,
          });
        }
        const before = await page.screenshot({
          path: `.tmp/planet-motion/${reduced ? "reduced" : "moving"}-start.png`,
        });
        const a = await raw(before);
        let sphereChanges = 0,
          flowChanges = 0;
        for (let frame = 0; frame < 3; frame++) {
          await page.waitForTimeout(900);
          const after = await page.screenshot({
            path: `.tmp/planet-motion/${reduced ? "reduced" : "moving"}-${frame}.png`,
          });
          const b = await raw(after),
            scale = a.info.width / 393;
          const personal = stars.find((s) => s.id === "sparse-personal-1");
          let sphere = 0,
            flow = 0;
          for (let y = (80 * scale) | 0; y < a.info.height - 85 * scale; y++)
            for (let x = 0; x < a.info.width; x++) {
              const i = (y * a.info.width + x) * a.info.channels;
              const changed =
                Math.max(
                  Math.abs(a.data[i] - b.data[i]),
                  Math.abs(a.data[i + 1] - b.data[i + 1]),
                  Math.abs(a.data[i + 2] - b.data[i + 2]),
                ) > 10;
              if (!changed) continue;
              const sx = x / scale,
                sy = y / scale;
              if (
                Math.hypot(sx - personal.x, sy - personal.y) <
                personal.r * 0.68
              )
                sphere++;
              if (
                stars.some(
                  (s) =>
                    Math.hypot(sx - s.x, sy - s.y) <
                    s.r * (s.id === "sparse-capsule" ? 2.2 : 1.1) + 4,
                )
              )
                continue;
              const gold = (d) =>
                d[i] > d[i + 1] * 1.06 &&
                d[i + 1] > 90 &&
                d[i + 2] < d[i + 1] * 0.9;
              if (gold(a.data) || gold(b.data)) flow++;
            }
          sphereChanges = Math.max(sphereChanges, sphere);
          flowChanges = Math.max(flowChanges, flow);
        }
        if (reduced) {
          expect(sphereChanges).toBe(0);
          expect(flowChanges).toBe(0);
        } else {
          expect(sphereChanges).toBeGreaterThan(100);
          expect(flowChanges).toBeGreaterThan(25);
        }
        const positions = await page
          .locator('.constellation-caption[data-node-id^="sparse-personal-"]')
          .evaluateAll((els) =>
            els.map((el) => ({
              id: el.dataset.nodeId,
              x: Number(el.dataset.starX),
              y: Number(el.dataset.starY),
            })),
          );
        for (const p of positions) {
          const original = stars.find((s) => s.id === p.id);
          expect(Math.hypot(p.x - original.x, p.y - original.y)).toBeLessThan(
            reduced ? 0.25 : 7,
          );
        }
        if (capture) {
          await capture.send("Page.stopScreencast");
          await fs.mkdir(".tmp/planet-motion/frames", { recursive: true });
          const manifest = ["ffconcat version 1.0"];
          for (let i = 0; i < frames.length; i++) {
            const name = `frame-${String(i).padStart(4, "0")}.jpg`;
            await fs.writeFile(
              `.tmp/planet-motion/frames/${name}`,
              Buffer.from(frames[i].data, "base64"),
            );
            manifest.push(
              `file '${name}'`,
              `duration ${Math.max(0.016, (frames[i + 1]?.time ?? frames[i].time + 0.05) - frames[i].time)}`,
            );
          }
          await fs.writeFile(
            ".tmp/planet-motion/frames/motion.ffconcat",
            manifest.join("\n"),
          );
        }
        await context.close();
        results.push({ reduced, sphereChanges, flowChanges });
      }
      expect(errors).toEqual([]);
      console.log(JSON.stringify({ result: "PASS", results, errors }));
      return;
    }
    if (process.argv.includes("--sparse-mobile")) {
      await fs.mkdir(".tmp/sparse-mobile", { recursive: true });
      for (const [name, count, width, height, density] of [
        ["same-year-rich", 2, 393, 772, "expanded"],
        ["same-year-compact", 2, 360, 740, "curated"],
        ["single", 1, 393, 772, "curated"],
        ["empty", 0, 360, 740, "curated"],
        ["three", 3, 412, 810, "expanded"],
        ["five", 5, 393, 772, "curated"],
        ["landscape", 2, 740, 360, "curated"],
      ]) {
        if (process.argv.includes("--only-five") && name !== "five") continue;
        const { context, page } = await open(
          sparseFixture(count),
          { width, height },
          "no-preference",
          { mobile: true, density },
        );
        await page.screenshot({ path: `.tmp/sparse-mobile/${name}.png` });
        const personal = page.locator(
          '.constellation-caption[data-node-id^="sparse-personal-"]',
        );
        const points = await personal.evaluateAll((els) =>
          els.map((el) => ({
            id: el.dataset.nodeId,
            x: Number(el.dataset.starX),
            y: Number(el.dataset.starY),
            r: Number(el.dataset.starRadius),
          })),
        );
        await expect(personal).toHaveCount(count);
        for (const label of await personal.all()) {
          await expect(label).toBeVisible();
          if (height > 600) {
            const box = await label.boundingBox(),
              y = Number(await label.getAttribute("data-star-y"));
            expect(Math.abs(box.y + box.height / 2 - y), name).toBeLessThan(22);
          }
        }
        if (count === 2) {
          expect(Math.abs(points[0].y - points[1].y)).toBeLessThan(
            height * 0.42,
          );
          expect(
            Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
          ).toBeGreaterThan(points[0].r + points[1].r + 8);
        }
        const contextPoints = await page
          .locator(".constellation-caption.is-era")
          .evaluateAll((els) =>
            els.map((el) => ({
              id: el.dataset.nodeId,
              x: Number(el.dataset.starX),
              y: Number(el.dataset.starY),
              r: Number(el.dataset.starRadius),
            })),
          );
        expect(contextPoints.length).toBe(density === "expanded" ? 16 : 10);
        if (height > 600) {
          const contextLabels = page.locator(
            ".constellation-caption.is-era:visible",
          );
          await expect(contextLabels, name).toHaveCount(1);
          const contextLabel = await contextLabels.boundingBox();
          // Context text must not cover the short personal arc.
          if (count === 2) {
            expect(contextLabel.width).toBeLessThan(183);
            expect(
              await contextLabels.evaluate(
                (el) => getComputedStyle(el).fontSize,
              ),
            ).toBe("11px");
          }
        }
        const left = Math.min(...contextPoints.map((p) => p.x)),
          right = Math.max(...contextPoints.map((p) => p.x));
        const xBins = new Set(
          contextPoints.map((p) =>
            Math.min(
              5,
              Math.floor(((p.x - left) / Math.max(1, right - left)) * 6),
            ),
          ),
        );
        // Reject two narrow bead columns, without imposing an artificial uniform density.
        const xs = contextPoints.map((p) => p.x).sort((a, b) => a - b);
        const squaredError = (values) => {
          const mean = values.reduce((a, b) => a + b, 0) / values.length;
          return values.reduce((sum, x) => sum + (x - mean) ** 2, 0);
        };
        const twoColumnResidual = Math.sqrt(
          Math.min(
            ...xs
              .slice(1)
              .map(
                (_, i) =>
                  squaredError(xs.slice(0, i + 1)) +
                  squaredError(xs.slice(i + 1)),
              ),
          ) / xs.length,
        );
        expect(xBins.size, name).toBeGreaterThanOrEqual(4);
        expect(
          twoColumnResidual / Math.max(1, right - left),
          name,
        ).toBeGreaterThan(0.07);
        await expect(
          page.locator('[data-node-id="sparse-capsule"]'),
        ).toBeVisible();
        await expect(
          page.locator('[data-node-id="sparse-capsule"]'),
        ).toContainText("2031");
        await page.screenshot({ path: `.tmp/sparse-mobile/${name}.png` });
        for (const label of await personal.all())
          await expect(label).toBeVisible();
        await expect(
          page.locator('[data-node-id="sparse-capsule"]'),
        ).toBeVisible();
        if (points.length) {
          await page.touchscreen.tap(points[0].x, points[0].y);
          await expect(page.locator(".memory-detail")).toHaveAttribute(
            "data-memory-id",
            points[0].id,
          );
          await page
            .getByRole("button", { name: "关闭详情", exact: true })
            .click();
        }
        const background = contextPoints
          .filter(
            (p) =>
              p.x > 24 && p.x < width - 24 && p.y > 90 && p.y < height - 90,
          )
          .sort(
            (a, b) =>
              Math.min(
                ...points.map((p) => Math.hypot(b.x - p.x, b.y - p.y)),
                Infinity,
              ) -
              Math.min(
                ...points.map((p) => Math.hypot(a.x - p.x, a.y - p.y)),
                Infinity,
              ),
          )[0];
        await page.touchscreen.tap(background.x, background.y);
        await expect(page.locator(".memory-detail")).toHaveAttribute(
          "data-memory-id",
          background.id,
        );
        await page
          .getByRole("button", { name: "关闭详情", exact: true })
          .click();
        const saved = await page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("startrace-map-v1:guest")).document
              .nodes,
        );
        expect(
          saved.filter((n) => n.source !== "era" && !n.capsule),
        ).toHaveLength(count);
        const facts = (nodes) =>
          nodes.map(({ id, title, year, city, capsule }) => ({
            id,
            title,
            year,
            city,
            capsule,
          }));
        expect(facts(saved)).toEqual(facts(sparseFixture(count).nodes));
        results.push({
          name,
          personal: count,
          era: contextPoints.length,
          horizontalBands: xBins.size,
          twoColumnResidual: Math.round(twoColumnResidual),
          span:
            count === 2
              ? Math.round(Math.abs(points[0].y - points[1].y))
              : null,
        });
        await context.close();
      }
      expect(errors).toEqual([]);
      console.log(JSON.stringify({ result: "PASS", results, errors }));
      return;
    }
    if (process.argv.includes("--story-reference")) {
      await fs.mkdir(".tmp/story-reference", { recursive: true });
      for (const [name, width, height] of [
        ["phone", 390, 844],
        ["reference", 578, 775],
        ["portrait", 1150, 1300],
        ["desktop", 1440, 960],
      ]) {
        const { context, page } = await open(referenceFixture(), {
          width,
          height,
        });
        const captions = page.locator(
          ".constellation-caption:not(.is-era):visible",
        );
        const count = await captions.count();
        await page.screenshot({ path: `.tmp/story-reference/${name}-map.png` });
        expect(count).toBeGreaterThanOrEqual(width === 390 ? 8 : 9);
        const data = await captions.evaluateAll((els) =>
          els.map((el) => {
            const box = el.getBoundingClientRect();
            return {
              id: el.dataset.nodeId,
              x: Number(el.dataset.starX),
              y: Number(el.dataset.starY),
              radius: Number(el.dataset.starRadius),
              align: el.dataset.labelAlign,
              box: { x: box.x, y: box.y, w: box.width, h: box.height },
            };
          }),
        );
        const birth = data.find((n) => n.id === "reference-0"),
          latest = data.find((n) => n.id === "reference-10");
        expect(birth).toBeTruthy();
        expect(latest).toBeTruthy();
        expect(birth.y - latest.y).toBeGreaterThan(height * 0.58);
        expect(birth.x / width).toBeGreaterThan(0.3);
        expect(birth.x / width).toBeLessThan(0.5);
        expect(latest.y).toBeGreaterThan(70);
        expect(birth.y).toBeLessThan(height - 70);
        // Spatial composition can put labels on either side. Verify actual
        // readability rather than requiring the former inward-only pattern.
        const stars = await page
          .locator(".constellation-caption")
          .evaluateAll((els) =>
            els.map((el) => ({
              x: Number(el.dataset.starX),
              y: Number(el.dataset.starY),
              r: Number(el.dataset.starRadius),
            })),
          );
        for (const label of data)
          for (const star of stars) {
            const x = Math.max(
              label.box.x,
              Math.min(label.box.x + label.box.w, star.x),
            );
            const y = Math.max(
              label.box.y,
              Math.min(label.box.y + label.box.h, star.y),
            );
            expect(
              Math.hypot(x - star.x, y - star.y) + 2,
            ).toBeGreaterThanOrEqual(star.r);
          }
        for (const a of data)
          for (const b of data.filter((b) => b !== a))
            expect(
              a.box.x + a.box.w <= b.box.x ||
                b.box.x + b.box.w <= a.box.x ||
                a.box.y + a.box.h <= b.box.y ||
                b.box.y + b.box.h <= a.box.y,
            ).toBe(true);
        await page.screenshot({ path: `.tmp/story-reference/${name}-map.png` });
        await page
          .getByRole("button", { name: "人生回放", exact: true })
          .click();
        const slider = page.getByRole("slider", {
          name: "回放年份",
          exact: true,
        });
        await slider.focus();
        await slider.press("End");
        await page
          .getByRole("button", { name: "全屏看星图", exact: true })
          .click();
        await page.waitForTimeout(1000);
        await expect(page.locator(".replay-cinematic-year")).toContainText(
          "2026",
        );
        expect(
          (await page.locator(".life-replay").boundingBox()).height,
        ).toBeLessThanOrEqual(76);
        await page.screenshot({
          path: `.tmp/story-reference/${name}-replay.png`,
        });
        results.push({
          name,
          captions: count,
          diameters: data.map((n) => Math.round(n.radius * 2)),
          inward: data.filter(
            (n) => n.align === (n.x < width / 2 ? "left" : "right"),
          ).length,
        });
        await context.close();
      }
      expect(errors).toEqual([]);
      console.log(JSON.stringify({ result: "PASS", results, errors }));
      return;
    }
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
