import { ProductEditPage } from "@/components/admin/pages/product-edit";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("seller", "seller", params);
  return <ProductEditPage area={area} id={null} sp={await searchParams} />;
}
