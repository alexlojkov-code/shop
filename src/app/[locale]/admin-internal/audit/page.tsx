import { AuditPage } from "@/components/admin/pages/audit";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <AuditPage area={area} sp={await searchParams} />;
}
