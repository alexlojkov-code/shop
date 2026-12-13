import path from "node:path";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import * as schema from "./schema";
import { seed } from "./seed";
import { ensureVelanto } from "./velanto";

/**
 * База данных:
 * - DATABASE_URL задан  → Neon (serverless Postgres).
 * - DATABASE_URL пустой → PGlite: настоящий Postgres в WebAssembly, файлы в .data/pglite.
 *   На Vercel без Neon — временная демо-база в /tmp (сбрасывается при перезапуске функции).
 * Схема и миграции одни и те же, переезд на Neon = заполнить DATABASE_URL.
 */
export type Db = PgliteDatabase<typeof schema>;

type State = { db: Db; ready: Promise<void>; kind: "neon" | "pglite" | "pglite-demo" };
const g = globalThis as unknown as { __shopDb?: State };

function create(): State {
  const url = process.env.DATABASE_URL;
  if (url) {
    const pool = new Pool({ connectionString: url });
    const db = drizzleNeon({ client: pool, schema }) as unknown as Db;
    return { db, ready: Promise.resolve(), kind: "neon" };
  }
  const onVercel = Boolean(process.env.VERCEL);
  const dataDir = onVercel ? "/tmp/shop-pglite" : path.join(process.cwd(), ".data", "pglite");
  mkdirSync(path.dirname(dataDir), { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzlePglite({ client, schema });
  const ready = (async () => {
    await migratePglite(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    await seed(db, { onlyIfEmpty: true });
    await ensureVelanto(db);
  })();
  return { db, ready, kind: onVercel ? "pglite-demo" : "pglite" };
}

/** База открывается при первом обращении, а не при импорте (сборка импортирует модули параллельно). */
const state = () => (g.__shopDb ??= create());

export const db = new Proxy({} as Db, {
  get(_t, prop) {
    const real = state().db as unknown as Record<PropertyKey, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});
export const getDbKind = () => state().kind;
/** Дождаться миграций и демо-данных (для PGlite). Для Neon — сразу. */
export const dbReady = () => state().ready;
export { schema };
