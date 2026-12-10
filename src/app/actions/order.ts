"use server";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { normalizeUzPhone } from "@/lib/phone";
import { getUser } from "@/lib/session";
import { resolveCart } from "@/server/cart";
import { createOrderFromCart, OrderError } from "@/server/orders";

export type OrderFormState = {
  error?: "phone" | "address" | "comment" | "empty" | "stock" | "rate" | "generic";
  values?: { phone: string; address: string; comment: string };
} | null;

export async function placeOrder(_prev: OrderFormState, form: FormData): Promise<OrderFormState> {
  const locale = (await getLocale()) as "ru" | "uz";
  const user = await getUser();
  if (!user) redirect({ href: "/login?next=/checkout", locale });

  const values = {
    phone: String(form.get("phone") ?? "").slice(0, 40),
    address: String(form.get("address") ?? "").trim().slice(0, 400),
    comment: String(form.get("comment") ?? "").trim().slice(0, 600),
  };
  const phone = normalizeUzPhone(values.phone);
  if (!phone) return { error: "phone", values };
  if (values.address.length < 5 || values.address.length > 300) return { error: "address", values };
  if (values.comment.length > 500) return { error: "comment", values };

  const cartId = await resolveCart(false);
  if (!cartId) return { error: "empty", values };

  let orderId: number;
  try {
    orderId = await createOrderFromCart({ cartId, userId: user!.id, phone, address: values.address, comment: values.comment || null });
  } catch (e) {
    if (e instanceof OrderError) return { error: e.code, values };
    console.error("placeOrder", e);
    return { error: "generic", values };
  }
  revalidatePath("/", "layout"); // счётчик корзины в шапке
  redirect({ href: `/account/orders/${orderId}?new=1`, locale });
  return null;
}
