"use client";
import { useActionState, useRef, useState, startTransition } from "react";
import { useTranslations } from "next-intl";
import { importAction, type ImportState } from "@/app/actions/admin/import";
import { ui } from "./ui";

const FIELDS = ["sku", "name_ru", "name_uz", "price", "stock", "status", "category", "brand", "unit", "packSize", "desc_ru", "desc_uz", "ikpu"] as const;

/**
 * Импорт в два шага: «Проверить» (отчёт без записи) → «Загрузить».
 * Форму отправляем вручную, чтобы выбранный файл и сопоставление не сбрасывались между шагами.
 */
export function ImportForm({ area }: { area: "admin" | "seller" }) {
  const t = useTranslations("admin.import");
  const [state, action, pending] = useActionState<ImportState, FormData>(importAction, null);
  const [checkedFile, setCheckedFile] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const submit = (intent: "check" | "apply") => {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    fd.set("intent", intent);
    if (!state?.headers || state.fileName !== (fd.get("file") as File | null)?.name) FIELDS.forEach((f) => fd.delete(`map_${f}`));
    setCheckedFile((fd.get("file") as File | null)?.name ?? null);
    startTransition(() => action(fd));
  };
  const r = state?.report;
  const canApply = !!r && r.errors.length === 0 && (r.update + r.create) > 0 && !state?.applied && checkedFile === state?.fileName;
  return (
    <form ref={formRef} onSubmit={(e) => { e.preventDefault(); submit("check"); }} className="mt-6 space-y-6">
      <input type="hidden" name="area" value={area} />
      <div className={`${ui.card} space-y-4`}>
        <label className={ui.label}>{t("file")}
          <input type="file" name="file" required accept=".csv,.txt,.json,.xlsx" className="mt-1 block w-full max-w-full text-sm file:mr-3 file:rounded-full file:border file:border-grout file:bg-paper file:px-4 file:py-2 file:text-sm file:font-medium" onChange={() => setCheckedFile(null)} />
          <span className={ui.hint}>{t("fileHint")}</span>
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="create" className="size-4 accent-ink" />{t("create")}</label>
        <p className={ui.hint}>{t("createHint")}</p>
      </div>

      {state?.headers && (
        <fieldset className={ui.card}>
          <legend className="px-1 font-semibold">{t("mapping")}</legend>
          <p className={ui.hint}>{t("mappingHint")}</p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map((f) => (
              <label key={`${state.fileName}-${f}`} className={ui.label}>{t(`f_${f}`)}
                <select name={`map_${f}`} defaultValue={state.mapping?.[f] ?? ""} className={ui.select}>
                  <option value="">{t("skipColumn")}</option>
                  {state.headers!.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={ui.btnGhost}>{pending ? t("working") : t("check")}</button>
        <button type="button" disabled={pending || !canApply} onClick={() => submit("apply")} className={ui.btn}>{t("apply")}</button>
      </div>

      <div aria-live="polite">
        {state?.error && <p role="alert" className={ui.err}>{t(`e_${state.error}`)}</p>}
        {r && (
          <section className={`${ui.card} space-y-3`}>
            <h2 className={ui.h2}>{state?.applied ? t("doneTitle") : t("reportTitle")}</h2>
            <p className="tabular-nums">{t(state?.applied ? "summaryDone" : "summary", { total: r.total, update: r.update, create: r.create, skip: r.skip })}</p>
            {r.errors.length > 0 ? (
              <>
                <p className="text-danger">{t("hasErrors", { n: r.errors.length })}</p>
                <ul className="max-h-72 space-y-1 overflow-auto text-sm">
                  {r.errors.slice(0, 100).map((e, i) => <li key={i}>{e.row ? t("row", { row: e.row }) : ""} {e.sku && <b>{e.sku}</b>} — {t(`r_${e.reason}`)}</li>)}
                </ul>
              </>
            ) : !state?.applied && <p className="text-ink-soft">{(r.update + r.create) > 0 ? t("readyHint") : t("nothing")}</p>}
          </section>
        )}
      </div>
    </form>
  );
}
