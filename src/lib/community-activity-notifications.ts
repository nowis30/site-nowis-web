import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import { Prisma, type PrismaClient, type AiActivityEmailKind, type AiCommunityEmailNotification } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { approvedShare } from '@/lib/ai-community-api';

type Database = PrismaClient | Prisma.TransactionClient;
type Activity = Pick<AiCommunityEmailNotification, 'kind' | 'sourceId' | 'actorId' | 'artistProfileId'>;
export type CommunityActivityEmailPayload = { from: string; to: string[]; subject: string; html: string; text: string };
export type CommunityActivityEmailResult = { ok: true; id: string } | { ok: false; retryable: boolean; code: string };
export type CommunityActivityEmailSender = (payload: CommunityActivityEmailPayload, idempotencyKey: string) => Promise<CommunityActivityEmailResult>;
export type CommunityActivityDrainResult = { claimed: number; sent: number; cancelled: number; retried: number; review: number; disabled: boolean; errors: number };

const LEASE_MS = 90_000;
// Resend retains an idempotency key for 24h. Leave a conservative one-hour
// margin; an unresolved attempt is reviewed rather than sent again with a new key.
export const COMMUNITY_EMAIL_RETRY_WINDOW_MS = 23 * 60 * 60_000;
const deliveryFrom = () => process.env.COMMUNITY_EMAIL_FROM || 'Communauté NOWIS <noreply@nowis.store>';

export function communityActivityEventKey(activity: Activity): string {
  const vote = activity.kind === 'SONG_RATING' || activity.kind === 'ARTIST_RATING';
  return `${activity.kind}:${activity.sourceId}${vote ? `:${activity.actorId}` : ''}`;
}

/** Recheck ownership and visibility using authoritative records, never request metadata. */
async function eligibleRecipient(db: Database, activity: Activity): Promise<string | null> {
  const profile = await db.aiArtistProfile.findUnique({ where: { id: activity.artistProfileId }, select: {
    id: true, userId: true, emailActivityNotifications: true, moderationStatus: true,
    user: { select: { email: true, isActive: true, emailVerifiedAt: true, role: true, contact: { select: { deletedAt: true } } } },
  } });
  if (!profile || !profile.emailActivityNotifications || profile.moderationStatus !== 'APPROVED'
    || !profile.user.isActive || !profile.user.emailVerifiedAt || !['PORTAL_USER', 'ADMIN'].includes(profile.user.role)
    || profile.user.contact?.deletedAt || profile.userId === activity.actorId) return null;
  let visible = false;
  if (activity.kind === 'MESSAGE') {
    visible = Boolean(await db.aiCommunityMessage.findFirst({ where: {
      id: activity.sourceId, senderId: activity.actorId, recipientId: profile.userId, moderationStatus: 'APPROVED',
    }, select: { id: true } }));
  } else if (activity.kind === 'COMMENT') {
    visible = Boolean(await db.aiMusicComment.findFirst({ where: {
      id: activity.sourceId, userId: activity.actorId, moderationStatus: 'APPROVED',
      share: { ...approvedShare, artistProfileId: profile.id },
    }, select: { id: true } }));
  } else if (activity.kind === 'SONG_RATING') {
    visible = Boolean(await db.aiMusicRating.findFirst({ where: {
      shareId: activity.sourceId, userId: activity.actorId, share: { ...approvedShare, artistProfileId: profile.id },
    }, select: { shareId: true } }));
  } else if (activity.sourceId === profile.id) {
    visible = Boolean(await db.aiArtistRating.findUnique({ where: {
      artistProfileId_userId: { artistProfileId: profile.id, userId: activity.actorId },
    }, select: { artistProfileId: true } }));
  }
  return visible ? profile.user.email : null;
}

/** Call only inside the transaction that creates a first vote or approves content. */
export async function enqueueCommunityActivityNotification(tx: Prisma.TransactionClient, activity: Activity): Promise<void> {
  const eligible = await eligibleRecipient(tx, activity);
  // Keep a marker even for an opt-out. Re-approving old content after re-enabling
  // notifications must not generate a belated or duplicate alert.
  await tx.aiCommunityEmailNotification.createMany({ data: {
    ...activity, eventKey: communityActivityEventKey(activity), status: eligible ? 'PENDING' : 'CANCELLED',
    lastErrorCode: eligible ? null : 'NOT_ELIGIBLE',
  }, skipDuplicates: true });
}

