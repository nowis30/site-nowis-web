-- Factures en devise étrangère : on conserve le montant d'origine, la date du
-- paiement et le taux de la Banque du Canada utilisé pour la conversion en CAD.
ALTER TABLE "public"."finance_entries"
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'CAD',
  ADD COLUMN "paidAt" DATE,
  ADD COLUMN "originalAmountBeforeTax" DECIMAL(12,2),
  ADD COLUMN "originalTaxAmount" DECIMAL(12,2),
  ADD COLUMN "originalTotalAmount" DECIMAL(12,2),
  ADD COLUMN "exchangeRate" DECIMAL(12,6),
  ADD COLUMN "exchangeRateDate" DATE,
  ADD COLUMN "exchangeRateSource" TEXT;

-- Taux quotidiens déjà récupérés auprès de la Banque du Canada.
CREATE TABLE "public"."exchange_rates" (
    "id" UUID NOT NULL,
    "currency" TEXT NOT NULL,
    "rateDate" DATE NOT NULL,
    "rate" DECIMAL(12,6) NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'Banque du Canada',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_rates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "exchange_rates_currency_rateDate_key" ON "public"."exchange_rates"("currency", "rateDate");
