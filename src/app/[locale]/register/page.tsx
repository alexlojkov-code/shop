import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getUser } from "@/lib/session";
import { AuthForm } from "@/components/auth-form";
import { safeNext } from "@/lib/safe-next";
import { getDbKind } from "@/db";

export default async function Page({ params, searchParams }: { params: Promise<{ locale: "ru" | "uz" }>; searchParams: Promise<{ next?: string | string[] }> }) {
  const [{ locale }, { next }] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  if (await getUser()) redirect({ href: safeNext(next), locale });
  return <AuthForm mode="register" demoDb={getDbKind() === "pglite-demo"} next={next ? safeNext(next) : undefined} />;
}
