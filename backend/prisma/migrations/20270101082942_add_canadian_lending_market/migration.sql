-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_PURCHASE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_REFINANCE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_OWNER_OCCUPIED';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_INVESTMENT';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_MIXED_USE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_INDUSTRIAL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_RETAIL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_OFFICE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_HOTEL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_LAND_ACQUISITION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_BRIDGE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_ACQUISITION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_EXPANSION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_WORKING_CAPITAL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_LINE_OF_CREDIT';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_STARTUP';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_FRANCHISE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_DEBT_CONSOLIDATION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_CSBFP';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_BDC';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_BDC_ACCELERATOR';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_CONVENTIONAL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_CREDIT_UNION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_COMMERCIAL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_RESIDENTIAL_DEV';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_MULTIFAMILY';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_LAND_DEV';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_LAND_SERVICING';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_CONDO_DEV';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_TO_PERM';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_COMPLETION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CMHC_STANDARD_RENTAL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CMHC_MLI_SELECT';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CMHC_MULTI_UNIT_INSURANCE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CMHC_CONSTRUCTION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_MF_ACQUISITION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_MF_REFINANCE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_MF_AFFORDABLE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_MF_SUPPORTIVE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_MF_RETIREMENT';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_ACCOUNTS_RECEIVABLE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_INVENTORY';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_PURCHASE_ORDER';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_EQUIPMENT_BACKED';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_FACTORING';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_SECURED_OPERATING_LINE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_HEAVY_MACHINERY';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_MANUFACTURING';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_COMMERCIAL_VEHICLES';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_AGRICULTURAL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_MEDICAL';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_RESTAURANT';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_TECHNOLOGY';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_RENEWABLE_ENERGY';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ALT_PRIVATE_CRE_MORTGAGE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ALT_PRIVATE_BUSINESS_LOAN';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ALT_EQUITY_BASED';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ALT_MEZZANINE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ALT_SECOND_MORTGAGE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ALT_DISTRESSED_CRE';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ALT_SHORT_TERM_BUSINESS';

-- DropForeignKey
ALTER TABLE "loan_applications" DROP CONSTRAINT "loan_applications_clientId_fkey";

-- AlterTable
ALTER TABLE "ghl_webhook_events" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "loan_ai_ghl_checkouts" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "loan_applications" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'USD',
ADD COLUMN     "market" TEXT NOT NULL DEFAULT 'US';

-- AlterTable
ALTER TABLE "loan_products" ADD COLUMN     "category_code" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'USD',
ADD COLUMN     "market" TEXT NOT NULL DEFAULT 'US';

-- AlterTable
ALTER TABLE "platform_config" ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "countries" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency_code" TEXT NOT NULL,
    "currency_symbol" TEXT NOT NULL DEFAULT '$',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provinces_states" (
    "id" UUID NOT NULL,
    "country_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PROVINCE',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "provinces_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_categories_master" (
    "id" UUID NOT NULL,
    "country_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "loan_categories_master_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "countries_code_key" ON "countries"("code");

-- CreateIndex
CREATE INDEX "provinces_states_country_id_is_active_idx" ON "provinces_states"("country_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "provinces_states_country_id_code_key" ON "provinces_states"("country_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "loan_categories_master_code_key" ON "loan_categories_master"("code");

-- CreateIndex
CREATE INDEX "loan_categories_master_country_id_is_active_sort_order_idx" ON "loan_categories_master"("country_id", "is_active", "sort_order");

-- CreateIndex
CREATE INDEX "application_lenders_lenderOrgId_status_idx" ON "application_lenders"("lenderOrgId", "status");

-- CreateIndex
CREATE INDEX "clients_primaryBrokerOrgId_is_deleted_idx" ON "clients"("primaryBrokerOrgId", "is_deleted");

-- CreateIndex
CREATE INDEX "loan_applications_brokerOrgId_createdAt_idx" ON "loan_applications"("brokerOrgId", "createdAt");

-- CreateIndex
CREATE INDEX "loan_applications_status_createdAt_idx" ON "loan_applications"("status", "createdAt");

-- CreateIndex
CREATE INDEX "loan_products_market_isActive_idx" ON "loan_products"("market", "isActive");

-- CreateIndex
CREATE INDEX "loan_products_category_code_idx" ON "loan_products"("category_code");

-- CreateIndex
CREATE INDEX "user_accounts_organizationId_is_deleted_idx" ON "user_accounts"("organizationId", "is_deleted");

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provinces_states" ADD CONSTRAINT "provinces_states_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_categories_master" ADD CONSTRAINT "loan_categories_master_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "loan_applications_brokerOrgId_fundedAt_idx" RENAME TO "loan_applications_brokerOrgId_funded_at_idx";
