"use client";
import { useEffect } from "react";

/** Lenis только на десктопе с мышью и без prefers-reduced-motion; на тач-устройствах — родной скролл. */
export function SmoothScroll() {
  useEffect(() => {
    if (!matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let lenis: { destroy(): void } | undefined;
    let dead = false;
    import("lenis").then(({ default: Lenis }) => {
      if (dead) return;
      lenis = new Lenis({ autoRaf: true, lerp: 0.12 });
    });
    return () => { dead = true; lenis?.destroy(); };
  }, []);
  return null;
}
