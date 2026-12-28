-- DropIndex
DROP INDEX IF EXISTS "orders_idempotency_key_key";

-- AlterTable
ALTER TABLE "orders" ADD COLUMN "idempotency_hash" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "orders_user_id_idempotency_key_key" ON "orders"("user_id", "idempotency_key");
