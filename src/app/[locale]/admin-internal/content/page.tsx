import { ContentPage } from "@/components/admin/pages/content";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <ContentPage area={area} sp={await searchParams} />;
}
