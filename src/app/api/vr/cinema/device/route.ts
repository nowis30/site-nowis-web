import { NextRequest, NextResponse } from 'next/server';
import { requireApiPermission } from '@/features/crm/auth/api-guard';
import { readAuthJson, authRequestErrorResponse, limitAuth } from '@/lib/auth-request-security';
import { exchangeCode, pairingCode, revokeDevices } from '@/lib/cinema-devices';

export const runtime = 'nodejs';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export async function POST(request: NextRequest) {
  try {
    if (request.headers.has('authorization')) {
      const result=await exchangeCode(request);
      return result?reply(result):reply({error:'Code invalide ou expiré.'},401);
    }
    const guard=await requireApiPermission(request,'documents','create');
    if (guard.error) return guard.error;
    if (guard.session.role!=='ADMIN') return reply({error:'Administrateur requis.'},403);
    const id=guard.session.sub;
    const data=await readAuthJson(request);
    if (!data || typeof data!=='object' || !('action' in data)) return reply({error:'Action invalide.'},400);
    if (data.action==='revoke') {
      await revokeDevices(id);
      return reply({revoked:true});
    }
    if (data.action!=='pair') return reply({error:'Action inconnue.'},400);
    await limitAuth(request,'cinema-pair',id,12);
    const result=await pairingCode(id);
    return result?reply(result):reply({error:'Administrateur requis.'},403);
  } catch(error) {
    return authRequestErrorResponse(error) || reply({error:'Service de jumelage indisponible.'},503);
  }
}
