import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { prisma } from '@/lib/prisma';

const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const random=()=>randomBytes(32).toString('base64url');
const pair='cinema-pair:';
const device='cinema-device:';
async function ownerHash(id:string) {
  const user=await prisma.user.findUnique({where:{id},select:{isActive:true,role:true,authVersion:true,
    email:true,passwordHash:true,contact:{select:{deletedAt:true,authVersion:true}}}});
  if (!user?.isActive || user.role!=='ADMIN' || user.contact?.deletedAt) return null;
  return hash(JSON.stringify(['cinema',id,user.authVersion,user.email,user.passwordHash,user.contact?.authVersion]));
}
const active={revokedAt:null,usedAt:null};

export async function pairingCode(id:string) {
  const identityHash=await ownerHash(id);
  if (!identityHash) return null;
  const code='nw-pair-'+random();
  const expiresAt=new Date(Date.now()+10*60*1000);
  await prisma.authGrant.create({data:{id:randomUUID(),scope:pair+id,tokenHash:hash(code),
    identityHash,expiresAt}});
  return {code,expiresAt};
}

async function lookup(request:Request,kind:string) {
  // A device grant has no CRM privileges. It is never used as a browser session.
  if (request.headers.has('cookie') || request.headers.has('origin')) return null;
  const credential=request.headers.get('authorization')?.match(/^Bearer (nw-(pair|sync)-[A-Za-z0-9_-]{43})$/);
  if (!credential || credential[2] !== (kind===pair?'pair':'sync')) return null;
  const grant=await prisma.authGrant.findUnique({where:{tokenHash:hash(credential[1])}});
  if (!grant || !grant.scope.startsWith(kind) || grant.usedAt || grant.revokedAt || grant.expiresAt<=new Date()) return null;
  const id=grant.scope.slice(kind.length);
  if (await ownerHash(id)!==grant.identityHash) return null;
  return {id,grant};
}
export async function exchangeCode(request:Request) {
  const entry=await lookup(request,pair);
  if (!entry) return null;
  const token='nw-sync-'+random();
  const expiresAt=new Date(Date.now()+365*86400000);
  const result=await prisma.authGrant.updateMany({
    where:{id:entry.grant.id,tokenHash:entry.grant.tokenHash,scope:entry.grant.scope,...active,expiresAt:{gt:new Date()}},
    data:{scope:device+entry.id,tokenHash:hash(token),expiresAt},
  });
  return result.count===1?{token,expiresAt}:null;
}
export async function cinemaDevice(request:Request) {
  return (await lookup(request,device))?.id ?? null;
}
export async function revokeDevices(id:string) {
  return prisma.authGrant.updateMany({where:{scope:{in:[pair+id,device+id]},...active},data:{revokedAt:new Date()}});
}
