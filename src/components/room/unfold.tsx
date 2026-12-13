"use client";
import { useMemo } from "react";
import { materialOf, wallLength, type Surface } from "@/lib/room";
import { patternFor } from "./texture";
import { targetSurfaces, useRoom } from "./store";
import type { VisProduct } from "./types";

/** 2D-развёртка: четыре стены в ряд, в миллиметрах, с теми же текстурами, что и в 3D. */
export function Unfold({ products, wallLabel, meters, label }: {
  products: Map<number, VisProduct>; wallLabel: (n: number) => string; meters: (v: string) => string; label: string;
}) {
  const room = useRoom((s) => s.room);
  const target = useRoom((s) => s.target);
  const setTarget = useRoom((s) => s.setTarget);
  const active = new Set<Surface>(targetSurfaces(target));
  const ids = [0, 1, 2, 3].map((i) => materialOf(room, `wall${i}` as Surface)).filter((x): x is number => !!x);
  const key = [...new Set(ids)].join(",");
  const urls = useMemo(() => {
    const next: Record<number, { url: string; w: number; h: number }> = {};
    if (typeof document === "undefined") return next;
    for (const id of key ? key.split(",").map(Number) : []) {
      const p = products.get(id);
      if (!p) continue;
      const pat = patternFor(p);
      next[id] = { url: pat.canvas.toDataURL("image/png"), w: pat.unitW, h: pat.unitH };
    }
    return next;
  }, [key, products]);

  const gap = 300, H = room.h * 1000;
  let x = 0;
  const walls = [0, 1, 2, 3].map((i) => { const len = wallLength(room, i) * 1000; const out = { i, x, len }; x += len + gap; return out; });
  const total = x - gap;
  // Подписи растут вместе с развёрткой, чтобы оставаться читаемыми на длинных комнатах.
  const fs = Math.max(190, total * 0.024);

  return (
    <svg viewBox={`-100 ${-fs * 2.4} ${total + 200} ${H + fs * 4}`} className="h-full w-full" role="img" aria-label={label}>
      <defs>
        {Object.entries(urls).map(([id, u]) => (
          <pattern key={id} id={`pat-${id}`} patternUnits="userSpaceOnUse" width={u.w} height={u.h}>
            <image href={u.url} width={u.w} height={u.h} preserveAspectRatio="none" />
          </pattern>
        ))}
      </defs>
      {walls.map(({ i, x, len }) => {
        const id = materialOf(room, `wall${i}` as Surface);
        const on = active.has(`wall${i}` as Surface);
        return (
          <g key={i} transform={`translate(${x} 0)`} onClick={() => setTarget(`wall${i}` as Surface)} className="cursor-pointer">
            <rect width={len} height={H} fill={id && urls[id] ? `url(#pat-${id})` : "#ecebe7"} stroke={on ? "#f2c230" : "#2a302e"} strokeWidth={on ? 40 : 14} />
            {room.openings.filter((o) => o.wall === i).map((o) => (
              <rect key={o.id} x={o.offset * 1000} y={H - (o.sill + o.height) * 1000} width={o.width * 1000} height={o.height * 1000}
                fill={o.kind === "window" ? "#cfe2ec" : "#8b6c50"} stroke="#2a302e" strokeWidth={10} />
            ))}
            <text x={len / 2} y={-fs * 0.9} textAnchor="middle" fontSize={fs} fontWeight={600} fill="#1e2422">{wallLabel(i + 1)}</text>
            <text x={len / 2} y={H + fs * 1.3} textAnchor="middle" fontSize={fs * 0.8} fill="#4d5552">{meters((len / 1000).toFixed(2).replace(".", ","))}</text>
          </g>
        );
      })}
    </svg>
  );
}
