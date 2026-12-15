"use client";
import dynamic from "next/dynamic";
import { useEffect, useId, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { addManyToCart, saveRoom } from "@/app/actions/room";
import { calcQty } from "@/lib/calc";
import { formatUzs } from "@/lib/money";
import type { Unit } from "@/lib/pricing";
import { areasByProduct, LIMITS, materialOf, roomSchema, surfaceArea, type Room, type Surface } from "@/lib/room";
import { swatchStyle } from "@/components/swatch";
import { surfaceKind, useRoom, type Mode, type Target } from "./store";
import { Unfold } from "./unfold";
import type { VisProduct } from "./types";

const RoomScene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-ink-soft">…</div>,
});

type Template = { slug: string; name: string; w: number; l: number; h: number };

const DRAFT_KEY = "shop-room-draft";
const noop = () => () => {};
let webglCache: boolean | undefined;
function hasWebgl(): boolean {
  if (webglCache === undefined) {
    try { const c = document.createElement("canvas"); webglCache = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { webglCache = false; }
  }
  return webglCache;
}

export function Studio({ initial, products: list, templates, token, shared, authed, restorable }: {
  initial: Room; products: VisProduct[]; templates: Template[]; token: string | null; shared: boolean; authed: boolean; restorable: boolean;
}) {
  const t = useTranslations("room");
  const products = useMemo(() => new Map(list.map((p) => [p.id, p])), [list]);
  useState(() => {
    useRoom.setState({ room: initial, dirty: false, mode: "3d", target: initial.mats.floor || !initial.mats.walls[0] ? "floor" : "walls" });
    return true;
  });
  const mode = useRoom((s) => s.mode);
  const setMode = useRoom((s) => s.setMode);
  const webgl = useSyncExternalStore(noop, hasWebgl, () => null);
  const [tab, setTab] = useState<"materials" | "size" | "estimate">("materials");

  // Черновик переживает вход в аккаунт и перезагрузку (только в этой вкладке).
  useEffect(() => {
    if (restorable) {
      try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        const parsed = raw ? roomSchema.safeParse(JSON.parse(raw)) : null;
        if (parsed?.success) useRoom.setState({ room: parsed.data });
      } catch { /* повреждённый черновик — игнорируем */ }
    }
    return useRoom.subscribe((st) => { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(st.room)); } catch { /* нет места */ } });
  }, [restorable]);

  useEffect(() => { if (webgl === false) setMode("2d"); }, [webgl, setMode]);

  const modes: { id: Mode; label: string }[] = [
    { id: "3d", label: t("mode3d") }, { id: "top", label: t("modeTop") }, { id: "2d", label: t("mode2d") },
  ];
  const tabs = [
    { id: "materials" as const, label: t("tabMaterials") }, { id: "size" as const, label: t("tabSize") }, { id: "estimate" as const, label: t("tabEstimate") },
  ];

  return (
    <div className="mx-auto grid max-w-[90rem] gap-4 px-4 pb-12 pt-4 sm:px-6 lg:px-10 lg:grid-cols-[1fr_24rem] lg:gap-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold leading-none tracking-[-0.04em] sm:text-4xl">{t("title")}</h1>
          <div role="group" aria-label={t("modes")} className="flex rounded-lg border border-grout bg-panel p-0.5">
            {modes.map((m) => {
              const disabled = m.id !== "2d" && webgl === false;
              return (
                <button key={m.id} aria-pressed={mode === m.id} disabled={disabled} onClick={() => setMode(m.id)}
                  className="rounded-md px-3 py-1.5 text-sm aria-pressed:bg-ink aria-pressed:text-paper disabled:opacity-40">
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
        {shared && <p className="mt-3 rounded-lg border-l-4 border-tape bg-panel p-3 text-sm">{t("shared")}</p>}
        <div className="relative mt-3 h-[48svh] min-h-64 lg:h-[min(62vh,40rem)] lg:min-h-72 overflow-hidden rounded-xl border border-grout bg-[#dfe3e1] text-ink" role="region" aria-label={t("title")}>
          {mode === "2d" ? (
            <div className="h-full p-3">
              <Unfold products={products} wallLabel={(n) => t("wall", { n })} meters={(v) => t("meters", { v })} label={t("unfoldLabel")} />
            </div>
          ) : webgl ? (
            <RoomScene products={products} mode={mode} />
          ) : (
            <div className="grid h-full place-items-center text-sm text-ink-soft">{webgl === false ? t("noWebgl") : t("loading")}</div>
          )}
        </div>
        <p className="mt-2 text-sm text-ink-soft">{mode === "3d" ? t("hint3d") : mode === "top" ? t("hintTop") : t("hint2d")}</p>
        {webgl === false && <p className="mt-1 text-sm text-ink-soft">{t("noWebgl")}</p>}
      </div>

      <aside className="min-w-0 rounded-xl border border-grout bg-panel">
        <div role="tablist" aria-label={t("title")} className="grid grid-cols-3 border-b border-grout"
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            const i = tabs.findIndex((x) => x.id === tab);
            const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length].id;
            setTab(next);
            document.getElementById(`tab-${next}`)?.focus();
          }}>
          {tabs.map((x) => (
            <button key={x.id} role="tab" id={`tab-${x.id}`} aria-selected={tab === x.id} tabIndex={tab === x.id ? 0 : -1} aria-controls={`panel-${x.id}`} onClick={() => setTab(x.id)}
              className="border-b-2 border-transparent px-2 py-3 text-sm aria-selected:border-tape aria-selected:font-semibold">
              {x.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-4">
          {tab === "materials" && <MaterialsPanel products={list} byId={products} />}
          {tab === "size" && <SizePanel templates={templates} />}
          {tab === "estimate" && <EstimatePanel products={products} token={token} authed={authed} />}
        </div>
      </aside>
    </div>
  );
}

function targetLabel(t: ReturnType<typeof useTranslations>, x: Target) {
  return x === "floor" ? t("floor") : x === "ceiling" ? t("ceiling") : x === "walls" ? t("walls") : t("wall", { n: Number(x.slice(4)) + 1 });
}

function MaterialsPanel({ products, byId }: { products: VisProduct[]; byId: Map<number, VisProduct> }) {
  const t = useTranslations("room");
  const locale = useLocale() as "ru" | "uz";
  const tu = useTranslations("unit");
  const room = useRoom((s) => s.room);
  const target = useRoom((s) => s.target);
  const setTarget = useRoom((s) => s.setTarget);
  const apply = useRoom((s) => s.apply);
  const kind = surfaceKind(target);
  const fits = products.filter((p) => p.surfaces.includes(kind));
  const cats = [...new Map(fits.map((p) => [p.cat, p.catName])).entries()];
  const wallIds = room.mats.walls;
  const current = target === "walls"
    ? (new Set(wallIds).size === 1 ? wallIds[0] : "mixed")
    : materialOf(room, target as Surface);
  const currentName = current === "mixed" ? t("mixed") : current ? byId.get(current)?.name : null;
  const [catBy, setCatBy] = useState<Record<string, string>>({});
  const cat = catBy[kind] ?? null;
  const setCat = (c: string) => setCatBy((m) => ({ ...m, [kind]: c }));
  const currentCat = typeof current === "number" ? byId.get(current)?.cat : undefined;
  const pick = cat ?? currentCat;
  const activeCat = pick && cats.some(([c]) => c === pick) ? pick : cats[0]?.[0] ?? null;
  const shown = fits.filter((p) => p.cat === activeCat);
  const targets: Target[] = ["floor", "walls", "wall0", "wall1", "wall2", "wall3", "ceiling"];

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm font-medium">{t("surface")}</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {targets.map((x) => (
            <button key={x} aria-pressed={target === x} onClick={() => setTarget(x)}
              className="rounded-full border border-grout px-3 py-1.5 text-sm aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper">
              {targetLabel(t, x)}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-ink-soft" aria-live="polite">{currentName ? t("current", { name: currentName }) : t("currentNone")}</p>

      {cats.length > 1 && (
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
          <div className="flex w-max gap-3 border-b border-grout text-sm">
            {cats.map(([c, name]) => (
              <button key={c} aria-pressed={activeCat === c} onClick={() => setCat(c)}
                className="-mb-px border-b-2 border-transparent pb-2 text-ink-soft aria-pressed:border-ink aria-pressed:text-ink">
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {shown.length === 0 ? <p className="text-sm text-ink-soft">{t("noProducts")}</p> : (
        <ul className="grid max-h-[26rem] grid-cols-2 gap-2 overflow-y-auto pr-1">
          {shown.map((p) => {
            const on = current === p.id;
            return (
              <li key={p.id}>
                <button aria-pressed={on} onClick={() => apply(p.id)}
                  className="w-full rounded-lg border border-grout bg-paper p-1.5 text-left transition-transform duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 aria-pressed:outline-3 aria-pressed:outline-tape aria-pressed:outline-solid">
                  <span aria-hidden className="block aspect-[4/3] rounded-md border border-black/10" style={swatchStyle({ color: p.color, tileW: p.tileW, tileH: p.tileH })} />
                  <span className="mt-1.5 line-clamp-2 block text-xs leading-snug [overflow-wrap:anywhere]">{p.name}</span>
                  <span className="mt-0.5 block text-xs text-ink-soft tabular-nums">{formatUzs(p.priceUzs, locale)} / {tu(p.unit)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {current && current !== "mixed" && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <button onClick={() => apply(null)} className="text-ink-soft underline underline-offset-4">{t("none")}</button>
          {byId.get(current) && <Link href={`/p/${byId.get(current)!.slug}`} className="underline underline-offset-4">{byId.get(current)!.name}</Link>}
        </div>
      )}
    </div>
  );
}

function NumField({ label, value, min, max, step = 0.1, onCommit, hint }: {
  label: string; value: number; min: number; max: number; step?: number; onCommit: (v: number) => void; hint?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const hid = useId();
  const commit = () => {
    if (draft == null) return;
    const v = Number(draft.replace(",", "."));
    if (Number.isFinite(v)) onCommit(v);
    setDraft(null);
  };
  return (
    <label className="block text-sm">{label}
      <input inputMode="decimal" value={draft ?? String(value).replace(".", ",")} onChange={(e) => setDraft(e.target.value)}
        onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") commit(); }} aria-describedby={hint ? hid : undefined}
        data-min={min} data-max={max} data-step={step}
        className="mt-1 block w-full rounded-lg border border-grout bg-paper px-3 py-2 text-base tabular-nums outline-none focus-visible:border-ink" />
      {hint && <span id={hid} className="mt-0.5 block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}

function SizePanel({ templates }: { templates: Template[] }) {
  const t = useTranslations("room");
  const room = useRoom((s) => s.room);
  const resize = useRoom((s) => s.resize);
  const applyTemplate = useRoom((s) => s.applyTemplate);
  const addOpening = useRoom((s) => s.addOpening);
  const updateOpening = useRoom((s) => s.updateOpening);
  const removeOpening = useRoom((s) => s.removeOpening);
  const floor = surfaceArea(room, "floor");
  const walls = Math.round([0, 1, 2, 3].reduce((a, i) => a + surfaceArea(room, `wall${i}` as Surface), 0) * 100) / 100;
  const fmt = (v: number) => String(v).replace(".", ",");

  return (
    <div className="space-y-5">
      <label className="block text-sm font-medium">{t("template")}
        <select value={room.template ?? ""} onChange={(e) => { const x = templates.find((y) => y.slug === e.target.value); if (x) applyTemplate(x); }}
          className="mt-1 block w-full rounded-lg border border-grout bg-paper px-3 py-2.5 text-base">
          {!room.template && <option value="">{t("custom")}</option>}
          {templates.map((x) => <option key={x.slug} value={x.slug}>{x.name} — {t("meters", { v: `${fmt(x.w)}×${fmt(x.l)}` })}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-3 items-end gap-2">
        <NumField label={t("width")} value={room.w} min={LIMITS.w[0]} max={LIMITS.w[1]} onCommit={(w) => resize({ w })} />
        <NumField label={t("length")} value={room.l} min={LIMITS.l[0]} max={LIMITS.l[1]} onCommit={(l) => resize({ l })} />
        <NumField label={t("height")} value={room.h} min={LIMITS.h[0]} max={LIMITS.h[1]} onCommit={(h) => resize({ h })} />
      </div>
      <p className="text-xs text-ink-soft">{t("sizeHint", { min: fmt(LIMITS.w[0]), max: fmt(LIMITS.w[1]) })}. {t("areas", { floor: fmt(floor), walls: fmt(walls) })}</p>

      <section>
        <h3 className="text-sm font-medium">{t("openings")}</h3>
        {room.openings.length === 0 && <p className="mt-2 text-sm text-ink-soft">{t("openingsEmpty")}</p>}
        <ul className="mt-2 space-y-3">
          {room.openings.map((o) => {
            const name = `${o.kind === "window" ? t("window") : t("door")} — ${t("wall", { n: o.wall + 1 })}`;
            return (
              <li key={o.id} className="rounded-lg border border-grout bg-paper p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{o.kind === "window" ? t("window") : t("door")}</span>
                  <button onClick={() => removeOpening(o.id)} aria-label={t("removeAria", { name })} className="text-sm text-ink-soft underline underline-offset-4 hover:text-danger">{t("remove")}</button>
                </div>
                <div className="mt-2 grid grid-cols-2 items-end gap-2">
                  <label className="block text-sm">{t("onWall")}
                    <select value={o.wall} onChange={(e) => updateOpening(o.id, { wall: Number(e.target.value) })}
                      className="mt-1 block w-full rounded-lg border border-grout bg-panel px-2 py-2 text-base">
                      {[0, 1, 2, 3].map((i) => <option key={i} value={i}>{t("wall", { n: i + 1 })}</option>)}
                    </select>
                  </label>
                  <NumField label={t("offset")} value={o.offset} min={0} max={12} onCommit={(offset) => updateOpening(o.id, { offset })} />
                  <NumField label={t("openingWidth")} value={o.width} min={0.3} max={4} onCommit={(width) => updateOpening(o.id, { width })} />
                  <NumField label={t("openingHeight")} value={o.height} min={0.3} max={4.5} onCommit={(height) => updateOpening(o.id, { height })} />
                  {o.kind === "window" && <NumField label={t("sill")} value={o.sill} min={0} max={3} onCommit={(sill) => updateOpening(o.id, { sill })} />}
                </div>
              </li>
            );
          })}
        </ul>
        {room.openings.length < 12 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => addOpening("window", 1)} className="rounded-lg border border-grout px-3 py-2 text-sm hover:bg-paper">{t("addWindow")}</button>
            <button onClick={() => addOpening("door", 3)} className="rounded-lg border border-grout px-3 py-2 text-sm hover:bg-paper">{t("addDoor")}</button>
          </div>
        )}
      </section>
    </div>
  );
}

function EstimatePanel({ products, token, authed }: { products: Map<number, VisProduct>; token: string | null; authed: boolean }) {
  const t = useTranslations("room");
  const tq = useTranslations("unitQty");
  const locale = useLocale() as "ru" | "uz";
  const room = useRoom((s) => s.room);
  const [pending, start] = useTransition();
  const [cartMsg, setCartMsg] = useState<{ ok: boolean; n: number } | null>(null);
  const [save, setSave] = useState<{ state: "idle" | "saving" | "ok" | "auth" | "limit" | "error"; url?: string; copied?: boolean }>({ state: "idle" });
  const [ownToken, setOwnToken] = useState(token);

  const lines = [...areasByProduct(room).entries()].flatMap(([id, a]) => {
    const p = products.get(id);
    if (!p) return [];
    const res = calcQty({ priceUzs: p.priceUzs, unit: p.unit as Unit, packSize: p.packSize, category: p.cat, name: p.name },
      { areaM2: a.area, wallHeightM: room.h, layers: 2, waste: p.waste });
    if (!res) return [];
    return [{ p, area: a.area, qty: res.qty, sum: res.qty * p.sellPrice }];
  });
  const total = lines.reduce((s, l) => s + l.sum, 0);
  const fmt = (v: number) => String(v).replace(".", locale === "ru" ? "," : ".");

  async function onSave() {
    setSave({ state: "saving" });
    const res = await saveRoom(room, ownToken);
    if (!res.ok) return setSave({ state: res.error === "auth" ? "auth" : res.error === "limit" ? "limit" : "error" });
    setOwnToken(res.token);
    const url = `${location.origin}/${locale}/room?p=${res.token}`;
    let copied = false;
    try { await navigator.clipboard.writeText(url); copied = true; } catch { copied = false; }
    history.replaceState(null, "", `/${locale}/room?p=${res.token}`);
    useRoom.setState({ dirty: false });
    setSave({ state: "ok", url, copied });
  }

  return (
    <div className="space-y-4">
      {lines.length === 0 ? <p className="text-sm text-ink-soft">{t("estimateEmpty")}</p> : (
        <>
          <ul className="divide-y divide-grout text-sm">
            {lines.map((l) => (
              <li key={l.p.id} className="flex justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block leading-snug [overflow-wrap:anywhere]">{l.p.name}</span>
                  <span className="text-ink-soft tabular-nums">{t("estimateLine", { area: fmt(l.area), qty: tq(l.p.sellUnit, { n: l.qty }) })}</span>
                </span>
                <span className="shrink-0 tabular-nums">{formatUzs(l.sum, locale)}</span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between border-t border-grout pt-3">
            <span>{t("total")}</span><span className="text-xl font-semibold tabular-nums">{formatUzs(total, locale)}</span>
          </p>
          <p className="text-xs text-ink-soft">{t("estimateNote")}</p>
          <button disabled={pending} onClick={() => start(async () => {
            const r = await addManyToCart(lines.map((l) => ({ productId: l.p.id, qty: l.qty })));
            setCartMsg({ ok: r.ok, n: r.added });
          })} className="w-full rounded-full bg-ink px-4 py-3 font-medium text-paper transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:opacity-60">
            {t("allToCart")}
          </button>
          <div aria-live="polite" className="text-sm">
            {cartMsg?.ok && <p>{t("addedAll", { n: cartMsg.n })} — <Link href="/cart" className="font-medium underline underline-offset-4">{t("goToCart")}</Link></p>}
            {cartMsg && !cartMsg.ok && <p role="alert" className="text-danger">{t("cartError")}</p>}
          </div>
        </>
      )}
      <div className="border-t border-grout pt-4">
        <button onClick={onSave} disabled={save.state === "saving" || !authed}
          className="w-full rounded-lg border border-ink px-4 py-2.5 font-medium disabled:opacity-60">
          {save.state === "saving" ? t("saving") : t("save")}
        </button>
        <div aria-live="polite" className="mt-2 text-sm">
          {save.state === "ok" && save.url && (
            <p>{save.copied ? t("saved") : t("savedNoCopy")} <a href={save.url} className="break-all underline underline-offset-4">{save.url}</a></p>
          )}
          {(save.state === "auth" || !authed) && (
            <p>{t("saveLogin")} <Link href={{ pathname: "/login", query: { next: "/room" } }} className="font-medium underline underline-offset-4">{t("login")}</Link></p>
          )}
          {save.state === "limit" && <p role="alert" className="text-danger">{t("saveLimit")}</p>}
          {save.state === "error" && <p role="alert" className="text-danger">{t("saveError")}</p>}
        </div>
      </div>
    </div>
  );
}
