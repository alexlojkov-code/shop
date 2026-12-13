"use client";
import { useEffect, useRef } from "react";

/**
 * Видео «бетон → готовая комната» играет один раз и замирает на последнем кадре.
 * Грузится, только когда секция близко. При reduced-motion и Save-Data — сразу картинка готовой комнаты.
 */
export function LazyVideo({ desktop, mobile, poster, still }: { desktop: string; mobile: string; poster: string; still: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || matchMedia("(prefers-reduced-motion: reduce)").matches) { v.poster = still; return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      v.src = matchMedia("(min-width: 768px)").matches ? desktop : mobile;
      v.play().catch(() => { v.poster = still; });
    }, { threshold: 0.4 });
    io.observe(v);
    return () => io.disconnect();
  }, [desktop, mobile, still]);
  return <video ref={ref} poster={poster} muted playsInline preload="none" aria-hidden className="absolute inset-0 size-full object-cover" />;
}
