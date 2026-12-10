"use client";
import { useParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useTransition } from "react";

const LOCALES = [
  { code: "ru", label: "RU", name: "Русский" },
  { code: "uz", label: "UZ", name: "Oʻzbekcha" },
] as const;

export function LangSwitch({ current, label }: { current: "ru" | "uz"; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const [pending, start] = useTransition();

  return (
    <div role="group" aria-label={label} className="ml-1 flex rounded-md border border-grout p-0.5" aria-busy={pending}>
      {LOCALES.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-label={l.name}
          aria-pressed={current === l.code}
          onClick={() =>
            start(() => {
              // @ts-expect-error -- динамические сегменты передаём как есть
              router.replace({ pathname, params }, { locale: l.code });
            })
          }
          className="min-w-9 rounded px-2 py-1.5 text-xs font-semibold aria-pressed:bg-ink aria-pressed:text-paper"
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
