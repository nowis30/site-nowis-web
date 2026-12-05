import type { Prisma } from '@prisma/client';

// A triage hint only: every submission still awaits human approval, including
// texts without a matching term. A word list cannot guarantee kind language.
export function communityModerationReason(text: string): string | null {
  const normalized = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\b(?:connard|connasse|salope|salaud|pute|merde|fuck|shit|bitch|idiot|imbecile|ta\s+gueule|va\s+crever)\b/u.test(normalized)
    ? 'Langage potentiellement injurieux : vérification humaine requise.'
    : null;
}

export function privateMessageVisibility(userId: string): Prisma.AiCommunityMessageWhereInput {
  return { OR: [{ senderId: userId }, { recipientId: userId, moderationStatus: 'APPROVED' }] };
}

export function publicContactEmail(profile: { contactEmail: string | null; contactEmailPublic: boolean }): string | null {
  return profile.contactEmailPublic ? profile.contactEmail : null;
}

export function ratingSummary(average: number | null, count: number, own: number | null) {
  return { averageRating: average === null ? null : Math.round(average * 10) / 10, ratingsCount: count, myRating: own };
}
