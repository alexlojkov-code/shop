import { OrdersPage } from "@/components/admin/pages/orders";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("seller", "seller", params);
  return <OrdersPage area={area} sp={await searchParams} />;
}
