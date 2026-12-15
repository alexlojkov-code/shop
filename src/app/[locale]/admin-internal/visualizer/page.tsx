import { VisualizerPage } from "@/components/admin/pages/visualizer";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area } = await prepare("admin", "admin", params);
  return <VisualizerPage area={area} sp={await searchParams} />;
}
