"use client";
import { useActionState, useTransition, useState } from "react";
import { useTranslations } from "next-intl";
import { claimKit, type KitFormState } from "@/app/actions/kit";
import { addManyToCart } from "@/app/actions/room";
import { Link } from "@/i18n/navigation";

/** Бесплатный комплект: контакты → заказ на 0 сум. */
export function KitClaimForm({ slug, defaultPhone }: { slug: string; defaultPhone: string }) {
  const t = useTranslations("checkout");
  const tk = useTranslations("kit");
  const [state, action, pending] = useActionState<KitFormState, FormData>(claimKit, null);
  const v = state?.values;
  const err = state?.error;
  const field = "mt-1 block w-full rounded-lg border border-grout bg-paper px-3 py-3 text-base outline-none focus-visible:border-ink aria-[invalid=true]:border-danger";

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <label className="block text-sm font-medium">{t("phone")}
        <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" defaultValue={v?.phone ?? defaultPhone}
          aria-invalid={err === "phone"} aria-describedby="k-phone" className={field} />
        <span id="k-phone" className={`mt-1 block text-xs font-normal ${err === "phone" ? "text-danger" : "text-ink-soft"}`}>
          {err === "phone" ? t("errorPhone") : t("phoneHint")}
        </span>
      </label>
      <label className="block text-sm font-medium">{t("address")}
        <textarea name="address" required rows={2} maxLength={300} autoComplete="street-address" defaultValue={v?.address}
          aria-invalid={err === "address"} aria-describedby="k-addr" className={field} />
        <span id="k-addr" className={`mt-1 block text-xs font-normal ${err === "address" ? "text-danger" : "text-ink-soft"}`}>
          {err === "address" ? t("errorAddress") : t("addressHint")}
        </span>
      </label>
      <label className="block text-sm font-medium">{tk("object")}
        <textarea name="comment" rows={2} maxLength={500} defaultValue={v?.comment}
          aria-invalid={err === "comment"} aria-describedby="k-cmt" className={field} />
        <span id="k-cmt" className={`mt-1 block text-xs font-normal ${err === "comment" ? "text-danger" : "text-ink-soft"}`}>
          {err === "comment" ? t("errorComment") : tk("objectHint")}
        </span>
      </label>
      {err && !["phone", "address", "comment"].includes(err) && (
        <p role="alert" className="rounded-lg border border-danger p-3 text-sm text-danger">
          {err === "already" ? tk("already") : err === "stock" ? tk("outOfStock") : t("errorGeneric")}
        </p>
      )}
      <button type="submit" disabled={pending}
        className="w-full rounded-full bg-ink px-5 py-3.5 font-medium text-paper transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none disabled:opacity-60">
        {pending ? t("pending") : tk("claim")}
      </button>
    </form>
  );
}

/** Платный комплект: все товары в корзину. */
export function KitToCart({ items }: { items: { productId: number; qty: number }[] }) {
  const tk = useTranslations("kit");
  const [pending, start] = useTransition();
  const [res, setRes] = useState<boolean | null>(null);
  return (
    <div>
      <button disabled={pending} onClick={() => start(async () => setRes((await addManyToCart(items)).ok))}
        className="w-full rounded-full bg-ink px-5 py-3.5 font-medium text-paper disabled:opacity-60">{tk("toCart")}</button>
      <p aria-live="polite" className="mt-2 text-sm">
        {res === true && <Link href="/cart" className="underline underline-offset-4">{tk("added")}</Link>}
        {res === false && <span className="text-danger">{tk("addError")}</span>}
      </p>
    </div>
  );
}
