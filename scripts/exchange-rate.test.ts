import assert from 'node:assert/strict';
import { convertToCad, fetchBankOfCanadaRate, pickRateFromValet } from '../src/features/crm/finance/exchange-rate';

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

if (process.argv.includes('--live')) {
  (async () => {
    for (const d of ['2025-10-10', '2025-10-11', '2025-10-13']) {
      const r = await fetchBankOfCanadaRate('USD', d);
      console.log(d, '->', r?.rateDate, r?.rate, '| 100 USD =', r && convertToCad(100, r.rate), 'CAD');
    }
  })();
}
console.log('exchange-rate tests OK');
