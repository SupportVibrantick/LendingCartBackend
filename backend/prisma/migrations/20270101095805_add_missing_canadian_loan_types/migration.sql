-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CRE_MULTIFAMILY_5_PLUS';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_OPERATING_LOAN';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_REFINANCING';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_PARTNER_BUYOUT';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_BUS_SUCCESSION';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_CON_INVENTORY_PROJECT';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_BUSINESS_ASSET_BACKED';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ABL_RECEIVABLES_BACKED';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_EQ_TRANSPORTATION_FLEET';
