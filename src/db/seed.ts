import { sql } from "drizzle-orm";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as s from "./schema";

type AnyDb = PgliteDatabase<typeof s>;
type Surface = (typeof s.surfaceEnum.enumValues)[number];
type Unit = (typeof s.unitEnum.enumValues)[number];

// Узбекская латиница: oʻ / gʻ через U+02BB.
const CATEGORIES: { slug: string; ru: string; uz: string; surfaces: Surface[] }[] = [
  { slug: "porcelain", ru: "Керамогранит", uz: "Keramogranit", surfaces: ["floor", "wall", "plinth"] },
  { slug: "tile", ru: "Кафельная плитка", uz: "Kafel", surfaces: ["wall", "floor"] },
  { slug: "laminate", ru: "Ламинат", uz: "Laminat", surfaces: ["floor"] },
  { slug: "wallpaper", ru: "Обои", uz: "Gulqogʻoz", surfaces: ["wall"] },
  { slug: "paint", ru: "Краска", uz: "Boʻyoq", surfaces: ["wall", "ceiling", "facade"] },
  { slug: "facade-panels", ru: "Фасадные панели", uz: "Fasad panellari", surfaces: ["facade"] },
  { slug: "facing-brick", ru: "Облицовочный кирпич", uz: "Pardoz gʻishti", surfaces: ["facade", "plinth"] },
  { slug: "plaster", ru: "Декоративная штукатурка", uz: "Dekorativ suvoq", surfaces: ["facade", "wall"] },
  { slug: "metal-roof", ru: "Металлочерепица", uz: "Metall cherepitsa", surfaces: ["roof"] },
  { slug: "soft-roof", ru: "Гибкая черепица", uz: "Yumshoq cherepitsa", surfaces: ["roof"] },
  { slug: "profiled-sheet", ru: "Профнастил", uz: "Profnastil", surfaces: ["roof", "facade"] },
];

const BRANDS = [
  ["Kerama Marazzi", "RU"], ["Cersanit", "PL"], ["Laufen", "UZ"], ["Kastamonu", "TR"], ["Tarkett", "RU"],
  ["Marburg", "DE"], ["Grandeco", "BE"], ["Tikkurila", "FI"], ["Dulux", "GB"], ["Döcke", "RU"],
  ["Grand Line", "RU"], ["Технониколь", "RU"], ["Shinglas", "RU"], ["Ceresit", "DE"], ["Arbet", "UZ"],
] as const;

type P = {
  cat: string; brand: string; ru: string; uz: string; price: number; unit: Unit; pack?: number;
  color: string; tile?: [number, number]; gloss?: number; joint?: number; repeat?: number;
};

