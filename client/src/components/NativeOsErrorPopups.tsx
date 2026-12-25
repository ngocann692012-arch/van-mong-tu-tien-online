import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

type ClientOsKind = 'windows10' | 'android_chrome' | 'ios' | 'macos';

function detectClientOs(): { os: ClientOsKind; isDark: boolean; host: string } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { os: 'windows10', isDark: false, host: 'van-mong-tu-tien.vanmongtutien.workers.dev' };
  }
  const ua = navigator.userAgent || '';
  const isDark = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const host = window.location.host || 'van-mong-tu-tien.vanmongtutien.workers.dev';
  const isTouch = (navigator.maxTouchPoints || 0) > 0 || window.innerWidth <= 900;

  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1)) {
    return { os: 'ios', isDark, host };
  }
  if (/Android/i.test(ua) || (isTouch && /Mobile|Chrome|CriOS/i.test(ua))) {
    return { os: 'android_chrome', isDark, host };
  }
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return { os: 'macos', isDark, host };
  }
  return { os: 'windows10', isDark, host };
}

/** 1:1 SVG Trace of the iconic Windows 10 Critical Error Icon (imageres.dll red glossy circle + white beveled X) */
const Win10CriticalIcon: React.FC = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" style={{ flexShrink: 0, display: 'block' }} aria-hidden="true">
    <defs>
      <linearGradient id="w10_rim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#8d8d8d" />
        <stop offset="50%" stopColor="#c8c8c8" />
        <stop offset="100%" stopColor="#777777" />
      </linearGradient>
      <radialGradient id="w10_red" cx="42%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#f35f5f" />
        <stop offset="48%" stopColor="#d21818" />
        <stop offset="100%" stopColor="#920606" />
      </radialGradient>
      <linearGradient id="w10_gloss" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="rgba(255,255,255,0.58)" />
        <stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
      </linearGradient>
    </defs>
    {/* Metallic outer border + white inner bezel matching Win10 Application Error */}
    <circle cx="16" cy="16" r="15" fill="url(#w10_rim)" />
    <circle cx="16" cy="16" r="13.8" fill="#ffffff" />
    <circle cx="16" cy="16" r="12.5" fill="url(#w10_red)" />
    {/* Glossy upper dome highlight */}
    <ellipse cx="16" cy="10.2" rx="9.2" ry="5.2" fill="url(#w10_gloss)" />
    {/* Soft shadow under X */}
    <path
      d="M11.3 10.6 L16 15.3 L20.7 10.6 L22.4 12.3 L17.7 17 L22.4 21.7 L20.7 23.4 L16 18.7 L11.3 23.4 L9.6 21.7 L14.3 17 L9.6 12.3 Z"
      fill="rgba(70,0,0,0.45)"
    />
    {/* Crisp white X */}
    <path
      d="M11.3 9.7 L16 14.4 L20.7 9.7 L22.4 11.4 L17.7 16.1 L22.4 20.8 L20.7 22.5 L16 17.8 L11.3 22.5 L9.6 20.8 L14.3 16.1 L9.6 11.4 Z"
      fill="#ffffff"
    />
  </svg>
);

/** Crisp thin 1px Windows 10 titlebar Close (×) glyph */
const Win10CloseGlyph: React.FC<{ color: string }> = ({ color }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M0.5 0.5 L9.5 9.5 M9.5 0.5 L0.5 9.5" stroke={color} strokeWidth="1.05" strokeLinecap="square" />
  </svg>
);

interface Props {
  activeUntil: number;
  inGlitchWorld: boolean;
}

