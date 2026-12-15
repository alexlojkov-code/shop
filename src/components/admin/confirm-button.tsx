"use client";
import { useFormStatus } from "react-dom";
import { ui } from "./ui";

/** Кнопка удаления: спрашивает подтверждение, пока идёт запрос — неактивна. */
export function ConfirmButton({ children, question, className = ui.btnDanger }: { children: React.ReactNode; question: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}
      onClick={(e) => { if (!window.confirm(question)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
