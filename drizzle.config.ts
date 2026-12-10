import { defineConfig } from "drizzle-kit";

// Миграции генерируются один раз и подходят и для PGlite (локально), и для Neon.
export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
});
