import {
  pgTable, text, timestamp, boolean, integer, jsonb, pgEnum, uniqueIndex, index, serial, numeric,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/** Переводимое поле: всегда оба языка. */
export type I18n = { ru: string; uz: string };

export const roleEnum = pgEnum("role", ["buyer", "seller", "admin"]);

// ─── Better Auth (core schema: user / session / account / verification) ───
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: roleEnum("role").notNull().default("buyer"),
  phone: text("phone"),
  locale: text("locale").notNull().default("ru"),
  blocked: boolean("blocked").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
}, (t) => [index("session_user_idx").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("account_user_idx").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

// ─── Каталог ───
export const surfaceEnum = pgEnum("surface", ["floor", "wall", "ceiling", "facade", "plinth", "roof"]);
export const unitEnum = pgEnum("unit", ["m2", "m", "pcs", "pack", "roll", "sheet", "l", "kg"]);
export const productStatusEnum = pgEnum("product_status", ["draft", "active", "hidden"]);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  parentId: integer("parent_id"),
  slug: text("slug").notNull().unique(),
  name: jsonb("name").$type<I18n>().notNull(),
  surfaces: surfaceEnum("surfaces").array().notNull().default([]),
  sort: integer("sort").notNull().default(0),
});

export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  country: text("country"),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  sku: text("sku").notNull().unique(),
  slug: text("slug").notNull().unique(),
  categoryId: integer("category_id").notNull().references(() => categories.id),
  brandId: integer("brand_id").references(() => brands.id),
  name: jsonb("name").$type<I18n>().notNull(),
  description: jsonb("description").$type<I18n>().notNull().default({ ru: "", uz: "" }),
  priceUzs: integer("price_uzs").notNull(),
  unit: unitEnum("unit").notNull(),
  packSize: numeric("pack_size", { precision: 10, scale: 3 }), // напр. 1.44 м² в упаковке
  /** В чём измерена фасовка packSize: 1000 шт в коробке, 25 кг в мешке, 3 м² в листе. Пусто — старые правила. */
  packUnit: unitEnum("pack_unit"),
  /** Применение — отдельный текст под описанием. */
  usage: jsonb("usage").$type<I18n>().notNull().default({ ru: "", uz: "" }),
  /** Характеристики: пары «название — значение» на двух языках. */
  specs: jsonb("specs").$type<{ ru: [string, string][]; uz: [string, string][] }>().notNull().default({ ru: [], uz: [] }),
  stock: integer("stock").notNull().default(0),
  ikpuCode: text("ikpu_code"),
  packageCode: text("package_code"),
  status: productStatusEnum("status").notNull().default("active"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("products_category_idx").on(t.categoryId)]);

/** Подборки по задачам ремонта («Стены», «Полы»…): один товар может быть в нескольких. */
export const collections = pgTable("collections", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: jsonb("name").$type<I18n>().notNull(),
  sort: integer("sort").notNull().default(0),
});

export const collectionProducts = pgTable("collection_products", {
  collectionId: integer("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sort: integer("sort").notNull().default(0),
}, (t) => [uniqueIndex("collection_product_unique").on(t.collectionId, t.productId)]);

/** Комплект: несколько товаров вместе. price 0 — акция «бесплатно», один на покупателя. */
export const kits = pgTable("kits", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: jsonb("name").$type<I18n>().notNull(),
  description: jsonb("description").$type<I18n>().notNull().default({ ru: "", uz: "" }),
  priceUzs: integer("price_uzs").notNull(),
  oldPriceUzs: integer("old_price_uzs"),
  images: text("images").array().notNull().default([]),
  active: boolean("active").notNull().default(true),
});

export const kitItems = pgTable("kit_items", {
  kitId: integer("kit_id").notNull().references(() => kits.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id),
  qty: integer("qty").notNull().default(1),
}, (t) => [uniqueIndex("kit_item_unique").on(t.kitId, t.productId)]);

export const productImages = pgTable("product_images", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  sort: integer("sort").notNull().default(0),
});

/** Визуальный паспорт товара для визуализатора. */
export const productVisual = pgTable("product_visual", {
  productId: integer("product_id").primaryKey().references(() => products.id, { onDelete: "cascade" }),
  surfaces: surfaceEnum("surfaces").array().notNull(),
  tileWmm: integer("tile_w_mm"),
  tileHmm: integer("tile_h_mm"),
  patternRepeatMm: integer("pattern_repeat_mm"),
  albedoUrl: text("albedo_url"),
  normalUrl: text("normal_url"),
  roughnessUrl: text("roughness_url"),
  colorHex: text("color_hex").notNull(),
  gloss: numeric("gloss", { precision: 3, scale: 2 }).notNull().default("0.2"),
  jointMm: integer("joint_mm"),
});

