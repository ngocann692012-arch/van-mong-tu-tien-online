import React, { useEffect, useMemo, useState } from 'react';
import { zalgoify } from '../../../shared/unknownEngine';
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

interface FakeBrickBootOverlayProps {
  commandText?: string;
  forceBrand?: DetectedDeviceBrand;
  onComplete: () => void;
}

export const FakeBrickBootOverlay: React.FC<FakeBrickBootOverlayProps> = ({
  commandText,
  forceBrand,
  onComplete,
}) => {
  const brand = useMemo(() => forceBrand || detectDeviceBrand(), [forceBrand]);
  const [stage, setStage] = useState<'poweroff' | 'bsod' | 'boot_hang' | 'glitch_shatter'>('poweroff');
  const [glitchTick, setGlitchTick] = useState(0);
  const completeRef = React.useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    // Request fullscreen right as fake brick triggers (best-effort)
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
      // Instant cut -> Real Windows BSOD (1.5s) -> Black reboot -> Real Windows boot logo hang
      timers.push(window.setTimeout(() => setStage('bsod'), 320));
      timers.push(window.setTimeout(() => setStage('poweroff'), 1820));
      timers.push(window.setTimeout(() => setStage('boot_hang'), 2180));
    } else {
      // Instant power-off black cut (0.45s) -> 5.0s frozen real brand boot logo hang
      timers.push(window.setTimeout(() => setStage('boot_hang'), 450));
    }

    // After ~5s hang -> violent glitch shatter with taunt line -> automatically closes back into boss fight!
    timers.push(
      window.setTimeout(() => {
        setStage('glitch_shatter');
        sfx.tamNguyetRoar();
      }, 5450)
    );
    timers.push(
      window.setTimeout(() => {
        completeRef.current();
      }, 7250)
    );

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [brand]);

  useEffect(() => {
    if (stage !== 'glitch_shatter') return;
    let alive = true;
    const id = window.setInterval(() => {
      if (!alive) return;
      setGlitchTick((v) => v + 1);
    }, 55);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [stage]);

  // Real downloaded "Powered by android" footer
  const PoweredByAndroidFooter = () => (
    <div
      style={{
        position: 'absolute',
        bottom: 34,
        left: 0,
        right: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        opacity: 0.92,
      }}
    >
      <div
        style={{
          fontSize: 11,
          color: '#9ca3af',
          letterSpacing: 1.8,
          fontFamily: 'system-ui, -apple-system, Roboto, sans-serif',
        }}
      >
        POWERED BY
      </div>
      <img
        src="/assets/boot/powered_android.png"
        alt="android"
        style={{ height: 34, width: 'auto', objectFit: 'contain', display: 'block' }}
      />
    </div>
  );

  // Authentic downloaded Windows 10/11 BSOD screenshot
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
          overflow: 'hidden',
        }}
      >
        <img
          src="/assets/boot/windows_bsod.png"
          alt="Windows BSOD"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            background: '#0078D7',
            display: 'block',
          }}
        />
      </div>
    );
  }

  // Pitch-black hardware power-off cut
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

  const isShatter = stage === 'glitch_shatter';
  const jx = isShatter ? ((glitchTick * 17) % 19) - 9 : 0;
  const jy = isShatter ? ((glitchTick * 13) % 13) - 6 : 0;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: isShatter && glitchTick % 3 === 0 ? '#18020d' : '#000000',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'none',
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fakeBootSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes fakeBootBar {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(65%); }
          100% { transform: translateX(220%); }
        }
      `}</style>

      {/* Main Official Downloaded Brand Boot Logo */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          transform: isShatter
            ? `translate(${jx}px, ${jy}px) skewX(${glitchTick % 2 === 0 ? 11 : -13}deg) scale(${glitchTick % 3 === 0 ? 1.08 : 0.96})`
            : 'none',
          filter: isShatter ? 'drop-shadow(-6px 0 #ff245b) drop-shadow(6px 0 #22d3ee) contrast(1.45)' : 'none',
        }}
      >
        {brand === 'samsung' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <img
              src="/assets/boot/samsung_logo.png"
              alt="SAMSUNG"
              style={{ width: 'min(260px, 64vw)', height: 'auto', display: 'block' }}
            />
            <div
              style={{
                fontFamily: 'system-ui, -apple-system, Roboto, sans-serif',
                fontSize: 'clamp(17px, 4vw, 24px)',
                fontWeight: 400,
                letterSpacing: '0.06em',
                color: '#e5e7eb',
                marginTop: -4,
              }}
            >
              Galaxy
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, marginTop: 22, opacity: 0.9 }}>
              <span style={{ fontSize: 12, color: '#cbd5e1', fontFamily: 'system-ui, Roboto, sans-serif' }}>Secured by</span>
              <img
                src="/assets/boot/samsung_knox.png"
                alt="Samsung Knox"
                style={{ height: 18, width: 'auto', display: 'block' }}
              />
            </div>
          </div>
        )}

        {brand === 'xiaomi' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
            <img
              src="/assets/boot/xiaomi_logo.png"
              alt="Xiaomi"
              style={{ width: 92, height: 92, objectFit: 'contain', display: 'block' }}
            />
            <img
              src="/assets/boot/xiaomi_hyperos.png"
              alt="Xiaomi HyperOS"
              style={{ width: 'min(210px, 56vw)', height: 'auto', display: 'block' }}
            />
          </div>
        )}

        {brand === 'apple' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40 }}>
            <img
              src="/assets/boot/apple_logo.png"
              alt="Apple"
              style={{ width: 78, height: 'auto', display: 'block' }}
            />
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                border: '3px solid rgba(255,255,255,0.18)',
                borderTopColor: 'rgba(255,255,255,0.88)',
                animation: 'fakeBootSpin 0.9s linear infinite',
              }}
            />
          </div>
        )}

        {brand === 'oppo' && (
          <img
            src="/assets/boot/oppo_logo.png"
            alt="OPPO"
            style={{ width: 'min(210px, 54vw)', height: 'auto', display: 'block' }}
          />
        )}

        {brand === 'oneplus' && (
          <img
            src="/assets/boot/oneplus_logo.png"
            alt="OnePlus"
            style={{ width: 'min(230px, 60vw)', height: 'auto', display: 'block' }}
          />
        )}

        {brand === 'vivo' && (
          <img
            src="/assets/boot/vivo_logo.png"
            alt="vivo"
            style={{ width: 'min(195px, 52vw)', height: 'auto', display: 'block' }}
          />
        )}

        {brand === 'pixel' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 36 }}>
            <img
              src="/assets/boot/pixel_g.png"
              alt="Google"
              style={{ width: 76, height: 76, objectFit: 'contain', display: 'block' }}
            />
            <div style={{ width: 146, height: 4, background: '#262626', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ width: '42%', height: '100%', background: '#ffffff', animation: 'fakeBootBar 1.6s ease-in-out infinite' }} />
            </div>
          </div>
        )}

        {brand === 'windows' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 58 }}>
            <img
              src="/assets/boot/windows_logo.png"
              alt="Windows"
              style={{ width: 92, height: 92, objectFit: 'contain', display: 'block' }}
            />
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                border: '4px solid rgba(255,255,255,0.16)',
                borderTopColor: '#ffffff',
                borderRightColor: '#ffffff',
                animation: 'fakeBootSpin 1.05s linear infinite',
              }}
            />
          </div>
        )}

        {brand === 'android' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <img
              src="/assets/boot/android_robot.png"
              alt="Android"
              style={{ width: 88, height: 'auto', display: 'block' }}
            />
            <img
              src="/assets/boot/powered_android.png"
              alt="android"
              style={{ height: 42, width: 'auto', display: 'block' }}
            />
          </div>
        )}
      </div>

      {/* Powered by Android footer for Android OEMs */}
      {(brand === 'samsung' || brand === 'xiaomi' || brand === 'oppo' || brand === 'oneplus' || brand === 'vivo') && (
        <PoweredByAndroidFooter />
      )}

      {/* Violent Code-Conflict Shatter pulling player back into boss arena — auto-closes! */}
      {isShatter && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              glitchTick % 2 === 0
                ? 'repeating-linear-gradient(0deg, rgba(255,20,84,0.24) 0 4px, rgba(0,0,0,0.84) 4px 10px)'
                : 'rgba(18, 2, 26, 0.78)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            textAlign: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              fontFamily: 'monospace',
              fontSize: 12,
              color: '#67ffcb',
              background: 'rgba(0,0,0,0.92)',
              border: '1px solid #ff245b',
              padding: '5px 12px',
            }}
          >
            {commandText || 'sudo dd if=/dev/tam_nguyet of=/dev/bootloader --force-brick'}
          </div>
          <div
            style={{
              fontSize: 'clamp(22px, 4.8vw, 38px)',
              fontWeight: 800,
              color: '#ff245b',
              textShadow: '-3px 0 #22d3ee, 3px 0 #f0abfc, 0 0 28px rgba(255,36,91,0.9)',
              transform: `translate(${-jx}px, ${jy}px)`,
              maxWidth: 720,
              lineHeight: 1.35,
            }}
          >
            {zalgoify('...TƯỞNG MÁY BỊ HỎNG LÀ THOÁT ĐƯỢC TA SAO?...', 1)}
          </div>
          <div style={{ fontFamily: 'monospace', fontSize: 13, color: '#f5d0fe', letterSpacing: 1.5 }}>
            [KERNEL_REATTACH :: KÉO LINH HỒN QUAY LẠI ĐẤU TRƯỜNG TAM NGUYỆT]
          </div>
        </div>
      )}
    </div>
  );
};
