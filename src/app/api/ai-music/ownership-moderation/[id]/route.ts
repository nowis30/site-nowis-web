import { NextRequest } from 'next/server';
import { z } from 'zod';
import { assertCommunityOrigin } from '@/lib/ai-community-api';
import { decideOwnershipClaim, ownershipDecisionSchema, ownershipModerator } from '@/lib/ai-music-ownership';
import { radioError, radioJson, readRadioJson } from '@/lib/radio-api';

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  try {
    assertCommunityOrigin(request);
    const moderator = await ownershipModerator(request);
    const id = z.string().uuid().parse((await props.params).id);
    const decision = ownershipDecisionSchema.parse(await readRadioJson(request));
    const claim = await decideOwnershipClaim(moderator.id, id, decision);
    return radioJson({ claim, message: claim.status === 'APPROVED' ? 'Création rattachée au compte vérifié. Son contenu et ses réactions sont conservés.' : 'Demande refusée. Aucun rattachement effectué.' });
  } catch (error) { return radioError(error); }
}
