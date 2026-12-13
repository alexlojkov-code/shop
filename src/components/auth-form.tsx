"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { Link, useRouter } from "@/i18n/navigation";
import { safeNext } from "@/lib/safe-next";

type Mode = "login" | "register";

export function AuthForm({ mode, demoDb = false, next }: { mode: Mode; demoDb?: boolean; next?: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function errorText(code?: string, status?: number) {
    if (status === 429) return t("errorRate");
    if (code === "INVALID_EMAIL_OR_PASSWORD") return t("errorInvalid");
    if (code === "USER_ALREADY_EXISTS" || code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") return t("errorExists");
    if (code === "PASSWORD_TOO_SHORT") return t("errorWeak");
    return t("errorGeneric");
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    const res = mode === "login"
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ email, password, name: String(f.get("name")).trim(), locale } as never);
    setPending(false);
    if (res.error) {
      setError(errorText(res.error.code, res.error.status));
      return;
    }
    if (mode === "register" && !res.data?.token) {
      setNotice(t("verifySent", { email }));
      return;
    }
    router.push(safeNext(next));
    router.refresh();
  }

  const field = "mt-1 block w-full rounded-lg border border-grout bg-panel px-3 py-3 text-base outline-none focus-visible:border-ink";

  return (
    <section className="mx-auto w-full max-w-sm px-4 py-12 sm:py-20">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{mode === "login" ? t("loginTitle") : t("registerTitle")}</h1>
      {demoDb && <p role="note" className="mt-4 rounded-lg border border-tape bg-panel p-3 text-sm">{t("demoDbNotice")}</p>}
      {notice ? (
        <p role="status" className="mt-6 rounded-lg border border-grout bg-panel p-4">{notice}</p>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate={false}>
          {mode === "register" && (
            <label className="block text-sm font-medium">
              {t("name")}
              <input name="name" required maxLength={80} autoComplete="name" className={field} />
            </label>
          )}
          <label className="block text-sm font-medium">
            {t("email")}
            <input name="email" type="email" required maxLength={254} autoComplete="email" inputMode="email" spellCheck={false} className={field} />
          </label>
          <label className="block text-sm font-medium">
            {t("password")}
            <input name="password" type="password" required minLength={8} maxLength={128}
              autoComplete={mode === "login" ? "current-password" : "new-password"} aria-describedby="pw-hint" className={field} />
            {mode === "register" && <span id="pw-hint" className="mt-1 block text-xs font-normal text-ink-soft">{t("passwordHint")}</span>}
          </label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={pending}
            className="w-full rounded-full bg-ink px-4 py-3 font-medium text-paper transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-60">
            {pending ? t("pending") : mode === "login" ? t("loginSubmit") : t("registerSubmit")}
          </button>
        </form>
      )}
      <p className="mt-6 text-sm">
        <Link href={{ pathname: mode === "login" ? "/register" : "/login", query: next ? { next } : {} }} className="underline underline-offset-4">
          {mode === "login" ? t("toRegister") : t("toLogin")}
        </Link>
        {mode === "login" && (
          <Link href="/forgot" className="ml-4 text-ink-soft underline underline-offset-4">{t("forgot")}</Link>
        )}
      </p>
    </section>
  );
}
