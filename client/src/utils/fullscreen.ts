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

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return Boolean(nav.standalone || window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches);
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

export function isFullscreenActive(): boolean {
  return isNativeFullscreenActive() || isStandalonePwa() || isIosImmersed();
}

export function isIosNeedsPwaHint(): boolean {
  return isIosDevice() && !isStandalonePwa();
}

function setIosImmersed(active: boolean) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('vmt-ios-immersed', active);
  document.body?.classList.toggle('vmt-ios-immersed', active);
  if (active && typeof window !== 'undefined') {
    try {
      window.scrollTo(0, 1);
      window.setTimeout(() => window.scrollTo(0, 1), 80);
    } catch {
      // ignore scroll lock errors
    }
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
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      window.dispatchEvent(new CustomEvent('vmt-fullscreen-change'));
      return true;
    }
    if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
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
      await doc.webkitExitFullscreen();
    }
  } catch {
    // ignore browser fullscreen denial
  }
  window.dispatchEvent(new CustomEvent('vmt-fullscreen-change'));
}

export async function enterMobileFullscreenIfNeeded(): Promise<void> {
  if (!isMobileViewport() || isFullscreenActive()) return;
  if (isIosDevice() && !isStandalonePwa()) {
    setIosImmersed(true);
    return;
  }
  await requestAppFullscreen();
}

export async function toggleAppFullscreen(): Promise<boolean> {
  if (isNativeFullscreenActive() || isIosImmersed()) {
    await exitAppFullscreen();
    return isStandalonePwa();
  }
  return requestAppFullscreen();
}
