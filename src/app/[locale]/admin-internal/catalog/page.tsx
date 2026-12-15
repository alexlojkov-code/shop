import { CatalogPage } from "@/components/admin/pages/catalog";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <CatalogPage area={area} sp={await searchParams} />;
}
