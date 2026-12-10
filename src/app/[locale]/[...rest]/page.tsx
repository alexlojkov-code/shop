import { notFound } from "next/navigation";

// Любой неизвестный адрес внутри языка → [locale]/not-found.tsx.
export default function CatchAll() {
  notFound();
}
