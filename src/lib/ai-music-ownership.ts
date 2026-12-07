import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getRadioUser, RadioHttpError } from '@/lib/radio-api';
import { getApiSession } from '@/features/crm/auth/api-guard';
import { getTrustedClientIp } from '@/lib/trusted-client-ip';

export const ownershipCandidate = { artistProfileId: null, withdrawnAt: null, isPublished: true, rightsConfirmed: true, moderationStatus: 'APPROVED' as const };
export const ownershipShareSelect = { id: true, title: true, artistName: true, listenUrl: true, createdAt: true } as const;
export const ownershipClaimSelect = { id: true, status: true, challengeCode: true, evidence: true, proofUrl: true, reviewNote: true,
  createdAt: true, updatedAt: true, submittedAt: true, reviewedAt: true, share: { select: ownershipShareSelect } } as const;
export const ownershipProofSchema = z.object({
  evidence: z.string().trim().min(20, 'Décrivez votre preuve en au moins 20 caractères.').max(2000),
  proofUrl: z.string().trim().max(1200).url().refine(value => { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }, 'Ajoutez un lien HTTPS vers la preuve de contrôle.'),
  challengePublished: z.literal(true, { error: 'Publiez le code de vérification sur votre page d’origine avant de soumettre.' }),
}).strict();

export function ownershipIpHint(headers: Headers, env: NodeJS.ProcessEnv = process.env) {
  // Historical x-forwarded-for values could be forged or shared. Even a match is never ownership evidence.
  if (env.VERCEL !== '1') return null;
  const ip = getTrustedClientIp(headers, env);
  return ip ? createHash('sha256').update(ip).digest('hex') : null;
}

export async function ownershipUser(request: NextRequest) {
  const identity = await getRadioUser(request);
  if (!identity) throw new RadioHttpError(401, 'Connectez-vous avec votre courriel vérifié pour revendiquer une création.');
  const user = await prisma.user.findUnique({ where: { id: identity.id }, select: {
    id: true, role: true, isActive: true, emailVerifiedAt: true, contact: { select: { deletedAt: true } },
  } });
  if (!user?.isActive || !user.emailVerifiedAt || !['PORTAL_USER', 'ADMIN'].includes(user.role) || user.contact?.deletedAt) {
    throw new RadioHttpError(403, 'Un compte actif avec un courriel vérifié est requis.');
  }
  return user;
}

export async function ownershipModerator(request: NextRequest) {
  const community = await getRadioUser(request);
  const legacy = await getApiSession(request);
  const ids = [...new Set([community?.id, legacy?.role === 'ADMIN' ? legacy.sub : undefined].filter((id): id is string => Boolean(id)))];
  if (!ids.length) throw new RadioHttpError(401, 'Connectez-vous comme administrateur NOWIS.');
  const user = await prisma.user.findFirst({ where: { id: { in: ids }, role: 'ADMIN', isActive: true, emailVerifiedAt: { not: null },
    OR: [{ contactId: null }, { contact: { deletedAt: null } }] }, select: { id: true } });
  if (!user) throw new RadioHttpError(403, 'La validation est réservée à un administrateur actif avec un courriel vérifié.');
  return user;
}

async function lockShare(tx: Prisma.TransactionClient, shareId: string) {
  await tx.$queryRaw`SELECT id FROM public.ai_music_shares WHERE id=${shareId}::uuid FOR UPDATE`;
}

export async function prepareOwnershipClaim(userId: string, shareId: string, ipHint: string | null) {
  return prisma.$transaction(async tx => {
    await lockShare(tx, shareId);
    const share = await tx.aiMusicShare.findFirst({ where: { id: shareId, ...ownershipCandidate }, select: { id: true, ipHash: true } });
    if (!share) throw new RadioHttpError(404, 'Cette création n’est plus disponible pour une revendication.');
    const existing = await tx.aiMusicOwnershipClaim.findFirst({ where: { shareId, userId, status: { in: ['DRAFT', 'PENDING'] } }, select: ownershipClaimSelect });
    if (existing) return existing;
    return tx.aiMusicOwnershipClaim.create({ data: { userId, shareId, challengeCode: `NOWIS-${randomBytes(16).toString('hex').toUpperCase()}`,
      ipHintMatched: Boolean(ipHint && share.ipHash === ipHint) }, select: ownershipClaimSelect });
  });
}

