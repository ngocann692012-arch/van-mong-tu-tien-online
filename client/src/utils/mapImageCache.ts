// Shared persistent image cache & priority preloader for instant map rendering.
// Prevents duplicate downloads, keeps decoded images across component remounts,
// and ensures Sea Maps + core Sect/PvP maps appear immediately with zero stuck loaders.

const loadedCache = new Map<string, HTMLImageElement>();
const inFlight = new Map<string, Promise<HTMLImageElement | null>>();

export function getCachedMapImage(src: string): HTMLImageElement | null {
  const img = loadedCache.get(src);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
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
        const done = () => {
          loadedCache.set(src, img);
          inFlight.delete(src);
          resolve(img);
        };
        if (typeof img.decode === 'function') {
          img.decode().then(done).catch(done);
        } else {
          done();
        }
      };
      img.onerror = () => {
        attempt += 1;
        if (attempt <= 2) {
          const sep = src.includes('?') ? '&' : '?';
          window.setTimeout(() => {
            img.src = `${src}${sep}retry=${attempt}`;
          }, 500 * attempt);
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
