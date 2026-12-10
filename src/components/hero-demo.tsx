"use client";
import { useId, useMemo, useState } from "react";

export type Swatch = { id: number; name: string; color: string; tileW: number | null; tileH: number | null; joint: number | null };

/**
 * Мини-примерка на главной: схема комнаты 3,6 × 4 м в перспективе.
 * Плитка и ламинат рисуются в реальном масштабе (сколько рядов поместится на 3,6 м),
 * поэтому 60×60 и 20×120 выглядят по-разному — как будет в полном визуализаторе.
 */
const ROOM_W = 3600; // мм
const ROOM_D = 4000;
const ZB = 400 / 180; // во сколько раз задняя стена «дальше» передней кромки пола

const tAt = (d: number) => (1 - 1 / (1 + d * (ZB - 1))) / (1 - 1 / ZB);
const xL = (t: number) => 110 * t;
const xR = (t: number) => 400 - 110 * t;
const yAt = (t: number) => 300 - 130 * t;

function floorLines(sw: Swatch | undefined) {
  if (!sw?.tileW || !sw.tileH) return [];
  const lines: string[] = [];
  const cols = Math.min(Math.ceil(ROOM_W / sw.tileW), 60);
  for (let i = 1; i < cols; i++) {
    const u = (i * sw.tileW) / ROOM_W;
    lines.push(`M${xL(0) + (xR(0) - xL(0)) * u},300L${xL(1) + (xR(1) - xL(1)) * u},170`);
  }
  const rows = Math.min(Math.ceil(ROOM_D / sw.tileH), 80);
  for (let j = 1; j < rows; j++) {
    const t = tAt((j * sw.tileH) / ROOM_D);
    lines.push(`M${xL(t)},${yAt(t)}L${xR(t)},${yAt(t)}`);
  }
  return lines;
}

function wallLines(sw: Swatch | undefined) {
  if (!sw?.tileW || !sw.tileH) return [];
  const pxPerMm = 180 / ROOM_W;
  const w = sw.tileW * pxPerMm, h = sw.tileH * pxPerMm;
  const lines: string[] = [];
  for (let x = 110 + w; x < 290; x += w) lines.push(`M${x},40V170`);
  for (let y = 170 - h; y > 40; y -= h) lines.push(`M110,${y}H290`);
  return lines;
}

const dims = (s: Swatch, mm: string) => (s.tileW && s.tileH ? `${s.tileW} × ${s.tileH} ${mm}` : null);

export function HeroDemo({ floors, walls, labels }: {
  floors: Swatch[]; walls: Swatch[];
  labels: { floor: string; walls: string; caption: string; mm: string };
}) {
  const [floorId, setFloorId] = useState(floors[0]?.id);
  const [wallId, setWallId] = useState(walls[0]?.id);
  const floor = floors.find((f) => f.id === floorId);
  const wall = walls.find((w) => w.id === wallId);
  const fl = useMemo(() => floorLines(floor), [floor]);
  const wl = useMemo(() => wallLines(wall), [wall]);
  const titleId = useId();

  return (
    <figure className="rounded-2xl border border-grout bg-panel p-3 sm:p-4">
      <svg viewBox="0 0 400 300" role="img" aria-labelledby={titleId} className="block w-full rounded-lg">
        <title id={titleId}>{`${labels.floor}: ${floor?.name ?? "—"}. ${labels.walls}: ${wall?.name ?? "—"}.`}</title>
        <polygon points="0,0 400,0 290,40 110,40" fill="#f4f4f1" />
        <g style={{ transition: "fill 220ms ease-out" }}>
          <polygon points="0,0 110,40 110,170 0,300" fill={wall?.color ?? "#ddd"} style={{ transition: "fill 220ms ease-out" }} />
          <polygon points="400,0 290,40 290,170 400,300" fill={wall?.color ?? "#ddd"} style={{ transition: "fill 220ms ease-out" }} />
          <rect x="110" y="40" width="180" height="130" fill={wall?.color ?? "#ddd"} style={{ transition: "fill 220ms ease-out" }} />
          <polygon points="0,300 400,300 290,170 110,170" fill={floor?.color ?? "#bbb"} style={{ transition: "fill 220ms ease-out" }} />
        </g>
        {/* тени боковых стен */}
        <polygon points="0,0 110,40 110,170 0,300" fill="#000" opacity="0.10" />
        <polygon points="400,0 290,40 290,170 400,300" fill="#000" opacity="0.05" />
        {/* швы */}
        <path d={wl.join("")} stroke="#000" strokeOpacity="0.16" strokeWidth="0.6" fill="none" />
        <path d={fl.join("")} stroke="#000" strokeOpacity="0.2" strokeWidth="0.7" fill="none" />
        {/* окно на задней стене — для масштаба */}
        <rect x="170" y="62" width="60" height="70" fill="#cfe0ea" stroke="#fff" strokeWidth="3" />
        <path d="M200,62V132M170,97H230" stroke="#fff" strokeWidth="2" />
      </svg>

      <figcaption className="sr-only">{labels.caption}</figcaption>

      <SwatchRow label={labels.floor} mm={labels.mm} items={floors} value={floorId} onChange={setFloorId} />
      <SwatchRow label={labels.walls} mm={labels.mm} items={walls} value={wallId} onChange={setWallId} />
    </figure>
  );
}

function SwatchRow({ label, mm, items, value, onChange }: { label: string; mm: string; items: Swatch[]; value?: number; onChange: (id: number) => void }) {
  const current = items.find((i) => i.id === value);
  return (
    <fieldset className="mt-4">
      <legend className="flex w-full items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="truncate text-ink-soft" title={current && dims(current, mm) ? dims(current, mm)! : undefined}>{current?.name}</span>
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === value}
            aria-label={s.name}
            title={s.name}
            onClick={() => onChange(s.id)}
            className="size-10 rounded-md border border-black/10 transition-transform duration-150 ease-out active:scale-95 aria-pressed:ring-3 aria-pressed:ring-tape aria-pressed:ring-offset-2 aria-pressed:ring-offset-panel sm:size-11"
            style={{ background: s.color }}
          />
        ))}
      </div>
    </fieldset>
  );
}
