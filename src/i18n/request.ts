import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const base = (await import(`../../messages/${locale}.json`)).default;
  // Тексты, исправленные в админке, поверх файла переводов.
  // Модуль базы подгружаем лениво: статический импорт ломает загрузку конфигурации next-intl.
  const { applyOverrides, getMessageOverrides } = await import("@/server/site");
  const overrides = await getMessageOverrides();
  return {
    locale,
    messages: Object.keys(overrides).length ? applyOverrides(base, overrides, locale) : base,
  };
});
