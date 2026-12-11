import { createHash, randomBytes } from 'node:crypto';
import { Prisma, type User } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const COMMUNITY_COOKIE = 'nowis_community_session';
export const COMMUNITY_SESSION_SECONDS = 14 * 86400;
export const communityToken = () => randomBytes(32).toString('hex');
export const communityTokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
export const validCommunityToken = (token: unknown): token is string => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
export function communityIdentityHash(user: Pick<User, 'id' | 'email' | 'passwordHash' | 'authVersion' | 'role'>) {
  return communityTokenHash(JSON.stringify([user.id, user.email, user.passwordHash, user.authVersion, user.role]));
}

export async function getCommunityUser(token: string | undefined) {
  if (!validCommunityToken(token)) return null;
  const session = await prisma.aiCommunitySession.findUnique({
    where: { tokenHash: communityTokenHash(token) },
    include: { user: { include: { contact: { select: { deletedAt: true } } } } },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  const user = session.user;
  if (!user.isActive || !user.emailVerifiedAt || !['PORTAL_USER', 'ADMIN'].includes(user.role)
    || user.contact?.deletedAt || session.identityHash !== communityIdentityHash(user)) return null;
  return { id: user.id, fullName: user.fullName };
}

// Claim and session creation share one transaction. A failure rolls back the
// claim; concurrent attempts cannot reuse a link. No CRM contact or cookie is created.
export async function redeemCommunityLink(token: string) {
  if (!validCommunityToken(token)) return null;
  return prisma.$transaction(async (tx) => {
    const tokenHash = communityTokenHash(token);
    const login = await tx.aiCommunityLoginToken.findUnique({ where: { tokenHash } });
    if (!login || login.expiresAt <= new Date()) return null;
    const claimed = await tx.aiCommunityLoginToken.deleteMany({ where: { tokenHash, expiresAt: { gt: new Date() } } });
    if (claimed.count !== 1) return null;
    let user = await tx.user.findUnique({ where: { email: login.email }, include: { contact: { select: { deletedAt: true } } } });
    if (user && (!user.isActive || !['PORTAL_USER', 'ADMIN'].includes(user.role) || user.contact?.deletedAt)) return null;
    // Revocation also covers outstanding email links. A link requested before
    // an account existed must not attach itself to a subsequently created account.
    if (user ? login.identityHash !== communityIdentityHash(user) : login.identityHash !== null) return null;
    if (!user) {
      user = await tx.user.create({ data: {
        email: login.email, fullName: login.displayName,
        // Unusable as a password hash: this account signs in by verified links only.
        passwordHash: `community-only:${communityToken()}`, role: 'PORTAL_USER', emailVerifiedAt: new Date(),
      }, include: { contact: { select: { deletedAt: true } } } });
    } else if (!user.emailVerifiedAt) {
      user = await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() }, include: { contact: { select: { deletedAt: true } } } });
    }
    return createCommunitySession(tx, user);
  });
}

async function createCommunitySession(tx: Prisma.TransactionClient, user: User) {
  const sessionToken = communityToken();
  await tx.aiCommunitySession.create({ data: {
    userId: user.id, tokenHash: communityTokenHash(sessionToken), identityHash: communityIdentityHash(user),
    expiresAt: new Date(Date.now() + COMMUNITY_SESSION_SECONDS * 1000),
  } });
  return sessionToken;
}

export async function signInCommunityWithGmail(email: string, displayName: string) {
  // Google is authoritative for verified Gmail addresses. Keep the supplied
  // address intact, including dots or plus aliases.
  const signIn = () => prisma.$transaction(async (tx) => {
    const matches = await tx.user.findMany({
      where: { email: { equals: email, mode: 'insensitive' } },
      include: { contact: { select: { deletedAt: true } } },
      take: 2,
    });
    if (matches.length > 1) return null;
    const [user] = matches;
    if (user) {
      if (user.role !== 'PORTAL_USER' || !user.isActive || !user.emailVerifiedAt || user.contact?.deletedAt) return null;
      return createCommunitySession(tx, user);
    }
    const created = await tx.user.create({ data: {
      email, fullName: displayName, role: 'PORTAL_USER', emailVerifiedAt: new Date(),
      passwordHash: `community-only:${communityToken()}`,
    } });
    return createCommunitySession(tx, created);
  });
  try {
    return await signIn();
  } catch (error) {
    // A concurrent registration may have created the same address first.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    return signIn();
  }
}

export function communitySessionCookie(token: string, clear = false) {
  return `${COMMUNITY_COOKIE}=${clear ? '' : token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clear ? 0 : COMMUNITY_SESSION_SECONDS};${process.env.NODE_ENV === 'production' ? ' Secure;' : ''}`;
}
