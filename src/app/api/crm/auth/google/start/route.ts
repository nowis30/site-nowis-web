import { NextRequest } from 'next/server';
import { startGoogleLogin } from '@/features/crm/auth/google-login';

export function GET(request: NextRequest) {
  return startGoogleLogin(request);
}
