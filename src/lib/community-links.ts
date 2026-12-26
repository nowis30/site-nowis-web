import { z } from 'zod';
import { getCommunityMedia, MAX_LINK_LENGTH, MAX_LISTEN_LINKS } from './community-media';

export const listenLink = z.string().trim().max(MAX_LINK_LENGTH, 'Ce lien est trop long.')
  .refine(value => !/[\r\n]/.test(value) && (getCommunityMedia(value)?.url.length ?? Infinity) <= MAX_LINK_LENGTH, 'Ajoutez un lien public valide commençant par https://.');
export const listenLinks = z.array(listenLink).min(1, 'Ajoutez au moins un lien d’écoute.')
  .max(MAX_LISTEN_LINKS, 'Ajoutez au maximum 20 liens par chanson.')
  .transform(links => [...new Set(links.map(link => new URL(link).href))].join('\n'));
