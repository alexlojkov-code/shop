import { notFound } from "next/navigation";
import { ProductEditPage } from "@/components/admin/pages/product-edit";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps<{ id: string }>) {
  const { area } = await prepare("seller", "seller", params);
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  return <ProductEditPage area={area} id={id} sp={await searchParams} />;
}
