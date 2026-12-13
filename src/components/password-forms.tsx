"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { Link } from "@/i18n/navigation";

const field = "mt-1 block w-full rounded-lg border border-grout bg-panel px-3 py-3 text-base outline-none focus-visible:border-ink";
const btn = "w-full rounded-full bg-ink px-4 py-3 font-medium text-paper transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-60";

export function ForgotForm() {
  const t = useTranslations("forgot");
  const ta = useTranslations("auth");
  const locale = useLocale();
  const [state, setState] = useState<"idle" | "pending" | "sent" | "rate" | "error">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("pending");
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    const res = await authClient.requestPasswordReset({ email, redirectTo: `/${locale}/reset-password` });
    // Ответ одинаковый, есть такая почта или нет, — чтобы нельзя было перебирать аккаунты.
    setState(res.error?.status === 429 ? "rate" : res.error && res.error.status >= 500 ? "error" : "sent");
  }

  if (state === "sent") return <p role="status" className="mt-6 rounded-lg border border-grout bg-panel p-4">{t("sent")}</p>;
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block text-sm font-medium">{ta("email")}
        <input name="email" type="email" required maxLength={254} autoComplete="email" inputMode="email" spellCheck={false} className={field} />
      </label>
      {state === "rate" && <p role="alert" className="text-sm text-danger">{ta("errorRate")}</p>}
      {state === "error" && <p role="alert" className="text-sm text-danger">{ta("errorGeneric")}</p>}
      <button disabled={state === "pending"} className={btn}>{state === "pending" ? ta("pending") : t("submit")}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const t = useTranslations("forgot");
  const ta = useTranslations("auth");
  const [state, setState] = useState<"idle" | "pending" | "done" | "bad" | "weak">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password"));
    if (newPassword.length < 8) return setState("weak");
    setState("pending");
    const res = await authClient.resetPassword({ newPassword, token });
    setState(res.error ? (res.error.code === "PASSWORD_TOO_SHORT" ? "weak" : "bad") : "done");
  }

  if (state === "done") return (
    <p role="status" className="mt-6 rounded-lg border border-grout bg-panel p-4">
      {t("done")} <Link href="/login" className="font-medium underline underline-offset-4">{ta("loginSubmit")}</Link>
    </p>
  );
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block text-sm font-medium">{ta("password")}
        <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" aria-describedby="pw-hint" className={field} />
        <span id="pw-hint" className="mt-1 block text-xs font-normal text-ink-soft">{ta("passwordHint")}</span>
      </label>
      {state === "weak" && <p role="alert" className="text-sm text-danger">{ta("errorWeak")}</p>}
      {state === "bad" && (
        <p role="alert" className="text-sm text-danger">{t("badToken")} <Link href="/forgot" className="underline underline-offset-4">{t("again")}</Link></p>
      )}
      <button disabled={state === "pending"} className={btn}>{state === "pending" ? ta("pending") : t("newSubmit")}</button>
    </form>
  );
}
