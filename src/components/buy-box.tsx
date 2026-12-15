"use client";
import { useActionState, useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { addToCart, type CartActionState } from "@/app/actions/cart";
import { calcQty, supportsCalc } from "@/lib/calc";
import { formatUzs } from "@/lib/money";
import type { Unit } from "@/lib/pricing";

type Props = {
  productId: number; category: string; name: string; priceUzs: number; unit: Unit; packSize: string | null;
  sellUnit: Unit; sellPrice: number; stock: number; waste?: number;
};

/** Калькулятор количества + «В корзину». Цена здесь только для показа — заказ считает сервер. */
export function BuyBox(p: Props) {
  const t = useTranslations("product");
  const tq = useTranslations("unitQty");
  const tu = useTranslations("unit");
  const locale = useLocale() as "ru" | "uz";
  const id = useId();
  const [area, setArea] = useState("");
  const [height, setHeight] = useState("2.7");
  const [layers, setLayers] = useState("2");
  const [qty, setQty] = useState("1");
  const [state, action, pending] = useActionState<CartActionState, FormData>(addToCart, null);

  const num = (v: string) => Number(v.replace(",", "."));
  const res = area ? calcQty({ ...p, name: p.name }, { areaM2: num(area), wallHeightM: num(height), layers: num(layers), waste: p.waste }) : null;
  const qtyN = Math.floor(num(qty));
  const qtyOk = Number.isFinite(qtyN) && qtyN >= 1 && qtyN <= 9999;
  const field = "mt-1 block w-full rounded-lg border border-grout bg-paper px-3 py-2.5 text-base tabular-nums outline-none focus-visible:border-ink";
  const out = p.stock <= 0;

  return (
    <div className="space-y-6">
      {supportsCalc(p.category) && <section aria-labelledby={`${id}-calc`} className="rounded-xl border border-grout bg-panel p-4">
        <h2 id={`${id}-calc`} className="font-semibold">{t("calcTitle")}</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="col-span-2 text-sm sm:col-span-1">{t("area")}
            <input value={area} onChange={(e) => setArea(e.target.value)} inputMode="decimal" autoComplete="off" placeholder="20" className={field} />
          </label>
          {p.category === "wallpaper" && (
            <label className="text-sm">{t("wallHeight")}
              <input value={height} onChange={(e) => setHeight(e.target.value)} inputMode="decimal" className={field} />
            </label>
          )}
          {p.category === "paint" && (
            <label className="text-sm">{t("layers")}
              <input value={layers} onChange={(e) => setLayers(e.target.value)} inputMode="numeric" className={field} />
            </label>
          )}
        </div>
        <div aria-live="polite" className="mt-3 min-h-12 text-sm">
          {res ? (
            <>
              <p className="font-medium">{t("calcResult", { amount: tq(p.sellUnit, { n: res.qty }) })}</p>
              <p className="text-ink-soft">
                {t(`calcCovers_${res.coversUnit}`, { value: res.covers.toLocaleString(locale === "uz" ? "uz-UZ" : "ru-RU") })}
                {res.wastePct > 0 && `, ${t("calcWaste", { pct: Math.round(res.wastePct) })}`}
              </p>
              <button type="button" onClick={() => setQty(String(res.qty))}
                className="mt-2 underline decoration-tape decoration-2 underline-offset-4">{t("calcUse")}</button>
            </>
          ) : (
            <p className="text-ink-soft">{t("calcHint")}</p>
          )}
        </div>
      </section>}

      <form action={action} className="space-y-3">
        <input type="hidden" name="productId" value={p.productId} />
        <label className="block text-sm font-medium" htmlFor={`${id}-qty`}>{t("qty")}, {tu(p.sellUnit)}</label>
        <div className="flex items-stretch gap-3">
          <div className="flex rounded-lg border border-grout bg-paper">
            <button type="button" aria-label="−1" onClick={() => setQty(String(Math.max(1, (qtyOk ? qtyN : 1) - 1)))} className="px-4 text-lg">−</button>
            <input id={`${id}-qty`} name="qty" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="numeric"
              aria-invalid={!qtyOk} className="w-16 bg-transparent text-center text-base tabular-nums outline-none" />
            <button type="button" aria-label="+1" onClick={() => setQty(String(Math.min(9999, (qtyOk ? qtyN : 0) + 1)))} className="px-4 text-lg">+</button>
          </div>
          <button type="submit" disabled={pending || out || !qtyOk}
            className="flex-1 rounded-full bg-ink px-5 py-3 font-medium text-paper transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-50">
            {t("addToCart")}
          </button>
        </div>
        {qtyOk && <p className="text-sm text-ink-soft tabular-nums">{t("sum", { sum: formatUzs(p.sellPrice * qtyN, locale) })}</p>}
        {!qtyOk && <p className="text-sm text-danger">{t("errorQty")}</p>}
        <div aria-live="polite">
          {state?.ok && (
            <p className="text-sm">{t("added")} — <Link href="/cart" className="font-medium underline underline-offset-4">{t("goToCart")}</Link></p>
          )}
          {state?.error && <p role="alert" className="text-sm text-danger">{state.error === "qty" ? t("errorQty") : t("errorGone")}</p>}
        </div>
      </form>
    </div>
  );
}
