import { z } from "zod";

/**
 * Модель комнаты для визуализатора. Метры, начало координат — центр пола.
 * Стены по часовой, если смотреть сверху: 0 — дальняя (−z), 1 — правая (+x), 2 — ближняя (+z), 3 — левая (−x).
 * Позиция проёма `offset` — от левого края стены, если стоять в комнате лицом к ней.
 */
export const LIMITS = { w: [1.2, 12], l: [1.2, 12], h: [2.2, 4.5] } as const;
export const MAX_OPENINGS = 12;

export const openingSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{1,12}$/),
  wall: z.number().int().min(0).max(3),
  kind: z.enum(["window", "door"]),
  offset: z.number().min(0).max(12),
  width: z.number().min(0.3).max(4),
  height: z.number().min(0.3).max(4.5),
  sill: z.number().min(0).max(3),
});

const pid = z.number().int().positive().nullable();

export const roomSchema = z.object({
  v: z.literal(1),
  template: z.string().regex(/^[a-z0-9-]{1,40}$/).nullable(),
  w: z.number().min(LIMITS.w[0]).max(LIMITS.w[1]),
  l: z.number().min(LIMITS.l[0]).max(LIMITS.l[1]),
  h: z.number().min(LIMITS.h[0]).max(LIMITS.h[1]),
  openings: z.array(openingSchema).max(MAX_OPENINGS),
  mats: z.object({ floor: pid, ceiling: pid, walls: z.tuple([pid, pid, pid, pid]) }),
});

export type Opening = z.infer<typeof openingSchema>;
export type Room = z.infer<typeof roomSchema>;
export type Surface = "floor" | "ceiling" | "wall0" | "wall1" | "wall2" | "wall3";

export const wallLength = (r: Pick<Room, "w" | "l">, wall: number) => (wall % 2 === 0 ? r.w : r.l);

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

/** Подогнать проём под стену: не вылезает за края и потолок. */
export function fitOpening(r: Pick<Room, "w" | "l" | "h">, o: Opening): Opening {
  const len = wallLength(r, o.wall);
  const width = round2(clamp(o.width, 0.3, Math.max(0.3, len - 0.1)));
  const sill = o.kind === "door" ? 0 : round2(clamp(o.sill, 0, r.h - 0.4));
  const height = round2(clamp(o.height, 0.3, r.h - sill - 0.05));
  const offset = round2(clamp(o.offset, 0.05, Math.max(0.05, len - width - 0.05)));
  return { ...o, width, sill, height, offset };
}

/** Комната из шаблона: окно по центру дальней стены, дверь на ближней. */
export function roomFromTemplate(t: { slug: string; w: number; l: number; h: number }): Room {
  const base = { w: t.w, l: t.l, h: t.h };
  return {
    v: 1, template: t.slug, ...base,
    openings: [
      fitOpening(base, { id: "win1", wall: 0, kind: "window", width: Math.min(1.4, t.w - 0.6), height: 1.4, sill: 0.85, offset: (t.w - Math.min(1.4, t.w - 0.6)) / 2 }),
      fitOpening(base, { id: "door1", wall: 2, kind: "door", width: 0.9, height: 2.05, sill: 0, offset: 0.3 }),
    ],
    mats: { floor: null, ceiling: null, walls: [null, null, null, null] },
  };
}

/** После изменения размеров — подогнать все проёмы. */
export function normalizeRoom(r: Room): Room {
  const w = round2(clamp(r.w, ...LIMITS.w));
  const l = round2(clamp(r.l, ...LIMITS.l));
  const h = round2(clamp(r.h, ...LIMITS.h));
  return { ...r, w, l, h, openings: r.openings.map((o) => fitOpening({ w, l, h }, o)) };
}

export function surfaceArea(r: Room, s: Surface): number {
  if (s === "floor" || s === "ceiling") return round2(r.w * r.l);
  const wall = Number(s.slice(4));
  const holes = r.openings.filter((o) => o.wall === wall).reduce((a, o) => a + o.width * o.height, 0);
  return round2(Math.max(0, wallLength(r, wall) * r.h - holes));
}

export const SURFACES: Surface[] = ["floor", "wall0", "wall1", "wall2", "wall3", "ceiling"];

export function materialOf(r: Room, s: Surface): number | null {
  if (s === "floor") return r.mats.floor;
  if (s === "ceiling") return r.mats.ceiling;
  return r.mats.walls[Number(s.slice(4))];
}

/** Площадь по каждому выбранному материалу (одна краска на трёх стенах — одна строка сметы). */
export function areasByProduct(r: Room): Map<number, { area: number; surfaces: Surface[] }> {
  const out = new Map<number, { area: number; surfaces: Surface[] }>();
  for (const s of SURFACES) {
    const id = materialOf(r, s);
    if (!id) continue;
    const cur = out.get(id) ?? { area: 0, surfaces: [] };
    cur.area = round2(cur.area + surfaceArea(r, s));
    cur.surfaces.push(s);
    out.set(id, cur);
  }
  return out;
}
