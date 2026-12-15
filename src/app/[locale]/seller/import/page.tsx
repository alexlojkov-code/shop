import { ImportPage } from "@/components/admin/pages/import";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params }: PageProps) {
  const { area } = await prepare("seller", "seller", params);
  return <ImportPage area={area} />;
}
