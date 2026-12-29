import type { Prisma } from '@prisma/client';

type Binding = {
  portalId: string;
  contactId: string;
  googleEmail: string;
  adminId: string;
  adminEmail: string;
};
const uuid = (value: unknown) => typeof value === 'string'
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);

// A login association, never a role assignment. Both existing identities are
// pinned to immutable keys and checked again when consuming a code or session.
export function googleAdminBinding(): Binding | null {
  try {
    const binding = JSON.parse(process.env.CRM_GOOGLE_ADMIN_BINDING || 'null');
    if (!binding || !uuid(binding.portalId) || !uuid(binding.contactId) || !uuid(binding.adminId)
        || binding.portalId === binding.adminId
        || typeof binding.googleEmail !== 'string' || !/^[a-z0-9.]+@gmail\.com$/.test(binding.googleEmail)
        || typeof binding.adminEmail !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(binding.adminEmail)
        || binding.googleEmail === binding.adminEmail.toLowerCase()) return null;
    return binding;
  } catch { return null; }
}

export async function verifiedPortalIdentity(database: Pick<Prisma.TransactionClient,'user'>, binding: Binding) {
  const rows = await database.user.findMany({
    where: { email: { equals: binding.googleEmail, mode: 'insensitive' } }, take: 2,
    select: {
      id: true, email: true, emailVerifiedAt: true, contactId: true, role: true, isActive: true, authVersion: true,
      contact: { select: { id: true, email: true, deletedAt: true, authVersion: true } },
    },
  });
  const portal = rows[0];
  if (rows.length !== 1 || !portal?.isActive || portal.id !== binding.portalId
      || portal.role !== 'PORTAL_USER' || !portal.emailVerifiedAt || portal.email.toLowerCase() !== binding.googleEmail
      || portal.contactId !== binding.contactId || portal.contact?.id !== binding.contactId
      || portal.contact.deletedAt || portal.contact.email?.toLowerCase() !== binding.googleEmail) return null;
  return [portal.id, portal.email, portal.emailVerifiedAt, portal.authVersion, portal.contactId, portal.contact.authVersion];
}
