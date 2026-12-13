import Link from "next/link";
import "./globals.css";

// Страница для адресов без языка (/abc). Адреса с языком обрабатывает [locale]/not-found.tsx.
export default function GlobalNotFound() {
  return (
    <html lang="ru">
      <body className="grid min-h-dvh place-items-center p-4">
        <main className="max-w-md text-center">
          <h1 className="text-2xl font-semibold">Страница не найдена</h1>
          <p className="mt-2 text-ink-soft">Sahifa topilmadi</p>
          <Link className="mt-6 inline-block rounded-full bg-ink px-5 py-3 text-paper" href="/ru">На главную</Link>
        </main>
      </body>
    </html>
  );
}
