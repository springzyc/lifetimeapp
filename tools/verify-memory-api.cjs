const assert = require("node:assert/strict");
const { loadEnvConfig } = require("@next/env");
const { Client } = require("pg");
loadEnvConfig(process.cwd());
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3011";
if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw new Error("Local test server required");
const run = crypto.randomUUID();
const created = [];
async function request(
  path,
  { cookie, body, method = "GET", status = 200 } = {},
) {
  const r = await fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  assert.equal(r.status, status, `${path}: ${JSON.stringify(data)}`);
  return { data, cookie: r.headers.get("set-cookie")?.split(";")[0] };
}
async function account(label) {
  const email = `startrace-test-${run}-${label}@example.invalid`;
  const result = await request("/api/auth/register", {
    method: "POST",
    body: { email, password: `Test-9-${crypto.randomUUID()}` },
  });
  created.push(result.data.user.id);
  return result.cookie;
}
(async () => {
  const cookie = await account("owner"),
    other = await account("other");
  const node = {
    id: "memory-1",
    title: "测试记忆",
    titleEn: "Test memory",
    description: "虚构测试内容",
    descriptionEn: "Synthetic test content",
    rawText: "原始测试文字",
    year: 2018,
    userAge: 23,
    city: "上海",
    cityEn: "Shanghai",
    lat: 31.23,
    lng: 121.47,
    category: "personal",
    importance: 7,
    emotionalTone: "warm",
    source: "user",
    people: ["测试人物"],
    date: "2018-04-02",
    timePrecision: "day",
    imageUrl: "data:image/jpeg;base64,YWJj",
  };
  const branch = {
    id: "branch-1",
    type: "parallel",
    title: "测试分支",
    titleEn: "Test branch",
    hypothesis: "test",
    anchorNodeId: node.id,
    anchorPosition: [0, 50, 0],
    nodes: [{ ...node, id: "branch-node", position: [1, 55, 1] }],
    isVisible: true,
    createdAt: Date.now(),
  };
  const document = {
    version: 1,
    profile: { birthYear: 1995, birthCity: "杭州", currentCity: "上海" },
    nodes: [
      node,
      { ...node, id: "capsule", capsule: true, capsuleUnlockYear: 2030 },
      { ...node, id: "draft", isDraft: true },
    ],
    connections: [],
    branches: [branch],
    composer: "未完成的草稿",
    locale: "zh",
  };
  const id = crypto.randomUUID();
  let saved = (
    await request("/api/lifemap", {
      cookie,
      method: "POST",
      body: { lifeMapId: id, revision: 0, document },
    })
  ).data;
  assert.equal(saved.revision, 1);
  const restored = (await request(`/api/lifemap/${id}`, { cookie })).data
    .lifeMap.snapshot;
  assert.deepEqual(restored, document);
  saved = (
    await request("/api/lifemap", {
      cookie,
      method: "POST",
      body: { lifeMapId: id, revision: 0, document },
    })
  ).data;
  assert.equal(saved.revision, 1, "lost response retry must not duplicate");
  await request(`/api/lifemap/${id}`, { cookie: other, status: 404 });
  await request("/api/lifemap", {
    cookie: other,
    method: "POST",
    body: { lifeMapId: id, revision: 1, document },
    status: 404,
  });
  const concurrent = await Promise.all(
    ["A", "B"].map((title) =>
      fetch(base + "/api/lifemap", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          lifeMapId: id,
          revision: 1,
          document: { ...document, composer: title },
        }),
      }),
    ),
  );
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
  const latest = (await request(`/api/lifemap/${id}`, { cookie })).data.lifeMap;
  assert.equal(latest.revision, 2);
  const share = (
    await request("/api/share", {
      cookie,
      method: "POST",
      body: {
        lifeMapId: id,
        revision: 2,
        nodeIds: ["memory-1"],
        title: "Synthetic test share",
      },
    })
  ).data;
  const shared = (await request(`/api/share/${share.shortcode}`)).data.document;
  assert.equal(shared.nodes.length, 1);
  assert.equal(shared.nodes[0].rawText, undefined);
  assert.equal(shared.nodes[0].people, undefined);
  assert.equal(shared.composer, "");
  assert.equal(shared.branches.length, 0);
  await request("/api/share", {
    cookie,
    method: "POST",
    body: { lifeMapId: id, revision: 2, nodeIds: ["capsule"] },
    status: 400,
  });
  const afterDelete = {
    ...document,
    nodes: [],
    connections: [],
    branches: [],
    composer: "",
  };
  await request("/api/lifemap", {
    cookie,
    method: "POST",
    body: { lifeMapId: id, revision: 2, document: afterDelete },
  });
  const empty = (await request("/api/lifemap/primary", { cookie })).data
    .lifeMap;
  assert.equal(empty.snapshot.nodes.length, 0);
  assert.equal(empty.snapshot.branches.length, 0);
  assert.equal(
    (await request(`/api/share/${share.shortcode}`)).data.document.nodes.length,
    1,
    "share must remain frozen",
  );
  await request(`/api/share/${share.shortcode}`, {
    cookie: other,
    method: "DELETE",
    status: 404,
  });
  await request(`/api/share/${share.shortcode}`, { cookie, method: "DELETE" });
  await request(`/api/share/${share.shortcode}`, { status: 404 });
  console.log(
    "PASS: full field roundtrip, branches/capsules/photos, idempotency, concurrent revisions, owner isolation, empty deletion, selected snapshot, revocation.",
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    // Delete only test identities created by this process; no application data is touched.
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    try {
      await c.query("DELETE FROM share_links WHERE user_id = ANY($1::text[])", [
        created,
      ]);
      await c.query("DELETE FROM users WHERE id = ANY($1::text[])", [created]);
    } finally {
      await c.end();
    }
  });
