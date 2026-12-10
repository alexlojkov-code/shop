import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

// Внутренняя папка админки. Снаружи она недоступна — только по секретному пути ADMIN_PATH.
const INTERNAL_ADMIN = "admin-internal";

export default function proxy(req: NextRequest) {
  const adminPath = process.env.ADMIN_PATH?.replace(/^\/+|\/+$/g, "");
  const [, locale, first, ...rest] = req.nextUrl.pathname.split("/");
  const hasLocale = (routing.locales as readonly string[]).includes(locale);

  // Прямой заход во внутреннюю папку — как будто её нет.
  if (first === INTERNAL_ADMIN || req.nextUrl.pathname.startsWith(`/${INTERNAL_ADMIN}`)) {
    const url = req.nextUrl.clone();
    url.pathname = `/${hasLocale ? locale : routing.defaultLocale}/404`;
    return NextResponse.rewrite(url, { status: 404 });
  }

  // Секретный путь → внутренняя папка админки (адрес в браузере не меняется).
  if (adminPath && hasLocale && first === adminPath) {
    const url = req.nextUrl.clone();
    url.pathname = ["", locale, INTERNAL_ADMIN, ...rest].join("/");
    const res = NextResponse.rewrite(url);
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  return intl(req);
}

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
