import React, { useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

export interface BackroomsCutscenePayload {
  mode: 'enter' | 'escape';
  rewardSummary?: {
    titleName: string;
    spiritStones: number;
    immortalJade: number;
    distanceChunks: number;
  };
}

interface CutsceneShot {
  id: string;
  src: string;
  durationMs: number;
  tag: string;
  subtitle: string;
  cue: 'fracture' | 'plunge' | 'impact' | 'labyrinth' | 'escape';
  motion: 'push_rumble' | 'vertigo_fall' | 'impact_slam' | 'labyrinth_pan' | 'escape_bloom';
  titleSlam?: { main: string; sub: string; accent: string };
}

const ENTER_SHOTS: CutsceneShot[] = [
  {
    id: 'fracture',
    src: '/assets/cutscenes/cutscene_br_1_fracture.webp',
    durationMs: 3600,
    tag: 'CHƯƠNG ẨN // KHE NỨT THỰC TẠI',
    subtitle: 'Linh lực bạo phát tại góc khuất Dược Viên... nền đá cổ bỗng rạn vỡ thành một khe nứt không thuộc về tam giới.',
    cue: 'fracture',
    motion: 'push_rumble',
  },
  {
    id: 'plunge',
    src: '/assets/cutscenes/cutscene_br_2_fall.webp',
    durationMs: 3400,
    tag: 'ERROR 0x00 // NOCLIP DETECTED',
    subtitle: 'Chân không còn chạm đất — không gian vỡ vụn kéo ngươi rơi thẳng ra khỏi ranh giới của thực tại...',
    cue: 'plunge',
    motion: 'vertigo_fall',
  },
  {
    id: 'impact',
    src: '/assets/cutscenes/cutscene_br_3_impact.webp',
    durationMs: 3600,
    tag: 'TẦNG 0 // CHẠM ĐÁY HƯ VÔ',
    subtitle: 'Tiếng đèn huỳnh quang rền rĩ ở tần số 60Hz. Mùi thảm ẩm cũ kỹ và giấy dán tường vàng ố bao trùm lấy ngươi.',
    cue: 'impact',
    motion: 'impact_slam',
  },
  {
    id: 'labyrinth',
    src: '/assets/cutscenes/cutscene_br_4_liminal.webp',
    durationMs: 4600,
    tag: 'CAM_00 // MÊ CUNG VÔ TẬN',
    subtitle: 'Không có đồng môn. Không có truyền tống. Chỉ còn hàng triệu dặm hành lang vô tận... hãy tìm Cánh Cửa Trắng.',
    cue: 'labyrinth',
    motion: 'labyrinth_pan',
    titleSlam: {
      main: 'THE BACKROOMS',
      sub: 'LEVEL 0 — THE LOBBY',
      accent: '#efe49a',
    },
  },
];

const ESCAPE_SHOTS: CutsceneShot[] = [
  {
    id: 'escape',
    src: '/assets/cutscenes/cutscene_br_5_escape.webp',
    durationMs: 5600,
    tag: 'XÉ TOẠC HƯ KHÔNG // THOÁT KHỎI LEVEL 0',
    subtitle: 'Cánh cửa trắng mở ra giữa mê cung vàng ố... Ánh sáng Vân Mộng Sơn một lần nữa ôm trọn lấy đạo tâm của ngươi.',
    cue: 'escape',
    motion: 'escape_bloom',
    titleSlam: {
      main: 'THOÁT KHỎI LEVEL 0',
      sub: 'KẺ THOÁT KHỎI LEVEL 0',
      accent: '#8efce0',
    },
  },
];

interface Props {
  cutscene: BackroomsCutscenePayload;
  onEnterWorldReady?: () => void;
  onFinish: () => void;
}

export const BackroomsCutsceneOverlay: React.FC<Props> = ({
  cutscene,
  onEnterWorldReady,
  onFinish,
}) => {
  const shots = cutscene.mode === 'escape' ? ESCAPE_SHOTS : ENTER_SHOTS;
  const totalMs = shots.reduce((s, sh) => s + sh.durationMs, 0);

  const [elapsedMs, setElapsedMs] = useState(0);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const startAtRef = useRef<number>(performance.now());
  const playedCuesRef = useRef<Set<number>>(new Set());
  const enteredWorldRef = useRef(false);
  const finishedRef = useRef(false);

  // Preload all frames immediately when cutscene mounts
  useEffect(() => {
    for (const sh of shots) {
      const img = new Image();
      img.src = sh.src;
    }
  }, [shots]);

  // ESC key skips cutscene cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cutscene.mode === 'enter' && !enteredWorldRef.current) {
          enteredWorldRef.current = true;
          onEnterWorldReady?.();
        }
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinish();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cutscene.mode, onEnterWorldReady, onFinish]);

  // Main animation loop + procedural Cinema VFX Canvas (glitch tears, sparks, speedlines, dust, petals, VHS scanlines)
  useEffect(() => {
    startAtRef.current = performance.now();
    playedCuesRef.current.clear();
    enteredWorldRef.current = false;
    finishedRef.current = false;

    const particles = Array.from({ length: 64 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.25,
      vy: 0.2 + Math.random() * 0.75,
      size: 2 + (i % 4) * 1.4,
      phase: Math.random() * Math.PI * 2,
      hue: i % 3,
    }));

    let raf = 0;
    const step = (now: number) => {
      const ms = now - startAtRef.current;
      setElapsedMs(ms);

      // Determine current shot index & local elapsed
      let acc = 0;
      let idx = shots.length - 1;
      let localMs = 0;
      for (let i = 0; i < shots.length; i++) {
        if (ms < acc + shots[i].durationMs) {
          idx = i;
          localMs = ms - acc;
          break;
        }
        acc += shots[i].durationMs;
      }

      // Trigger synchronized audio cue once per shot
      if (!playedCuesRef.current.has(idx)) {
        playedCuesRef.current.add(idx);
        sfx.backroomsCutsceneCue(shots[idx].cue);
      }

      // Switch player into backrooms_l0 silently during the dark plunge/impact boundary (at 5.4s)
      if (cutscene.mode === 'enter' && ms >= 5400 && !enteredWorldRef.current) {
        enteredWorldRef.current = true;
        onEnterWorldReady?.();
      }

      // Render dynamic Cinema Particle + Glitch FX canvas
      const cv = fxCanvasRef.current;
      if (cv) {
        const w = cv.width;
        const h = cv.height;
        const ctx = cv.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, w, h);
          const shot = shots[idx];
          const t = localMs / Math.max(1, shot.durationMs);

          if (shot.motion === 'push_rumble') {
            // Rising golden-jade spirit embers + mono-yellow floor rift glow
            const glowGrad = ctx.createRadialGradient(w * 0.5, h * 0.94, 10, w * 0.5, h * 0.94, h * 0.52);
            glowGrad.addColorStop(0, `rgba(246, 232, 134, ${0.22 + 0.18 * Math.sin(now * 0.015)})`);
            glowGrad.addColorStop(0.5, `rgba(110, 255, 206, ${0.09 + 0.06 * t})`);
            glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glowGrad;
            ctx.fillRect(0, 0, w, h);

            for (const p of particles) {
              const py = (p.y - (now * 0.00022 * p.vy)) % 1;
              const yPos = (py < 0 ? py + 1 : py) * h;
              const xPos = (p.x + Math.sin(now * 0.003 + p.phase) * 0.03) * w;
              ctx.fillStyle = p.hue === 0 ? 'rgba(255, 240, 150, 0.85)' : p.hue === 1 ? 'rgba(116, 255, 214, 0.78)' : 'rgba(255, 255, 255, 0.7)';
              ctx.fillRect(Math.round(xPos), Math.round(yPos), p.size, p.size);
            }
            // Reality tear bars intensifying in last 700ms
            if (t > 0.72) {
              const tearAmt = (t - 0.72) / 0.28;
              for (let k = 0; k < Math.ceil(tearAmt * 10); k++) {
                const ty = Math.random() * h;
                const th = 2 + Math.random() * 14;
                ctx.fillStyle = k % 2 === 0 ? `rgba(242, 230, 128, ${0.28 * tearAmt})` : `rgba(0, 0, 0, ${0.65 * tearAmt})`;
                ctx.fillRect(0, ty, w, th);
              }
            }
          } else if (shot.motion === 'vertigo_fall') {
            // Vertical high-speed plunge lines + code-conflict RGB horizontal tears
            ctx.strokeStyle = 'rgba(245, 236, 170, 0.26)';
            ctx.lineWidth = 1.5;
            for (let i = 0; i < 34; i++) {
              const lx = ((i * 97 + Math.floor(now * 0.14)) % w);
              const ly = ((i * 151 + now * 1.65) % (h + 180)) - 90;
              ctx.beginPath();
              ctx.moveTo(lx, ly);
              ctx.lineTo(lx, ly + 48 + (i % 5) * 18);
              ctx.stroke();
            }
            // Harsh code-conflict glitch slices
            const glitchBurst = Math.sin(now * 0.045) > 0.2 || t < 0.18 || t > 0.82;
            if (glitchBurst) {
              for (let k = 0; k < 14; k++) {
                const gy = Math.random() * h;
                const gh = 3 + Math.random() * 20;
                ctx.fillStyle =
                  k % 3 === 0
                    ? 'rgba(0, 255, 240, 0.24)'
                    : k % 3 === 1
                      ? 'rgba(255, 36, 118, 0.24)'
                      : 'rgba(245, 234, 130, 0.22)';
                ctx.fillRect((Math.random() - 0.5) * 80, gy, w, gh);
              }
            }
            // Pitch-black cut into impact at very end of Shot 2
            if (t > 0.88) {
              ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, (t - 0.88) / 0.11)})`;
              ctx.fillRect(0, 0, w, h);
            }
          } else if (shot.motion === 'impact_slam') {
            // Initial blinding impact flash + fluorescent ballast cold startup blink
            if (localMs < 240) {
              const flashA = Math.max(0, 1 - localMs / 240);
              ctx.fillStyle = `rgba(255, 252, 224, ${flashA * 0.9})`;
              ctx.fillRect(0, 0, w, h);
            } else if ((localMs > 460 && localMs < 560) || (localMs > 720 && localMs < 800)) {
              ctx.fillStyle = 'rgba(8, 7, 3, 0.72)';
              ctx.fillRect(0, 0, w, h);
            }
            // Dust & wet carpet splash particles settling
            for (const p of particles) {
              const driftX = (p.x + p.vx * (localMs * 0.0004)) * w;
              const driftY = (p.y + p.vy * (localMs * 0.00018)) * h;
              ctx.fillStyle = p.hue === 0 ? 'rgba(220, 208, 138, 0.45)' : 'rgba(182, 198, 178, 0.35)';
              ctx.fillRect(Math.round(driftX % w), Math.round(driftY % h), p.size, p.size);
            }
          } else if (shot.motion === 'labyrinth_pan') {
            // VHS scanlines + faint fluorescent haze flicker + end dissolve to game
            ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
            for (let y = 0; y < h; y += 4) {
              ctx.fillRect(0, y, w, 1);
            }
            // Rolling VHS tracking bar
            const barY = ((now * 0.09) % (h + 60)) - 30;
            ctx.fillStyle = 'rgba(246, 236, 168, 0.09)';
            ctx.fillRect(0, barY, w, 18);
            // Subtle end blackout transition into Level 0 gameplay
            if (ms > totalMs - 700) {
              const fade = Math.min(1, (ms - (totalMs - 700)) / 700);
              ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
              ctx.fillRect(0, 0, w, h);
            }
          } else if (shot.motion === 'escape_bloom') {
            // Blinding celestial jade-gold light rays + floating peach-blossom petals
            const bloomA = 0.18 + 0.18 * Math.sin(now * 0.003) + t * 0.25;
            const rad = ctx.createRadialGradient(w * 0.5, h * 0.46, 20, w * 0.5, h * 0.46, w * 0.58);
            rad.addColorStop(0, `rgba(255, 254, 232, ${Math.min(0.65, bloomA)})`);
            rad.addColorStop(0.42, `rgba(130, 255, 224, ${Math.min(0.32, bloomA * 0.55)})`);
            rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = rad;
            ctx.fillRect(0, 0, w, h);

            for (const p of particles) {
              const px = ((p.x + now * 0.00009 * (0.5 + p.vx)) % 1 + 1) % 1;
              const py = ((p.y - now * 0.00014 * p.vy) % 1 + 1) % 1;
              ctx.save();
              ctx.translate(px * w, py * h);
              ctx.rotate(now * 0.002 + p.phase);
              ctx.fillStyle =
                p.hue === 0
                  ? 'rgba(255, 198, 222, 0.88)'
                  : p.hue === 1
                    ? 'rgba(255, 244, 174, 0.9)'
                    : 'rgba(134, 255, 226, 0.85)';
              ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
              ctx.restore();
            }
            if (ms > totalMs - 750) {
              const fade = Math.min(1, (ms - (totalMs - 750)) / 750);
              ctx.fillStyle = `rgba(255, 255, 245, ${fade})`;
              ctx.fillRect(0, 0, w, h);
            }
          }
        }
      }

      if (ms >= totalMs) {
        if (cutscene.mode === 'enter' && !enteredWorldRef.current) {
          enteredWorldRef.current = true;
          onEnterWorldReady?.();
        }
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinish();
        }
        return;
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [cutscene, onEnterWorldReady, onFinish, shots, totalMs]);

  // Compute current shot & normalized progress for camera transform & typewriter subtitle
  let acc = 0;
  let activeIdx = shots.length - 1;
  let localMs = 0;
  for (let i = 0; i < shots.length; i++) {
    if (elapsedMs < acc + shots[i].durationMs) {
      activeIdx = i;
      localMs = elapsedMs - acc;
      break;
    }
    acc += shots[i].durationMs;
  }
  const activeShot = shots[activeIdx];
  const t = Math.max(0, Math.min(1, localMs / Math.max(1, activeShot.durationMs)));

  // Dynamic cinematic camera transform (Ken Burns + Shake + Dutch Tilt)
  let scale = 1.06;
  let tx = 0;
  let ty = 0;
  let rot = 0;
  let filter = 'contrast(1.06) saturate(1.08)';

  if (activeShot.motion === 'push_rumble') {
    scale = 1.04 + t * 0.14;
    const shake = t > 0.35 ? (t - 0.35) * 9 : 1.5;
    tx = Math.sin(elapsedMs * 0.065) * shake;
    ty = Math.cos(elapsedMs * 0.08) * shake * 0.7;
    filter = `contrast(${1.06 + t * 0.18}) saturate(${1.05 + t * 0.25})`;
  } else if (activeShot.motion === 'vertigo_fall') {
    scale = 1.24 - t * 0.16;
    rot = -2.4 + t * 4.2;
    tx = Math.sin(elapsedMs * 0.09) * 5;
    ty = -14 + t * 28;
    filter = `contrast(1.16) saturate(1.18) hue-rotate(${Math.sin(elapsedMs * 0.03) * 8}deg)`;
  } else if (activeShot.motion === 'impact_slam') {
    const slamDecay = Math.max(0, 1 - localMs / 620);
    scale = 1.18 - t * 0.12 + slamDecay * 0.06;
    tx = Math.sin(elapsedMs * 0.14) * slamDecay * 22;
    ty = Math.cos(elapsedMs * 0.16) * slamDecay * 18;
    filter = 'contrast(1.1) saturate(0.95) sepia(0.12)';
  } else if (activeShot.motion === 'labyrinth_pan') {
    scale = 1.1 + t * 0.08;
    tx = (0.5 - t) * 44;
    ty = Math.sin(t * Math.PI) * -6;
    filter = 'contrast(1.08) saturate(0.92) sepia(0.16)';
  } else if (activeShot.motion === 'escape_bloom') {
    scale = 1.03 + t * 0.13;
    ty = (0.5 - t) * 14;
    filter = `contrast(1.06) brightness(${1.02 + t * 0.18}) saturate(1.14)`;
  }

  // Typewriter subtitle reveal
  const charsShown = Math.floor(Math.min(1, localMs / 1700) * activeShot.subtitle.length);
  const typedSubtitle = activeShot.subtitle.slice(0, charsShown);

  const showTitleSlam = Boolean(activeShot.titleSlam && t >= 0.22 && t <= 0.94);
  const overallPct = Math.min(100, (elapsedMs / Math.max(1, totalMs)) * 100);

  // Format VHS timecode
  const sec = Math.floor(elapsedMs / 1000);
  const frame = Math.floor((elapsedMs % 1000) / 33);
  const timecode = `00:00:${String(sec).padStart(2, '0')}:${String(frame).padStart(2, '0')}`;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 180,
        background: '#000',
        overflow: 'hidden',
        userSelect: 'none',
        fontFamily: 'var(--font-pixel), monospace',
      }}
    >
      {/* Fullscreen Animated Nano Banana Artwork Stage */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <img
          key={activeShot.id}
          src={activeShot.src}
          alt={activeShot.tag}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`,
            filter,
            willChange: 'transform, filter',
          }}
        />
      </div>

      {/* Real-time Procedural Cinema FX Canvas */}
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

      {/* Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            cutscene.mode === 'escape'
              ? 'radial-gradient(circle at 50% 45%, rgba(0,0,0,0) 45%, rgba(6, 16, 18, 0.72) 100%)'
              : 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 38%, rgba(0, 0, 0, 0.82) 100%)',
        }}
      />

      {/* Top Cinema Letterbox Bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 'clamp(44px, 10vh, 78px)',
          background: '#020203',
          borderBottom: '1px solid rgba(235, 224, 152, 0.22)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 clamp(12px, 3vw, 28px)',
          zIndex: 5,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 8,
              height: 8,
              background: cutscene.mode === 'escape' ? '#52e8b8' : '#ff3b52',
              boxShadow: cutscene.mode === 'escape' ? '0 0 10px #52e8b8' : '0 0 10px #ff3b52',
              opacity: Math.floor(elapsedMs / 420) % 2 === 0 ? 1 : 0.25,
            }}
          />
          <span
            style={{
              fontSize: 'clamp(10px, 1.5vw, 13px)',
              fontWeight: 700,
              letterSpacing: 1.4,
              color: cutscene.mode === 'escape' ? '#96ffe0' : '#ece19a',
            }}
          >
            {activeShot.tag}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span
            style={{
              fontSize: 'clamp(9px, 1.3vw, 12px)',
              fontFamily: 'monospace',
              color: 'rgba(232, 224, 170, 0.72)',
            }}
          >
            {cutscene.mode === 'escape' ? 'REALITY RESTORED' : `REC ${timecode}`}
          </span>
          <button
            className="px-btn"
            style={{
              padding: '4px 10px',
              fontSize: 'clamp(10px, 1.4vw, 12px)',
              borderColor: 'rgba(235, 224, 152, 0.55)',
              color: '#f5ecc2',
              background: 'rgba(18, 16, 10, 0.85)',
            }}
            onClick={() => {
              sfx.click();
              if (cutscene.mode === 'enter' && !enteredWorldRef.current) {
                enteredWorldRef.current = true;
                onEnterWorldReady?.();
              }
              if (!finishedRef.current) {
                finishedRef.current = true;
                onFinish();
              }
            }}
          >
            Bỏ Qua [ESC]
          </button>
        </div>
      </div>

      {/* Epic Theatrical Title Slam Card */}
      {showTitleSlam && activeShot.titleSlam && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 4,
            padding: '0 16px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: 'clamp(26px, 6.2vw, 64px)',
              fontWeight: 900,
              letterSpacing: 'clamp(4px, 1.2vw, 14px)',
              color: activeShot.titleSlam.accent,
              textShadow:
                cutscene.mode === 'escape'
                  ? '0 4px 0 #07221c, 0 0 32px rgba(130, 255, 224, 0.85)'
                  : '-3px 0 0 rgba(255, 40, 96, 0.55), 3px 0 0 rgba(0, 240, 255, 0.5), 0 5px 0 #141106, 0 0 28px rgba(242, 228, 130, 0.65)',
              transform: `scale(${(1.16 - Math.min(0.16, (t - 0.22) * 0.45)).toFixed(3)})`,
            }}
          >
            {activeShot.titleSlam.main}
          </div>
          <div
            style={{
              marginTop: 8,
              padding: '4px 16px',
              background: 'rgba(10, 9, 5, 0.78)',
              border: `1.5px solid ${activeShot.titleSlam.accent}`,
              fontSize: 'clamp(11px, 2vw, 18px)',
              fontWeight: 700,
              letterSpacing: 'clamp(2px, 0.6vw, 6px)',
              color: '#ffffff',
            }}
          >
            {activeShot.titleSlam.sub}
          </div>
          {cutscene.mode === 'escape' && cutscene.rewardSummary && (
            <div
              style={{
                marginTop: 12,
                padding: '6px 14px',
                background: 'rgba(8, 22, 24, 0.86)',
                border: '1px solid #52e8b8',
                fontSize: 'clamp(11px, 1.6vw, 14px)',
                color: '#ffe28a',
                fontWeight: 700,
              }}
            >
              Vượt {cutscene.rewardSummary.distanceChunks} chunk · +
              {cutscene.rewardSummary.spiritStones.toLocaleString('en-US')} Linh Thạch · +
              {cutscene.rewardSummary.immortalJade.toLocaleString('en-US')} Tiên Ngọc
            </div>
          )}
        </div>
      )}

      {/* Bottom Cinema Letterbox Bar + Typewriter Subtitles + Timeline */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          minHeight: 'clamp(66px, 14vh, 108px)',
          background: '#020203',
          borderTop: '1px solid rgba(235, 224, 152, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '10px clamp(16px, 6vw, 64px) 14px',
          zIndex: 5,
          gap: 8,
        }}
      >
        <div
          style={{
            fontSize: 'clamp(12px, 2vw, 17px)',
            lineHeight: 1.5,
            color: '#f7f2d6',
            textAlign: 'center',
            maxWidth: 860,
            textShadow: '0 2px 6px #000',
            minHeight: '1.6em',
          }}
        >
          {typedSubtitle}
          {charsShown < activeShot.subtitle.length && (
            <span style={{ color: '#efe49a', marginLeft: 2 }}>▌</span>
          )}
        </div>

        {/* Cinematic Timeline Progress Bar */}
        <div
          style={{
            width: 'min(520px, 76vw)',
            height: 3,
            background: 'rgba(255, 255, 255, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${overallPct.toFixed(2)}%`,
              height: '100%',
              background:
                cutscene.mode === 'escape'
                  ? 'linear-gradient(90deg, #52e8b8, #ffe28a)'
                  : 'linear-gradient(90deg, #b8a44a, #f5eab0)',
            }}
          />
        </div>
      </div>
    </div>
  );
};
