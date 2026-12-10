/** Куда вернуть после входа: только свой путь вида /checkout — без //, схем, обратных слешей и параметров. */
export function safeNext(v: unknown): string {
  return typeof v === "string" && /^\/[A-Za-z0-9/_-]{0,100}$/.test(v) && !v.startsWith("//") ? v : "/account";
}
