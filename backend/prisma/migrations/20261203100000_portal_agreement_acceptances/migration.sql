-- Audit trail for Portal User Agreement / Legal Disclaimer accepted at sign-up.
CREATE TABLE "portal_agreement_acceptances" (
    "id" UUID NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "portal" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "acceptedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "portal_agreement_acceptances_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "portal_agreement_acceptances_subjectType_subjectId_idx"
  ON "portal_agreement_acceptances"("subjectType", "subjectId");

CREATE INDEX "portal_agreement_acceptances_email_idx"
  ON "portal_agreement_acceptances"("email");
