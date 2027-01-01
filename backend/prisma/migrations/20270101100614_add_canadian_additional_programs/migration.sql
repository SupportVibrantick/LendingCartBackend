-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ADD_CALA';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ADD_PROVINCIAL_BUSINESS';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ADD_INDIGENOUS_BUSINESS';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ADD_RENEWABLE_ENERGY';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ADD_SPECIALIZED_GOV';
ALTER TYPE "LoanProductCode" ADD VALUE 'CA_ADD_CPACE';
