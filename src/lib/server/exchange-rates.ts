import { Prisma, type PrismaClient } from '@prisma/client';
import {
  convertToCad,
  fetchBankOfCanadaObservations,
  pickLatestRate,
  type BankOfCanadaRate,
  type ForeignCurrency,
} from '@/features/crm/finance/exchange-rate';

type RateDb = Pick<PrismaClient, 'exchangeRate'>;

const toIso = (date: Date) => date.toISOString().slice(0, 10);
const toDbDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const shiftIso = (iso: string, days: number) => {
  const date = toDbDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
};

/**
 * Taux Banque du Canada pour une date de paiement.
 * 1. Si le taux de ce jour précis est déjà enregistré, on l'utilise sans appel réseau.
 * 2. Sinon on interroge la Banque du Canada (jours ouvrables précédents inclus,
 *    pour les fins de semaine et jours fériés) et on enregistre chaque taux reçu.
 * 3. Si la Banque est injoignable, on se rabat sur un taux enregistré seulement
 *    s'il est certain — sinon on refuse plutôt que deviner.
 */
export async function getBankOfCanadaRate(db: RateDb, currency: ForeignCurrency, requestedDate: string): Promise<BankOfCanadaRate | null> {
  const exact = await db.exchangeRate.findUnique({
    where: { currency_rateDate: { currency, rateDate: toDbDate(requestedDate) } },
  });
  if (exact) {
    return { currency, requestedDate, rateDate: requestedDate, rate: Number(exact.rate), source: 'Banque du Canada' };
  }

  let observations;
  try {
    observations = await fetchBankOfCanadaObservations(currency, requestedDate);
  } catch (error) {
    // Banque injoignable : un taux enregistré n'est sûr que si un taux plus récent
    // existe aussi (le trou est alors forcément une fin de semaine ou un férié).
    const [previous, later] = await Promise.all([
      db.exchangeRate.findFirst({
        where: { currency, rateDate: { lte: toDbDate(requestedDate), gte: toDbDate(shiftIso(requestedDate, -10)) } },
        orderBy: { rateDate: 'desc' },
      }),
      db.exchangeRate.findFirst({ where: { currency, rateDate: { gt: toDbDate(requestedDate) } }, select: { id: true } }),
    ]);
    if (previous && later) {
      return { currency, requestedDate, rateDate: toIso(previous.rateDate), rate: Number(previous.rate), source: 'Banque du Canada' };
    }
    throw error;
  }
  if (observations.length > 0) {
    await db.exchangeRate.createMany({
      data: observations.map((obs) => ({
        currency,
        rateDate: toDbDate(obs.date),
        rate: new Prisma.Decimal(obs.rate.toFixed(6)),
      })),
      skipDuplicates: true,
    });
  }
  return pickLatestRate(observations, currency, requestedDate);
}

export type ForeignAmounts = {
  currency: ForeignCurrency;
  paidDate: string;
  amountBeforeTax: number;
  taxAmount: number;
};

/** Convertit une facture en devise étrangère en CAD au taux du jour du paiement. */
export async function convertForeignInvoice(db: RateDb, input: ForeignAmounts) {
  const rate = await getBankOfCanadaRate(db, input.currency, input.paidDate);
  if (!rate) throw new Error('EXCHANGE_RATE_NOT_FOUND');
  const cadBeforeTax = convertToCad(input.amountBeforeTax, rate.rate);
  const cadTax = convertToCad(input.taxAmount, rate.rate);
  return {
    rate,
    cadBeforeTax,
    cadTax,
    fields: {
      currency: input.currency,
      paidAt: toDbDate(input.paidDate),
      originalAmountBeforeTax: new Prisma.Decimal(input.amountBeforeTax.toFixed(2)),
      originalTaxAmount: new Prisma.Decimal(input.taxAmount.toFixed(2)),
      originalTotalAmount: new Prisma.Decimal((input.amountBeforeTax + input.taxAmount).toFixed(2)),
      exchangeRate: new Prisma.Decimal(rate.rate.toFixed(6)),
      exchangeRateDate: toDbDate(rate.rateDate),
      exchangeRateSource: rate.source,
    },
  };
}
