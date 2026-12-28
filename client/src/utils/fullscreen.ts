export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const narrow = Math.min(window.innerWidth, window.innerHeight) <= 768;
  return coarse || 'ontouchstart' in window || narrow;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isChromeIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isIosDevice() && /CriOS/i.test(navigator.userAgent || '');
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return Boolean(
    nav.standalone ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches
  );
}

export function isIosImmersed(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('vmt-ios-immersed');
}

export function isNativeFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
}

export function canUseNativeFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & { webkitFullscreenEnabled?: boolean };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
  const nativeEnabled = document.fullscreenEnabled ?? doc.webkitFullscreenEnabled;
  if (nativeEnabled === false) return false;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

export function isFullscreenActive(): boolean {
  return isNativeFullscreenActive() || isStandalonePwa() || isIosImmersed();
}

export function isIosNeedsPwaHint(): boolean {
  return isIosDevice() && !isStandalonePwa() && !isNativeFullscreenActive();
}

export function syncVisualViewportVars(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const vv = window.visualViewport;
  const w = Math.max(240, Math.round(vv?.width || window.innerWidth || document.documentElement.clientWidth));
  const h = Math.max(240, Math.round(vv?.height || window.innerHeight || document.documentElement.clientHeight));
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--vmt-vw', `${w}px`);
  rootStyle.setProperty('--vmt-vh', `${h}px`);

  // Chrome iOS & Safari frequently stay scrolled/shifted to top-left corner after keyboard close or focus
  const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
  const isEditingInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
  if (!isEditingInput && (window.scrollX !== 0 || window.scrollY !== 0 || (vv && (Math.abs(vv.offsetTop) > 1 || Math.abs(vv.offsetLeft) > 1)))) {
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore scroll reset errors
    }
  }
}

let viewportGuardsInstalled = false;

/** Locks iOS Safari rapid-tap/pinch zoom & keeps Chrome iOS visual viewport centered cleanly. */
export function installIosViewportGuards(): void {
  if (viewportGuardsInstalled || typeof window === 'undefined' || typeof document === 'undefined') return;
  viewportGuardsInstalled = true;

  syncVisualViewportVars();

  const onSync = () => {
    syncVisualViewportVars();
    window.requestAnimationFrame(syncVisualViewportVars);
  };

  window.addEventListener('resize', onSync, { passive: true });
  window.addEventListener('orientationchange', () => {
    onSync();
    window.setTimeout(onSync, 140);
    window.setTimeout(onSync, 360);
  });
  window.visualViewport?.addEventListener('resize', onSync, { passive: true });
  window.visualViewport?.addEventListener('scroll', onSync, { passive: true });

  // Snap back from keyboard shift/zoom when leaving inputs on iOS
  document.addEventListener(
    'focusout',
    () => {
      window.setTimeout(onSync, 60);
      window.setTimeout(onSync, 220);
    },
    { passive: true }
  );

  // Block Safari non-standard pinch-zoom gestures without breaking multi-finger joystick + skill taps
  const preventGesture = (e: Event) => {
    e.preventDefault();
  };
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
  document.addEventListener('dblclick', preventGesture, { passive: false });

  // Prevent 2-finger pinch move on same target inside game viewport
  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      const te = e as TouchEvent & { scale?: number };
      if (te.touches.length > 1 && te.scale !== undefined && Math.abs(te.scale - 1) > 0.01) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
}

function setIosImmersed(active: boolean) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('vmt-ios-immersed', active);
  document.body?.classList.toggle('vmt-ios-immersed', active);
  if (typeof window !== 'undefined') {
    // Always keep origin anchored to (0, 0) so Chrome iOS never shifts canvas off-corner!
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore
    }
    syncVisualViewportVars();
    window.setTimeout(syncVisualViewportVars, 80);
  }
  window.dispatchEvent(new Event('resize'));
  window.dispatchEvent(new CustomEvent('vmt-fullscreen-change'));
}

export async function requestAppFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (isFullscreenActive()) return true;
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    // Invoke synchronously within user gesture for iPadOS Safari / Desktop / Android
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      syncVisualViewportVars();
      window.dispatchEvent(new CustomEvent('vmt-fullscreen-change'));
      return true;
    }
    if (el.webkitRequestFullscreen) {
      await Promise.resolve(el.webkitRequestFullscreen());
      syncVisualViewportVars();
      window.dispatchEvent(new CustomEvent('vmt-fullscreen-change'));
      return true;
    }
  } catch {
    // Native Fullscreen API blocked (iPhone Safari / iOS Chrome WebKit) -> fall through to iOS Immersed mode
  }
  if (isIosDevice() || isMobileViewport()) {
    setIosImmersed(true);
    return true;
  }
  return false;
}

export async function exitAppFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  setIosImmersed(false);
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      await Promise.resolve(doc.webkitExitFullscreen());
    }
  } catch {
    // ignore browser fullscreen denial
  }
  syncVisualViewportVars();
  window.dispatchEvent(new CustomEvent('vmt-fullscreen-change'));
}

export async function enterMobileFullscreenIfNeeded(): Promise<void> {
  if (!isMobileViewport() || isFullscreenActive()) return;
  // On iPhone browser tabs where native requestFullscreen isn't supported, keep FS button ready to open iOS guide rather than faking THOÁT FS silently on first tap
  if (isIosDevice() && !isStandalonePwa() && !canUseNativeFullscreen()) return;
  await requestAppFullscreen();
}

export async function toggleAppFullscreen(): Promise<boolean> {
  if (isNativeFullscreenActive() || isIosImmersed()) {
    await exitAppFullscreen();
    return isStandalonePwa();
  }
  return requestAppFullscreen();
}