// Демо-товары: правдоподобные цены Ташкента в сумах (декабрь 2026), помечены isDemo.
const PRODUCTS: P[] = [
  // Керамогранит, цена за м², упаковка в м²
  { cat: "porcelain", brand: "Kerama Marazzi", ru: "Керамогранит «Бетон» серый 60×60", uz: "Keramogranit «Beton» kulrang 60×60", price: 129000, unit: "m2", pack: 1.44, color: "#9a9894", tile: [600, 600], joint: 2 },
  { cat: "porcelain", brand: "Kerama Marazzi", ru: "Керамогранит «Мрамор Каррара» 60×120 полированный", uz: "Keramogranit «Karrara marmari» 60×120 sayqallangan", price: 245000, unit: "m2", pack: 1.44, color: "#e9e6e1", tile: [600, 1200], gloss: 0.85, joint: 2 },
  { cat: "porcelain", brand: "Laufen", ru: "Керамогранит «Травертин» бежевый 60×60", uz: "Keramogranit «Travertin» bej 60×60", price: 98000, unit: "m2", pack: 1.44, color: "#d6c6ad", tile: [600, 600], joint: 2 },
  { cat: "porcelain", brand: "Laufen", ru: "Керамогранит «Дуб» под дерево 20×120", uz: "Keramogranit «Eman» yogʻochsimon 20×120", price: 139000, unit: "m2", pack: 1.2, color: "#a57c55", tile: [200, 1200], joint: 2 },
  { cat: "porcelain", brand: "Cersanit", ru: "Керамогранит «Сланец» антрацит 60×60", uz: "Keramogranit «Slanets» antratsit 60×60", price: 112000, unit: "m2", pack: 1.44, color: "#3d3e40", tile: [600, 600], joint: 2 },
  { cat: "porcelain", brand: "Cersanit", ru: "Керамогранит «Терраццо» светлый 60×60", uz: "Keramogranit «Terrazzo» och 60×60", price: 118000, unit: "m2", pack: 1.44, color: "#ddd8cf", tile: [600, 600], joint: 2 },
  { cat: "porcelain", brand: "Laufen", ru: "Керамогранит «Шестигранник» графит 20×23", uz: "Keramogranit «Olti burchak» grafit 20×23", price: 155000, unit: "m2", pack: 0.96, color: "#55575b", tile: [200, 230], joint: 3 },
  // Кафель
  { cat: "tile", brand: "Kerama Marazzi", ru: "Плитка «Кабанчик» белая глянцевая 7,5×15", uz: "Kafel «Kabanchik» oq yaltiroq 7,5×15", price: 89000, unit: "m2", pack: 1.0, color: "#f4f3ef", tile: [75, 150], gloss: 0.8, joint: 2 },
  { cat: "tile", brand: "Kerama Marazzi", ru: "Плитка «Кабанчик» шалфей 7,5×30", uz: "Kafel «Kabanchik» shalfey 7,5×30", price: 95000, unit: "m2", pack: 1.0, color: "#9fb39b", tile: [75, 300], gloss: 0.8, joint: 2 },
  { cat: "tile", brand: "Cersanit", ru: "Плитка настенная «Лён» серая 30×60", uz: "Devor kafeli «Zigʻir» kulrang 30×60", price: 72000, unit: "m2", pack: 1.44, color: "#b9b6b0", tile: [300, 600], joint: 2 },
  { cat: "tile", brand: "Laufen", ru: "Плитка настенная «Зеллиж» терракота 10×10", uz: "Devor kafeli «Zellij» terrakota 10×10", price: 168000, unit: "m2", pack: 0.5, color: "#b86a4b", tile: [100, 100], gloss: 0.7, joint: 2 },
  { cat: "tile", brand: "Cersanit", ru: "Плитка «Мозаика» морская волна 30×30", uz: "Kafel «Mozaika» dengiz toʻlqini 30×30", price: 184000, unit: "m2", pack: 0.9, color: "#3f8c8a", tile: [300, 300], gloss: 0.7, joint: 2 },
  { cat: "tile", brand: "Laufen", ru: "Плитка настенная белая матовая 25×40", uz: "Devor kafeli oq xira 25×40", price: 58000, unit: "m2", pack: 1.5, color: "#efeeea", tile: [250, 400], joint: 2 },
  // Ламинат, цена за м²
  { cat: "laminate", brand: "Kastamonu", ru: "Ламинат 33 класс «Дуб натуральный» 8 мм", uz: "Laminat 33-sinf «Tabiiy eman» 8 mm", price: 92000, unit: "m2", pack: 2.13, color: "#b8915f", tile: [193, 1380] },
  { cat: "laminate", brand: "Kastamonu", ru: "Ламинат 33 класс «Дуб серый» 8 мм", uz: "Laminat 33-sinf «Kulrang eman» 8 mm", price: 92000, unit: "m2", pack: 2.13, color: "#9b948a", tile: [193, 1380] },
  { cat: "laminate", brand: "Tarkett", ru: "Ламинат 34 класс «Орех» 12 мм", uz: "Laminat 34-sinf «Yongʻoq» 12 mm", price: 148000, unit: "m2", pack: 1.73, color: "#6e4a32", tile: [192, 1292] },
  { cat: "laminate", brand: "Tarkett", ru: "Ламинат 33 класс «Дуб беленый» 10 мм", uz: "Laminat 33-sinf «Oqartirilgan eman» 10 mm", price: 119000, unit: "m2", pack: 1.99, color: "#d9cdb8", tile: [192, 1292] },
  { cat: "laminate", brand: "Kastamonu", ru: "Ламинат «Ёлочка» дуб медовый 8 мм", uz: "Laminat «Archa» asal rang eman 8 mm", price: 165000, unit: "m2", pack: 1.48, color: "#c08d52", tile: [100, 600] },
  { cat: "laminate", brand: "Tarkett", ru: "Ламинат 32 класс «Венге» 8 мм", uz: "Laminat 32-sinf «Venge» 8 mm", price: 74000, unit: "m2", pack: 2.4, color: "#4a3428", tile: [193, 1380] },
  // Обои, цена за рулон 1,06×10 м
  { cat: "wallpaper", brand: "Marburg", ru: "Обои флизелиновые «Лён» песочные 1,06×10 м", uz: "Flizelin gulqogʻoz «Zigʻir» qum rang 1,06×10 m", price: 265000, unit: "roll", color: "#d8cbb3", repeat: 0 },
  { cat: "wallpaper", brand: "Marburg", ru: "Обои флизелиновые «Штукатурка» серые 1,06×10 м", uz: "Flizelin gulqogʻoz «Suvoq» kulrang 1,06×10 m", price: 238000, unit: "roll", color: "#bdbab4", repeat: 0 },
  { cat: "wallpaper", brand: "Grandeco", ru: "Обои «Ботаника» зелёные 1,06×10 м", uz: "Gulqogʻoz «Botanika» yashil 1,06×10 m", price: 345000, unit: "roll", color: "#6f8c6a", repeat: 640 },
  { cat: "wallpaper", brand: "Grandeco", ru: "Обои «Полоса» молочные 1,06×10 м", uz: "Gulqogʻoz «Chiziq» sutrang 1,06×10 m", price: 289000, unit: "roll", color: "#ece4d6", repeat: 0 },
  { cat: "wallpaper", brand: "Marburg", ru: "Обои под покраску белые 1,06×25 м", uz: "Boʻyash uchun gulqogʻoz oq 1,06×25 m", price: 410000, unit: "roll", color: "#f6f5f2", repeat: 0 },
  { cat: "wallpaper", brand: "Grandeco", ru: "Обои «Геометрия» терракота 1,06×10 м", uz: "Gulqogʻoz «Geometriya» terrakota 1,06×10 m", price: 318000, unit: "roll", color: "#b97457", repeat: 530 },
  // Краска, цена за ведро/банку, pack — литры
  { cat: "paint", brand: "Tikkurila", ru: "Краска интерьерная матовая белая 9 л", uz: "Ichki boʻyoq xira oq 9 l", price: 685000, unit: "pcs", pack: 9, color: "#f3f2ee", gloss: 0.05 },
  { cat: "paint", brand: "Tikkurila", ru: "Краска интерьерная «Тёплый серый» 2,7 л", uz: "Ichki boʻyoq «Iliq kulrang» 2,7 l", price: 265000, unit: "pcs", pack: 2.7, color: "#a8a39b", gloss: 0.1 },
  { cat: "paint", brand: "Dulux", ru: "Краска интерьерная «Оливка» 2,5 л", uz: "Ichki boʻyoq «Zaytun» 2,5 l", price: 239000, unit: "pcs", pack: 2.5, color: "#8a8a5c", gloss: 0.1 },
  { cat: "paint", brand: "Dulux", ru: "Краска интерьерная «Глина» 2,5 л", uz: "Ichki boʻyoq «Loy» 2,5 l", price: 239000, unit: "pcs", pack: 2.5, color: "#c49a7e", gloss: 0.1 },
  { cat: "paint", brand: "Dulux", ru: "Краска интерьерная «Синий туман» 2,5 л", uz: "Ichki boʻyoq «Koʻk tuman» 2,5 l", price: 239000, unit: "pcs", pack: 2.5, color: "#7f93a6", gloss: 0.1 },
  { cat: "paint", brand: "Tikkurila", ru: "Краска для потолков белоснежная 9 л", uz: "Shiftlar uchun qordek oq boʻyoq 9 l", price: 540000, unit: "pcs", pack: 9, color: "#fbfbf9", gloss: 0.02 },
  { cat: "paint", brand: "Tikkurila", ru: "Краска фасадная белая 9 л", uz: "Fasad boʻyogʻi oq 9 l", price: 760000, unit: "pcs", pack: 9, color: "#eeece6", gloss: 0.1 },
  { cat: "paint", brand: "Ceresit", ru: "Краска фасадная «Песочная» 10 л", uz: "Fasad boʻyogʻi «Qum rang» 10 l", price: 590000, unit: "pcs", pack: 10, color: "#d9c39d", gloss: 0.1 },
  // Фасадные панели, за м²
  { cat: "facade-panels", brand: "Döcke", ru: "Фасадная панель «Камень» серая", uz: "Fasad paneli «Tosh» kulrang", price: 96000, unit: "m2", pack: 0.48, color: "#8f8c87", tile: [1100, 470] },
  { cat: "facade-panels", brand: "Döcke", ru: "Фасадная панель «Кирпич» терракота", uz: "Fasad paneli «Gʻisht» terrakota", price: 89000, unit: "m2", pack: 0.47, color: "#a5573e", tile: [1150, 410] },
  { cat: "facade-panels", brand: "Grand Line", ru: "Сайдинг виниловый «Корабельная доска» белый", uz: "Vinil sayding «Kema taxtasi» oq", price: 52000, unit: "m2", pack: 0.75, color: "#f0efea", tile: [3660, 230] },
  { cat: "facade-panels", brand: "Grand Line", ru: "Сайдинг «Блок-хаус» под дерево", uz: "Sayding «Blok-xaus» yogʻochsimon", price: 68000, unit: "m2", pack: 0.75, color: "#a87a4f", tile: [3660, 200] },
  { cat: "facade-panels", brand: "Döcke", ru: "Фасадная панель «Сланец» графит", uz: "Fasad paneli «Slanets» grafit", price: 104000, unit: "m2", pack: 0.48, color: "#4b4c4e", tile: [1100, 470] },
  // Облицовочный кирпич, за шт.
  { cat: "facing-brick", brand: "Arbet", ru: "Кирпич облицовочный красный гладкий", uz: "Pardoz gʻishti qizil silliq", price: 2900, unit: "pcs", color: "#9c4a35", tile: [250, 65], joint: 10 },
  { cat: "facing-brick", brand: "Arbet", ru: "Кирпич облицовочный жёлтый «Солома»", uz: "Pardoz gʻishti sariq «Somon»", price: 3200, unit: "pcs", color: "#d7b779", tile: [250, 65], joint: 10 },
  { cat: "facing-brick", brand: "Arbet", ru: "Кирпич облицовочный «Шоколад» рустик", uz: "Pardoz gʻishti «Shokolad» rustik", price: 3900, unit: "pcs", color: "#5b3a2c", tile: [250, 65], joint: 10 },
  { cat: "facing-brick", brand: "Arbet", ru: "Кирпич облицовочный белый", uz: "Pardoz gʻishti oq", price: 3600, unit: "pcs", color: "#ebe7df", tile: [250, 65], joint: 10 },
  { cat: "facing-brick", brand: "Arbet", ru: "Кирпич облицовочный серый «Графит»", uz: "Pardoz gʻishti kulrang «Grafit»", price: 3700, unit: "pcs", color: "#5e5f61", tile: [250, 65], joint: 10 },
  // Декоративная штукатурка, за мешок 25 кг
  { cat: "plaster", brand: "Ceresit", ru: "Штукатурка «Короед» белая 25 кг", uz: "Suvoq «Qoʻngʻiz» oq 25 kg", price: 98000, unit: "pcs", pack: 25, color: "#eeebe4" },
  { cat: "plaster", brand: "Ceresit", ru: "Штукатурка «Камешковая» 25 кг", uz: "Suvoq «Toshchali» 25 kg", price: 104000, unit: "pcs", pack: 25, color: "#e4dfd5" },
  { cat: "plaster", brand: "Arbet", ru: "Штукатурка «Травертин» бежевая 25 кг", uz: "Suvoq «Travertin» bej 25 kg", price: 132000, unit: "pcs", pack: 25, color: "#d5c3a3" },
  { cat: "plaster", brand: "Arbet", ru: "Микроцемент серый 20 кг", uz: "Mikrotsement kulrang 20 kg", price: 410000, unit: "pcs", pack: 20, color: "#a6a39e" },
  // Металлочерепица, за м²
  { cat: "metal-roof", brand: "Grand Line", ru: "Металлочерепица «Монтеррей» вишня RAL 3005", uz: "Metall cherepitsa «Monterrey» olcha RAL 3005", price: 78000, unit: "m2", color: "#5e2129", gloss: 0.4 },
  { cat: "metal-roof", brand: "Grand Line", ru: "Металлочерепица «Монтеррей» шоколад RAL 8017", uz: "Metall cherepitsa «Monterrey» shokolad RAL 8017", price: 78000, unit: "m2", color: "#45322e", gloss: 0.4 },
  { cat: "metal-roof", brand: "Grand Line", ru: "Металлочерепица «Монтеррей» графит RAL 7024", uz: "Metall cherepitsa «Monterrey» grafit RAL 7024", price: 81000, unit: "m2", color: "#474a51", gloss: 0.4 },
  { cat: "metal-roof", brand: "Grand Line", ru: "Металлочерепица «Камея» зелёный мох RAL 6005", uz: "Metall cherepitsa «Kameya» yashil mox RAL 6005", price: 86000, unit: "m2", color: "#2f4538", gloss: 0.4 },
  // Гибкая черепица, за м², упаковка 3 м²
  { cat: "soft-roof", brand: "Shinglas", ru: "Гибкая черепица «Финская» коричневая", uz: "Yumshoq cherepitsa «Fin» jigarrang", price: 118000, unit: "m2", pack: 3, color: "#5a3d2b" },
  { cat: "soft-roof", brand: "Shinglas", ru: "Гибкая черепица «Соната» красная", uz: "Yumshoq cherepitsa «Sonata» qizil", price: 112000, unit: "m2", pack: 3, color: "#8a3a2c" },
  { cat: "soft-roof", brand: "Технониколь", ru: "Гибкая черепица «Аккорд» серая", uz: "Yumshoq cherepitsa «Akkord» kulrang", price: 126000, unit: "m2", pack: 3, color: "#6b6e70" },
  // Профнастил, за м²
  { cat: "profiled-sheet", brand: "Grand Line", ru: "Профнастил С20 оцинкованный", uz: "Profnastil S20 ruxlangan", price: 54000, unit: "m2", color: "#b8bcc0", gloss: 0.6 },
  { cat: "profiled-sheet", brand: "Grand Line", ru: "Профнастил НС35 синий RAL 5005", uz: "Profnastil NS35 koʻk RAL 5005", price: 66000, unit: "m2", color: "#1f3b70", gloss: 0.4 },
  { cat: "profiled-sheet", brand: "Grand Line", ru: "Профнастил С21 серый RAL 7004", uz: "Profnastil S21 kulrang RAL 7004", price: 64000, unit: "m2", color: "#9b9b9b", gloss: 0.4 },
];

