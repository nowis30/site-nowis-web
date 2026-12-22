'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ARTWORK_DIMENSIONS, ARTWORK_MAX_UPLOAD_BYTES, artworkCrop, artworkDragPosition, type ArtworkPurpose } from '@/lib/artist-artwork';

export function ArtistArtworkCropper({ file, purpose, busy, onCancel, onApply }: {
  file: File; purpose: ArtworkPurpose; busy: boolean; onCancel: () => void; onApply: (image: Blob) => Promise<void>;
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [horizontal, setHorizontal] = useState(50);
  const [vertical, setVertical] = useState(50);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; horizontal: number; vertical: number } | null>(null);
  const target = ARTWORK_DIMENSIONS[purpose];
  const disabled = preparing || busy;
  const crop = image ? artworkCrop(image.naturalWidth, image.naturalHeight, purpose, zoom, horizontal, vertical) : null;

  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(file);
    const source = new window.Image();
    source.onload = () => {
      if (!active) return;
      if (!source.naturalWidth || !source.naturalHeight || source.naturalWidth * source.naturalHeight > 50_000_000) {
        setError('Cette image est trop grande. Choisissez une image de moins de 50 mégapixels.');
      } else { setImage(source); }
    };
    source.onerror = () => { if (active) setError('Impossible de lire cette image. Réessayez avec un fichier JPG, PNG ou WebP.'); };
    source.src = url;
    return () => { active = false; URL.revokeObjectURL(url); };
  }, [file]);

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas || !image || !crop) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    // JPEG has no alpha channel; keep transparent source images on white.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, target.width, target.height);
    return canvas;
  }

  useEffect(() => {
    if (!image || !canvasRef.current) return;
    const current = artworkCrop(image.naturalWidth, image.naturalHeight, purpose, zoom, horizontal, vertical);
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.drawImage(image, current.x, current.y, current.width, current.height, 0, 0, target.width, target.height);
  }, [image, purpose, zoom, horizontal, vertical, target.width, target.height]);

  function beginDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled || !image || !crop || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, horizontal, vertical };
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag.current || !image || !crop || disabled) return;
    const box = event.currentTarget.getBoundingClientRect();
    setHorizontal(artworkDragPosition(drag.current.horizontal, event.clientX - drag.current.x, box.width, crop.width, image.naturalWidth));
    setVertical(artworkDragPosition(drag.current.vertical, event.clientY - drag.current.y, box.height, crop.height, image.naturalHeight));
  }

  async function apply() {
    if (disabled || !image) return;
    setPreparing(true);
    setError('');
    try {
      const canvas = draw();
      if (!canvas) throw new Error('Le recadrage n’a pas pu être préparé.');
      let blob: Blob | null = null;
      for (const quality of [0.92, 0.82, 0.7]) {
        blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob && blob.size <= ARTWORK_MAX_UPLOAD_BYTES && blob.type === 'image/jpeg') break;
      }
      if (!blob || blob.size > ARTWORK_MAX_UPLOAD_BYTES || blob.type !== 'image/jpeg') throw new Error('Impossible de compresser cette image.');
      await onApply(blob);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Impossible de téléverser l’image.');
    } finally { setPreparing(false); }
  }

  return <section aria-labelledby="artwork-crop-heading" className="mt-5 rounded-2xl border border-[color:var(--site-border)] bg-[color:var(--site-bg-soft)] p-4 sm:p-6">
    <h3 id="artwork-crop-heading" className="font-display text-xl text-[color:var(--site-heading)]">Recadrer {purpose === 'avatar' ? 'la photo de profil' : 'la bannière'}</h3>
    <p className="mt-1 text-sm text-[color:var(--site-muted)]">Glissez l’image ou utilisez les réglages pour choisir exactement la partie visible.</p>
    {!image && !error ? <p role="status" className="mt-4">Chargement de l’image…</p> : null}
    <div className={`mx-auto mt-5 overflow-hidden border-2 border-white shadow-sm ${purpose === 'avatar' ? 'max-w-64 rounded-full' : 'w-full rounded-xl'}`}>
      <canvas ref={canvasRef} width={target.width} height={target.height} aria-label="Aperçu du recadrage" className="block h-auto w-full touch-none cursor-grab active:cursor-grabbing" style={{ display: image ? 'block' : 'none' }}
        onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }} />
    </div>
    {image && crop ? <div className="mt-5 grid gap-4 sm:grid-cols-3">
      <label className="block text-sm font-medium">Zoom <span className="float-right text-xs font-normal">{Math.round(zoom * 100)} %</span><input aria-label="Zoom" className="mt-3 w-full accent-[color:var(--site-accent-strong)]" type="range" min={1} max={3} step={0.01} value={zoom} disabled={disabled} onChange={(event) => setZoom(Number(event.target.value))} /></label>
      <label className="block text-sm font-medium">Horizontal<input aria-label="Position horizontale" className="mt-3 w-full accent-[color:var(--site-accent-strong)]" type="range" min={0} max={100} value={horizontal} disabled={disabled || image.naturalWidth - crop.width < 0.01} onChange={(event) => setHorizontal(Number(event.target.value))} /></label>
      <label className="block text-sm font-medium">Vertical<input aria-label="Position verticale" className="mt-3 w-full accent-[color:var(--site-accent-strong)]" type="range" min={0} max={100} value={vertical} disabled={disabled || image.naturalHeight - crop.height < 0.01} onChange={(event) => setVertical(Number(event.target.value))} /></label>
    </div> : null}
    {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button type="button" className="cta-primary" disabled={disabled || !image} onClick={() => void apply()}>{disabled ? 'Préparation et envoi…' : 'Utiliser ce cadrage'}</button>
      <button type="button" className="cta-secondary" disabled={disabled || !image} onClick={() => { setZoom(1); setHorizontal(50); setVertical(50); }}>Recentrer</button>
      <button type="button" className="cta-secondary" disabled={disabled} onClick={onCancel}>Annuler</button>
    </div>
  </section>;
}
