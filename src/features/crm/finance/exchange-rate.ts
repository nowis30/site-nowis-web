// Taux de change officiels de la Banque du Canada (API Valet, publique et gratuite).
// https://www.bankofcanada.ca/valet/docs
// La Banque publie un taux moyen par jour ouvrable. Pour une fin de semaine ou un
// jour férié, on prend le dernier taux publié avant la date (pratique acceptée par l'ARC).

export const SUPPORTED_FOREIGN_CURRENCIES = ['USD', 'EUR', 'GBP'] as const;
export type ForeignCurrency = (typeof SUPPORTED_FOREIGN_CURRENCIES)[number];

export function isForeignCurrency(value: string): value is ForeignCurrency {
  return (SUPPORTED_FOREIGN_CURRENCIES as readonly string[]).includes(value);
}

export type BankOfCanadaRate = {
  currency: ForeignCurrency;
  requestedDate: string; // date demandée (AAAA-MM-JJ)
  rateDate: string; // date réelle de l'observation utilisée
  rate: number; // dollars canadiens pour 1 unité de devise étrangère
  source: 'Banque du Canada';
};

const LOOKBACK_DAYS = 10;

function shiftIsoDate(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

type ValetResponse = {
  observations?: Array<Record<string, unknown> & { d?: string }>;
};

/** Extrait le dernier taux disponible à la date demandée ou avant. */
export function pickRateFromValet(data: ValetResponse, currency: ForeignCurrency, requestedDate: string): BankOfCanadaRate | null {
  const seriesKey = `FX${currency}CAD`;
  const observations = (data.observations ?? [])
    .filter((obs) => typeof obs.d === 'string' && obs.d <= requestedDate)
    .map((obs) => {
      const value = (obs[seriesKey] as { v?: string } | undefined)?.v;
      return { date: obs.d as string, rate: value ? Number(value) : NaN };
    })
    .filter((obs) => Number.isFinite(obs.rate) && obs.rate > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const last = observations.at(-1);
  if (!last) return null;

  return { currency, requestedDate, rateDate: last.date, rate: last.rate, source: 'Banque du Canada' };
}

export async function fetchBankOfCanadaRate(currency: ForeignCurrency, requestedDate: string): Promise<BankOfCanadaRate | null> {
  const startDate = shiftIsoDate(requestedDate, -LOOKBACK_DAYS);
  const url = `https://www.bankofcanada.ca/valet/observations/FX${currency}CAD/json?start_date=${startDate}&end_date=${requestedDate}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    // Un taux passé ne change jamais : on peut le garder en cache une journée.
    next: { revalidate: 86400 },
  });
  if (!response.ok) {
    throw new Error(`BANK_OF_CANADA_HTTP_${response.status}`);
  }
  return pickRateFromValet((await response.json()) as ValetResponse, currency, requestedDate);
}

export function convertToCad(amount: number, rate: number) {
  return Math.round(amount * rate * 100) / 100;
}
