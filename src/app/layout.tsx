// Корневой layout — только прокладка: <html> рендерит src/app/[locale]/layout.tsx.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
