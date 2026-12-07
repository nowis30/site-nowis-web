/* eslint-disable @typescript-eslint/no-explicit-any -- faux client Prisma minimal pour les tests */
import assert from 'node:assert/strict';
import { convertToCad, fetchBankOfCanadaRate, pickLatestRate, pickRateFromValet } from '../src/features/crm/finance/exchange-rate';
import { convertForeignInvoice, getBankOfCanadaRate } from '../src/lib/server/exchange-rates';

// Logique hors ligne : un samedi prend le vendredi précédent.
const sample = {
  observations: [
    { d: '2025-10-09', FXUSDCAD: { v: '1.4000' } },
    { d: '2025-10-10', FXUSDCAD: { v: '1.4010' } },
  ],
};
assert.equal(pickRateFromValet(sample, 'USD', '2025-10-10')?.rate, 1.401);
assert.equal(pickRateFromValet(sample, 'USD', '2025-10-11')?.rateDate, '2025-10-10');
assert.equal(pickRateFromValet(sample, 'USD', '2025-10-09')?.rateDate, '2025-10-09');
assert.equal(pickRateFromValet({ observations: [] }, 'USD', '2025-10-09'), null);
assert.equal(convertToCad(100, 1.3987), 139.87);
// Un taux trop ancien (au-delà de la fenêtre de recherche) n'est jamais utilisé.
assert.equal(pickLatestRate([{ date: '2025-09-01', rate: 1.3 }], 'USD', '2025-10-10'), null);

// Base de taux en mémoire, même interface que prisma.exchangeRate.
type Row = { currency: string; rateDate: Date; rate: { toString(): string } };
function fakeDb(rows: Row[] = []) {
  return {
    rows,
    exchangeRate: {
      findUnique: async ({ where }: any) => rows.find((r) => r.currency === where.currency_rateDate.currency
        && r.rateDate.getTime() === where.currency_rateDate.rateDate.getTime()) ?? null,
      findFirst: async ({ where, orderBy }: any) => {
        const hits = rows.filter((r) => r.currency === where.currency
          && (!where.rateDate.lte || r.rateDate <= where.rateDate.lte)
          && (!where.rateDate.gte || r.rateDate >= where.rateDate.gte)
          && (!where.rateDate.gt || r.rateDate > where.rateDate.gt))
          .sort((a, b) => a.rateDate.getTime() - b.rateDate.getTime());
        return (orderBy ? hits.at(-1) : hits[0]) ?? null;
      },
      createMany: async ({ data }: any) => {
        for (const d of data) {
          if (!rows.some((r) => r.currency === d.currency && r.rateDate.getTime() === d.rateDate.getTime())) rows.push(d);
        }
        return { count: data.length };
      },
    },
  } as any;
}
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const realFetch = globalThis.fetch;
let calls = 0;
function mockFetch(body: unknown, ok = true) {
  globalThis.fetch = (async () => { calls++; if (!ok) throw new TypeError('fetch failed'); return { ok: true, status: 200, json: async () => body }; }) as any;
}

(async () => {
  // 1. Paiement un samedi : on interroge la Banque, on enregistre les taux, on prend le vendredi.
  const db = fakeDb();
  mockFetch(sample);
  calls = 0;
  const sat = await getBankOfCanadaRate(db, 'USD', '2025-10-11');
  assert.equal(sat?.rateDate, '2025-10-10');
  assert.equal(sat?.rate, 1.401);
  assert.equal(db.rows.length, 2);
  assert.equal(calls, 1);

  // 2. Taux du jour déjà enregistré : aucun appel réseau.
  calls = 0;
  const fri = await getBankOfCanadaRate(db, 'USD', '2025-10-10');
  assert.equal(fri?.rate, 1.401);
  assert.equal(calls, 0);

  // 3. Banque injoignable : un samedi est sûr seulement si le lundi suivant est connu.
  mockFetch(null, false);
  await assert.rejects(getBankOfCanadaRate(db, 'USD', '2025-10-11'));
  db.rows.push({ currency: 'USD', rateDate: day('2025-10-14'), rate: '1.4050' });
  assert.equal((await getBankOfCanadaRate(db, 'USD', '2025-10-11'))?.rateDate, '2025-10-10');

  // 4. Conversion d'une facture : montants d'origine et taux conservés.
  const conv = await convertForeignInvoice(db, { currency: 'USD', paidDate: '2025-10-10', amountBeforeTax: 100, taxAmount: 5 });
  assert.equal(conv.cadBeforeTax, 140.1);
  assert.equal(conv.cadTax, 7.01);
  assert.equal(conv.fields.originalTotalAmount.toString(), '105');
  assert.equal(conv.fields.exchangeRate.toString(), '1.401');
  assert.equal(conv.fields.paidAt.toISOString().slice(0, 10), '2025-10-10');
  assert.equal(conv.fields.exchangeRateDate.toISOString().slice(0, 10), '2025-10-10');

  // 5. Aucun taux du tout : erreur explicite.
  mockFetch({ observations: [] });
  await assert.rejects(convertForeignInvoice(fakeDb(), { currency: 'USD', paidDate: '2025-10-10', amountBeforeTax: 1, taxAmount: 0 }), /EXCHANGE_RATE_NOT_FOUND/);

  globalThis.fetch = realFetch;
  console.log('exchange-rate storage tests OK');

  if (process.argv.includes('--live')) {
    for (const d of ['2025-10-10', '2025-10-11', '2025-10-13']) {
      const r = await fetchBankOfCanadaRate('USD', d);
      console.log(d, '->', r?.rateDate, r?.rate, '| 100 USD =', r && convertToCad(100, r.rate), 'CAD');
    }
  }
})();

console.log('exchange-rate tests OK');
