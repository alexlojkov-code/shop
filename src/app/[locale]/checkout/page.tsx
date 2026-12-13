import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link, redirect } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { formatUzPhone } from "@/lib/phone";
import { getUser } from "@/lib/session";
import { readCart, resolveCart } from "@/server/cart";
import { CheckoutForm } from "@/components/checkout-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: "ru" | "uz" }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "checkout" });
  return { title: `${t("title")} — Velanto`, robots: { index: false } };
}

export default async function Checkout({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await dbReady();
  const [t, tq, user] = await Promise.all([getTranslations("checkout"), getTranslations("unitQty"), getUser()]);
  const cart = await readCart(await resolveCart(false));
  if (!cart.lines.length || cart.lines.some((l) => !l.available)) return redirect({ href: "/cart", locale });

  if (!user) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
        <p className="mt-4 text-ink-soft">{t("loginFirst")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={{ pathname: "/login", query: { next: "/checkout" } }} className="rounded-full bg-ink px-5 py-3 font-medium text-paper">
            {(await getTranslations("nav"))("login")}
          </Link>
          <Link href={{ pathname: "/register", query: { next: "/checkout" } }} className="rounded-lg border border-grout px-5 py-3 font-medium">
            {(await getTranslations("auth"))("registerSubmit")}
          </Link>
        </div>
      </section>
    );
  }

  const total = formatUzs(cart.total, locale);
  return (
    <section className="mx-auto max-w-5xl px-4 pb-16 pt-8">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <CheckoutForm total={total} defaultPhone={user.phone ? formatUzPhone(user.phone) : "+998 "} />
        <aside className="h-fit rounded-xl border border-grout bg-panel p-5 lg:order-last">
          <h2 className="font-semibold">{t("summary")}</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {cart.lines.map((l) => (
              <li key={l.productId} className="flex justify-between gap-4">
                <span className="min-w-0 [overflow-wrap:anywhere]">{tr(l.name, locale)} <span className="text-ink-soft">× {tq(l.unit, { n: l.qty })}</span></span>
                <span className="shrink-0 tabular-nums">{formatUzs(l.sum, locale)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-baseline justify-between border-t border-grout pt-4">
            <span>{(await getTranslations("cart"))("total")}</span>
            <span className="text-xl font-semibold tabular-nums">{total}</span>
          </p>
        </aside>
      </div>
    </section>
  );
}
