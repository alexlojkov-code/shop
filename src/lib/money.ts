/** Сумма в сумах: целые, пробел-разделитель тысяч. 1250000 → «1 250 000 сўм» / «1 250 000 soʻm». */
export function formatUzs(amount: number, locale: "ru" | "uz"): string {
  const n = Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n} ${locale === "uz" ? "soʻm" : "сум"}`;
}

/** Текст из переводимого поля, с запасным языком. */
export function tr(field: { ru: string; uz: string } | null | undefined, locale: "ru" | "uz"): string {
  if (!field) return "";
  return field[locale] || field.ru || field.uz || "";
}
