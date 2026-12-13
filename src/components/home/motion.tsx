"use client";
import { useEffect } from "react";

/**
 * Скролл-анимации главной: раскрытие видео, горизонтальная лента подборок (только десктоп), появление блоков.
 * Без JS и при prefers-reduced-motion всё видно сразу — анимации только добавляются сверху.
 */
export function HomeMotion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let revert: (() => void) | undefined;
    let dead = false;
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia();

      mm.add("(min-width: 768px)", () => {
        gsap.fromTo("[data-video-frame]",
          { clipPath: "inset(7% 5% 7% 5% round 14px)" },
          { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none",
            scrollTrigger: { trigger: "[data-video-section]", start: "top top", end: "+=55%", scrub: true } });
      });

      mm.add("(min-width: 1024px)", () => {
        const track = document.querySelector<HTMLElement>("[data-track]");
        const wrap = document.querySelector<HTMLElement>("[data-collections]");
        if (!track || !wrap) return;
        const dist = () => Math.max(0, track.scrollWidth - track.clientWidth);
        const tween = gsap.to(track, {
          x: () => -dist(), ease: "none",
          scrollTrigger: { trigger: wrap, pin: true, start: "top top", end: () => `+=${dist()}`, scrub: 0.6, invalidateOnRefresh: true },
        });
        // Tab по карточкам: лента сдвинута трансформом, поэтому сами прокручиваем страницу к нужной карточке.
        const onFocus = (e: FocusEvent) => {
          const li = (e.target as HTMLElement).closest("li");
          const st = tween.scrollTrigger;
          if (!li || !st) return;
          const k = Math.min(1, Math.max(0, (li.offsetLeft - 40) / Math.max(1, dist())));
          window.scrollTo({ top: st.start + (st.end - st.start) * k, behavior: "instant" as ScrollBehavior });
        };
        track.addEventListener("focusin", onFocus);
        return () => track.removeEventListener("focusin", onFocus);
      });

      mm.add("all", () => {
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
          gsap.from(el, { y: 40, opacity: 0, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
        });
        gsap.from("[data-video-copy] > *", {
          y: 32, opacity: 0, duration: 0.7, ease: "power3.out", stagger: 0.08,
          scrollTrigger: { trigger: "[data-video-copy]", start: "top 80%", once: true },
        });
      });
      revert = () => mm.revert();
    });
    return () => { dead = true; revert?.(); };
  }, []);
  return null;
}
