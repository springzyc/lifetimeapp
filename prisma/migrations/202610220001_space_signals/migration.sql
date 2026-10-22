CREATE TABLE IF NOT EXISTS "space_signals" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "node_id" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "city" TEXT NOT NULL,
  "city_key" TEXT NOT NULL,
  "alias" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "space_signals_user_id_node_id_key" ON "space_signals"("user_id", "node_id");
CREATE INDEX IF NOT EXISTS "space_signals_city_key_year_idx" ON "space_signals"("city_key", "year");
