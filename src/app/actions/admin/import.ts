"use server";
import { revalidatePath } from "next/cache";
import { readSheet } from "read-excel-file/node";
import { audit } from "@/server/staff";
import { actionArea } from "@/server/admin/area";
import { IMPORT_FIELDS, logImport, parseCsv, runImport, suggestMapping, toObjects, type ImportReport, type Mapping } from "@/server/admin/import";

export type ImportState = {
  fileName?: string; headers?: string[]; sample?: Record<string, string>[]; mapping?: Mapping;
  report?: ImportReport; applied?: boolean; error?: "file" | "type" | "size" | "empty" | "parse" | "generic";
} | null;

const MAX_FILE = 3.5 * 1024 * 1024;

async function readTable(file: File): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".json")) {
    const data = JSON.parse(await file.text());
    const arr: unknown[] = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : [];
    const objs = arr.filter((x): x is Record<string, unknown> => !!x && typeof x === "object").slice(0, 5000);
    const headers = [...new Set(objs.flatMap((o) => Object.keys(o)))].slice(0, 60);
    return { headers, rows: objs.map((o) => Object.fromEntries(headers.map((h) => [h, o[h] == null ? "" : typeof o[h] === "object" ? JSON.stringify(o[h]) : String(o[h])]))) };
  }
  if (name.endsWith(".xlsx")) {
    const table = await readSheet(Buffer.from(await file.arrayBuffer()));
    return toObjects(table as unknown[][]);
  }
  return toObjects(parseCsv(await file.text()));
}

/** Проверка или загрузка файла. Ничего не пишем в базу, пока не нажали «Загрузить» и ошибок нет. */
export async function importAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const { user } = await actionArea(form, "seller");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "file" };
  if (!/\.(csv|txt|json|xlsx)$/i.test(file.name)) return { error: "type", fileName: file.name };
  if (file.size > MAX_FILE) return { error: "size", fileName: file.name };
  let table: { headers: string[]; rows: Record<string, string>[] };
  try { table = await readTable(file); }
  catch { return { error: "parse", fileName: file.name }; }
  if (!table.rows.length) return { error: "empty", fileName: file.name };

  const fromForm: Mapping = {};
  let hasForm = false;
  for (const f of IMPORT_FIELDS) {
    const v = form.get(`map_${f}`);
    if (v !== null) hasForm = true;
    if (typeof v === "string" && v && table.headers.includes(v)) fromForm[f] = v;
  }
  const mapping = hasForm ? fromForm : suggestMapping(table.headers);
  const apply = form.get("intent") === "apply";
  const create = form.get("create") === "on";
  let report: ImportReport;
  try { report = await runImport(table.rows, mapping, { apply, create }); }
  catch (e) { console.error("import", e); return { error: "generic", fileName: file.name, headers: table.headers, mapping }; }
  const applied = apply && report.errors.length === 0;
  if (apply) {
    await logImport(user.id, file.name, report, applied);
    await audit(user.id, applied ? "import" : "import_failed", "product", null, { file: file.name, update: report.update, create: report.create, errors: report.errors.length });
    if (applied) revalidatePath("/", "layout");
  }
  return { fileName: file.name, headers: table.headers, sample: table.rows.slice(0, 3), mapping, report, applied };
}