export async function enqueueApprovedCommunityActivity(tx: Prisma.TransactionClient, kind: 'comment' | 'message', id: string): Promise<void> {
  if (kind === 'comment') {
    const comment = await tx.aiMusicComment.findUnique({ where: { id }, select: {
      userId: true, share: { select: { artistProfileId: true } },
    } });
    if (comment?.share.artistProfileId) await enqueueCommunityActivityNotification(tx, {
      kind: 'COMMENT', sourceId: id, actorId: comment.userId, artistProfileId: comment.share.artistProfileId,
    });
  } else {
    const message = await tx.aiCommunityMessage.findUnique({ where: { id }, select: {
      senderId: true, recipient: { select: { aiArtistProfile: { select: { id: true } } } },
    } });
    if (message?.recipient.aiArtistProfile) await enqueueCommunityActivityNotification(tx, {
      kind: 'MESSAGE', sourceId: id, actorId: message.senderId, artistProfileId: message.recipient.aiArtistProfile.id,
    });
  }
}

/** No submitted names, titles, ratings, message excerpts or contactEmail enter an email. */
export function communityActivityEmailPayload(kind: AiActivityEmailKind, email: string, from = deliveryFrom()): CommunityActivityEmailPayload {
  const copy = {
    MESSAGE: ['Un nouveau message vous attend sur NOWIS', 'Un message approuvé vous attend dans votre messagerie.', '/communaute-ia/messages'],
    COMMENT: ['Un nouveau commentaire sur votre musique NOWIS', 'Un commentaire approuvé a été ajouté à une de vos créations.', '/communaute-ia/mes-creations'],
    SONG_RATING: ['Une nouvelle note pour votre musique NOWIS', 'Une de vos créations a reçu une nouvelle note.', '/communaute-ia/mes-creations'],
    ARTIST_RATING: ['Une nouvelle note pour votre profil NOWIS', 'Votre profil artiste a reçu une nouvelle note.', '/communaute-ia/profil'],
  }[kind];
  const link = `https://nowis.store${copy[2]}`;
  const preferences = 'https://nowis.store/communaute-ia/profil';
  return { from, to: [email], subject: copy[0],
    html: `<p>${copy[1]}</p><p><a href="${link}">Consulter dans NOWIS</a></p><p>Connectez-vous pour consulter cette activité. Vous pouvez désactiver ces courriels dans <a href="${preferences}">les préférences de votre profil</a>.</p>`,
    text: `${copy[1]}\n\nConsulter dans NOWIS : ${link}\nConnectez-vous pour consulter cette activité.\nDésactiver ces courriels : ${preferences}`,
  };
}

function frozenPayload(value: Prisma.JsonValue | null): CommunityActivityEmailPayload | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const p = value as Record<string, unknown>;
  if (typeof p.from !== 'string' || typeof p.subject !== 'string' || typeof p.html !== 'string' || typeof p.text !== 'string'
    || !Array.isArray(p.to) || p.to.length !== 1 || typeof p.to[0] !== 'string') return null;
  return p as CommunityActivityEmailPayload;
}

/** Bounded provider call; errors expose categories only, never addresses or response bodies. */
export const sendCommunityActivityEmail: CommunityActivityEmailSender = async (payload, idempotencyKey) => {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8_000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => null) as { id?: unknown; name?: unknown } | null;
    if (response.ok && typeof body?.id === 'string' && body.id) return { ok: true, id: body.id };
    if (response.status === 409 && body?.name === 'invalid_idempotent_request') return { ok: false, retryable: false, code: 'IDEMPOTENCY_PAYLOAD_MISMATCH' };
    const retryable = response.ok || response.status === 408 || response.status === 409 || response.status === 429 || response.status >= 500;
    return { ok: false, retryable, code: retryable ? 'PROVIDER_RETRYABLE' : 'PROVIDER_REJECTED' };
  } catch { return { ok: false, retryable: true, code: 'PROVIDER_RESULT_UNKNOWN' }; }
};

function due(now: Date): Prisma.AiCommunityEmailNotificationWhereInput {
  return { OR: [{ status: 'PENDING', nextAttemptAt: { lte: now } }, { status: 'PROCESSING', lockedUntil: { lte: now } }] };
}

