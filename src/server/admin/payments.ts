import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db, dbReady, schema as s } from "@/db";

export const PROVIDERS = s.paymentProviderEnum.enumValues;
export const MODES = s.paymentModeEnum.enumValues;
export type Provider = (typeof PROVIDERS)[number];

/** Какие переменные окружения нужны каждой платёжке. Значения не читаем и не показываем — только «заданы или нет». */
export const keyNames = (p: Provider) => [`${p.toUpperCase()}_MERCHANT_ID`, `${p.toUpperCase()}_SECRET_KEY`];
export const keysPresent = (p: Provider) => keyNames(p).map((k) => ({ name: k, set: Boolean(process.env[k]) }));

export async function paymentsOverview() {
  await dbReady();
  const [methods, payments, webhooks] = await Promise.all([
    db.select().from(s.paymentMethods).orderBy(asc(s.paymentMethods.sort)),
    db.select({ id: s.payments.id, orderId: s.payments.orderId, provider: s.payments.provider, mode: s.payments.mode, amount: s.payments.amountUzs, status: s.payments.status, createdAt: s.payments.createdAt })
      .from(s.payments).orderBy(desc(s.payments.id)).limit(30),
    db.select().from(s.webhookEvents).orderBy(desc(s.webhookEvents.id)).limit(30),
  ]);
  return { methods: methods.map((m) => ({ ...m, keys: keysPresent(m.provider) })), payments, webhooks };
}

export class PaymentError extends Error { constructor(public code: "keys") { super(code); } }

export async function setPaymentMethod(provider: Provider, mode: (typeof MODES)[number], sort: number) {
  await dbReady();
  // Боевой режим и песочница без ключей не включаются: покупатель увидел бы неработающую оплату.
  if ((mode === "live" || mode === "sandbox") && keysPresent(provider).some((k) => !k.set)) throw new PaymentError("keys");
  const [old] = await db.select().from(s.paymentMethods).where(eq(s.paymentMethods.provider, provider)).limit(1);
  await db.update(s.paymentMethods).set({ mode, sort }).where(eq(s.paymentMethods.provider, provider));
  return old;
}
