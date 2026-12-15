"use client";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { ui } from "./ui";

/** Кнопка отправки: пока форма уходит на сервер — неактивна и пишет «Сохраняем…». */
export function SubmitButton({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  const { pending } = useFormStatus();
  const t = useTranslations("admin.common");
  return <button type="submit" disabled={pending} className={danger ? ui.btnDanger : ui.btn}>{pending ? t("saving") : children}</button>;
}