/** Public options are limit only; dependency injection keeps tests entirely offline. */
export async function drainCommunityActivityNotifications(options: {
  limit?: number; db?: PrismaClient; send?: CommunityActivityEmailSender; now?: () => Date;
} = {}): Promise<CommunityActivityDrainResult> {
  const result: CommunityActivityDrainResult = { claimed: 0, sent: 0, cancelled: 0, retried: 0, review: 0, disabled: false, errors: 0 };
  if (!options.send && (!process.env.RESEND_API_KEY || process.env.VERCEL_ENV === 'preview' || process.env.COMMUNITY_ACTIVITY_EMAIL_DELIVERY === 'disabled')) {
    result.disabled = true;
    return result;
  }
  const db = options.db || prisma;
  const now = options.now || (() => new Date());
  const send = options.send || sendCommunityActivityEmail;
  const limit = Math.min(10, Math.max(1, Math.floor(options.limit || 3)));
  const candidates = await db.aiCommunityEmailNotification.findMany({ where: due(now()), orderBy: [{ nextAttemptAt: 'asc' }, { id: 'asc' }], take: limit, select: { id: true } });
  for (const candidate of candidates) {
    const leaseToken = randomUUID();
    const claimed = await db.aiCommunityEmailNotification.updateMany({ where: { id: candidate.id, ...due(now()) },
      data: { status: 'PROCESSING', leaseToken, lockedUntil: new Date(now().getTime() + LEASE_MS) } });
    if (!claimed.count) continue;
    result.claimed++;
    const lease = { id: candidate.id, status: 'PROCESSING' as const, leaseToken };
    const finish = async (data: Prisma.AiCommunityEmailNotificationUpdateManyMutationInput) => db.aiCommunityEmailNotification.updateMany({
      where: lease, data: { ...data, leaseToken: null, lockedUntil: null },
    });
    try {
      let event = await db.aiCommunityEmailNotification.findUniqueOrThrow({ where: { id: candidate.id } });
      if (event.leaseToken !== leaseToken) continue;
      if (event.firstAttemptAt && now().getTime() - event.firstAttemptAt.getTime() >= COMMUNITY_EMAIL_RETRY_WINDOW_MS) {
        if ((await finish({ status: 'REVIEW', lastErrorCode: 'IDEMPOTENCY_WINDOW_EXPIRED' })).count) result.review++;
        continue;
      }
      const email = await eligibleRecipient(db, event);
      if (!email) {
        if ((await finish({ status: 'CANCELLED', lastErrorCode: 'NOT_ELIGIBLE' })).count) result.cancelled++;
        continue;
      }
      if (!event.firstAttemptAt) {
        // Durable BEFORE the provider call. A worker crash cannot reset the 23h
        // clock or change the request associated with the same idempotency key.
        const prepared = await db.aiCommunityEmailNotification.updateMany({ where: { ...lease, firstAttemptAt: null }, data: {
          firstAttemptAt: now(), payload: communityActivityEmailPayload(event.kind, email) as Prisma.InputJsonValue,
        } });
        if (!prepared.count) continue;
        event = await db.aiCommunityEmailNotification.findUniqueOrThrow({ where: { id: event.id } });
      }
      const payload = frozenPayload(event.payload);
      if (!payload) {
        if ((await finish({ status: 'REVIEW', lastErrorCode: 'INVALID_FROZEN_PAYLOAD' })).count) result.review++;
        continue;
      }
      // A request already in flight cannot be recalled. Do not hold locks on
      // creations/preferences during network I/O; withdrawals stay immediate.
      const currentEmail = await eligibleRecipient(db, event);
      if (!currentEmail || payload.to[0] !== currentEmail) {
        if ((await finish({ status: 'CANCELLED', lastErrorCode: 'RECIPIENT_CHANGED_OR_NOT_ELIGIBLE' })).count) result.cancelled++;
        continue;
      }
      const active = await db.aiCommunityEmailNotification.updateMany({
        where: { ...lease, lockedUntil: { gt: now() }, firstAttemptAt: { gt: new Date(now().getTime() - COMMUNITY_EMAIL_RETRY_WINDOW_MS) } },
        data: { attempts: { increment: 1 } },
      });
      if (!active.count) continue;
      const delivery = await send(payload, `nowis-community-activity/${event.id}`);
      if (delivery.ok) {
        if ((await finish({ status: 'SENT', sentAt: now(), providerMessageId: delivery.id, lastErrorCode: null })).count) result.sent++;
      } else if (!delivery.retryable) {
        if ((await finish({ status: 'REVIEW', lastErrorCode: delivery.code })).count) result.review++;
      } else {
        const delay = Math.min(60 * 60_000, 60_000 * 2 ** Math.min(event.attempts, 6));
        if ((await finish({ status: 'PENDING', nextAttemptAt: new Date(now().getTime() + delay), lastErrorCode: delivery.code })).count) result.retried++;
      }
    } catch {
      // Preserve PROCESSING + its lease on uncertain DB/provider outcomes.
      // A later request or the moderator drain recovers it with the same payload/key.
      result.errors++;
      console.error('COMMUNITY_ACTIVITY_EMAIL_ATTEMPT_INCOMPLETE');
    }
  }
  return result;
}

/** Invoked after committed activity and authenticated visits; moderators can also drain. */
export function scheduleCommunityActivityNotifications(): void {
  try {
    after(async () => {
      try { await drainCommunityActivityNotifications({ limit: 3 }); }
      catch { console.error('COMMUNITY_ACTIVITY_EMAIL_DRAIN_UNAVAILABLE'); }
    });
  } catch {
    // Direct offline route tests have no Next request lifetime. The durable
    // event remains queued; never start an untracked promise as a fallback.
  }
}
