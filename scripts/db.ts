/**
 * Команды базы (локально останавливайте dev-сервер: PGlite открывает папку базы одним процессом).
 *   pnpm db:migrate              — применить миграции (PGlite или Neon, по DATABASE_URL)
 *   pnpm db:seed                 — демо-данные (только в пустую базу)
 *   pnpm db:import-velanto       — загрузить/обновить каталог velanto.uz из data/velanto/catalog.json
 *   pnpm db:reset                — удалить локальную базу .data/pglite (только PGlite)
 *   pnpm admin:create <email>    — сделать зарегистрированного пользователя администратором
 *   pnpm role:set <email> <role> — выдать роль buyer | seller | admin
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";

try { process.loadEnvFile(".env.local"); } catch {}
try { process.loadEnvFile(".env"); } catch {}

const [cmd, ...args] = process.argv.slice(2);

async function main() {
  if (cmd === "reset") {
    if (process.env.DATABASE_URL) throw new Error("reset работает только с локальной PGlite");
    await rm(path.join(process.cwd(), ".data", "pglite"), { recursive: true, force: true });
    console.log("Локальная база удалена. При следующем запуске создастся заново с демо-данными.");
    return;
  }

  const { db, dbReady, getDbKind } = await import("../src/db/index");
  const dbKind = getDbKind();
  const s = await import("../src/db/schema");

  if (cmd === "migrate") {
    if (dbKind === "neon") {
      const { migrate } = await import("drizzle-orm/neon-serverless/migrator");
      await migrate(db as never, { migrationsFolder: "drizzle" });
    } else {
      await dbReady(); // PGlite мигрирует сама при открытии
    }
    console.log(`Миграции применены (${dbKind}).`);
  } else if (cmd === "seed") {
    await dbReady();
    const { seed } = await import("../src/db/seed");
    await seed(db, { onlyIfEmpty: true });
    console.log(`Демо-данные на месте (${dbKind}).`);
  } else if (cmd === "import-velanto") {
    await dbReady();
    const { importVelanto } = await import("../src/db/velanto");
    await importVelanto(db);
    console.log(`Каталог Velanto загружен (${dbKind}).`);
  } else if (cmd === "admin:create" || cmd === "role:set") {
    await dbReady();
    const email = args[0]?.toLowerCase();
    const role = (cmd === "admin:create" ? "admin" : args[1]) as "buyer" | "seller" | "admin";
    if (!email || !["buyer", "seller", "admin"].includes(role)) throw new Error("Укажите email и роль");
    const res = await db.update(s.user).set({ role, updatedAt: new Date() }).where(eq(s.user.email, email)).returning({ id: s.user.id });
    if (!res.length) throw new Error(`Пользователь ${email} не найден — сначала зарегистрируйтесь на сайте`);
    console.log(`${email} → ${role}`);
  } else {
    console.log("Команды: migrate | seed | reset | admin:create <email> | role:set <email> <role>");
  }
  process.exit(0);
}

main().catch((e) => { console.error(e.message ?? e, e.cause ?? ""); process.exit(1); });
