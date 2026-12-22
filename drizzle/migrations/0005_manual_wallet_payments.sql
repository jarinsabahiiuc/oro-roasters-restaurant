ALTER TABLE "orders"
  ADD COLUMN "payment_access_token_hash" text;

ALTER TABLE "payments"
  ADD COLUMN "submitted_at" timestamptz;

CREATE UNIQUE INDEX "payments_provider_txn_unique"
  ON "payments" ("provider", lower("provider_txn_id"))
  WHERE "provider_txn_id" IS NOT NULL;