const ROOMS = [
  { slug: "kitchen", ru: "Кухня", uz: "Oshxona", w: 3.2, l: 3.6, h: 2.7 },
  { slug: "bathroom", ru: "Ванная", uz: "Vannaxona", w: 1.8, l: 2.4, h: 2.6 },
  { slug: "bedroom", ru: "Спальня", uz: "Yotoqxona", w: 3.4, l: 4.0, h: 2.7 },
  { slug: "living", ru: "Гостиная", uz: "Mehmonxona", w: 4.2, l: 5.4, h: 2.7 },
  { slug: "hallway", ru: "Прихожая", uz: "Dahliz", w: 1.6, l: 3.2, h: 2.7 },
];
const HOUSES = [
  { slug: "one-storey", ru: "Одноэтажный дом", uz: "Bir qavatli uy", w: 10, l: 12, floors: 1, roof: "gable" },
  { slug: "attic", ru: "Дом с мансардой", uz: "Mansardali uy", w: 9, l: 10, floors: 1.5, roof: "gable" },
  { slug: "two-storey", ru: "Двухэтажный дом", uz: "Ikki qavatli uy", w: 10, l: 11, floors: 2, roof: "hip" },
];

const PAYMENTS: { provider: (typeof s.paymentProviderEnum.enumValues)[number]; mode: (typeof s.paymentModeEnum.enumValues)[number]; ru: string; uz: string }[] = [
  { provider: "payme", mode: "emulation", ru: "Payme", uz: "Payme" },
  { provider: "click", mode: "emulation", ru: "Click", uz: "Click" },
  { provider: "uzum", mode: "emulation", ru: "Uzum Bank", uz: "Uzum Bank" },
  { provider: "multicard", mode: "emulation", ru: "Multicard", uz: "Multicard" },
  { provider: "octo", mode: "emulation", ru: "Octo", uz: "Octo" },
  { provider: "atmos", mode: "emulation", ru: "ATMOS", uz: "ATMOS" },
  { provider: "alif", mode: "emulation", ru: "Alif", uz: "Alif" },
  { provider: "paynet", mode: "unavailable", ru: "Paynet", uz: "Paynet" },
  { provider: "oson", mode: "unavailable", ru: "Oson", uz: "Oson" },
];

