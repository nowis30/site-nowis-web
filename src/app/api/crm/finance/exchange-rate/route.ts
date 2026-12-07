import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireApiPermission } from '@/features/crm/auth/api-guard';
import { isForeignCurrency } from '@/features/crm/finance/exchange-rate';
import { getBankOfCanadaRate } from '@/lib/server/exchange-rates';

// GET /api/crm/finance/exchange-rate?currency=USD&date=2025-10-10
export async function GET(request: NextRequest) {
  const guard = await requireApiPermission(request, 'finance', 'read');
  if (guard.error) return guard.error;

  const currency = (request.nextUrl.searchParams.get('currency') || 'USD').toUpperCase();
  const date = request.nextUrl.searchParams.get('date') || '';

  if (!isForeignCurrency(currency)) {
    return NextResponse.json({ error: 'Devise non prise en charge' }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return NextResponse.json({ error: 'Date invalide (format AAAA-MM-JJ)' }, { status: 400 });
  }
  if (date > new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: 'La date ne peut pas être dans le futur' }, { status: 400 });
  }

  try {
    const rate = await getBankOfCanadaRate(prisma, currency, date);
    if (!rate) {
      return NextResponse.json({ error: 'Aucun taux publié par la Banque du Canada pour cette date' }, { status: 404 });
    }
    return NextResponse.json({ rate });
  } catch (error) {
    console.error('[CRM_FINANCE_EXCHANGE_RATE]', error);
    return NextResponse.json({ error: 'Banque du Canada injoignable, réessaie plus tard' }, { status: 502 });
  }
}
