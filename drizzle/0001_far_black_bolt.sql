ALTER TABLE "products" ADD COLUMN "pack_unit" "unit";--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "usage" jsonb DEFAULT '{"ru":"","uz":""}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "specs" jsonb DEFAULT '{"ru":[],"uz":[]}'::jsonb NOT NULL;