export const NativeOsErrorPopups: React.FC<Props> = ({ activeUntil, inGlitchWorld }) => {
  const [now, setNow] = useState(() => Date.now());
  const waveStartRef = useRef<number>(0);
  const lastUntilRef = useRef<number>(0);

  const isActive = inGlitchWorld && activeUntil > now;

  // Record start timestamp of each new /spawn_err_box wave so dialogs cascade realistically & auto-close
  if (activeUntil !== lastUntilRef.current) {
    if (activeUntil > Date.now() && (lastUntilRef.current <= Date.now() || activeUntil > lastUntilRef.current + 1200)) {
      waveStartRef.current = Date.now();
      sfx.unknownCmd();
    }
    lastUntilRef.current = activeUntil;
  }

  useEffect(() => {
    if (!inGlitchWorld || activeUntil <= Date.now()) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= activeUntil + 60) {
        window.clearInterval(id);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [activeUntil, inGlitchWorld]);

  const env = useMemo(() => detectClientOs(), []);
  if (!isActive) return null;

  const elapsed = Math.max(0, now - (waveStartRef.current || now));
  const showCount = elapsed >= 760 ? 3 : elapsed >= 360 ? 2 : 1;

  // ==================== 1. WINDOWS 10 PC DIALOGS (1:1 TRACED) ====================
  if (env.os === 'windows10') {
    const winDialogs = [
      {
        title: 'chrome.exe - Application Error',
        blueBar: true,
        offsetX: -12,
        offsetY: -28,
        lines: [
          'The instruction at 0x00007FF9A4E031B referenced memory at 0x0000000000000000. The memory could not be read.',
          '',
          'Click on OK to terminate the program',
          'Click on CANCEL to debug the program',
        ],
        buttons: ['OK', 'Cancel'],
      },
      {
        title: 'Microsoft Windows',
        blueBar: false,
        offsetX: 34,
        offsetY: 22,
        lines: [
          'The application is not responding. The program may respond again if you wait.',
          '',
          'Do you want to end this process?',
        ],
        buttons: ['End process', 'Cancel'],
      },
      {
        title: 'System Error',
        blueBar: true,
        offsetX: -54,
        offsetY: 66,
        lines: [
          'A fatal exception 0xC0000005 has occurred in unknown_entity.dll.',
          'The system cannot verify process integrity for this window.',
        ],
        buttons: ['OK'],
      },
    ].slice(0, showCount);

    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 185,
          pointerEvents: 'none',
          userSelect: 'none',
          fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
          WebkitFontSmoothing: 'auto',
        }}
      >
        {winDialogs.map((dlg, idx) => (
          <div
            key={idx}
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              width: 446,
              maxWidth: '92vw',
              transform: `translate(calc(-50% + ${dlg.offsetX}px), calc(-50% + ${dlg.offsetY}px))`,
              background: '#ffffff',
              border: `1px solid ${dlg.blueBar ? '#2b88d8' : '#1883d7'}`,
              borderRadius: 0,
              boxShadow: '0 12px 34px rgba(0, 0, 0, 0.44), 0 2px 6px rgba(0, 0, 0, 0.24)',
              color: '#000000',
              fontFamily: '"Segoe UI", Tahoma, sans-serif',
              fontSize: 12,
              lineHeight: 1.42,
              textAlign: 'left',
              letterSpacing: 0,
              pointerEvents: 'none',
            }}
          >
            {/* Exact Windows 10 30px Title Bar */}
            <div
              style={{
                height: 30,
                background: dlg.blueBar ? '#2b88d8' : '#ffffff',
                color: dlg.blueBar ? '#ffffff' : '#000000',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingLeft: 10,
                fontSize: 12,
                fontWeight: 400,
              }}
            >
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {dlg.title}
              </span>
              <div
                style={{
                  width: 46,
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Win10CloseGlyph color={dlg.blueBar ? '#ffffff' : '#111111'} />
              </div>
            </div>

            {/* Body with 1:1 Traced Red Circle X Icon */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 14,
                padding: '22px 24px 24px 22px',
                background: '#ffffff',
                minHeight: 74,
              }}
            >
              <Win10CriticalIcon />
              <div style={{ flex: 1, fontSize: 12, color: '#000000', lineHeight: 1.45 }}>
                {dlg.lines.map((ln, li) =>
                  ln === '' ? (
                    <div key={li} style={{ height: 10 }} />
                  ) : (
                    <div key={li}>{ln}</div>
                  )
                )}
              </div>
            </div>

            {/* Exact Windows 10 #f0f0f0 Footer Strip + Focused Button with Dotted Inner Ring */}
            <div
              style={{
                height: 46,
                background: '#f0f0f0',
                borderTop: '1px solid #dfdfdf',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 8,
                padding: '0 12px',
              }}
            >
              {dlg.buttons.map((label, bi) => {
                const isPrimary = bi === 0;
                return (
                  <div
                    key={label}
                    style={{
                      minWidth: 78,
                      height: 24,
                      padding: '0 12px',
                      background: '#e1e1e1',
                      border: isPrimary ? '1px solid #0078d7' : '1px solid #adadad',
                      boxShadow: isPrimary ? 'inset 0 0 0 1px #0078d7' : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      color: '#000000',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span
                      style={{
                        padding: '0 8px',
                        border: isPrimary ? '1px dotted #000000' : '1px solid transparent',
                        lineHeight: '16px',
                      }}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ==================== 2. ANDROID CHROME MOBILE DIALOG (MATERIAL 3 1:1 TRACED) ====================
  if (env.os === 'android_chrome') {
    const dark = env.isDark;
    const bg = dark ? '#2b2d30' : '#e9eef6';
    const titleCol = dark ? '#e8eaed' : '#1f1f1f';
    const bodyCol = dark ? '#bdc1c6' : '#444746';
    const pillBg = dark ? '#8ab4f8' : '#0b57d0';
    const pillText = dark ? '#202124' : '#ffffff';
    const ghostText = dark ? '#8ab4f8' : '#0b57d0';

    const chromeDialogs = [
      {
        title: 'Trang không phản hồi',
        body: 'Bạn có thể đợi trang phản hồi hoặc thoát khỏi trang này.',
        secondary: 'Thoát',
        primary: 'Đợi',
        offsetY: -10,
      },
      {
        title: `${env.host} cho biết`,
        body: 'Lỗi bộ nhớ trình duyệt (STATUS_ACCESS_VIOLATION). Không thể ngắt tiến trình đang chạy.',
        secondary: null,
        primary: 'OK',
        offsetY: 22,
      },
    ].slice(0, showCount >= 2 ? 2 : 1);

    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 185,
          background: 'rgba(0, 0, 0, 0.34)',
          pointerEvents: 'none',
          userSelect: 'none',
          fontFamily: '"Roboto", "Noto Sans", system-ui, -apple-system, sans-serif',
        }}
      >
        {chromeDialogs.map((dlg, idx) => (
          <div
            key={idx}
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              width: 'min(312px, 84vw)',
              transform: `translate(-50%, calc(-50% + ${dlg.offsetY}px))`,
              background: bg,
              borderRadius: 28,
              padding: '24px 24px 20px 24px',
              boxShadow: dark
                ? '0 14px 36px rgba(0, 0, 0, 0.68), 0 2px 8px rgba(0, 0, 0, 0.45)'
                : '0 10px 30px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.14)',
              color: titleCol,
              fontFamily: '"Roboto", "Noto Sans", system-ui, sans-serif',
              textAlign: 'left',
              boxSizing: 'border-box',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                fontSize: idx === 0 ? 20 : 17,
                fontWeight: 500,
                lineHeight: 1.32,
                color: titleCol,
                marginBottom: 12,
                wordBreak: 'break-word',
              }}
            >
              {dlg.title}
            </div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 400,
                lineHeight: 1.45,
                color: bodyCol,
                marginBottom: 22,
              }}
            >
              {dlg.body}
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {dlg.secondary && (
                <div
                  style={{
                    height: 38,
                    padding: '0 16px',
                    borderRadius: 19,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 14,
                    fontWeight: 500,
                    color: ghostText,
                  }}
                >
                  {dlg.secondary}
                </div>
              )}
              <div
                style={{
                  height: 38,
                  minWidth: 68,
                  padding: '0 20px',
                  borderRadius: 19,
                  background: pillBg,
                  color: pillText,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  fontWeight: 500,
                }}
              >
                {dlg.primary}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ==================== 3. iOS SAFARI / iPHONE (UIAlertController) ====================
  if (env.os === 'ios') {
    const dark = env.isDark;
    const bg = dark ? 'rgba(38, 38, 40, 0.92)' : 'rgba(242, 242, 247, 0.94)';
    const divCol = dark ? 'rgba(84, 84, 88, 0.65)' : 'rgba(60, 60, 67, 0.29)';
    const textCol = dark ? '#ffffff' : '#000000';
    const accent = dark ? '#0a84ff' : '#007aff';

    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 185,
          background: 'rgba(0, 0, 0, 0.28)',
          pointerEvents: 'none',
          userSelect: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
        }}
      >
        <div
          style={{
            width: 270,
            background: bg,
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            borderRadius: 14,
            overflow: 'hidden',
            textAlign: 'center',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.35)',
          }}
        >
          <div style={{ padding: '19px 16px 17px' }}>
            <div style={{ fontSize: 17, fontWeight: 600, color: textCol, lineHeight: 1.28, marginBottom: 4 }}>
              Trang web gặp sự cố
            </div>
            <div style={{ fontSize: 13, fontWeight: 400, color: textCol, lineHeight: 1.35, opacity: 0.92 }}>
              Đã xảy ra lỗi lặp lại với “{env.host}”. Trình duyệt không thể tải lại bộ nhớ trang.
            </div>
          </div>
          <div style={{ display: 'flex', borderTop: `0.5px solid ${divCol}`, height: 44 }}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 17,
                fontWeight: 400,
                color: accent,
                borderRight: `0.5px solid ${divCol}`,
              }}
            >
              Đóng
            </div>
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 17,
                fontWeight: 600,
                color: accent,
              }}
            >
              Tải lại
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 4. macOS DESKTOP (NSAlert) ====================
  const macDark = env.isDark;
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 185,
        pointerEvents: 'none',
        userSelect: 'none',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
      }}
    >
      {[0, 1].slice(0, showCount >= 2 ? 2 : 1).map((idx) => (
        <div
          key={idx}
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            width: 264,
            transform: `translate(calc(-50% + ${idx * 26}px), calc(-50% + ${idx * 30}px))`,
            background: macDark ? 'rgba(42, 42, 44, 0.96)' : 'rgba(246, 246, 246, 0.96)',
            backdropFilter: 'blur(20px)',
            border: macDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(0,0,0,0.14)',
            borderRadius: 12,
            padding: '20px 16px 16px',
            boxShadow: '0 18px 42px rgba(0, 0, 0, 0.42)',
            textAlign: 'center',
            color: macDark ? '#ffffff' : '#1d1d1f',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <Win10CriticalIcon />
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
            {idx === 0 ? 'Google Chrome quit unexpectedly.' : 'Page Unresponsive'}
          </div>
          <div style={{ fontSize: 11, lineHeight: 1.4, opacity: 0.82, marginBottom: 16 }}>
            {idx === 0
              ? 'Exception Type: EXC_BAD_ACCESS (SIGSEGV) at 0x0000000000000000.'
              : 'You can wait for the page to become responsive or exit.'}
          </div>
          <div
            style={{
              height: 26,
              borderRadius: 6,
              background: '#007aff',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            OK
          </div>
        </div>
      ))}
    </div>
  );
};
