-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('UNPAID', 'PAID', 'PROCESSING', 'SUCCESS', 'FAILED', 'EXPIRED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "ApiProvider" AS ENUM ('DIGIFLAZZ', 'TRIPAY', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "ApiMode" AS ENUM ('SANDBOX', 'PRODUCTION');

-- CreateEnum
CREATE TYPE "MarginType" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "RoundingMode" AS ENUM ('NONE', 'UP_100', 'UP_500', 'UP_1000');

-- CreateEnum
CREATE TYPE "FeePaidBy" AS ENUM ('CUSTOMER', 'MERCHANT');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('WHATSAPP', 'EMAIL', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "JobType" AS ENUM ('SYNC_PRODUCTS', 'PROCESS_TOPUP', 'CHECK_TOPUP_STATUS', 'CHECK_PAYMENT_STATUS', 'EXPIRE_INVOICES', 'RECONCILE_PAYMENTS', 'SEND_NOTIFICATION');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,
    "blocked_at" TIMESTAMP(3),
    "block_reason" TEXT,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" TEXT NOT NULL,
    "permission_id" TEXT NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "admins" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_setup_owner" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMP(3),
    "last_login_ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publisher" TEXT,
    "brand_match" TEXT,
    "group_type" TEXT NOT NULL DEFAULT 'GAME',
    "image_url" TEXT,
    "banner_url" TEXT,
    "description" TEXT,
    "guide_text" TEXT,
    "requires_zone_id" BOOLEAN NOT NULL DEFAULT false,
    "user_id_label" TEXT NOT NULL DEFAULT 'User ID',
    "zone_id_label" TEXT DEFAULT 'Zone ID',
    "user_id_placeholder" TEXT,
    "zone_id_placeholder" TEXT,
    "margin_type" "MarginType",
    "margin_value" DECIMAL(14,2),
    "rounding_mode" "RoundingMode" NOT NULL DEFAULT 'UP_100',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "sku_code" TEXT NOT NULL,
    "supplier_sku_code" TEXT,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "product_type" TEXT NOT NULL DEFAULT 'Umum',
    "description" TEXT,
    "cost_price" DECIMAL(14,2) NOT NULL,
    "sell_price" DECIMAL(14,2) NOT NULL,
    "promo_price" DECIMAL(14,2),
    "promo_ends_at" TIMESTAMP(3),
    "custom_margin_type" "MarginType",
    "custom_margin_val" DECIMAL(14,2),
    "use_custom_price" BOOLEAN NOT NULL DEFAULT false,
    "supplier_available" BOOLEAN NOT NULL DEFAULT true,
    "buyer_product_status" BOOLEAN NOT NULL DEFAULT true,
    "seller_product_status" BOOLEAN NOT NULL DEFAULT true,
    "is_manual" BOOLEAN NOT NULL DEFAULT false,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "unlimited_stock" BOOLEAN NOT NULL DEFAULT true,
    "stock" INTEGER,
    "cut_off_start" TEXT,
    "cut_off_end" TEXT,
    "supplier_payload" JSONB,
    "last_synced_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_sync_logs" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'DIGIFLAZZ',
    "mode" "ApiMode" NOT NULL DEFAULT 'SANDBOX',
    "status" TEXT NOT NULL,
    "triggered_by" TEXT,
    "total_fetched" INTEGER NOT NULL DEFAULT 0,
    "created_count" INTEGER NOT NULL DEFAULT 0,
    "updated_count" INTEGER NOT NULL DEFAULT 0,
    "disabled_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "response_meta" JSONB,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "product_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "user_id" TEXT,
    "product_id" TEXT NOT NULL,
    "promo_id" TEXT,
    "category_name" TEXT NOT NULL,
    "product_name" TEXT NOT NULL,
    "sku_code" TEXT NOT NULL,
    "mode" "ApiMode" NOT NULL DEFAULT 'SANDBOX',
    "target_user_id" TEXT NOT NULL,
    "target_zone_id" TEXT,
    "customer_no" TEXT NOT NULL,
    "contact_whatsapp" TEXT,
    "contact_email" TEXT,
    "cost_price" DECIMAL(14,2) NOT NULL,
    "sell_price" DECIMAL(14,2) NOT NULL,
    "discount_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "payment_fee" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(14,2) NOT NULL,
    "profit_amount" DECIMAL(14,2) NOT NULL,
    "payment_method_code" TEXT NOT NULL,
    "payment_method_name" TEXT NOT NULL,
    "status" "TransactionStatus" NOT NULL DEFAULT 'UNPAID',
    "payment_verified_at" TIMESTAMP(3),
    "topup_attempt_count" INTEGER NOT NULL DEFAULT 0,
    "supplier_ref_id" TEXT NOT NULL,
    "supplier_trx_id" TEXT,
    "supplier_sn" TEXT,
    "supplier_status" TEXT,
    "supplier_message" TEXT,
    "supplier_last_req" JSONB,
    "supplier_last_res" JSONB,
    "paid_at" TIMESTAMP(3),
    "processing_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "expired_at" TIMESTAMP(3),
    "refunded_at" TIMESTAMP(3),
    "client_ip" TEXT,
    "user_agent" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction_logs" (
    "id" TEXT NOT NULL,
    "transaction_id" TEXT NOT NULL,
    "actor_type" TEXT NOT NULL,
    "actor_id" TEXT,
    "event" TEXT NOT NULL,
    "from_status" "TransactionStatus",
    "to_status" "TransactionStatus",
    "message" TEXT NOT NULL,
    "payload" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transaction_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_channels" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "icon_url" TEXT,
    "fee_flat" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "fee_percent" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "fee_paid_by" "FeePaidBy" NOT NULL DEFAULT 'CUSTOMER',
    "min_amount" DECIMAL(14,2) NOT NULL DEFAULT 1000,
    "max_amount" DECIMAL(14,2) NOT NULL DEFAULT 10000000,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "raw_meta" JSONB,
    "last_synced_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_invoices" (
    "id" TEXT NOT NULL,
    "transaction_id" TEXT NOT NULL,
    "channel_id" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'TRIPAY',
    "mode" "ApiMode" NOT NULL DEFAULT 'SANDBOX',
    "reference" TEXT,
    "merchant_ref" TEXT NOT NULL,
    "payment_method" TEXT NOT NULL,
    "payment_name" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "fee_merchant" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "fee_customer" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_fee" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "amount_received" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "pay_code" TEXT,
    "pay_url" TEXT,
    "checkout_url" TEXT,
    "qr_string" TEXT,
    "qr_url" TEXT,
    "instructions" JSONB,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "expired_at" TIMESTAMP(3) NOT NULL,
    "paid_at" TIMESTAMP(3),
    "request_payload" JSONB,
    "response_payload" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_callbacks" (
    "id" TEXT NOT NULL,
    "transaction_id" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'TRIPAY',
    "event" TEXT NOT NULL,
    "reference" TEXT,
    "merchant_ref" TEXT,
    "signature" TEXT,
    "signature_valid" BOOLEAN NOT NULL DEFAULT false,
    "idempotency_key" TEXT NOT NULL,
    "status" TEXT,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "process_error" TEXT,
    "raw_headers" JSONB,
    "raw_body" TEXT NOT NULL,
    "payload" JSONB,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_callbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_callbacks" (
    "id" TEXT NOT NULL,
    "transaction_id" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'DIGIFLAZZ',
    "event" TEXT,
    "ref_id" TEXT,
    "signature" TEXT,
    "signature_valid" BOOLEAN NOT NULL DEFAULT false,
    "idempotency_key" TEXT NOT NULL,
    "supplier_status" TEXT,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "process_error" TEXT,
    "raw_headers" JSONB,
    "raw_body" TEXT NOT NULL,
    "payload" JSONB,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_callbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_settings" (
    "id" TEXT NOT NULL,
    "provider" "ApiProvider" NOT NULL,
    "mode" "ApiMode" NOT NULL DEFAULT 'SANDBOX',
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "encrypted_config" TEXT,
    "config_meta" JSONB,
    "last_test_at" TIMESTAMP(3),
    "last_test_status" TEXT,
    "last_test_message" TEXT,
    "last_balance" DECIMAL(14,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "api_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_logs" (
    "id" TEXT NOT NULL,
    "provider" "ApiProvider" NOT NULL,
    "mode" "ApiMode" NOT NULL DEFAULT 'SANDBOX',
    "endpoint" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'POST',
    "status_code" INTEGER,
    "duration_ms" INTEGER,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "ref_code" TEXT,
    "request_body" JSONB,
    "response_body" JSONB,
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "discount_type" "DiscountType" NOT NULL,
    "discount_value" DECIMAL(14,2) NOT NULL,
    "max_discount" DECIMAL(14,2),
    "min_purchase" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "usage_limit" INTEGER,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "transaction_id" TEXT,
    "channel" "NotificationChannel" NOT NULL,
    "recipient" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "provider_res" JSONB,
    "error_message" TEXT,
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "admin_id" TEXT,
    "admin_email" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "summary" TEXT NOT NULL,
    "before_data" JSONB,
    "after_data" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "website_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "site_name" TEXT NOT NULL DEFAULT 'NexaTopup',
    "tagline" TEXT NOT NULL DEFAULT 'Top-Up Game Otomatis, Cepat & Aman 24/7',
    "description" TEXT NOT NULL DEFAULT 'Platform top-up game otomatis dengan integrasi pembayaran resmi Tripay dan supplier Digiflazz.',
    "logo_url" TEXT,
    "favicon_url" TEXT,
    "primary_color" TEXT NOT NULL DEFAULT '#2563EB',
    "accent_color" TEXT NOT NULL DEFAULT '#38BDF8',
    "contact_whatsapp" TEXT,
    "contact_email" TEXT,
    "contact_telegram" TEXT,
    "help_content" TEXT,
    "banners_json" JSONB,
    "maintenance_mode" BOOLEAN NOT NULL DEFAULT false,
    "maintenance_message" TEXT,
    "global_margin_type" "MarginType" NOT NULL DEFAULT 'PERCENT',
    "global_margin_value" DECIMAL(14,2) NOT NULL DEFAULT 5,
    "global_rounding_mode" "RoundingMode" NOT NULL DEFAULT 'UP_100',
    "invoice_expiry_minutes" INTEGER NOT NULL DEFAULT 60,
    "max_topup_retries" INTEGER NOT NULL DEFAULT 3,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "website_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "background_jobs" (
    "id" TEXT NOT NULL,
    "type" "JobType" NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
    "idempotency_key" TEXT,
    "payload" JSONB NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 3,
    "run_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_at" TIMESTAMP(3),
    "locked_by" TEXT,
    "completed_at" TIMESTAMP(3),
    "last_error" TEXT,
    "result" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "background_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_phone_idx" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_is_blocked_idx" ON "users"("is_blocked");

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "permissions_group_idx" ON "permissions"("group");

-- CreateIndex
CREATE UNIQUE INDEX "admins_email_key" ON "admins"("email");

-- CreateIndex
CREATE INDEX "admins_email_idx" ON "admins"("email");

-- CreateIndex
CREATE INDEX "admins_role_id_idx" ON "admins"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "categories_is_active_sort_order_idx" ON "categories"("is_active", "sort_order");

-- CreateIndex
CREATE INDEX "categories_is_featured_idx" ON "categories"("is_featured");

-- CreateIndex
CREATE INDEX "categories_group_type_idx" ON "categories"("group_type");

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_code_key" ON "products"("sku_code");

-- CreateIndex
CREATE INDEX "products_category_id_is_active_sort_order_idx" ON "products"("category_id", "is_active", "sort_order");

-- CreateIndex
CREATE INDEX "products_supplier_sku_code_idx" ON "products"("supplier_sku_code");

-- CreateIndex
CREATE INDEX "products_is_featured_idx" ON "products"("is_featured");

-- CreateIndex
CREATE INDEX "product_sync_logs_started_at_idx" ON "product_sync_logs"("started_at");

-- CreateIndex
CREATE INDEX "product_sync_logs_status_idx" ON "product_sync_logs"("status");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_invoice_number_key" ON "transactions"("invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_idempotency_key_key" ON "transactions"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_supplier_ref_id_key" ON "transactions"("supplier_ref_id");

-- CreateIndex
CREATE INDEX "transactions_invoice_number_idx" ON "transactions"("invoice_number");

-- CreateIndex
CREATE INDEX "transactions_status_created_at_idx" ON "transactions"("status", "created_at");

-- CreateIndex
CREATE INDEX "transactions_user_id_created_at_idx" ON "transactions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "transactions_product_id_idx" ON "transactions"("product_id");

-- CreateIndex
CREATE INDEX "transactions_contact_whatsapp_idx" ON "transactions"("contact_whatsapp");

-- CreateIndex
CREATE INDEX "transactions_contact_email_idx" ON "transactions"("contact_email");

-- CreateIndex
CREATE INDEX "transactions_created_at_idx" ON "transactions"("created_at");

-- CreateIndex
CREATE INDEX "transaction_logs_transaction_id_created_at_idx" ON "transaction_logs"("transaction_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payment_channels_code_key" ON "payment_channels"("code");

-- CreateIndex
CREATE INDEX "payment_channels_is_active_sort_order_idx" ON "payment_channels"("is_active", "sort_order");

-- CreateIndex
CREATE INDEX "payment_channels_group_idx" ON "payment_channels"("group");

-- CreateIndex
CREATE UNIQUE INDEX "payment_invoices_transaction_id_key" ON "payment_invoices"("transaction_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_invoices_reference_key" ON "payment_invoices"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "payment_invoices_merchant_ref_key" ON "payment_invoices"("merchant_ref");

-- CreateIndex
CREATE INDEX "payment_invoices_status_expired_at_idx" ON "payment_invoices"("status", "expired_at");

-- CreateIndex
CREATE INDEX "payment_invoices_merchant_ref_idx" ON "payment_invoices"("merchant_ref");

-- CreateIndex
CREATE UNIQUE INDEX "payment_callbacks_idempotency_key_key" ON "payment_callbacks"("idempotency_key");

-- CreateIndex
CREATE INDEX "payment_callbacks_reference_idx" ON "payment_callbacks"("reference");

-- CreateIndex
CREATE INDEX "payment_callbacks_merchant_ref_idx" ON "payment_callbacks"("merchant_ref");

-- CreateIndex
CREATE INDEX "payment_callbacks_created_at_idx" ON "payment_callbacks"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_callbacks_idempotency_key_key" ON "supplier_callbacks"("idempotency_key");

-- CreateIndex
CREATE INDEX "supplier_callbacks_ref_id_idx" ON "supplier_callbacks"("ref_id");

-- CreateIndex
CREATE INDEX "supplier_callbacks_created_at_idx" ON "supplier_callbacks"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "api_settings_provider_key" ON "api_settings"("provider");

-- CreateIndex
CREATE INDEX "api_logs_provider_created_at_idx" ON "api_logs"("provider", "created_at");

-- CreateIndex
CREATE INDEX "api_logs_ref_code_idx" ON "api_logs"("ref_code");

-- CreateIndex
CREATE UNIQUE INDEX "promotions_code_key" ON "promotions"("code");

-- CreateIndex
CREATE INDEX "promotions_code_is_active_idx" ON "promotions"("code", "is_active");

-- CreateIndex
CREATE INDEX "notifications_status_created_at_idx" ON "notifications"("status", "created_at");

-- CreateIndex
CREATE INDEX "notifications_transaction_id_idx" ON "notifications"("transaction_id");

-- CreateIndex
CREATE INDEX "audit_logs_admin_id_created_at_idx" ON "audit_logs"("admin_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "background_jobs_idempotency_key_key" ON "background_jobs"("idempotency_key");

-- CreateIndex
CREATE INDEX "background_jobs_status_run_at_idx" ON "background_jobs"("status", "run_at");

-- CreateIndex
CREATE INDEX "background_jobs_type_status_idx" ON "background_jobs"("type", "status");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admins" ADD CONSTRAINT "admins_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_promo_id_fkey" FOREIGN KEY ("promo_id") REFERENCES "promotions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_logs" ADD CONSTRAINT "transaction_logs_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_invoices" ADD CONSTRAINT "payment_invoices_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_invoices" ADD CONSTRAINT "payment_invoices_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "payment_channels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_callbacks" ADD CONSTRAINT "payment_callbacks_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_callbacks" ADD CONSTRAINT "supplier_callbacks_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
