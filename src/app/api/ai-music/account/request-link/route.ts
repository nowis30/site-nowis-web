import { NextRequest } from 'next/server';
import { Resend } from 'resend';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { readAuthJson, limitAuth, authRequestErrorResponse } from '@/lib/auth-request-security';
import { radioError, radioJson } from '@/lib/radio-api';
import { communityToken, communityTokenHash, communityIdentityHash } from '@/lib/community-auth';
import { escapeHtml } from '@/lib/contact-request-security';

const schema = z.object({
  email: z.string().trim().email().max(254).transform(value => value.toLowerCase()),
  displayName: z.string().trim().min(2).max(80),
  acceptedRules: z.literal(true),
  website: z.string().max(200).optional(),
}).strict();

export async function POST(request: NextRequest) {
  try {
    const payload = schema.parse(await readAuthJson(request));
    await limitAuth(request, 'community-link', payload.email, 3);
    const acknowledgement = () => radioJson({ message: 'Si cette adresse peut rejoindre la communauté, un lien de connexion vous sera envoyé. Il expire dans 20 minutes.' });
    if (payload.website) return acknowledgement();
    if (!process.env.RESEND_API_KEY) return radioJson({ message: 'La connexion par courriel est momentanément indisponible.' }, 503);
    const account = await prisma.user.findUnique({ where: { email: payload.email }, include: { contact: { select: { deletedAt: true } } } });
    if (account && (!account.isActive || !['PORTAL_USER', 'ADMIN'].includes(account.role) || account.contact?.deletedAt)) return acknowledgement();
    const token = communityToken();
    const tokenHash = communityTokenHash(token);
    // Expired capabilities contain personal data; remove them on the next request.
    await prisma.aiCommunityLoginToken.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await prisma.aiCommunitySession.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await prisma.aiCommunityLoginToken.create({ data: {
      tokenHash, email: payload.email, displayName: payload.displayName, identityHash: account ? communityIdentityHash(account) : null,
      expiresAt: new Date(Date.now() + 20 * 60_000),
    } });
    // Origin already validated by readAuthJson. The fragment never reaches access logs.
    const link = `${request.headers.get('origin')}/communaute-ia/compte#verification=${token}`;
    try {
      const result = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: process.env.COMMUNITY_EMAIL_FROM || 'Communauté NOWIS <noreply@nowis.store>',
        to: payload.email,
        subject: 'Votre lien de connexion à la communauté musicale NOWIS',
        html: `<p>Votre lien de connexion à la communauté musicale NOWIS est prêt.</p><p><a href="${escapeHtml(link)}">Rejoindre la communauté</a></p><p>Ce lien est personnel, utilisable une seule fois et expire dans 20 minutes. Si vous n’avez pas demandé ce lien, ignorez ce courriel.</p>`,
      });
      if (result.error) throw new Error('COMMUNITY_EMAIL_UNAVAILABLE');
    } catch {
      await prisma.aiCommunityLoginToken.deleteMany({ where: { tokenHash } });
      return radioJson({ message: 'Le courriel n’a pas pu être envoyé. Réessayez dans un instant.' }, 503);
    }
    return acknowledgement();
  } catch (error) { return authRequestErrorResponse(error) || radioError(error); }
}
