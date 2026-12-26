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
  if (/oneplus|kb20|le21|ne22|cph24|cph25/.test(combined) && /oneplus/.test(combined)) {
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
  onComplete: () => void;
}

export const FakeBrickBootOverlay: React.FC<FakeBrickBootOverlayProps> = ({ commandText, onComplete }) => {
  const brand = useMemo(() => detectDeviceBrand(), []);
  const [stage, setStage] = useState<'poweroff' | 'bsod' | 'boot_hang' | 'glitch_shatter'>('poweroff');
  const [bsodPct, setBsodPct] = useState(0);
  const [glitchTick, setGlitchTick] = useState(0);
  const completeRef = React.useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    // Request fullscreen right as fake brick triggers (best-effort if allowed)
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
      timers.push(window.setTimeout(() => setStage('bsod'), 350));
      timers.push(window.setTimeout(() => setBsodPct(38), 750));
      timers.push(window.setTimeout(() => setBsodPct(87), 1200));
      timers.push(window.setTimeout(() => setBsodPct(100), 1550));
      timers.push(window.setTimeout(() => setStage('boot_hang'), 1850));
    } else {
      timers.push(window.setTimeout(() => setStage('boot_hang'), 450));
    }

    // Exact ~5s logo hang -> violent code-conflict shatter back into boss arena
    timers.push(
      window.setTimeout(() => {
        setStage('glitch_shatter');
        sfx.tamNguyetRoar();
      }, 5450)
    );
    timers.push(
      window.setTimeout(() => {
        completeRef.current();
      }, 6400)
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

  // Android footer shared by Samsung / Xiaomi / OPPO / Vivo / OnePlus / Android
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
        gap: 4,
        opacity: 0.9,
      }}
    >
      <div style={{ fontSize: 11, color: '#9ca3af', letterSpacing: 1.4, fontFamily: 'system-ui, -apple-system, Roboto, sans-serif' }}>
        POWERED BY
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <svg width="20" height="12" viewBox="0 0 28 16" fill="none">
          <path d="M4 14C4 8.5 8.5 5 14 5C19.5 5 24 8.5 24 14H4Z" fill="#3DDC84" />
          <line x1="8" y1="6" x2="5.5" y2="2" stroke="#3DDC84" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="20" y1="6" x2="22.5" y2="2" stroke="#3DDC84" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="10" cy="10.5" r="1.2" fill="#000" />
          <circle cx="18" cy="10.5" r="1.2" fill="#000" />
        </svg>
        <span
          style={{
            fontSize: 18,
            fontWeight: 500,
            color: '#ffffff',
            letterSpacing: -0.3,
            fontFamily: 'system-ui, -apple-system, Roboto, sans-serif',
          }}
        >
          android
        </span>
      </div>
    </div>
  );

  // Authentic Windows 10/11 BSOD stage
  if (stage === 'bsod') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: '#0078D7',
          color: '#ffffff',
          fontFamily: '"Segoe UI", system-ui, -apple-system, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '8vw',
          cursor: 'none',
          userSelect: 'none',
        }}
      >
        <div style={{ maxWidth: 740, width: '100%' }}>
          <div style={{ fontSize: 'clamp(72px, 11vw, 128px)', fontWeight: 300, lineHeight: 1.05, marginBottom: 24 }}>:(</div>
          <div style={{ fontSize: 'clamp(17px, 2.2vw, 25px)', fontWeight: 300, lineHeight: 1.45, marginBottom: 26 }}>
            Your device ran into a problem and needs to restart. We&apos;re just collecting some error info, and then we&apos;ll restart for you.
          </div>
          <div style={{ fontSize: 'clamp(17px, 2.2vw, 24px)', fontWeight: 300, marginBottom: 34 }}>{bsodPct}% complete</div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20 }}>
            <svg width="88" height="88" viewBox="0 0 21 21" style={{ background: '#ffffff', padding: 6, flexShrink: 0 }}>
              <rect x="1" y="1" width="6" height="6" fill="#0078D7" />
              <rect x="2" y="2" width="4" height="4" fill="#ffffff" />
              <rect x="3" y="3" width="2" height="2" fill="#0078D7" />
              <rect x="14" y="1" width="6" height="6" fill="#0078D7" />
              <rect x="15" y="2" width="4" height="4" fill="#ffffff" />
              <rect x="16" y="3" width="2" height="2" fill="#0078D7" />
              <rect x="1" y="14" width="6" height="6" fill="#0078D7" />
              <rect x="2" y="15" width="4" height="4" fill="#ffffff" />
              <rect x="3" y="16" width="2" height="2" fill="#0078D7" />
              <rect x="9" y="2" width="2" height="3" fill="#0078D7" />
              <rect x="9" y="8" width="3" height="3" fill="#0078D7" />
              <rect x="13" y="9" width="2" height="5" fill="#0078D7" />
              <rect x="9" y="14" width="4" height="2" fill="#0078D7" />
              <rect x="16" y="15" width="4" height="4" fill="#0078D7" />
            </svg>
            <div style={{ fontSize: 13, lineHeight: 1.6, opacity: 0.94 }}>
              <div>For more information about this issue and possible fixes, visit https://www.windows.com/stopcode</div>
              <div style={{ marginTop: 12 }}>If you call a support person, give them this info:</div>
              <div style={{ fontWeight: 600 }}>Stop code: CRITICAL_PROCESS_DIED (TAM_NGUYET_0x00EF)</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Pitch-black cut right when boss executes kernel brick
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

  // Brand-specific 1:1 authentic boot logo screen (with glitch shatter override at the end)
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
      {/* Inline keyframe animations for authentic OS boot spinners */}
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

      {/* Main Brand Logo Container */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          transform: isShatter ? `translate(${jx}px, ${jy}px) skewX(${glitchTick % 2 === 0 ? 11 : -13}deg) scale(${glitchTick % 3 === 0 ? 1.08 : 0.96})` : 'none',
          filter: isShatter ? 'drop-shadow(-6px 0 #ff245b) drop-shadow(6px 0 #22d3ee) contrast(1.45)' : 'none',
        }}
      >
        {brand === 'samsung' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
            <div
              style={{
                fontFamily: 'system-ui, -apple-system, Roboto, sans-serif',
                fontSize: 'clamp(34px, 8vw, 56px)',
                fontWeight: 800,
                letterSpacing: '0.16em',
                color: '#ffffff',
              }}
            >
              SAMSUNG
            </div>
            <div
              style={{
                fontFamily: 'system-ui, -apple-system, Roboto, sans-serif',
                fontSize: 'clamp(16px, 3.8vw, 24px)',
                fontWeight: 400,
                letterSpacing: '0.08em',
                color: '#e5e7eb',
                marginTop: -12,
              }}
            >
              Galaxy
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 18, opacity: 0.85 }}>
              <svg width="14" height="16" viewBox="0 0 16 18" fill="none">
                <rect x="2" y="8" width="12" height="9" rx="2" stroke="#d1d5db" strokeWidth="1.6" />
                <path d="M5 8V5.5C5 3.8 6.3 2.5 8 2.5C9.7 2.5 11 3.8 11 5.5V8" stroke="#d1d5db" strokeWidth="1.6" />
              </svg>
              <span style={{ fontSize: 13, color: '#d1d5db', fontFamily: 'system-ui, Roboto, sans-serif' }}>
                Secured by <strong>Knox</strong>
              </span>
            </div>
          </div>
        )}

        {brand === 'xiaomi' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
            <div
              style={{
                width: 82,
                height: 82,
                borderRadius: 24,
                background: '#FF6900',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="48" height="32" viewBox="0 0 48 32" fill="none">
                <path
                  d="M4 30V6H22C26.5 6 29 8.5 29 13V30H22V14C22 12.2 21 11.5 19.2 11.5H11V30H4ZM13.5 16H19.5V30H13.5V16ZM35 6H42V30H35V6Z"
                  fill="#ffffff"
                />
              </svg>
            </div>
            <div style={{ fontFamily: 'system-ui, Roboto, sans-serif', fontSize: 20, fontWeight: 500, color: '#f3f4f6', letterSpacing: 1 }}>
              Xiaomi <span style={{ fontWeight: 300, color: '#d1d5db' }}>HyperOS</span>
            </div>
          </div>
        )}

        {brand === 'apple' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 38 }}>
            <svg width="74" height="88" viewBox="0 0 170 170" fill="#ffffff">
              <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.13-1.9-14.34-6.08-3.69-3.03-7.61-7.82-11.77-14.37-5.03-7.79-9.13-16.82-12.3-27.09-3.18-10.27-4.76-20.13-4.76-29.59 0-11.05 2.77-20.56 8.31-28.53 5.54-7.97 12.63-12.1 21.28-12.39 4.35 0 9.83 1.46 16.43 4.39 6.6 2.93 10.85 4.42 12.75 4.48 1.45 0 5.99-1.74 13.62-5.21 7.63-3.48 14.07-4.92 19.32-4.33 14.3 1.15 25.04 6.79 32.22 16.92-12.8 7.77-19.12 18.67-18.96 32.7.15 10.92 4.14 20 11.98 27.24 3.55 3.35 7.72 5.94 12.51 7.77-.99 3.04-2.06 5.97-3.22 8.78zM119.22 31.01c0 8.46-3.09 16.36-9.27 23.69-7.45 8.71-16.47 13.73-26.27 12.94-.13-1.02-.2-2.09-.2-3.22 0-8.11 3.53-16.79 10.59-24.79 3.37-3.87 7.65-7.08 12.84-9.64 5.19-2.55 10.1-3.97 14.74-4.24.14 1.78.2 3.53.2 5.26z" />
            </svg>
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                border: '3px solid rgba(255,255,255,0.18)',
                borderTopColor: 'rgba(255,255,255,0.88)',
                animation: 'fakeBootSpin 0.9s linear infinite',
              }}
            />
          </div>
        )}

        {brand === 'oppo' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                fontFamily: 'system-ui, Roboto, sans-serif',
                fontSize: 'clamp(42px, 10vw, 66px)',
                fontWeight: 600,
                letterSpacing: '0.08em',
                color: '#1EA362',
              }}
            >
              oppo
            </div>
          </div>
        )}

        {brand === 'oneplus' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 68,
                height: 68,
                border: '5px solid #EB0028',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#EB0028',
                fontSize: 36,
                fontWeight: 700,
                fontFamily: 'system-ui, sans-serif',
              }}
            >
              1+
            </div>
            <div style={{ color: '#ffffff', letterSpacing: 4, fontSize: 16, fontFamily: 'system-ui, sans-serif' }}>ONEPLUS</div>
          </div>
        )}

        {brand === 'vivo' && (
          <div
            style={{
              fontFamily: 'system-ui, Roboto, sans-serif',
              fontSize: 'clamp(44px, 10vw, 68px)',
              fontWeight: 600,
              letterSpacing: '0.06em',
              color: '#415FFF',
            }}
          >
            vivo
          </div>
        )}

        {brand === 'pixel' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 36 }}>
            <svg width="72" height="72" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <div style={{ width: 140, height: 4, background: '#262626', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ width: '42%', height: '100%', background: '#ffffff', animation: 'fakeBootBar 1.6s ease-in-out infinite' }} />
            </div>
          </div>
        )}

        {brand === 'windows' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 58 }}>
            <svg width="88" height="88" viewBox="0 0 88 88" fill="#00ADEF">
              <rect x="0" y="0" width="41" height="41" />
              <rect x="47" y="0" width="41" height="41" />
              <rect x="0" y="47" width="41" height="41" />
              <rect x="47" y="47" width="41" height="41" />
            </svg>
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
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
            <svg width="86" height="54" viewBox="0 0 28 16" fill="none">
              <path d="M4 14C4 8.5 8.5 5 14 5C19.5 5 24 8.5 24 14H4Z" fill="#3DDC84" />
              <line x1="8" y1="6" x2="5.5" y2="2" stroke="#3DDC84" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="20" y1="6" x2="22.5" y2="2" stroke="#3DDC84" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="10" cy="10.5" r="1.2" fill="#000" />
              <circle cx="18" cy="10.5" r="1.2" fill="#000" />
            </svg>
            <div style={{ fontSize: 28, fontWeight: 500, color: '#ffffff', fontFamily: 'system-ui, Roboto, sans-serif' }}>
              android
            </div>
          </div>
        )}
      </div>

      {/* Powered by Android footer for Android OEMs */}
      {(brand === 'samsung' || brand === 'xiaomi' || brand === 'oppo' || brand === 'oneplus' || brand === 'vivo') && (
        <PoweredByAndroidFooter />
      )}

      {/* Violent Code-Conflict Shatter pulling player back into Tam Nguyệt boss fight */}
      {isShatter && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              glitchTick % 2 === 0
                ? 'repeating-linear-gradient(0deg, rgba(255,20,84,0.22) 0 4px, rgba(0,0,0,0.82) 4px 10px)'
                : 'rgba(18, 2, 26, 0.72)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            textAlign: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              fontFamily: 'monospace',
              fontSize: 12,
              color: '#67ffcb',
              background: 'rgba(0,0,0,0.9)',
              border: '1px solid #ff245b',
              padding: '4px 10px',
            }}
          >
            {commandText || 'sudo dd if=/dev/tam_nguyet of=/dev/bootloader --hijack'}
          </div>
          <div
            style={{
              fontSize: 'clamp(20px, 4.5vw, 34px)',
              fontWeight: 800,
              color: '#ff245b',
              textShadow: '-3px 0 #22d3ee, 3px 0 #f0abfc, 0 0 24px rgba(255,36,91,0.85)',
              transform: `translate(${-jx}px, ${jy}px)`,
              maxWidth: 680,
              lineHeight: 1.35,
            }}
          >
            {zalgoify('...NGƯƠI TƯỞNG TẮT MÁY LÀ THOÁT ĐƯỢC TA SAO?...', 1)}
          </div>
          <div style={{ fontFamily: 'monospace', fontSize: 13, color: '#f5d0fe', letterSpacing: 1.5 }}>
            [KERNEL_REATTACH :: PULLING SOUL BACK TO BLOOD MOON ARENA]
          </div>
        </div>
      )}
    </div>
  );
};
