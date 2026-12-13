import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { roomFromTemplate, type Room } from "@/lib/room";
import { getUser } from "@/lib/session";
import { projectByToken, roomProducts, roomTemplates } from "@/server/room";
import { Studio } from "@/components/room/studio";

type Props = {
  params: Promise<{ locale: "ru" | "uz" }>;
  searchParams: Promise<{ p?: string | string[]; t?: string | string[]; product?: string | string[] }>;
};
const one = (v?: string | string[]) => (typeof v === "string" ? v : undefined);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  const t = await getTranslations({ locale, namespace: "room" });
  return {
    title: `${t("title")} — Velanto`,
    description: t("metaDescription"),
    robots: one(sp.p) ? { index: false } : undefined,
    alternates: { languages: { ru: "/ru/room", uz: "/uz/room" } },
  };
}

export default async function RoomPage({ params, searchParams }: Props) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  await dbReady();
  const [products, templates, user] = await Promise.all([roomProducts(locale), roomTemplates(locale), getUser()]);

  const token = one(sp.p);
  const project = token ? await projectByToken(token) : null;
  const tpl = templates.find((x) => x.slug === one(sp.t)) ?? templates[0] ?? { slug: "kitchen", w: 3.2, l: 3.6, h: 2.7 };
  let room: Room = project?.room ?? roomFromTemplate(tpl);

  // «Примерить» из карточки товара: кладём товар на подходящую поверхность.
  const slug = one(sp.product);
  const tryOn = slug ? products.find((p) => p.slug === slug) : undefined;
  if (tryOn) {
    const mats = { ...room.mats, walls: [...room.mats.walls] as Room["mats"]["walls"] };
    if (tryOn.surfaces.includes("floor")) mats.floor = tryOn.id;
    else if (tryOn.surfaces.includes("wall")) mats.walls = [tryOn.id, tryOn.id, tryOn.id, tryOn.id];
    else if (tryOn.surfaces.includes("ceiling")) mats.ceiling = tryOn.id;
    room = { ...room, mats };
  }
  const own = !!(project && user && project.userId === user.id);

  return (
    <Studio
      key={`${token ?? ""}-${slug ?? ""}-${one(sp.t) ?? ""}`}
      initial={room} products={products} templates={templates}
      token={own ? token! : null} shared={!!project && !own} authed={!!user}
      restorable={!token && !slug && !one(sp.t)}
    />
  );
}
