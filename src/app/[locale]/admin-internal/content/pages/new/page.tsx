import { PageEditPage } from "@/components/admin/pages/content";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <PageEditPage area={area} id={null} sp={await searchParams} />;
}
