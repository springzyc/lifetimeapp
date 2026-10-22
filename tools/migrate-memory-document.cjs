const { loadEnvConfig } = require("@next/env");
const { Client } = require("pg");
const { readFileSync } = require("fs");
loadEnvConfig(process.cwd());
(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      readFileSync(
        "prisma/migrations/202610200001_memory_document/migration.sql",
        "utf8",
      ),
    );
    await client.query(
      readFileSync(
        "prisma/migrations/202610220001_space_signals/migration.sql",
        "utf8",
      ),
    );
    await client.query("COMMIT");
    console.log(
      "Memory document columns and space signals are ready (additive migrations).",
    );
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    await client.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
