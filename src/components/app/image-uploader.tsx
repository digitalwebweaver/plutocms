'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { Field, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { BottomSheet } from '@/components/ui/overlay';
import { KIND_ASPECT, MAX_IMAGE_BYTES } from '@/lib/media-kinds';

export type UploadedImage = { id: number; url: string; srcSet: string };
type Kind = keyof typeof KIND_ASPECT;
type Step = 'choose' | 'crop' | 'describe';

const ALT_HINT: Record<Kind, string> = {
  avatar: 'E.g. “Riya Shah smiling, in a blue blazer”.',
  logo: 'E.g. “Shah Interiors logo”.',
  cover: 'E.g. “Our showroom on Alkapuri main road”.',
  service: 'What the photo shows.',
  gallery: 'What the photo shows.',
  certificate: 'E.g. “ISO 9001 certificate, 2025”.',
};

/**
 * Upload from camera or gallery (FR-APP-009): crop to the kind's fixed shape (drag, pinch or slider),
 * describe it (alt text, or mark decorative), then upload with progress. The server re-checks size and
 * type, re-encodes and strips metadata; nothing here is trusted.
 */
export function ImageUploader({
  kind,
  memberId,
  label,
  open,
  onClose,
  onUploaded,
}: {
  kind: Kind;
  memberId?: number;
  label: string;
  open: boolean;
  onClose: () => void;
  onUploaded: (img: UploadedImage) => void | Promise<void>;
}) {
  const aspect = KIND_ASPECT[kind];
  const [step, setStep] = useState<Step>('choose');
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [frameW, setFrameW] = useState(320);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [alt, setAlt] = useState('');
  const [decorative, setDecorative] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  const reset = () => {
    if (src) URL.revokeObjectURL(src);
    setStep('choose');
    setFile(null);
    setSrc(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setAlt('');
    setDecorative(false);
    setError(null);
    setProgress(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  // Frame size follows the sheet width.
  useEffect(() => {
    if (step !== 'crop' || !frame.current) return;
    const el = frame.current;
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [step]);

  const frameH = aspect ? frameW / aspect : natural.w ? (frameW * natural.h) / natural.w : frameW;
  const base = natural.w ? Math.max(frameW / natural.w, frameH / natural.h) : 1;
  const scale = base * zoom;
  const clamp = (o: { x: number; y: number }, s = scale) => ({
    x: Math.min(0, Math.max(frameW - natural.w * s, o.x)),
    y: Math.min(0, Math.max(frameH - natural.h * s, o.y)),
  });

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (f.size > MAX_IMAGE_BYTES) return setError('This photo is larger than 10 MB. Choose a smaller one.');
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name))
      return setError('Choose a photo (JPEG, PNG, WebP or HEIC).');
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setNatural({ w: img.naturalWidth, h: img.naturalHeight });
      setFile(f);
      setSrc(url);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setStep(aspect ? 'crop' : 'describe');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('This file can’t be opened as a photo.');
    };
    img.src = url;
  }

  // Centre the photo when the crop screen opens.
  useEffect(() => {
    if (step === 'crop' && natural.w)
      setOffset(clamp({ x: (frameW - natural.w * base) / 2, y: (frameH - natural.h * base) / 2 }, base));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the photo or frame changes
  }, [step, natural.w, natural.h, frameW]);

  function setZoomAround(next: number) {
    const z = Math.min(4, Math.max(1, next));
    const s = base * z;
    // Keep the frame centre fixed while zooming.
    const cx = (frameW / 2 - offset.x) / scale;
    const cy = (frameH / 2 - offset.y) / scale;
    setZoom(z);
    setOffset(clamp({ x: frameW / 2 - cx * s, y: frameH / 2 - cy * s }, s));
  }

  const onDown = (e: ReactPointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };
  const onMove = (e: ReactPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      setZoomAround((pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.dist);
    } else if (pointers.current.size === 1) {
      setOffset((o) => clamp({ x: o.x + e.clientX - prev.x, y: o.y + e.clientY - prev.y }));
    }
  };
  const onUp = (e: ReactPointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  function cropRect() {
    if (!aspect) return undefined;
    const x = Math.max(0, Math.round(-offset.x / scale));
    const y = Math.max(0, Math.round(-offset.y / scale));
    return {
      x,
      y,
      width: Math.min(natural.w - x, Math.round(frameW / scale)),
      height: Math.min(natural.h - y, Math.round(frameH / scale)),
    };
  }

  function upload() {
    if (!file) return;
    setError(null);
    setProgress(0);
    const fd = new FormData();
    fd.append('file', file);
    fd.append(
      'meta',
      JSON.stringify({
        kind,
        memberId,
        crop: cropRect(),
        alt: decorative ? undefined : alt.trim(),
        decorative,
      }),
    );
    // XHR, not fetch: it reports upload progress.
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media');
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = async () => {
      const body = (() => {
        try {
          return JSON.parse(xhr.responseText) as UploadedImage & { error?: string };
        } catch {
          return { error: undefined } as { error?: string };
        }
      })();
      if (xhr.status === 201) {
        await onUploaded(body as UploadedImage);
        close();
      } else {
        setProgress(null);
        setError(body.error ?? 'The upload failed. Try again.');
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError('The upload failed. Check your connection and try again.');
    };
    xhr.send(fd);
  }

  const preview = src && (
    <div
      className="relative overflow-hidden rounded-card bg-ink/5"
      style={{ aspectRatio: aspect ? String(aspect) : `${natural.w} / ${natural.h}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file */}
      <img
        src={src}
        alt=""
        draggable={false}
        className="absolute max-w-none select-none"
        style={
          aspect
            ? {
                // Percentages of the crop frame, so the smaller preview shows exactly the crop.
                width: `${((natural.w * scale) / frameW) * 100}%`,
                height: `${((natural.h * scale) / frameH) * 100}%`,
                left: `${(offset.x / frameW) * 100}%`,
                top: `${(offset.y / frameH) * 100}%`,
              }
            : { width: '100%', height: '100%', objectFit: 'contain' }
        }
      />
    </div>
  );

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title={step === 'choose' ? label : step === 'crop' ? 'Move and zoom' : 'Describe the photo'}
      description={
        step === 'choose'
          ? 'JPEG, PNG, WebP or HEIC, up to 10 MB.'
          : step === 'crop'
            ? 'Drag to position. Pinch or use the slider to zoom.'
            : 'Helps people using screen readers, and search engines.'
      }
      footer={
        step === 'crop' ? (
          <Button block onClick={() => setStep('describe')}>
            Next
          </Button>
        ) : step === 'describe' ? (
          <Button block onClick={upload} loading={progress !== null} disabled={!decorative && !alt.trim()}>
            {progress !== null ? `Uploading… ${progress}%` : 'Save photo'}
          </Button>
        ) : undefined
      }
    >
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
        >
          {error}
        </p>
      )}

      {step === 'choose' && (
        <div className="grid grid-cols-2 gap-3">
          {[
            {
              id: 'camera',
              icon: 'camera',
              text: 'Take photo',
              capture: kind === 'avatar' ? 'user' : 'environment',
            },
            { id: 'gallery', icon: 'image', text: 'Choose from gallery' },
          ].map((o) => (
            <label
              key={o.id}
              className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-line bg-tint p-4 text-center font-semibold text-ink active:scale-[.98]"
            >
              <span className="inline-flex size-11 items-center justify-center rounded-full bg-brand-soft text-xl text-brand">
                <Icon name={o.icon as 'camera' | 'image'} />
              </span>
              {o.text}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                capture={o.capture as 'user' | 'environment' | undefined}
                className="sr-only"
                aria-label={o.text}
                onChange={(e) => {
                  pick(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          ))}
        </div>
      )}

      {step === 'crop' && (
        <div className="flex flex-col gap-4">
          <div
            ref={frame}
            className="relative touch-none overflow-hidden rounded-card bg-ink"
            style={{ aspectRatio: String(aspect) }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file */}
            <img
              src={src ?? ''}
              alt="Photo being cropped"
              draggable={false}
              className="absolute top-0 left-0 max-w-none origin-top-left select-none"
              style={{
                width: natural.w * scale,
                height: natural.h * scale,
                transform: `translate(${offset.x}px, ${offset.y}px)`,
              }}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ring-2 ring-white/80 ring-inset ${kind === 'avatar' ? 'rounded-full' : 'rounded-card'}`}
            />
          </div>
          <label className="flex items-center gap-3 text-sm font-semibold text-muted">
            <Icon name="zoom" className="text-lg" />
            <span className="sr-only">Zoom</span>
            <input
              type="range"
              min={1}
              max={4}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoomAround(Number(e.target.value))}
              className="flex-1 accent-brand"
            />
          </label>
        </div>
      )}

      {step === 'describe' && (
        <div className="flex flex-col gap-4">
          {preview && (
            <div className={kind === 'avatar' ? 'mx-auto w-40 overflow-hidden rounded-full' : ''}>
              {preview}
            </div>
          )}
          <Field id="img-alt" label="Description (alt text)" hint={ALT_HINT[kind]}>
            <Textarea
              id="img-alt"
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              maxLength={255}
              disabled={decorative}
              className="min-h-20"
            />
          </Field>
          <Checkbox
            id="img-decorative"
            label="It’s decorative"
            description="Only for images that add nothing for someone who can’t see them."
            checked={decorative}
            onChange={(e) => setDecorative(e.target.checked)}
          />
          {aspect && (
            <Button variant="ghost" size="sm" className="self-start" onClick={() => setStep('crop')}>
              Back to crop
            </Button>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
