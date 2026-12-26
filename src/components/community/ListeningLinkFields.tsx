'use client';

import { getCommunityMedia, MAX_LINK_LENGTH, MAX_LISTEN_LINKS } from '@/lib/community-media';

export function ListeningLinkFields({ links, onChange, disabled }: {
  links: string[]; onChange: (links: string[]) => void; disabled?: boolean;
}) {
  return <fieldset disabled={disabled} className="mt-4 min-w-0">
    <legend className="text-sm font-semibold">Liens d’écoute</legend>
    <p className="mt-1 text-sm text-[color:var(--site-muted)]">Ajoutez jusqu’à {MAX_LISTEN_LINKS} liens publics pour cette chanson, un par champ.</p>
    {links.map((value, index) => {
      const media = getCommunityMedia(value.trim());
      return <div key={index} className="mt-3 flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-medium">
          Lien {index + 1}{media ? ` · ${media.provider}` : ''}
          <input type="url" required inputMode="url" value={value} maxLength={MAX_LINK_LENGTH}
            placeholder="https://…" onChange={event => onChange(links.map((link, i) => i === index ? event.target.value : link))}
            className="mt-1 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3 text-[color:var(--site-heading)]" />
        </label>
        {links.length > 1 ? <button type="button" aria-label={`Retirer le lien ${index + 1}`}
          className="min-h-11 px-2 text-sm underline" onClick={() => onChange(links.filter((_, i) => i !== index))}>Retirer</button> : null}
      </div>;
    })}
    {links.length < MAX_LISTEN_LINKS ? <button type="button" className="nm-text-link mt-2 min-h-11 text-sm font-semibold"
      onClick={() => onChange([...links, ''])}>+ Ajouter un lien d’écoute</button> : null}
  </fieldset>;
}
