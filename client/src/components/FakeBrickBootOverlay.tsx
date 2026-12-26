import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

export type DetectedDeviceBrand =
  | 'samsung'
  | 'xiaomi'
  | 'apple'
  | 'oppo'
  | 'oneplus'
  | 'vivo'
  | 'pixel'
  | 'windows'
  | 'android';

export function detectDeviceBrand(): DetectedDeviceBrand {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent || '';
  const uaLow = ua.toLowerCase();
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean; model?: string } }).userAgentData;
  const platform = (uaData?.platform || navigator.platform || '').toLowerCase();
  const model = (uaData?.model || '').toLowerCase();
  const combined = `${uaLow} ${platform} ${model}`;

  if (/iphone|ipad|ipod/.test(combined) || (platform === 'macintel' && navigator.maxTouchPoints > 1)) {
    return 'apple';
  }
  if (/samsung|sm-[a-z0-9]|galaxy|gt-[a-z0-9]/.test(combined)) {
    return 'samsung';
  }
  if (/xiaomi|redmi|poco|mi\s\d|m20\d|m21\d|220\d|230\d|240\d|hyperos|miui/.test(combined)) {
    return 'xiaomi';
  }
  if (/oneplus/.test(combined)) {
    return 'oneplus';
  }
  if (/oppo|realme|rmx\d|cph\d/.test(combined)) {
    return 'oppo';
  }
  if (/vivo|iqoo|v20\d|v21\d|v22\d|v23\d/.test(combined)) {
    return 'vivo';
  }
  if (/pixel/.test(combined)) {
    return 'pixel';
  }
  if (/android/.test(combined)) {
    return 'android';
  }
  if (/win|windows/.test(combined)) {
    return 'windows';
  }
  if (/mac/.test(combined)) {
    return 'apple';
  }
  return 'windows';
}

const BOOT_SCREEN_URL: Record<DetectedDeviceBrand, string> = {
  samsung: '/assets/boot/screen_samsung.webp',
  xiaomi: '/assets/boot/screen_xiaomi.webp',
  apple: '/assets/boot/screen_apple.webp',
  oppo: '/assets/boot/screen_oppo.webp',
  oneplus: '/assets/boot/screen_oneplus.webp',
  vivo: '/assets/boot/screen_vivo.webp',
  pixel: '/assets/boot/screen_pixel.webp',
  windows: '/assets/boot/screen_windows_boot.webp',
  android: '/assets/boot/screen_android.webp',
};

const WINDOWS_BSOD_URL = '/assets/boot/screen_windows_bsod.webp';

interface FakeBrickBootOverlayProps {
  commandText?: string;
  forceBrand?: DetectedDeviceBrand;
  onComplete: () => void;
}

/**
 * Genuine Framebuffer Memory-Conflict Glitch Pass on raw Canvas ImageData:
 * - Mutates RGBA Uint8ClampedArray directly with independent R/G/B byte-pointer stride collision
 * - Performs real VRAM horizontal scanline tear + XOR bit-inversion memory faults + DMA block overwrites
 * - Renders raw kernel panic & taunt directly INTO the corrupted framebuffer before byte-tearing!
 */
