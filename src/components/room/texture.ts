import type { VisProduct } from "./types";

/**
 * Текстура материала, нарисованная кодом в реальном масштабе (без загрузки файлов).
 * Возвращает холст одного «раппорта» и его размер в миллиметрах — 3D-сцена и 2D-развёртка
 * повторяют его по поверхности, поэтому плитка 60×60 и 20×120 выглядят по-разному.
 */
export type Pattern = { canvas: HTMLCanvasElement; unitW: number; unitH: number };

const cache = new Map<number, Pattern>();

function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${ch(n >> 16)} ${ch((n >> 8) & 255)} ${ch(n & 255)})`;
}

const groutFor = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 140 ? shade(hex, 0.78) : shade(hex, 1.35);
};

export function patternFor(p: VisProduct): Pattern {
  const hit = cache.get(p.id);
  if (hit) return hit;
  const r = rng(p.id);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const stagger = p.cat === "laminate" || p.cat === "facing-brick";
  const joint = p.joint ?? (p.cat === "laminate" ? 1 : 0);
  let unitW: number, unitH: number;

  if (p.tileW && p.tileH) {
    // Плитка / доска / кирпич: размер с учётом шва; для «вразбежку» — 2×2 элемента.
    const tw = p.tileW + joint, th = p.tileH + joint;
    // Вразбежку (доски, кирпич): 4 ряда со сдвигами 0, ½, ¼, ¾ — без заметного повтора; сетка — 2×2.
    const cols = stagger ? 4 : 2, rows = stagger ? 3 : 2;
    const shifts = [0, 0.5, 0.25, 0.75];
    unitW = tw * cols;
    unitH = th * rows;
    const scale = 512 / Math.max(unitW, unitH);
    canvas.width = Math.max(8, Math.round(unitW * scale));
    canvas.height = Math.max(8, Math.round(unitH * scale));
    ctx.fillStyle = groutFor(p.color);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const jpx = Math.max(1, joint * scale);
    // Оттенок элемента зависит от его места в раппорте — тогда повтор бесшовный.
    const tones = Array.from({ length: cols * rows }, () => 0.96 + r() * 0.08);
    const cells: [number, number, number][] = [];
    for (let cx = 0; cx < cols; cx++) for (let cy = -1; cy <= rows; cy++) {
      const off = stagger ? shifts[cx] * th : 0;
      cells.push([cx * tw, cy * th + off, tones[cx * rows + ((cy % rows) + rows) % rows]]);
    }
    for (const [x, y, tone] of cells) {
      ctx.fillStyle = shade(p.color, tone);
      const px = x * scale + jpx / 2, py = y * scale + jpx / 2;
      const pw = p.tileW * scale, ph = p.tileH * scale;
      ctx.fillRect(px, py, pw, ph);
      if (p.cat === "laminate" || (p.cat === "porcelain" && p.tileH >= p.tileW * 3)) {
        // Волокна дерева вдоль доски.
        ctx.globalAlpha = 0.18;
        for (let i = 0; i < 14; i++) {
          ctx.strokeStyle = shade(p.color, 0.7 + r() * 0.2);
          ctx.lineWidth = 0.5 + r() * 1.5;
          const gx = px + r() * pw;
          ctx.beginPath(); ctx.moveTo(gx, py); ctx.bezierCurveTo(gx + r() * 6 - 3, py + ph / 3, gx + r() * 6 - 3, py + ph * 0.66, gx + r() * 4 - 2, py + ph); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (p.gloss > 0.6) {
      const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      g.addColorStop(0, "rgb(255 255 255 / 0.10)"); g.addColorStop(0.5, "rgb(255 255 255 / 0)"); g.addColorStop(1, "rgb(255 255 255 / 0.06)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  } else {
    // Краска, обои, штукатурка: однотон с фактурой; у обоев с раппортом — рисунок.
    unitW = unitH = p.repeat && p.repeat > 0 ? p.repeat : 500;
    canvas.width = canvas.height = 256;
    ctx.fillStyle = p.color;
    ctx.fillRect(0, 0, 256, 256);
    const grain = p.cat === "plaster" ? 0.1 : p.cat === "wallpaper" ? 0.04 : 0.015;
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = r() > 0.5 ? `rgb(255 255 255 / ${grain * r()})` : `rgb(0 0 0 / ${grain * r()})`;
      const s = p.cat === "plaster" ? 1 + r() * 3 : 1;
      ctx.fillRect(r() * 256, r() * 256, s, s);
    }
    if (p.cat === "wallpaper" && p.repeat) {
      ctx.strokeStyle = shade(p.color, 0.72);
      ctx.lineWidth = 3;
      if (p.slug.endsWith("003") || /botan/i.test(p.name)) {
        for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]] as const) {
          ctx.beginPath(); ctx.ellipse(x, y, 14, 34, (x + y) / 100, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y + 34); ctx.stroke();
        }
      } else {
        for (let k = -256; k < 512; k += 64) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 128, 128); ctx.lineTo(k, 256); ctx.stroke(); }
      }
    }
  }
  const out = { canvas, unitW, unitH };
  cache.set(p.id, out);
  return out;
}
