import { getTranslations } from "next-intl/server";
import { readSettingRaw } from "@/server/admin/catalog";
import { SITE_DEFAULTS, type SiteSettings } from "@/server/site";
import { saveSettingsAction } from "@/app/actions/admin/site";
import { Notice } from "../notice";
import { SubmitButton } from "../submit-button";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;

export async function SettingsPage({ sp }: { area: StaffArea; sp: SP }) {
  const [t, tc, saved] = await Promise.all([getTranslations("admin.settings"), getTranslations("admin.common"), readSettingRaw<Partial<SiteSettings>>("site")]);
  const v = { ...SITE_DEFAULTS, ...(saved ?? {}) };
  const pair = (key: "address" | "hours" | "seoTitle" | "seoDescription", label: string, opts: { max: number; area?: boolean; hint?: string }) => (
    <fieldset className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      {(["ru", "uz"] as const).map((l) => (
        <label key={l} className={ui.label}>{tc(l)}
          {opts.area
            ? <textarea name={`${key}_${l}`} rows={3} maxLength={opts.max} defaultValue={v[key][l]} lang={l === "uz" ? "uz-Latn" : "ru"} className={ui.input} />
            : <input name={`${key}_${l}`} maxLength={opts.max} defaultValue={v[key][l]} lang={l === "uz" ? "uz-Latn" : "ru"} className={ui.input} />}
        </label>
      ))}
      {opts.hint && <p className={`${ui.hint} md:col-span-2`}>{opts.hint}</p>}
    </fieldset>
  );
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")}</p>
      <Notice sp={sp} />
      <form action={saveSettingsAction} className="mt-6 space-y-8">
        <section className={`${ui.card} space-y-4`} aria-labelledby="h-contacts">
          <h2 id="h-contacts" className={ui.h2}>{t("contacts")}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className={ui.label}>{t("phone")}<input name="phone" type="tel" autoComplete="off" defaultValue={v.phone} className={ui.input} /><span className={ui.hint}>+998 99 123 45 67</span></label>
            <label className={ui.label}>{t("phone2")}<input name="phone2" type="tel" autoComplete="off" defaultValue={v.phone2} className={ui.input} /></label>
            <label className={ui.label}>{t("email")}<input name="email" type="email" autoComplete="off" spellCheck={false} defaultValue={v.email} className={ui.input} /></label>
            <label className={ui.label}>Telegram<input name="telegram" spellCheck={false} defaultValue={v.telegram} placeholder="velanto_uz" className={ui.input} /></label>
            <label className={ui.label}>Instagram<input name="instagram" spellCheck={false} defaultValue={v.instagram} placeholder="velanto.uz" className={ui.input} /></label>
          </div>
          {pair("address", t("address"), { max: 300, area: true })}
          {pair("hours", t("hours"), { max: 120, hint: t("hoursHint") })}
        </section>
        <section className={`${ui.card} space-y-4`} aria-labelledby="h-seo">
          <h2 id="h-seo" className={ui.h2}>{t("seo")}</h2>
          {pair("seoTitle", t("seoTitle"), { max: 70, hint: t("seoTitleHint") })}
          {pair("seoDescription", t("seoDescription"), { max: 170, area: true, hint: t("seoDescriptionHint") })}
        </section>
        <SubmitButton>{tc("save")}</SubmitButton>
      </form>
    </>
  );
}
