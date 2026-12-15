import { UsersPage } from "@/components/admin/pages/users";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params, searchParams }: PageProps) {
  const { area, user } = await prepare("admin", "admin", params);
  return <UsersPage area={area} sp={await searchParams} meId={user.id} />;
}
