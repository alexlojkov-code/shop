import { getTranslations } from "next-intl/server";
import { AdminsPanel } from "@/components/admin/admins-panel";
import { listAdmins } from "@/server/admins";
import { prepare, type PageProps } from "@/server/admin/page";

export default async function Page({ params }: PageProps) {
  const { user } = await prepare("admin", "admin", params);
  const [admins] = await Promise.all([listAdmins(), getTranslations("admin")]);
  return <AdminsPanel admins={admins} meId={user.id} />;
}
