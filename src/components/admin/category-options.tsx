import { tr } from "@/lib/money";

type Cat = { id: number; name: { ru: string; uz: string }; parentId: number | null };

/** Категории деревом: раздел, под ним подкатегории с отступом. */
export function CategoryOptions({ cats, locale, exclude }: { cats: Cat[]; locale: "ru" | "uz"; exclude?: number }) {
  const roots = cats.filter((c) => !c.parentId || !cats.some((p) => p.id === c.parentId));
  return (
    <>
      {roots.filter((r) => r.id !== exclude).map((r) => [
        <option key={r.id} value={r.id}>{tr(r.name, locale)}</option>,
        ...cats.filter((c) => c.parentId === r.id && c.id !== exclude).map((c) => <option key={c.id} value={c.id}>{" "}{tr(c.name, locale)}</option>),
      ])}
    </>
  );
}