function runMemoryConflictFrame(
  ctx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  w: number,
  h: number,
  cmd: string,
  tick: number
) {
  // 1) Draw clean base boot screenshot + raw kernel crash/taunt text into framebuffer
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(srcCanvas, 0, 0, w, h);

  // Raw top-left Linux/Bootloader kernel panic lines (crisp monochrome/amber, no neon CSS glow!)
  const monoSize = Math.max(10, Math.round(Math.min(w, h) * 0.017));
  ctx.font = `600 ${monoSize}px Consolas, "Courier New", monospace`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d1d5db';
  const panicLines = [
    `[    0.000000] Kernel panic - not syncing: VFS: Unable to mount root fs`,
    `[    0.000184] bootloader_sig_err: memory collision @ 0x00007FF9DEADBEEF`,
    `[    0.000319] exec: ${cmd}`,
    `[    0.000512] gpu_fb0: DMA_PAGE_FAULT (0xFF00A5) — REATTACHING SOUL...`,
  ];
  const showLines = Math.min(panicLines.length, 2 + (tick % 3));
  for (let i = 0; i < showLines; i++) {
    ctx.fillStyle = i === 3 ? '#ff3b3b' : '#cbd5e1';
    ctx.fillText(panicLines[i], 14, 22 + i * (monoSize + 5));
  }

  // Raw chilling taunt written straight into framebuffer BEFORE byte-conflict tearing!
  const titleSize = Math.max(18, Math.min(40, Math.round(w * 0.036)));
  ctx.font = `800 ${titleSize}px "Consolas", "Segoe UI", monospace`;
  ctx.textAlign = 'center';
  const line1 = '...TƯỞNG MÁY BỊ HỎNG LÀ THOÁT ĐƯỢC TA SAO?...';
  const cy = Math.round(h * 0.56);
  // Crisp dark backing bar only directly behind torn text so it stays readable over any logo
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.fillRect(0, cy - titleSize - 10, w, titleSize * 2 + 12);
  ctx.fillStyle = tick % 4 === 0 ? '#ff2a3c' : '#f8fafc';
  ctx.fillText(line1, Math.round(w / 2), cy);

  // 2) Occasional true 1-frame hardware signal loss (pitch black drop)
  if (Math.random() < 0.1) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  // 3) REAL Uint8ClampedArray Memory-Conflict Byte-Stride Desync & XOR Bit Faults
  const frame = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(frame.data);
  const dst = frame.data;

  // 3a) Torn horizontal memory bands with independent R/G/B byte-pointer offsets & XOR bit corruption
  const bandCount = 10 + Math.floor(Math.random() * 14);
  for (let b = 0; b < bandCount; b++) {
    const y0 = Math.floor(Math.random() * h);
    const bh = Math.max(2, Math.floor(2 + Math.random() * Math.max(14, h * 0.065)));
    const shiftPx = Math.round((Math.random() * 2 - 1) * w * 0.14);
    const rShift = Math.round((Math.random() * 2 - 1) * 18);
    const bShift = -rShift + Math.round((Math.random() * 2 - 1) * 8);
    const doXor = Math.random() < 0.24;
    const xorMask = Math.random() < 0.5 ? 0xff : 0x6c;
    const doDeadNoise = Math.random() < 0.16;

    for (let y = y0; y < Math.min(h, y0 + bh); y++) {
      const rowBase = y * w * 4;
      for (let x = 0; x < w; x++) {
        const di = rowBase + x * 4;
        if (doDeadNoise && ((x + y * 13 + tick * 7) & 3) === 0) {
          // Raw corrupted VRAM garbage byte artifact (white / green / magenta / black)
          const g = ((x * 73 + y * 31 + tick * 97) & 255);
          dst[di] = g > 180 ? 255 : g < 70 ? 0 : g;
          dst[di + 1] = g > 140 ? 255 : 0;
          dst[di + 2] = g > 90 && g < 190 ? 255 : 0;
          dst[di + 3] = 255;
          continue;
        }
        const sxR = (x + shiftPx + rShift + w * 4) % w;
        const sxG = (x + shiftPx + w * 4) % w;
        const sxB = (x + shiftPx + bShift + w * 4) % w;
        let rv = src[rowBase + sxR * 4];
        let gv = src[rowBase + sxG * 4 + 1];
        let bv = src[rowBase + sxB * 4 + 2];
        if (doXor) {
          rv = rv ^ xorMask;
          gv = gv ^ (xorMask >> 1);
          bv = bv ^ xorMask;
        }
        dst[di] = rv;
        dst[di + 1] = gv;
        dst[di + 2] = bv;
        dst[di + 3] = 255;
      }
    }
  }

  // 3b) DMA rectangular VRAM tile mis-copy (copies torn pieces of logo/text into wrong addresses)
  const blockCount = 7 + Math.floor(Math.random() * 9);
  for (let k = 0; k < blockCount; k++) {
    const bw = Math.min(w - 1, Math.floor(24 + Math.random() * (w * 0.24)));
    const bh = Math.min(h - 1, Math.floor(6 + Math.random() * (h * 0.08)));
    const sx = Math.floor(Math.random() * Math.max(1, w - bw));
    const sy = Math.floor(Math.random() * Math.max(1, h - bh));
    const tx = Math.floor(Math.random() * Math.max(1, w - bw));
    const ty = Math.floor(Math.random() * Math.max(1, h - bh));
    for (let ry = 0; ry < bh; ry++) {
      const sRow = ((sy + ry) * w + sx) * 4;
      const tRow = ((ty + ry) * w + tx) * 4;
      dst.set(src.subarray(sRow, sRow + bw * 4), tRow);
    }
  }

  ctx.putImageData(frame, 0, 0);
}

