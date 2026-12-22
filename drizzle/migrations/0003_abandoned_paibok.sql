ALTER TABLE "gallery_images" ADD COLUMN "category" text DEFAULT 'Signature Dishes' NOT NULL;--> statement-breakpoint
ALTER TABLE "gallery_images" ADD COLUMN "is_featured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "gallery_images" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "published" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "is_bestseller" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "image_credit" text;