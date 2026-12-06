import { NextRequest } from 'next/server';
import { z } from 'zod';
import { assertCommunityOrigin, communityLimit } from '@/lib/ai-community-api';
import { ownershipProofSchema, ownershipUser, submitOwnershipClaim } from '@/lib/ai-music-ownership';
import { radioError, radioJson, readRadioJson } from '@/lib/radio-api';

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  try {
    assertCommunityOrigin(request);
    const user = await ownershipUser(request);
    const id = z.string().uuid().parse((await props.params).id);
    const proof = ownershipProofSchema.parse(await readRadioJson(request));
    await communityLimit(user.id, 'ownership-submit', 8);
    const claim = await submitOwnershipClaim(user.id, id, proof);
    return radioJson({ claim, message: 'Votre preuve a été envoyée à la modération. Aucun rattachement n’a encore été effectué.' }, 202);
  } catch (error) { return radioError(error); }
}