// ─── Визуализатор ───
export const sceneKindEnum = pgEnum("scene_kind", ["room", "house"]);

export const sceneTemplates = pgTable("scene_templates", {
  id: serial("id").primaryKey(),
  kind: sceneKindEnum("kind").notNull(),
  slug: text("slug").notNull().unique(),
  name: jsonb("name").$type<I18n>().notNull(),
  params: jsonb("params").$type<Record<string, unknown>>().notNull(),
  previewUrl: text("preview_url"),
  sort: integer("sort").notNull().default(0),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  kind: sceneKindEnum("kind").notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  shareToken: text("share_token").notNull().unique(),
  scene: jsonb("scene").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ─── Заказы и оплата ───
export const orderStatusEnum = pgEnum("order_status", [
  "new", "awaiting_payment", "paid", "confirmed", "delivering", "done", "cancelled",
]);
export const paymentProviderEnum = pgEnum("payment_provider", [
  "payme", "click", "uzum", "multicard", "octo", "atmos", "alif", "paynet", "oson",
]);
export const paymentModeEnum = pgEnum("payment_mode", ["off", "unavailable", "emulation", "sandbox", "live"]);

export const carts = pgTable("carts", {
  id: text("id").primaryKey(), // для гостя — id из cookie
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const cartItems = pgTable("cart_items", {
  id: serial("id").primaryKey(),
  cartId: text("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  qty: numeric("qty", { precision: 12, scale: 3 }).notNull(),
}, (t) => [uniqueIndex("cart_item_unique").on(t.cartId, t.productId)]);

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  buyerId: text("buyer_id").references(() => user.id),
  status: orderStatusEnum("status").notNull().default("new"),
  totalUzs: integer("total_uzs").notNull(),
  paymentMethod: text("payment_method").notNull(), // online | on_delivery
  paymentProvider: paymentProviderEnum("payment_provider"),
  deliveryAddress: text("delivery_address").notNull(),
  phone: text("phone").notNull(),
  comment: text("comment"),
  /** Заказ по акционному комплекту; один такой заказ на покупателя (уникальный индекс). */
  kitId: integer("kit_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("order_kit_once").on(t.buyerId, t.kitId).where(sql`${t.kitId} is not null`)]);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id),
  name: jsonb("name").$type<I18n>().notNull(), // снимок на момент заказа
  qty: numeric("qty", { precision: 12, scale: 3 }).notNull(),
  priceUzs: integer("price_uzs").notNull(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id),
  provider: paymentProviderEnum("provider").notNull(),
  mode: paymentModeEnum("mode").notNull(),
  externalId: text("external_id"),
  amountUzs: integer("amount_uzs").notNull(),
  status: text("status").notNull(),
  raw: jsonb("raw"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const paymentMethods = pgTable("payment_methods", {
  provider: paymentProviderEnum("provider").primaryKey(),
  mode: paymentModeEnum("mode").notNull().default("off"),
  sort: integer("sort").notNull().default(0),
  title: jsonb("title").$type<I18n>().notNull(),
});

export const webhookEvents = pgTable("webhook_events", {
  id: serial("id").primaryKey(),
  provider: paymentProviderEnum("provider").notNull(),
  externalId: text("external_id").notNull(),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("webhook_unique").on(t.provider, t.externalId)]);

// ─── Контент и служебное ───
export const contentBlocks = pgTable("content_blocks", {
  key: text("key").primaryKey(),
  type: text("type").notNull().default("text"), // text | rich | image | link
  value: jsonb("value").$type<I18n>().notNull(),
});

export const pages = pgTable("pages", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: jsonb("title").$type<I18n>().notNull(),
  body: jsonb("body").$type<I18n>().notNull(),
  published: boolean("published").notNull().default(false),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

export const imports = pgTable("imports", {
  id: serial("id").primaryKey(),
  userId: text("user_id").references(() => user.id),
  fileName: text("file_name").notNull(),
  status: text("status").notNull(),
  stats: jsonb("stats"),
  errors: jsonb("errors"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: text("user_id").references(() => user.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  diff: jsonb("diff"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
