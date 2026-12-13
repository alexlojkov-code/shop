import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { readCart, resolveCart } from "@/server/cart";
import { clearCart, removeCartLine, updateCartLine } from "@/app/actions/cart";
import { Swatch } from "@/components/swatch";

export async function generateMetadata({ params }: { params: Promise<{ locale: "ru" | "uz" }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "cart" });
  return { title: `${t("title")} — Velanto`, robots: { index: false } };
}

export default async function CartPage({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await dbReady();
  const [t, tu, tq, cart] = await Promise.all([
    getTranslations("cart"), getTranslations("unit"), getTranslations("unitQty"), resolveCart(false).then(readCart),
  ]);
  const blocked = cart.lines.some((l) => !l.available);

  if (!cart.lines.length) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
        <h2 className="mt-8 text-xl font-semibold">{t("emptyTitle")}</h2>
        <p className="mt-2 max-w-[52ch] text-ink-soft">{t("emptyText")}</p>
        <Link href="/catalog" className="mt-6 inline-block rounded-full bg-ink px-5 py-3 font-medium text-paper">{t("toCatalog")}</Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 pb-16 pt-8">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <ul className="divide-y divide-grout rounded-xl border border-grout bg-panel">
          {cart.lines.map((l) => {
            const name = tr(l.name, locale);
            return (
              <li key={l.productId} className="grid grid-cols-[3.5rem_1fr] gap-4 p-4 sm:grid-cols-[4rem_1fr_auto]">
                <Swatch v={{ color: l.color }} className="size-14 rounded-md sm:size-16" />
                <div className="min-w-0">
                  <Link href={`/p/${l.slug}`} className="font-medium leading-snug [overflow-wrap:anywhere] hover:underline">{name}</Link>
                  <p className="mt-1 text-sm text-ink-soft tabular-nums">{formatUzs(l.price, locale)} / {tu(l.unit)}</p>
                  {!l.available && (
                    <p className="mt-1 text-sm text-danger">
                      {l.stock > 0 ? t("unavailable", { stock: tq(l.unit, { n: l.stock }) }) : t("unavailableGone")}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <form action={updateCartLine} className="flex items-center gap-2">
                      <input type="hidden" name="productId" value={l.productId} />
                      <label className="sr-only" htmlFor={`q-${l.productId}`}>{t("qty")}</label>
                      <input id={`q-${l.productId}`} name="qty" defaultValue={l.qty} inputMode="numeric" pattern="[0-9]*" maxLength={4}
                        className="w-20 rounded-lg border border-grout bg-paper px-3 py-2 text-center text-base tabular-nums outline-none focus-visible:border-ink" />
                      <span className="text-sm text-ink-soft">{tu(l.unit)}</span>
                      <button className="rounded-lg border border-grout px-3 py-2 text-sm hover:bg-paper">{t("update")}</button>
                    </form>
                    <form action={removeCartLine}>
                      <input type="hidden" name="productId" value={l.productId} />
                      <button aria-label={t("removeAria", { name })} className="px-1 py-2 text-sm text-ink-soft underline underline-offset-4 hover:text-danger">{t("remove")}</button>
                    </form>
                  </div>
                </div>
                <p className="col-start-2 font-semibold tabular-nums sm:col-start-3 sm:text-right">{formatUzs(l.sum, locale)}</p>
              </li>
            );
          })}
        </ul>

        <aside className="h-fit space-y-4 rounded-xl border border-grout bg-panel p-5 lg:sticky lg:top-6">
          <p className="flex items-baseline justify-between gap-4">
            <span>{t("total")}</span>
            <span className="text-2xl font-semibold tabular-nums">{formatUzs(cart.total, locale)}</span>
          </p>
          <p className="text-sm text-ink-soft">{t("deliveryNote")}</p>
          {blocked ? (
            <p role="alert" className="text-sm text-danger">{t("fixFirst")}</p>
          ) : (
            <Link href="/checkout" className="block rounded-full bg-ink px-5 py-3 text-center font-medium text-paper active:scale-[0.98]">{t("checkout")}</Link>
          )}
          <form action={clearCart}>
            <button className="text-sm text-ink-soft underline underline-offset-4 hover:text-danger">{t("clear")}</button>
          </form>
        </aside>
      </div>
    </section>
  );
}
