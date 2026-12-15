import { DashboardPage } from "@/components/admin/pages/dashboard";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <DashboardPage area={area} />;
}
