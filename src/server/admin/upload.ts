import "server-only";
import { put } from "@vercel/blob";

/** Загрузка картинок работает, когда к проекту подключено хранилище Vercel Blob. */
export const uploadsEnabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/avif": "avif" };
export const MAX_UPLOAD = 3 * 1024 * 1024;

export class UploadError extends Error { constructor(public code: "type" | "size" | "off") { super(code); } }

/** Проверяем тип по содержимому файла, а не по имени: только настоящие картинки. */
function sniff(buf: Uint8Array): string | null {
  const b = (i: number) => buf[i];
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return "image/jpeg";
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return "image/png";
  const ascii = (i: number, n: number) => String.fromCharCode(...buf.slice(i, i + n));
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (ascii(4, 4) === "ftyp" && /avi[fs]/.test(ascii(8, 4))) return "image/avif";
  return null;
}

export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!uploadsEnabled()) throw new UploadError("off");
  if (file.size > MAX_UPLOAD) throw new UploadError("size");
  const buf = new Uint8Array(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type) throw new UploadError("type");
  const blob = await put(`${folder}/${crypto.randomUUID()}.${TYPES[type]}`, Buffer.from(buf), { access: "public", contentType: type });
  return blob.url;
}
