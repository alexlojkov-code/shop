import { DashboardPage } from "@/components/admin/pages/dashboard";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params }: PageProps) {
  const { area } = await prepare("seller", "seller", params);
  return <DashboardPage area={area} />;
}