const slugify = (sku: string) => sku.toLowerCase();

export async function seed(db: AnyDb, opts: { onlyIfEmpty?: boolean } = {}) {
  if (opts.onlyIfEmpty) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.categories);
    if (n > 0) return;
  }

  await db.transaction(async (tx) => {
    const cats = await tx.insert(s.categories)
      .values(CATEGORIES.map((c, i) => ({ slug: c.slug, name: { ru: c.ru, uz: c.uz }, surfaces: c.surfaces, sort: i })))
      .onConflictDoNothing().returning();
    const catId = new Map(cats.map((c) => [c.slug, c.id]));

    const brands = await tx.insert(s.brands).values(BRANDS.map(([name, country]) => ({ name, country })))
      .onConflictDoNothing().returning();
    const brandId = new Map(brands.map((b) => [b.name, b.id]));

    const counters = new Map<string, number>();
    for (const p of PRODUCTS) {
      const n = (counters.get(p.cat) ?? 0) + 1;
      counters.set(p.cat, n);
      const sku = `DEMO-${p.cat.toUpperCase()}-${String(n).padStart(3, "0")}`;
      const surfaces = CATEGORIES.find((c) => c.slug === p.cat)!.surfaces;
      const [row] = await tx.insert(s.products).values({
        sku, slug: slugify(sku), categoryId: catId.get(p.cat)!, brandId: brandId.get(p.brand) ?? null,
        name: { ru: p.ru, uz: p.uz }, priceUzs: p.price, unit: p.unit,
        packSize: p.pack != null ? String(p.pack) : null, stock: 50 + ((n * 37) % 400), isDemo: true,
      }).onConflictDoNothing().returning();
      if (!row) continue;
      await tx.insert(s.productVisual).values({
        productId: row.id, surfaces, colorHex: p.color, gloss: String(p.gloss ?? 0.2),
        tileWmm: p.tile?.[0] ?? null, tileHmm: p.tile?.[1] ?? null, jointMm: p.joint ?? null,
        patternRepeatMm: p.repeat ?? null,
      });
    }

    await tx.insert(s.sceneTemplates).values([
      ...ROOMS.map((r, i) => ({
        kind: "room" as const, slug: r.slug, name: { ru: r.ru, uz: r.uz }, sort: i,
        params: { width: r.w, length: r.l, height: r.h, openings: [] },
      })),
      ...HOUSES.map((h, i) => ({
        kind: "house" as const, slug: h.slug, name: { ru: h.ru, uz: h.uz }, sort: i,
        params: { width: h.w, length: h.l, floors: h.floors, floorHeight: 3, roof: { type: h.roof, pitchDeg: 30, overhang: 0.5 }, openings: [] },
      })),
    ]).onConflictDoNothing();

    await tx.insert(s.paymentMethods)
      .values(PAYMENTS.map((p, i) => ({ provider: p.provider, mode: p.mode, sort: i, title: { ru: p.ru, uz: p.uz } })))
      .onConflictDoNothing();

    await tx.insert(s.contentBlocks).values([
      { key: "home.hero.title", value: { ru: "Примерьте ремонт до покупки", uz: "Taʼmirni xarid qilishdan oldin sinab koʻring" } },
      { key: "home.hero.text", value: {
        ru: "Выберите плитку, ламинат, обои или кровлю и сразу увидьте их в комнате или на доме — в 2D, 3D и сверху. Мы посчитаем, сколько нужно купить.",
        uz: "Kafel, laminat, gulqogʻoz yoki tom yopmasini tanlang va ularni darhol xonada yoki uyda koʻring — 2D, 3D va yuqoridan. Qancha kerakligini oʻzimiz hisoblaymiz.",
      } },
      { key: "contacts.phone", value: { ru: "+998 00 000-00-00", uz: "+998 00 000-00-00" } },
      { key: "contacts.address", value: { ru: "Ташкент", uz: "Toshkent" } },
    ]).onConflictDoNothing();

    await tx.insert(s.settings).values([
      { key: "store.name", value: "shop" },
      { key: "delivery.note", value: { ru: "Стоимость доставки сообщит менеджер", uz: "Yetkazib berish narxini menejer aytadi" } },
    ]).onConflictDoNothing();
  });
}
