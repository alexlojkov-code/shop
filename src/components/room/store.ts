"use client";
import { create } from "zustand";
import { normalizeRoom, roomFromTemplate, type Opening, type Room, type Surface } from "@/lib/room";

export type Mode = "3d" | "top" | "2d";
export type Target = "floor" | "walls" | "wall0" | "wall1" | "wall2" | "wall3" | "ceiling";

type State = {
  room: Room;
  mode: Mode;
  target: Target;
  dirty: boolean;
  set: (r: Room) => void;
  setMode: (m: Mode) => void;
  setTarget: (t: Target) => void;
  resize: (patch: Partial<Pick<Room, "w" | "l" | "h">>) => void;
  applyTemplate: (t: { slug: string; w: number; l: number; h: number }) => void;
  apply: (productId: number | null, target?: Target) => void;
  addOpening: (kind: Opening["kind"], wall: number) => void;
  updateOpening: (id: string, patch: Partial<Opening>) => void;
  removeOpening: (id: string) => void;
};

let seq = 0;
const newId = () => `o${Date.now().toString(36).slice(-5)}${(seq++).toString(36)}`;

export const useRoom = create<State>((set, get) => ({
  room: roomFromTemplate({ slug: "kitchen", w: 3.2, l: 3.6, h: 2.7 }),
  mode: "3d",
  target: "floor",
  dirty: false,
  set: (room) => set({ room, dirty: false }),
  setMode: (mode) => set({ mode }),
  setTarget: (target) => set({ target }),
  resize: (patch) => set({ room: normalizeRoom({ ...get().room, ...patch, template: null }), dirty: true }),
  applyTemplate: (t) => {
    const keep = get().room.mats;
    set({ room: { ...roomFromTemplate(t), mats: keep }, dirty: true });
  },
  apply: (productId, target = get().target) => {
    const r = get().room;
    const mats = { ...r.mats, walls: [...r.mats.walls] as Room["mats"]["walls"] };
    if (target === "floor") mats.floor = productId;
    else if (target === "ceiling") mats.ceiling = productId;
    else if (target === "walls") mats.walls = [productId, productId, productId, productId];
    else mats.walls[Number(target.slice(4))] = productId;
    set({ room: { ...r, mats }, dirty: true });
  },
  addOpening: (kind, wall) => {
    const r = get().room;
    if (r.openings.length >= 12) return;
    const o: Opening = kind === "door"
      ? { id: newId(), wall, kind, width: 0.9, height: 2.05, sill: 0, offset: 0.3 }
      : { id: newId(), wall, kind, width: 1.2, height: 1.4, sill: 0.85, offset: 0.5 };
    set({ room: normalizeRoom({ ...r, openings: [...r.openings, o] }), dirty: true });
  },
  updateOpening: (id, patch) => {
    const r = get().room;
    set({ room: normalizeRoom({ ...r, openings: r.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) }), dirty: true });
  },
  removeOpening: (id) => {
    const r = get().room;
    set({ room: { ...r, openings: r.openings.filter((o) => o.id !== id) }, dirty: true });
  },
}));

export const targetSurfaces = (t: Target): Surface[] =>
  t === "walls" ? ["wall0", "wall1", "wall2", "wall3"] : [t];

/** Какой поверхности подходит товар (по паспорту визуализации). */
export const surfaceKind = (t: Target) => (t === "floor" ? "floor" : t === "ceiling" ? "ceiling" : "wall");
