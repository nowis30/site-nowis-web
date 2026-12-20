import { createHash, randomBytes } from 'node:crypto';
import type { Prisma, User } from '@prisma/client';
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

// Google has verified that the person owns this address. Same account rules as
// an email link. An unverified password signup with this address may have been
// made by someone else: its password, reset links and provider bindings are
// discarded before the owner enters (the same adoption as the client portal).
export async function signInCommunityWithVerifiedEmail(input: { email: string; displayName: string }) {
  const email = input.email.trim().toLowerCase();
  const displayName = input.displayName.trim().slice(0, 80) || email.split('@')[0];
  return prisma.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email }, include: { contact: { select: { deletedAt: true } } } });
    if (user && (!user.isActive || !['PORTAL_USER', 'ADMIN'].includes(user.role) || user.contact?.deletedAt)) return null;
    if (!user) {
      user = await tx.user.create({ data: {
        email, fullName: displayName,
        passwordHash: `community-only:${communityToken()}`, role: 'PORTAL_USER', emailVerifiedAt: new Date(),
      }, include: { contact: { select: { deletedAt: true } } } });
    } else if (!user.emailVerifiedAt) {
      await tx.user.update({ where: { id: user.id, authVersion: user.authVersion }, data: {
        passwordHash: `community-only:${communityToken()}`, emailVerifiedAt: new Date(), authVersion: { increment: 1 },
      } });
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.clientOAuthAccount.deleteMany({ where: { userId: user.id } });
      await tx.aiCommunitySession.deleteMany({ where: { userId: user.id } });
      user = await tx.user.findUniqueOrThrow({ where: { id: user.id }, include: { contact: { select: { deletedAt: true } } } });
    }
    return createCommunitySession(tx, user);
  });
}

export function communitySessionCookie(token: string, clear = false) {
  return `${COMMUNITY_COOKIE}=${clear ? '' : token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clear ? 0 : COMMUNITY_SESSION_SECONDS};${process.env.NODE_ENV === 'production' ? ' Secure;' : ''}`;
}
