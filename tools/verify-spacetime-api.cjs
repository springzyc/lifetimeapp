const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Client } = require("pg");
require("@next/env").loadEnvConfig(process.cwd());
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
(async () => {
  const { SignJWT } = await import("jose");
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const users = [randomUUID(), randomUUID()],
    maps = [randomUUID(), randomUUID()];
  const node = {
    id: "published-memory",
    title: "私人标题不能出现在信号中",
    titleEn: "Private title",
    description: "PRIVATE_TEXT_DO_NOT_EXPOSE",
    descriptionEn: "Private description",
    year: 2018,
    userAge: 23,
    city: "杭州",
    cityEn: "Hangzhou",
    lat: 30.27,
    lng: 120.15,
    category: "personal",
    importance: 8,
    emotionalTone: "warm",
    source: "user",
    timePrecision: "year",
    position: [0, 55, 0],
    people: ["PRIVATE_PERSON"],
    rawText: "PRIVATE_RAW",
  };
  const cookies = [];
  try {
    for (let i = 0; i < 2; i++) {
      await db.query(
        "INSERT INTO users(id,created_at,updated_at) VALUES($1,NOW(),NOW())",
        [users[i]],
      );
      const doc = {
        version: 1,
        profile: { birthYear: 1995, birthCity: "杭州", currentCity: "上海" },
        nodes: [
          node,
          { ...node, id: "era-memory", source: "era" },
          { ...node, id: "draft-memory", isDraft: true },
          { ...node, id: "unknown-memory", timePrecision: "unknown" },
        ],
        connections: [],
        branches: [],
        composer: "",
        locale: "zh",
      };
      await db.query(
        "INSERT INTO life_maps(id,user_id,birth_year,birth_city,birth_city_en,current_city,current_city_en,locale,snapshot,revision,created_at,updated_at) VALUES($1,$2,1995,$3,$4,$5,$6,$7,$8::jsonb,1,NOW(),NOW())",
        [
          maps[i],
          users[i],
          "杭州",
          "Hangzhou",
          "上海",
          "Shanghai",
          "zh",
          JSON.stringify(doc),
        ],
      );
      const token = await new SignJWT({ userId: users[i] })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode(process.env.JWT_SECRET));
      cookies.push(`lifemap_session=${token}`);
    }
    async function request(path, method = "GET", data, cookie) {
      const r = await fetch(base + path, {
        method,
        headers: {
          ...(cookie ? { Cookie: cookie } : {}),
          ...(data ? { "Content-Type": "application/json" } : {}),
        },
        ...(data ? { body: JSON.stringify(data) } : {}),
      });
      return { status: r.status, data: await r.json() };
    }
    const get = (cookie, year = 2018, city = "杭州") =>
      request(
        `/api/spacetime?${new URLSearchParams({ year: String(year), city, nodeId: node.id })}`,
        "GET",
        null,
        cookie,
      );
    const body = {
      lifeMapId: maps[1],
      nodeId: node.id,
      alias: "接口验证旅行者",
      message: "合成测试信号",
      consent: true,
    };
    assert.equal((await request("/api/spacetime", "POST", body)).status, 401);
    assert.equal(
      (
        await request(
          "/api/spacetime",
          "POST",
          { ...body, consent: false },
          cookies[1],
        )
      ).status,
      400,
    );
    assert.equal(
      (await request("/api/spacetime", "POST", body, cookies[0])).status,
      404,
    );
    for (const nodeId of ["era-memory", "draft-memory", "unknown-memory"])
      assert.equal(
        (
          await request(
            "/api/spacetime",
            "POST",
            { ...body, nodeId },
            cookies[1],
          )
        ).status,
        400,
      );
    assert.equal(
      (await get(cookies[0])).data.signals.some((s) => s.alias === body.alias),
      false,
    );
    const published = await request(
      "/api/spacetime",
      "POST",
      { ...body, year: 2024, city: "上海", description: "EXTRA_PRIVATE_FIELD" },
      cookies[1],
    );
    assert.equal(published.status, 200);
    assert.equal(published.data.mine.year, 2018);
    assert.equal(published.data.mine.city, "杭州");
    const found = await get(cookies[0], 2018, "杭州市");
    assert.equal(found.status, 200);
    assert.ok(found.data.signals.some((s) => s.alias === body.alias));
    assert.equal(
      (await get(cookies[1])).data.signals.some((s) => s.alias === body.alias),
      false,
    );
    for (const result of [
      await get(cookies[0], 2019),
      await get(cookies[0], 2018, "上海"),
    ])
      assert.equal(
        result.data.signals.some((s) => s.alias === body.alias),
        false,
      );
    const text = JSON.stringify(found.data);
    for (const privateText of [
      "PRIVATE_TEXT",
      "PRIVATE_PERSON",
      "PRIVATE_RAW",
      "Private title",
      users[1],
      node.id,
    ])
      assert.equal(text.includes(privateText), false);
    await request("/api/spacetime", "DELETE", { nodeId: node.id }, cookies[0]);
    assert.ok(
      (await get(cookies[0])).data.signals.some((s) => s.alias === body.alias),
    );
    assert.equal(
      (
        await request(
          "/api/spacetime",
          "DELETE",
          { nodeId: node.id },
          cookies[1],
        )
      ).status,
      200,
    );
    assert.equal(
      (await get(cookies[0])).data.signals.some((s) => s.alias === body.alias),
      false,
    );
    if (process.env.TEST_SPACETIME_UI === "1") {
      await request("/api/spacetime", "POST", body, cookies[1]);
      const { chromium, expect } = require("@playwright/test");
      const fs = require("node:fs/promises");
      await fs.mkdir(".tmp/universe", { recursive: true });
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
        await context.addCookies([
          {
            name: "lifemap_session",
            value: cookies[0].split("=")[1],
            url: base,
            httpOnly: true,
            sameSite: "Lax",
          },
        ]);
        await context.addInitScript(
          ({ userId, mapId }) =>
            localStorage.setItem(
              "lifemap-user",
              JSON.stringify({
                state: { user: { id: userId }, lifeMapId: mapId },
                version: 0,
              }),
            ),
          { userId: users[0], mapId: maps[0] },
        );
        const page = await context.newPage();
        await page.route("**/api/era-memory", (r) =>
          r.fulfill({ json: { nodes: [], connections: [] } }),
        );
        await page.goto(base + "/zh");
        await expect(page.locator(".memory-row").first()).toBeVisible({
          timeout: 20000,
        });
        await page.locator(".memory-row").first().getByRole("button").click();
        await page
          .getByRole("button", { name: "寻找相同时空的人", exact: true })
          .click();
        await expect(page.getByText(body.alias, { exact: true })).toBeVisible();
        await page.screenshot({
          path: ".tmp/universe/same-spacetime-people.png",
        });
        await page
          .getByRole("button", { name: "点亮我的时空信号", exact: true })
          .click();
        await page
          .getByLabel("公开昵称", { exact: true })
          .fill("浏览器验证旅行者");
        await page
          .getByLabel("给同路人的一句话（选填）", { exact: true })
          .fill("这是一条自动化测试信号。");
        const publish = page.getByRole("button", {
          name: "发布时空信号",
          exact: true,
        });
        await expect(publish).toBeDisabled();
        await page
          .getByLabel("我愿意公开这条时空信号", { exact: true })
          .check();
        await expect(publish).toBeEnabled();
        await publish.click();
        await expect(
          page.getByText("你的时空信号已点亮", { exact: true }),
        ).toBeVisible();
        await page.screenshot({
          path: ".tmp/universe/real-signals-mobile.png",
        });
        await page
          .getByRole("button", { name: "撤回信号", exact: true })
          .click();
        await expect(
          page.getByText("你的时空信号已点亮", { exact: true }),
        ).toHaveCount(0);
        assert.equal(
          (await get(cookies[1])).data.signals.some(
            (s) => s.alias === "浏览器验证旅行者",
          ),
          false,
        );
        console.log(
          "Public signal UI: matching, consent, publish and withdraw PASS",
        );
      } finally {
        await browser.close();
      }
    }
    console.log(
      JSON.stringify({
        result: "PASS",
        checks: [
          "real database publish/read/withdraw",
          "authentication and map ownership",
          "explicit consent",
          "confirmed personal memories only",
          "exact city/year matching",
          "private text, people, raw text and user ID excluded",
          "withdrawal affects own signal only",
        ],
      }),
    );
  } finally {
    await db.query("DELETE FROM users WHERE id=ANY($1::text[])", [users]);
    await db.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
