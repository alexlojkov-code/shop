"use server";
import { refresh } from "next/cache";
import { cleanQty } from "@/lib/pricing";
import { removeLines, resolveCart, setLine } from "@/server/cart";

export type CartActionState = { ok: boolean; error?: "qty" | "gone" } | null;

const pid = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Добавить в корзину (карточка товара). */
export async function addToCart(_prev: CartActionState, form: FormData): Promise<CartActionState> {
  const productId = pid(form.get("productId"));
  const qty = cleanQty(form.get("qty"));
  if (!productId) return { ok: false, error: "gone" };
  if (!qty) return { ok: false, error: "qty" };
  const cartId = await resolveCart(true);
  const ok = await setLine(cartId!, productId, qty, "add");
  refresh();
  return ok ? { ok: true } : { ok: false, error: "gone" };
}

/** Изменить количество строки (страница корзины, работает и без JS). */
export async function updateCartLine(form: FormData) {
  const productId = pid(form.get("productId"));
  const qty = cleanQty(form.get("qty"));
  const cartId = await resolveCart(false);
  if (!cartId || !productId) return;
  if (qty) await setLine(cartId, productId, qty, "set");
  refresh();
}

export async function removeCartLine(form: FormData) {
  const productId = pid(form.get("productId"));
  const cartId = await resolveCart(false);
  if (cartId && productId) await removeLines(cartId, [productId]);
  refresh();
}

export async function clearCart() {
  const cartId = await resolveCart(false);
  if (cartId) await removeLines(cartId);
  refresh();
}
