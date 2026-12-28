import { NextRequest } from 'next/server';
import { getRadioUser, radioError, radioJson } from '@/lib/radio-api';

// Public identity only, never a CRM or client-data permission.
export async function GET(request: NextRequest) {
  try { return radioJson({ user: await getRadioUser(request) }); }
  catch (error) { return radioError(error); }
}
