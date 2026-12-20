"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Message } from "@/components/form-message";
import { SolidGlyph, Spinner } from "@/components/glyph";
import { MAX_PHOTO_ZOOM, clampOffset, clampZoom, photoScale, visibleSquare, zoomOffset } from "@/lib/photo-crop";

/** The longest side a profile photo is kept at; it shows at 128px, so this stays sharp on any screen. */
const OUTPUT_SIZE = 512;

type Place = { zoom: number; x: number; y: number };

/** The square as WebP where the browser can make it, else JPEG. */
async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  const make = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await make("image/webp", 0.86);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await make("image/jpeg", 0.88);
  if (!jpeg) throw new Error("This browser couldn't encode the photo.");
  return jpeg;
}

const ZoomIcon = ({ plus }: { plus?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-3.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
    <path d={plus ? "M5 12h14M12 5v14" : "M5 12h14"} />
  </svg>
);

/**
 * Placing a new photo before it's used: the photo in the same rounded square the page shows it in, dragged to move
 * (one finger or the mouse), zoomed with the slider, the wheel or two fingers, or moved with the arrow keys and
 * zoomed with + and -. The photo always fills the square. "Use photo" makes a 512px square of what's in it.
 */
export function PhotoCropper({ file, onCancel, onUse }: { file: File; onCancel: () => void; onUse: (photo: Blob) => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<{ bitmap: ImageBitmap; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [side, setSide] = useState(288);
  const [place, setPlaceState] = useState<Place>({ zoom: 1, x: 0, y: 0 });
  const current = useRef(place);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const setPlace = (next: Place) => {
    if (!image) return;
    const zoom = clampZoom(next.zoom);
    const offset = clampOffset(image.bitmap.width, image.bitmap.height, side, zoom, next.x, next.y);
    current.current = { zoom, ...offset };
    setPlaceState(current.current);
  };
  const zoomTo = (zoom: number, from = current.current) => {
    const to = clampZoom(zoom);
    setPlace({ zoom: to, ...zoomOffset(from.zoom, to, from.x, from.y) });
  };

  useEffect(() => {
    const el = dialog.current!;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    // The part that scrolls would take the dialog's first focus on a short screen; it belongs on the photo frame.
    frame.current?.focus();
    return () => {
      el.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    let live = true;
    let made: { bitmap: ImageBitmap; url: string } | null = null;
    createImageBitmap(file)
      .then((bitmap) => {
        made = { bitmap, url: URL.createObjectURL(file) };
        if (live) setImage(made);
        else {
          bitmap.close();
          URL.revokeObjectURL(made.url);
        }
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (made) {
        made.bitmap.close();
        URL.revokeObjectURL(made.url);
      }
    };
  }, [file]);

  // The square's size follows the screen; the photo keeps its place in it.
  useLayoutEffect(() => {
    const el = frame.current!;
    const measure = () => setSide(el.clientWidth || 288);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The wheel zooms the photo, not the page behind the dialog (React's wheel listener can't stop the scroll).
  useEffect(() => {
    const el = frame.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTo(current.current.zoom * Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });

  const use = async () => {
    if (!image || busy) return;
    setBusy(true);
    try {
      const { bitmap } = image;
      const { zoom, x, y } = current.current;
      const square = visibleSquare(bitmap.width, bitmap.height, side, zoom, x, y);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = Math.max(1, Math.min(OUTPUT_SIZE, Math.round(square.size)));
      const context = canvas.getContext("2d")!;
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, square.sx, square.sy, square.size, square.size, 0, 0, canvas.width, canvas.height);
      onUse(await encode(canvas));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  const scale = image ? photoScale(image.bitmap.width, image.bitmap.height, side, place.zoom) : 1;

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-hint`}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[400px] overflow-hidden rounded-[24px] border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-ink/45 backdrop:backdrop-blur-[2px] open:flex open:flex-col"
    >
      {/* On a short screen this part scrolls; Cancel and Use photo stay pinned below it. */}
      <div className="rise-in min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-0 sm:p-6 sm:pb-0">
        <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-tight">
          Adjust your photo
        </h2>
        <p id={`${id}-hint`} className="mt-1 text-sm leading-5 text-muted">
          Drag to move it, zoom to fit. This is how it shows on your page.
        </p>
        <div className="mt-5 flex justify-center">
          <div
            ref={frame}
            tabIndex={0}
            role="group"
            aria-roledescription="photo frame"
            aria-label="Your photo. Drag or use the arrow keys to move it, + and - to zoom."
            onPointerDown={(e) => {
              if (!image) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }}
            onPointerMove={(e) => {
              const last = pointers.current.get(e.pointerId);
              if (!last) return;
              const others = [...pointers.current].filter(([pointer]) => pointer !== e.pointerId).map(([, p]) => p);
              pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              const now = current.current;
              if (others.length === 0) {
                setPlace({ ...now, x: now.x + e.clientX - last.x, y: now.y + e.clientY - last.y });
                return;
              }
              // Two fingers: the gap between them zooms, the point between them moves the photo.
              const other = others[0];
              const before = Math.hypot(last.x - other.x, last.y - other.y);
              const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
              if (before < 1) return;
              const zoom = clampZoom(now.zoom * (after / before));
              const moved = zoomOffset(now.zoom, zoom, now.x, now.y);
              setPlace({ zoom, x: moved.x + (e.clientX - last.x) / 2, y: moved.y + (e.clientY - last.y) / 2 });
            }}
            onPointerUp={(e) => pointers.current.delete(e.pointerId)}
            onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 40 : 10;
              const now = current.current;
              const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
              if (moves[e.key]) {
                e.preventDefault();
                setPlace({ ...now, x: now.x + moves[e.key][0], y: now.y + moves[e.key][1] });
              } else if (e.key === "+" || e.key === "=") {
                e.preventDefault();
                zoomTo(now.zoom + 0.2);
              } else if (e.key === "-" || e.key === "_") {
                e.preventDefault();
                zoomTo(now.zoom - 0.2);
              }
            }}
            className="relative aspect-square w-[min(18rem,calc(100vw-5rem))] cursor-grab touch-none select-none overflow-hidden rounded-[20%] bg-paper ring-1 ring-line active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-iris"
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local photo being placed, not a page image
              <img
                src={image.url}
                alt=""
                draggable={false}
                className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
                style={{
                  width: image.bitmap.width * scale,
                  height: image.bitmap.height * scale,
                  transform: `translate(calc(-50% + ${place.x}px), calc(-50% + ${place.y}px))`,
                }}
              />
            ) : (
              !failed && <Spinner className="absolute inset-0 m-auto size-6 text-muted" />
            )}
          </div>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => zoomTo(place.zoom - 0.25)}
            disabled={!image || place.zoom <= 1}
            aria-label="Zoom out"
            className="grid size-9 shrink-0 place-items-center rounded-full text-ink/60 transition hover:bg-paper hover:text-ink disabled:opacity-35"
          >
            <ZoomIcon />
          </button>
          <input
            type="range"
            min={1}
            max={MAX_PHOTO_ZOOM}
            step={0.01}
            value={place.zoom}
            disabled={!image}
            aria-label="Zoom"
            onChange={(e) => zoomTo(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer accent-iris"
          />
          <button
            type="button"
            onClick={() => zoomTo(place.zoom + 0.25)}
            disabled={!image || place.zoom >= MAX_PHOTO_ZOOM}
            aria-label="Zoom in"
            className="grid size-9 shrink-0 place-items-center rounded-full text-ink/60 transition hover:bg-paper hover:text-ink disabled:opacity-35"
          >
            <ZoomIcon plus />
          </button>
        </div>
        {failed && (
          <Message role="alert" className="mt-4">
            We couldn&apos;t read that photo. Try another one.
          </Message>
        )}
      </div>
      <div className="rise-in flex shrink-0 items-center justify-end gap-2 px-5 pb-5 pt-6 sm:px-6 sm:pb-6">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold text-muted transition hover:bg-paper hover:text-ink"
        >
          Cancel
        </button>
        <button type="button" onClick={use} disabled={!image || busy || failed} className="btn-iris h-11 min-w-[8rem] py-0">
          {busy ? <Spinner className="size-4" /> : (
            <>
              <SolidGlyph name="check" className="size-3.5" />
              Use photo
            </>
          )}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
