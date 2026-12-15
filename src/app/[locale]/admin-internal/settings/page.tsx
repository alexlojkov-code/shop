import { SettingsPage } from "@/components/admin/pages/settings";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <SettingsPage area={area} sp={await searchParams} />;
}
