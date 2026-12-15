import { ImportPage } from "@/components/admin/pages/import";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <ImportPage area={area} />;
}