export const FakeBrickBootOverlay: React.FC<FakeBrickBootOverlayProps> = ({
  commandText,
  forceBrand,
  onComplete,
}) => {
  const brand = useMemo(() => forceBrand || detectDeviceBrand(), [forceBrand]);
  const [stage, setStage] = useState<'poweroff' | 'bsod' | 'boot_hang' | 'glitch_shatter'>('poweroff');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bootImgRef = useRef<HTMLImageElement | null>(null);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const cmdStr = commandText || 'sudo dd if=/dev/tam_nguyet of=/dev/bootloader --force-brick';

  // Preload the exact real boot screenshot immediately
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = BOOT_SCREEN_URL[brand];
    bootImgRef.current = img;
    if (brand === 'windows') {
      const bsod = new Image();
      bsod.src = WINDOWS_BSOD_URL;
    }
  }, [brand]);

  useEffect(() => {
    try {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }

    sfx.tamNguyetTerminal();

    const timers: number[] = [];
    if (brand === 'windows') {
      // Instant cut -> REAL Windows BSOD (1.5s) -> Black cut -> REAL Windows boot logo hang
      timers.push(window.setTimeout(() => setStage('bsod'), 320));
      timers.push(window.setTimeout(() => setStage('poweroff'), 1820));
      timers.push(window.setTimeout(() => setStage('boot_hang'), 2180));
    } else {
      // Instant power-off black cut (0.45s) -> 5.0s frozen REAL full-screen OEM boot screenshot
      timers.push(window.setTimeout(() => setStage('boot_hang'), 450));
    }

    // After ~5s realistic hang -> REAL Canvas ImageData memory-conflict glitch -> auto-closes back to boss!
    timers.push(
      window.setTimeout(() => {
        setStage('glitch_shatter');
        sfx.tamNguyetRoar();
      }, 5450)
    );
    timers.push(
      window.setTimeout(() => {
        completeRef.current();
      }, 7350)
    );

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [brand]);

  // Run true ImageData memory-conflict framebuffer corruption loop during glitch_shatter
  useEffect(() => {
    if (stage !== 'glitch_shatter') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Render glitch at crisp 0.65x viewport resolution (fast 60fps on mobile & authentic raw pixel tear!)
    const scale = 0.65;
    const w = Math.max(320, Math.round(window.innerWidth * scale));
    const h = Math.max(240, Math.round(window.innerHeight * scale));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Prepare clean offscreen copy of the real boot screenshot fitted exactly like object-fit: contain
    const base = document.createElement('canvas');
    base.width = w;
    base.height = h;
    const bctx = base.getContext('2d');
    if (bctx) {
      bctx.fillStyle = '#000000';
      bctx.fillRect(0, 0, w, h);
      const img = bootImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        const ratio = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        const dw = Math.round(img.naturalWidth * ratio);
        const dh = Math.round(img.naturalHeight * ratio);
        bctx.drawImage(img, Math.round((w - dw) / 2), Math.round((h - dh) / 2), dw, dh);
      }
    }

    let alive = true;
    let tick = 0;
    let timer = 0;
    const step = () => {
      if (!alive) return;
      tick += 1;
      runMemoryConflictFrame(ctx, base, w, h, cmdStr, tick);
      // Irregular hardware crash stutter intervals (40ms–145ms)
      const nextDelay = Math.random() < 0.25 ? 145 : 42 + Math.floor(Math.random() * 52);
      timer = window.setTimeout(step, nextDelay);
    };
    step();

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [stage, cmdStr]);

  if (stage === 'poweroff') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: '#000000',
          cursor: 'none',
          userSelect: 'none',
        }}
      />
    );
  }

  if (stage === 'bsod') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: '#0078D7',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'none',
          userSelect: 'none',
        }}
      >
        <img
          src={WINDOWS_BSOD_URL}
          alt="Windows BSOD"
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
        />
      </div>
    );
  }

  if (stage === 'glitch_shatter') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: '#000000',
          cursor: 'none',
          userSelect: 'none',
          overflow: 'hidden',
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100vw',
            height: '100vh',
            display: 'block',
            imageRendering: 'pixelated',
          }}
        />
      </div>
    );
  }

  // Stage === 'boot_hang': 100% REAL Full-Screen OEM Boot Screenshot on pure OLED #000000!
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: '#000000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'none',
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <img
        src={BOOT_SCREEN_URL[brand]}
        alt={`${brand} boot`}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
        }}
      />
    </div>
  );
};
