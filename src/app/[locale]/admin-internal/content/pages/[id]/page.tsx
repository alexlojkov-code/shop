import { notFound } from "next/navigation";
import { PageEditPage } from "@/components/admin/pages/content";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps<{ id: string }>) {
  const { area } = await prepare("admin", "admin", params);
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  return <PageEditPage area={area} id={id} sp={await searchParams} />;
}
