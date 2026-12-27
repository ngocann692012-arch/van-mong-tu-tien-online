import React, { useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

export type PvpCutsceneTheme =
  | 'vuonglam'
  | 'huyetnhan'
  | 'thanhhuyen'
  | 'ultraman'
  | 'band'
  | 'xianxia';

export interface PvpSkillCutscenePayload {
  id: number;
  theme: PvpCutsceneTheme;
  skillName: string;
  casterName: string;
  skinLabel: string;
  accent: string;
  isOpponent: boolean;
}

const THEME_CONFIG: Record<
  PvpCutsceneTheme,
  { src: string; primary: string; secondary: string; sparkColors: string[]; bannerTag: string }
> = {
  vuonglam: {
    src: '/assets/cutscenes/pvp_cut_vuonglam.webp',
    primary: '#dc143c',
    secondary: '#ffd166',
    sparkColors: ['#ff1e42', '#9b0924', '#ffd166', '#ffffff'],
    bannerTag: 'CỔ THẦN HUYẾT ĐẠO · TUYỆT KỸ',
  },
  huyetnhan: {
    src: '/assets/cutscenes/pvp_cut_huyetnhan.webp',
    primary: '#e11d48',
    secondary: '#f59e0b',
    sparkColors: ['#fb2454', '#f59e0b', '#fecdd3', '#7f1d1d'],
    bannerTag: 'HUYẾT NHÃN NHÃN GIỚI · TUYỆT KỸ',
  },
  thanhhuyen: {
    src: '/assets/cutscenes/pvp_cut_thanhhuyen.webp',
    primary: '#2dd4bf',
    secondary: '#c4b5fd',
    sparkColors: ['#5eead4', '#14b8a6', '#ddd6fe', '#ffffff'],
    bannerTag: 'CỬU THIÊN THANH LONG · TUYỆT KỸ',
  },
  ultraman: {
    src: '/assets/cutscenes/pvp_cut_ultraman.webp',
    primary: '#38bdf8',
    secondary: '#ef4444',
    sparkColors: ['#7dd3fc', '#ffffff', '#38bdf8', '#f87171'],
    bannerTag: 'QUANG MINH CHI CỰ NHÂN · SPACIUM',
  },
  band: {
    src: '/assets/cutscenes/pvp_cut_band.webp',
    primary: '#f43f8e',
    secondary: '#facc15',
    sparkColors: ['#f472b6', '#facc15', '#38bdf8', '#ffffff'],
    bannerTag: 'LIVE STAGE OVERDRIVE · ENCORE',
  },
  xianxia: {
    src: '/assets/cutscenes/pvp_cut_xianxia.webp',
    primary: '#67e8f9',
    secondary: '#f5c451',
    sparkColors: ['#67e8f9', '#ffe28a', '#ffffff', '#818cf8'],
    bannerTag: 'ĐẠI ĐẠO TUYỆT KỸ · PHÁ THIÊN',
  },
};

export function resolvePvpCutsceneTheme(skinId?: string, vfxKind?: string): PvpCutsceneTheme {
  if (skinId === 'special_vuonglam' || vfxKind === 'vl_huyet_long') return 'vuonglam';
  if (skinId === 'special_huyetnhan' || vfxKind === 'than_long') return 'huyetnhan';
  if (skinId === 'special_thanhhuyen' || vfxKind === 'ngoclong_ulti') return 'thanhhuyen';
  if (skinId === 'special_ultraman' || vfxKind === 'ultraman_beam') return 'ultraman';
  if (
    skinId === 'admin_yui' ||
    skinId === 'special_mio' ||
    vfxKind === 'guitar_encore' ||
    vfxKind === 'mio_amp_drop'
  ) {
    return 'band';
  }
  return 'xianxia';
}

const TOTAL_MS = 1850;

interface Props {
  cutscene: PvpSkillCutscenePayload;
  onFinish: () => void;
}

export const PvpSkillCutsceneOverlay: React.FC<Props> = ({ cutscene, onFinish }) => {
  const cfg = THEME_CONFIG[cutscene.theme] || THEME_CONFIG.xianxia;
  const [elapsedMs, setElapsedMs] = useState(0);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    sfx.pvpCutsceneSlam(cutscene.theme);
    const startedAt = performance.now();
    let done = false;
    let raf = 0;

    const sparks = Array.from({ length: 56 }, (_, i) => {
      const ang = (Math.PI * 2 * i) / 56 + (Math.random() - 0.5) * 0.2;
      return {
        ang,
        spd: 0.45 + Math.random() * 1.15,
        size: 3 + (i % 4) * 1.8,
        offset: Math.random() * 0.3,
        colorIdx: i % cfg.sparkColors.length,
      };
    });

    const tick = (now: number) => {
      const ms = now - startedAt;
      setElapsedMs(ms);

      const cv = fxCanvasRef.current;
      if (cv) {
        const w = cv.width;
        const h = cv.height;
        const ctx = cv.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, w, h);
          const cx = w * 0.5;
          const cy = h * 0.48;
          const t = Math.min(1, ms / TOTAL_MS);

          // 1) Blinding diagonal slash-in flash (0..240ms)
          if (ms < 240) {
            const fp = 1 - ms / 240;
            ctx.save();
            ctx.fillStyle = `rgba(255, 255, 255, ${(fp * 0.82).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
            // Blazing slash core streak
            ctx.strokeStyle = cfg.primary;
            ctx.lineWidth = 34 * fp;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.85);
            ctx.lineTo(w, h * 0.15);
            ctx.stroke();
            ctx.restore();
          }

          // 2) High-speed radial manga impact speedlines!
          const lineAlpha = t < 0.8 ? 0.5 : Math.max(0, (1 - t) * 2.5);
          ctx.save();
          ctx.translate(cx, cy);
          for (let i = 0; i < 44; i++) {
            const a = (i / 44) * Math.PI * 2 + Math.sin(ms * 0.02 + i) * 0.025;
            const innerR = 175 + ((i * 53 + Math.floor(ms * 0.8)) % 140);
            const outerR = Math.max(w, h) * 0.85;
            ctx.strokeStyle = i % 4 === 0 ? cfg.secondary : i % 2 === 0 ? cfg.primary : '#ffffff';
            ctx.globalAlpha = (i % 3 === 0 ? 0.42 : 0.22) * lineAlpha;
            ctx.lineWidth = i % 5 === 0 ? 3.2 : 1.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
            ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
            ctx.stroke();
          }
          ctx.restore();

          // 3) Bursting directional kinetic sparks & shockwave ring
          if (ms >= 100 && ms < 1450) {
            const spT = (ms - 100) / 1350;
            // Expanding shockwave ring
            if (spT < 0.45) {
              const rp = spT / 0.45;
              ctx.save();
              ctx.strokeStyle = cfg.secondary;
              ctx.globalAlpha = Math.max(0, 1 - rp) * 0.85;
              ctx.lineWidth = 10 * (1 - rp) + 2;
              ctx.beginPath();
              ctx.arc(cx, cy, 40 + rp * w * 0.55, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            for (const s of sparks) {
              const p = Math.max(0, spT * s.spd - s.offset);
              if (p <= 0 || p > 1.2) continue;
              const r = p * w * 0.62;
              const sx = cx + Math.cos(s.ang) * r;
              const sy = cy + Math.sin(s.ang) * r;
              ctx.fillStyle = cfg.sparkColors[s.colorIdx];
              ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
              ctx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
            }
          }

          // 4) Outgoing kinetic shatter-flash (1520..1850ms)
          if (ms > 1520) {
            const outP = (ms - 1520) / (TOTAL_MS - 1520);
            const peak = outP < 0.35 ? outP / 0.35 : 1 - (outP - 0.35) / 0.65;
            ctx.fillStyle = `rgba(255, 255, 255, ${(Math.max(0, peak) * 0.52).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
          }
        }
      }

      if (ms >= TOTAL_MS) {
        if (!done) {
          done = true;
          onFinish();
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cutscene.id, cutscene.theme, cfg, onFinish]);

  // Compute dynamic clip-path wipe, zoom-punch, and shake
  const enterP = Math.min(1, elapsedMs / 170);
  const exitP = elapsedMs > 1520 ? Math.min(1, (elapsedMs - 1520) / (TOTAL_MS - 1520)) : 0;
  const opacity = exitP > 0 ? Math.max(0, 1 - exitP) : Math.min(1, enterP * 1.4);

  const shakeDecay = Math.max(0, 1 - elapsedMs / 520);
  const shakeX = Math.sin(elapsedMs * 0.19) * shakeDecay * 18;
  const shakeY = Math.cos(elapsedMs * 0.23) * shakeDecay * 14;
  const imgScale = 1.26 - Math.min(0.2, (elapsedMs / 1400) * 0.2) + shakeDecay * 0.05;
  const imgRot = -1.6 + (elapsedMs / TOTAL_MS) * 2.4;

  const titleSlide = elapsedMs < 240 ? (1 - elapsedMs / 240) * -90 : 0;
  const borderAccent = cutscene.isOpponent ? '#ff2454' : cfg.primary;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 175,
        pointerEvents: 'none',
        overflow: 'hidden',
        opacity,
        background: '#05030a',
        fontFamily: 'var(--font-pixel), monospace',
      }}
    >
      {/* Fullscreen Nano Banana Anime Ultimate Artwork */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          clipPath:
            enterP < 1
              ? `polygon(0 ${Math.round(50 - 50 * enterP)}%, 100% ${Math.round(35 - 35 * enterP)}%, 100% ${Math.round(65 + 35 * enterP)}%, 0 ${Math.round(50 + 50 * enterP)}%)`
              : 'none',
        }}
      >
        <img
          src={cfg.src}
          alt={cutscene.skillName}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0) scale(${imgScale.toFixed(4)}) rotate(${imgRot.toFixed(2)}deg)`,
            filter: `contrast(1.14) saturate(1.22) brightness(${shakeDecay > 0.4 ? 1.18 : 1.04})`,
            willChange: 'transform, filter',
          }}
        />
      </div>

      {/* 60fps Radial Speedlines, Shockwave & Sparks Canvas */}
      <canvas
        ref={fxCanvasRef}
        width={960}
        height={540}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      />

      {/* Dramatic Rim Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at 50% 45%, rgba(0,0,0,0) 42%, rgba(5, 2, 12, 0.78) 100%)`,
          boxShadow: `inset 0 0 65px ${borderAccent}88`,
        }}
      />

      {/* Top Cinema Letterbox Bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 'clamp(34px, 8vh, 62px)',
          background: '#040208',
          borderBottom: `3px solid ${borderAccent}`,
          boxShadow: `0 0 24px ${borderAccent}aa`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 clamp(14px, 4vw, 36px)',
        }}
      >
        <span
          style={{
            fontSize: 'clamp(10px, 1.5vw, 13px)',
            fontWeight: 800,
            letterSpacing: 2,
            color: cutscene.isOpponent ? '#ff6b8b' : cfg.secondary,
          }}
        >
          {cutscene.isOpponent ? '⚠ ĐỐI THỦ KHAI MỞ TUYỆT KỸ!!' : cfg.bannerTag}
        </span>
        <span
          style={{
            fontSize: 'clamp(10px, 1.4vw, 12px)',
            fontWeight: 700,
            color: '#e2e8f0',
            letterSpacing: 1,
          }}
        >
          PVP ULTIMATE BURST
        </span>
      </div>

      {/* Bottom Cinema Letterbox Bar + Giant Anime Skill Slam */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 'clamp(76px, 16vh, 128px)',
          background: 'linear-gradient(180deg, rgba(6, 3, 14, 0.88) 0%, #040208 42%)',
          borderTop: `3px solid ${borderAccent}`,
          boxShadow: `0 0 28px ${borderAccent}aa`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6px 16px',
          transform: `translate3d(${titleSlide.toFixed(1)}px, 0, 0)`,
        }}
      >
        <div
          style={{
            fontSize: 'clamp(10px, 1.6vw, 14px)',
            fontWeight: 700,
            letterSpacing: 1.8,
            color: cfg.secondary,
            textTransform: 'uppercase',
            marginBottom: 2,
          }}
        >
          {cutscene.casterName} · {cutscene.skinLabel}
        </div>
        <div
          style={{
            fontSize: 'clamp(24px, 5.4vw, 54px)',
            fontWeight: 900,
            letterSpacing: 'clamp(2px, 0.8vw, 8px)',
            color: '#ffffff',
            textTransform: 'uppercase',
            textShadow: `0 4px 0 #090412, -2px 0 0 ${cfg.primary}, 2px 0 0 ${cfg.secondary}, 0 0 26px ${cfg.primary}`,
            lineHeight: 1.05,
            textAlign: 'center',
          }}
        >
          {cutscene.skillName}!!
        </div>
      </div>
    </div>
  );
};
