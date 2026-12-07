import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ownershipCandidate, ownershipShareSelect } from '@/lib/ai-music-ownership';
import { radioError, radioJson } from '@/lib/radio-api';

export async function GET(request: NextRequest) {
  try {
    const q = z.string().trim().max(80).parse(request.nextUrl.searchParams.get('q') || '').replace(/[\\%_]/g, '\\$&');
    const page = z.coerce.number().int().min(1).max(10000).parse(request.nextUrl.searchParams.get('page') || 1);
    const rows = await prisma.aiMusicShare.findMany({ where: { ...ownershipCandidate, ...(q ? { OR: [
      { title: { contains: q, mode: 'insensitive' as const } }, { artistName: { contains: q, mode: 'insensitive' as const } },
    ] } : {}) }, select: ownershipShareSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 24, take: 25 });
    return radioJson({ shares: rows.slice(0, 24), page, nextPage: rows.length > 24 ? page + 1 : null });
  } catch (error) { return radioError(error); }
}
