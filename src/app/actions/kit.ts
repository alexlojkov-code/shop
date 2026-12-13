"use server";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { normalizeUzPhone } from "@/lib/phone";
import { getUser } from "@/lib/session";
import { claimFreeKit, KitError } from "@/server/kits";
import { OrderError } from "@/server/orders";

export type KitFormState = {
  error?: "phone" | "address" | "comment" | "already" | "stock" | "generic";
  values?: { phone: string; address: string; comment: string };
} | null;

export async function claimKit(_prev: KitFormState, form: FormData): Promise<KitFormState> {
  const locale = (await getLocale()) as "ru" | "uz";
  const slug = String(form.get("slug") ?? "");
  const user = await getUser();
  if (!user) redirect({ href: `/login?next=/kit/${encodeURIComponent(slug)}`, locale });

  const values = {
    phone: String(form.get("phone") ?? "").slice(0, 40),
    address: String(form.get("address") ?? "").trim().slice(0, 400),
    comment: String(form.get("comment") ?? "").trim().slice(0, 600),
  };
  const phone = normalizeUzPhone(values.phone);
  if (!phone) return { error: "phone", values };
  if (values.address.length < 5 || values.address.length > 300) return { error: "address", values };
  if (values.comment.length > 500) return { error: "comment", values };

  let orderId: number;
  try {
    orderId = await claimFreeKit({ slug, userId: user!.id, phone, address: values.address, comment: values.comment || null });
  } catch (e) {
    if (e instanceof KitError) return { error: e.code === "already" ? "already" : "generic", values };
    if (e instanceof OrderError) return { error: e.code === "stock" ? "stock" : "generic", values };
    console.error("claimKit", e);
    return { error: "generic", values };
  }
  revalidatePath("/", "layout");
  redirect({ href: `/account/orders/${orderId}?new=1`, locale });
  return null;
}
