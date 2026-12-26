// Shared persistent image cache & priority preloader for instant map rendering.
// - Caches immediately on img.onload (no blocking img.decode() stalls on large textures).
// - Provides 0ms synchronous inline preview images for all 13 Sea Maps so there is NEVER a blank loading screen.

import { SEA_MAP_PREVIEWS } from './seaMapPreviews';

const loadedCache = new Map<string, HTMLImageElement>();
const inFlight = new Map<string, Promise<HTMLImageElement | null>>();
const previewCache = new Map<string, HTMLImageElement>();

export function getCachedMapImage(src: string): HTMLImageElement | null {
  const img = loadedCache.get(src);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

export function getSeaPreviewImage(src: string): HTMLImageElement | null {
  const cached = previewCache.get(src);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const dataUrl = SEA_MAP_PREVIEWS[src];
  if (!dataUrl || typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = dataUrl;
  previewCache.set(src, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function warmAllSeaPreviews(): void {
  if (typeof Image === 'undefined') return;
  for (const src of Object.keys(SEA_MAP_PREVIEWS)) {
    getSeaPreviewImage(src);
  }
}

export function preloadMapImage(src: string, highPriority = false): Promise<HTMLImageElement | null> {
  const existing = getCachedMapImage(src);
  if (existing) return Promise.resolve(existing);

  const pending = inFlight.get(src);
  if (pending) return pending;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    let attempt = 0;
    const tryLoad = () => {
      const img = new Image();
      img.decoding = 'async';
      try {
        (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = highPriority ? 'high' : 'low';
      } catch {
        // ignore unsupported browsers
      }
      img.onload = () => {
        loadedCache.set(src, img);
        inFlight.delete(src);
        resolve(img);
      };
      img.onerror = () => {
        attempt += 1;
        if (attempt <= 2) {
          const sep = src.includes('?') ? '&' : '?';
          window.setTimeout(() => {
            img.src = `${src}${sep}retry=${attempt}`;
          }, 400 * attempt);
        } else {
          inFlight.delete(src);
          resolve(null);
        }
      };
      img.src = src;
    };
    tryLoad();
  });

  inFlight.set(src, p);
  return p;
}

export function preloadMapImagesBatch(urls: string[], concurrency = 3, highPriority = false): Promise<void> {
  const queue = urls.filter((u) => !getCachedMapImage(u));
  if (queue.length === 0) return Promise.resolve();
  let idx = 0;
  const worker = async () => {
    while (idx < queue.length) {
      const u = queue[idx++];
      await preloadMapImage(u, highPriority);
    }
  };
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, () => worker());
  return Promise.all(workers).then(() => undefined);
}
