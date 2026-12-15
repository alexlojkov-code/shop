import { PaymentsPage } from "@/components/admin/pages/payments";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <PaymentsPage area={area} sp={await searchParams} />;
}
