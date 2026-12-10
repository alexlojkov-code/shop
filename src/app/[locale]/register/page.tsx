import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getUser } from "@/lib/session";
import { AuthForm } from "@/components/auth-form";

export default async function Page({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (await getUser()) redirect({ href: "/account", locale });
  return <AuthForm mode="register" />;
}
