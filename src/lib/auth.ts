import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/db";
import { sendMail } from "./mail";

/**
 * Вход по email + пароль.
 * Роль (buyer/seller/admin) хранится в user.role и НЕ принимается от клиента (input: false):
 * регистрация всегда создаёт покупателя, роли выдаёт админ.
 */
// Подтверждение почты обязательно, только когда у Resend свой домен (задан MAIL_FROM).
// Без домена Resend доставляет письма лишь владельцу аккаунта — покупатели не смогли бы войти.
const mailDomainReady = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export const auth = betterAuth({
  appName: "shop",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: mailDomainReady,
    sendResetPassword: async ({ user, url }) => {
      await sendMail({ to: user.email, subject: "Сброс пароля / Parolni tiklash", text: url });
    },
  },
  emailVerification: {
    sendOnSignUp: mailDomainReady,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({ to: user.email, subject: "Подтвердите почту / Pochtani tasdiqlang", text: url });
    },
  },
  user: {
    additionalFields: {
      role: { type: "string", input: false, defaultValue: "buyer" },
      locale: { type: "string", input: true, required: false, defaultValue: "ru" },
      phone: { type: "string", input: true, required: false },
      blocked: { type: "boolean", input: false, defaultValue: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 дней
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/request-password-reset": { window: 60, max: 3 },
    },
  },
  advanced: {
    ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
  },
  databaseHooks: {
    session: {
      create: {
        // Заблокированный пользователь не может войти.
        before: async (session) => {
          const { eq } = await import("drizzle-orm");
          const [u] = await db.select({ blocked: schema.user.blocked }).from(schema.user).where(eq(schema.user.id, session.userId));
          if (u?.blocked) return false;
          return { data: session };
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
