"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { placeOrder, type OrderFormState } from "@/app/actions/order";
import { Link } from "@/i18n/navigation";

export function CheckoutForm({ total, defaultPhone }: { total: string; defaultPhone: string }) {
  const t = useTranslations("checkout");
  const [state, action, pending] = useActionState<OrderFormState, FormData>(placeOrder, null);
  const v = state?.values;
  const err = state?.error;
  const field = "mt-1 block w-full rounded-lg border border-grout bg-paper px-3 py-3 text-base outline-none focus-visible:border-ink aria-[invalid=true]:border-danger";
  const msg = (k: string) => t(`error${k[0].toUpperCase()}${k.slice(1)}`);

  return (
    <form action={action} className="space-y-5" noValidate>
      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">{t("contacts")}</legend>
        <label className="block text-sm font-medium">{t("phone")}
          <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" defaultValue={v?.phone ?? defaultPhone}
            aria-invalid={err === "phone"} aria-describedby="phone-hint" className={field} />
          <span id="phone-hint" className={`mt-1 block text-xs font-normal ${err === "phone" ? "text-danger" : "text-ink-soft"}`}>
            {err === "phone" ? t("errorPhone") : t("phoneHint")}
          </span>
        </label>
        <label className="block text-sm font-medium">{t("address")}
          <textarea name="address" required rows={3} maxLength={300} autoComplete="street-address" defaultValue={v?.address}
            aria-invalid={err === "address"} aria-describedby="addr-hint" className={field} />
          <span id="addr-hint" className={`mt-1 block text-xs font-normal ${err === "address" ? "text-danger" : "text-ink-soft"}`}>
            {err === "address" ? t("errorAddress") : t("addressHint")}
          </span>
        </label>
        <label className="block text-sm font-medium">{t("comment")}
          <textarea name="comment" rows={2} maxLength={500} defaultValue={v?.comment}
            aria-invalid={err === "comment"} aria-describedby="cmt-hint" className={field} />
          <span id="cmt-hint" className={`mt-1 block text-xs font-normal ${err === "comment" ? "text-danger" : "text-ink-soft"}`}>
            {err === "comment" ? t("errorComment") : t("commentHint")}
          </span>
        </label>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">{t("payment")}</legend>
        <label className="mt-3 flex items-center gap-3 rounded-lg border border-ink bg-panel p-3">
          <input type="radio" name="pay" value="on_delivery" defaultChecked className="size-4 accent-ink" />
          {t("onDelivery")}
        </label>
        <p className="mt-2 text-sm text-ink-soft">{t("onlineSoon")}</p>
      </fieldset>

      {err && !["phone", "address", "comment"].includes(err) && (
        <p role="alert" className="rounded-lg border border-danger p-3 text-sm text-danger">
          {msg(err)}{" "}
          {(err === "stock" || err === "empty") && <Link href="/cart" className="underline underline-offset-4">{t("toCart")}</Link>}
        </p>
      )}

      <button type="submit" disabled={pending}
        className="w-full rounded-full bg-ink px-5 py-3.5 font-medium text-paper transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-60">
        {pending ? t("pending") : t("submit", { total })}
      </button>
    </form>
  );
}