export async function submitOwnershipClaim(userId: string, id: string, proof: z.infer<typeof ownershipProofSchema>) {
  return prisma.$transaction(async tx => {
    const identity = await tx.aiMusicOwnershipClaim.findFirst({ where: { id, userId }, select: { shareId: true } });
    if (!identity) throw new RadioHttpError(404, 'Demande introuvable dans votre compte.');
    await lockShare(tx, identity.shareId);
    const claim = await tx.aiMusicOwnershipClaim.findFirst({ where: { id, userId, status: 'DRAFT' }, select: { challengeCode: true, shareId: true } });
    if (!claim) throw new RadioHttpError(409, 'Cette demande a déjà été soumise ou examinée.');
    if (!proof.evidence.includes(claim.challengeCode)) throw new RadioHttpError(400, 'Incluez le code de vérification dans votre explication. Une adresse IP ne suffit pas.');
    if (!await tx.aiMusicShare.findFirst({ where: { id: claim.shareId, ...ownershipCandidate }, select: { id: true } })) {
      throw new RadioHttpError(409, 'Cette création ne peut plus être rattachée par cette demande.');
    }
    return tx.aiMusicOwnershipClaim.update({ where: { id }, data: { status: 'PENDING', evidence: proof.evidence, proofUrl: proof.proofUrl,
      submittedAt: new Date() }, select: ownershipClaimSelect });
  });
}

export const ownershipDecisionSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']), expectedUpdatedAt: z.string().datetime(),
  controlVerified: z.boolean(), reviewNote: z.string().trim().min(20, 'Expliquez la décision et la vérification effectuée.').max(1000),
}).strict().refine(value => value.status !== 'APPROVED' || value.controlVerified, 'Vérifiez réellement le contrôle de la source avant d’approuver.');

export async function decideOwnershipClaim(reviewerId: string, id: string, decision: z.infer<typeof ownershipDecisionSchema>) {
  return prisma.$transaction(async tx => {
    const identity = await tx.aiMusicOwnershipClaim.findUnique({ where: { id }, select: { shareId: true } });
    if (!identity) throw new RadioHttpError(404, 'Demande introuvable.');
    await lockShare(tx, identity.shareId);
    const claim = await tx.aiMusicOwnershipClaim.findFirst({ where: { id, status: 'PENDING', updatedAt: new Date(decision.expectedUpdatedAt) },
      select: { id: true, userId: true, shareId: true, evidence: true, proofUrl: true, challengeCode: true } });
    if (!claim) throw new RadioHttpError(409, 'La demande a changé. Actualisez avant de décider.');
    if (decision.status === 'APPROVED') {
      if (!decision.controlVerified || !claim.evidence?.includes(claim.challengeCode)
        || !ownershipProofSchema.safeParse({ evidence: claim.evidence, proofUrl: claim.proofUrl, challengePublished: true }).success) {
        throw new RadioHttpError(409, 'Une preuve de contrôle complète et vérifiée est requise; l’adresse IP ne suffit jamais.');
      }
      const competing = await tx.aiMusicOwnershipClaim.count({ where: { shareId: claim.shareId, status: 'PENDING', id: { not: id } } });
      if (competing) throw new RadioHttpError(409, 'Plusieurs personnes revendiquent cette création. Examinez et résolvez les autres demandes avant tout rattachement.');
      // Lock the account/profile while checking eligibility. Approving a pending profile here would alter visibility.
      await tx.$queryRaw`SELECT u.id FROM public.users u WHERE u.id=${claim.userId}::uuid FOR SHARE`;
      await tx.$queryRaw`SELECT p.id FROM public.ai_artist_profiles p WHERE p."userId"=${claim.userId}::uuid FOR SHARE`;
      const profile = await tx.aiArtistProfile.findFirst({ where: { userId: claim.userId, moderationStatus: 'APPROVED',
        user: { isActive: true, emailVerifiedAt: { not: null }, role: { in: ['PORTAL_USER', 'ADMIN'] }, OR: [{ contactId: null }, { contact: { deletedAt: null } }] } }, select: { id: true } });
      if (!profile) throw new RadioHttpError(409, 'Le demandeur doit avoir un profil approuvé et un compte actif avec un courriel vérifié.');
      // Raw SQL intentionally changes only ownership, preserving updatedAt, content, publication and all feedback.
      const changed = await tx.$executeRaw`UPDATE public.ai_music_shares SET "artistProfileId"=${profile.id}::uuid
        WHERE id=${claim.shareId}::uuid AND "artistProfileId" IS NULL AND "withdrawnAt" IS NULL
          AND "isPublished"=true AND "rightsConfirmed"=true AND "moderationStatus"='APPROVED'`;
      if (changed !== 1) throw new RadioHttpError(409, 'Cette création est déjà rattachée ou son état a changé. Aucun transfert n’a été effectué.');
    }
    return tx.aiMusicOwnershipClaim.update({ where: { id }, data: { status: decision.status, controlVerified: decision.status === 'APPROVED',
      reviewNote: decision.reviewNote, reviewedById: reviewerId, reviewedAt: new Date() }, select: { id: true, status: true } });
  });
}
