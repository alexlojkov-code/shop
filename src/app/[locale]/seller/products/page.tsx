import { ProductsPage } from "@/components/admin/pages/products";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("seller", "seller", params);
  return <ProductsPage area={area} sp={await searchParams} />;
}
