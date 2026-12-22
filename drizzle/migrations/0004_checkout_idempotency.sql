ALTER TABLE "orders" ADD COLUMN "checkout_attempt_key" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "checkout_payload_hash" text;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_checkout_attempt_key_unique" UNIQUE("checkout_attempt_key");