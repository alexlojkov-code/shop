"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/server/staff";
import { actionArea, go, int } from "@/server/admin/area";
import { ORDER_STATUSES, setOrderStatus, StatusError, type OrderStatus } from "@/server/admin/orders";

export async function changeOrderStatus(form: FormData) {
  const { user, base } = await actionArea(form, "seller");
  const id = int(form.get("id"), 1);
  const to = String(form.get("to") ?? "") as OrderStatus;
  if (!id || !ORDER_STATUSES.includes(to)) return go(`${base}/orders`, { err: "generic" });
  let err: string | undefined;
  try {
    const from = await setOrderStatus(id, to);
    await audit(user.id, "status", "order", id, { from, to });
  } catch (e) {
    err = e instanceof StatusError ? e.code : "generic";
    if (!(e instanceof StatusError)) console.error("changeOrderStatus", e);
  }
  revalidatePath("/", "layout");
  return go(`${base}/orders/${id}`, err ? { err } : { ok: "status" });
}
