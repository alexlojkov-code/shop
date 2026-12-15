"use client";
import { useActionState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { addAdmin, removeAdmin, type AdminsState } from "@/app/actions/admins";

type Admin = { id: string; name: string; email: string; createdAt: Date };

/** Кто может заходить в админку: список, выдача доступа по почте, отзыв. */
export function AdminsPanel({ admins, meId }: { admins: Admin[]; meId: string }) {
  const t = useTranslations("admin");
  const f = useFormatter();
  const [add, addAction, adding] = useActionState<AdminsState, FormData>(addAdmin, null);
  const [rm, rmAction, removing] = useActionState<AdminsState, FormData>(removeAdmin, null);
  const err = add?.error;
  const field = "mt-1 block w-full rounded-lg border border-grout bg-paper px-3 py-3 text-base outline-none focus-visible:border-ink aria-[invalid=true]:border-danger";

  return (
    <section aria-labelledby="admins">
      <h1 id="admins" className="text-[clamp(1.9rem,4vw,3rem)] font-extrabold leading-none tracking-[-0.04em]">{t("adminsTitle")}</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{t("adminsIntro")}</p>

      <ul className="mt-6 border-t-2 border-ink">
        {admins.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-grout py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold [overflow-wrap:anywhere]">{a.name}{a.id === meId && <span className="ml-2 text-sm font-normal text-ink-soft">{t("you")}</span>}</p>
              <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">{a.email} · {t("since")} {f.dateTime(new Date(a.createdAt), { dateStyle: "medium" })}</p>
            </div>
            {a.id !== meId && (
              <form action={rmAction}>
                <input type="hidden" name="id" value={a.id} />
                <button type="submit" disabled={removing}
                  className="rounded-full border border-grout px-4 py-2 text-sm font-medium transition-colors duration-150 hover:border-danger hover:text-danger disabled:opacity-60">
                  {t("revoke")}
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {rm?.error && <p role="alert" className="mt-3 text-sm text-danger">{t(`err_${rm.error}`)}</p>}
      {rm?.ok && <p role="status" className="mt-3 text-sm text-ink-soft">{t("revoked")}</p>}

      <form action={addAction} noValidate className="mt-8 max-w-xl">
        <label className="block text-sm font-medium">{t("emailLabel")}
          <div className="mt-1 flex flex-wrap gap-2">
            <input name="email" type="email" required autoComplete="off" spellCheck={false} defaultValue={err ? add?.email : ""}
              key={add?.ok ? `ok-${add.name}` : "form"}
              aria-invalid={Boolean(err)} aria-describedby="adm-hint" className={`${field} mt-0 min-w-0 flex-1`} placeholder="name@example.com" />
            <button type="submit" disabled={adding}
              className="rounded-full bg-ink px-5 py-3 font-medium text-paper transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none disabled:opacity-60">
              {adding ? t("granting") : t("grant")}
            </button>
          </div>
          <span id="adm-hint" role={err ? "alert" : undefined} className={`mt-2 block text-sm font-normal ${err ? "text-danger" : "text-ink-soft"}`}>
            {err ? t(`err_${err}`) : t("emailHint")}
          </span>
        </label>
        {add?.ok && <p role="status" className="mt-2 text-sm font-medium">{t("granted", { name: add.name ?? "" })}</p>}
      </form>
    </section>
  );
}
