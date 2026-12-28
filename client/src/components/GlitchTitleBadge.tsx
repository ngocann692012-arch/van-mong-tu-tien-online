import React, { useEffect, useState } from 'react';
import { zalgoify } from '../../../shared/unknownEngine';

const CONFLICT_OVERWRITE_TOKENS = [
  '0xERR_NULL',
  'K3_X04_S0',
  'Nghịch_NaN',
  'PARAD0X_0x7F',
  'SYS::OVERWRITE',
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates conflicting text buffer mutations by racing two string writers
 * (clean title vs rogue memory overwrite + zalgo combining corruption).
 */
export function buildConflictGlitchState(baseText: string, tickSeed: number) {
  const r0 = seededUnit(tickSeed);
  const r1 = seededUnit(tickSeed + 17);
  const r2 = seededUnit(tickSeed + 41);
  // Bursty instability: calm 72% of frames, sudden pointer collision 28%
  const burst = r0 > 0.72;
  const heavy = r0 > 0.91;

  let displayText = baseText;
  if (heavy) {
    displayText = zalgoify(baseText, 2);
  } else if (burst) {
    const chars = baseText.split('');
    const pos = Math.floor(r1 * chars.length);
    const alt = r2 > 0.5 ? '0' : '4';
    if (chars[pos] && chars[pos] !== ' ') chars[pos] = alt;
    displayText = chars.join('');
  }

  const rogueText = CONFLICT_OVERWRITE_TOKENS[Math.floor(r2 * CONFLICT_OVERWRITE_TOKENS.length)];
  return { burst, heavy, displayText, rogueText, r0, r1, r2 };
}

/**
 * Canvas 2D offscreen framebuffer code-conflict glitch title renderer.
 * Races two conflicting draw passes (clean layer + composite-difference RGB overwrite)
 * into a scratch buffer, then blits torn scanlines & displaced heap slices onto the main canvas.
 */
export function drawConflictGlitchTitle(
  ctx: CanvasRenderingContext2D,
  buf: HTMLCanvasElement,
  cx: number,
  bottomY: number,
  titleName: string,
  nowMs: number,
  seedId: string,
  styleVariant: 'paradox' | 'blood_moon' | 'liminal' | 'hollow' = 'paradox'
) {
  const isBlood = styleVariant === 'blood_moon';
  const isLiminal = styleVariant === 'liminal';
  const isHollow = styleVariant === 'hollow';
  const bw = isBlood || isLiminal || isHollow ? 268 : 228;
  const bh = 24;
  if (buf.width !== bw || buf.height !== bh) {
    buf.width = bw;
    buf.height = bh;
  }
  const bctx = buf.getContext('2d');
  if (!bctx) return;

  const baseSeed = hashSeed(seedId) % 997;
  const frameTick = Math.floor(nowMs / (isBlood ? 56 : 68)) + baseSeed;
  const { burst, heavy, displayText, rogueText, r0, r1, r2 } = buildConflictGlitchState(titleName, frameTick);

  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.clearRect(0, 0, bw, bh);
  bctx.imageSmoothingEnabled = false;

  // Compute badge box around centered text
  bctx.font = '12px "DeterminationMono", "Chakra Petch", monospace';
  bctx.textAlign = 'center';
  const labelClean = isBlood ? `${displayText} ` : isHollow ? `█ ${displayText} █` : isLiminal ? `░ ${displayText} ░` : `▓ ${displayText} ▓`;
  const boxW = Math.min(bw - 8, Math.ceil(bctx.measureText(labelClean).width + 18));
  const boxX = Math.round((bw - boxW) / 2);
  const boxY = 2;
  const boxH = 19;

  // Thread A: Clean obsidian nameplate pass
  bctx.fillStyle = isBlood
    ? heavy ? 'rgba(54, 4, 22, 0.96)' : 'rgba(20, 2, 14, 0.92)'
    : isHollow
      ? heavy ? 'rgba(28, 3, 8, 0.98)' : 'rgba(5, 5, 7, 0.96)'
      : isLiminal
        ? heavy ? 'rgba(42, 36, 10, 0.96)' : 'rgba(18, 16, 6, 0.92)'
        : heavy ? 'rgba(26, 4, 24, 0.94)' : 'rgba(9, 4, 18, 0.90)';
  bctx.fillRect(boxX, boxY, boxW, boxH);
  bctx.strokeStyle = isBlood
    ? burst ? (r1 > 0.5 ? '#ff245b' : '#f5c451') : '#b91c52'
    : isHollow
      ? burst ? (r1 > 0.5 ? '#dc2626' : '#f8fafc') : '#475569'
      : isLiminal
        ? burst ? (r1 > 0.5 ? '#f5e88e' : '#b8a03c') : '#d8c35c'
        : burst ? (r1 > 0.5 ? '#ff2e88' : '#22d3ee') : '#c026d3';
  bctx.lineWidth = 1.5;
  bctx.strokeRect(boxX, boxY, boxW, boxH);

  bctx.fillStyle = isBlood ? '#ffe4ef' : isHollow ? '#f8fafc' : isLiminal ? '#fcf5c7' : '#fae8ff';
  bctx.fillText(labelClean, bw / 2, boxY + 13.5);

  // Thread B: Conflicting draw thread colliding inside the SAME offscreen buffer
  bctx.save();
  bctx.globalCompositeOperation = heavy ? 'difference' : 'lighter';
  const shiftCyan = burst ? Math.round((r1 - 0.5) * 6) : 1;
  const shiftMag = burst ? Math.round((r2 - 0.5) * -6) : -1;
  bctx.globalAlpha = burst ? 0.86 : 0.48;
  bctx.fillStyle = isBlood ? '#ff245b' : isHollow ? '#ffffff' : isLiminal ? '#f4e684' : '#22d3ee';
  bctx.fillText(labelClean, bw / 2 + shiftCyan, boxY + 13.5);
  bctx.fillStyle = isBlood ? '#d946ef' : isHollow ? '#dc2626' : isLiminal ? '#8f7d2e' : '#ff2e88';
  bctx.fillText(labelClean, bw / 2 + shiftMag, boxY + 13.5);

  // Memory pointer collision strip: clip a narrow horizontal band and overwrite rogue buffer text
  if (burst) {
    const stripY = boxY + 3 + Math.floor(r1 * 10);
    const stripH = heavy ? 6 : 4;
    bctx.beginPath();
    bctx.rect(boxX, stripY, boxW, stripH);
    bctx.clip();
    bctx.globalCompositeOperation = heavy ? 'exclusion' : 'source-over';
    bctx.fillStyle = isBlood ? '#2a0312' : '#180524';
    bctx.fillRect(boxX, stripY, boxW, stripH);
    bctx.globalCompositeOperation = 'difference';
    bctx.fillStyle = isBlood ? '#ffe27a' : r2 > 0.5 ? '#67ffcb' : '#ff48b0';
    bctx.fillText(isBlood ? 'TAM_NGUYET::0x3EYE' : rogueText, bw / 2 + Math.round((r0 - 0.5) * 20), boxY + 13.5);
  }
  bctx.restore();

  // Compositor Pass: Blit offscreen buffer to screen using scanline slice tearing + heap block displacement
  const destX = Math.round(cx - bw / 2);
  const destY = Math.round(bottomY - bh);

  if (!burst) {
    // Subtle 2-band micro-shear even when idle
    const splitY = Math.floor(bh * 0.52);
    ctx.drawImage(buf, 0, 0, bw, splitY, destX, destY, bw, splitY);
    ctx.drawImage(buf, 0, splitY, bw, bh - splitY, destX + (r0 > 0.36 ? 1 : -1), destY + splitY, bw, bh - splitY);
  } else {
    let sy = 0;
    let sliceIdx = 0;
    while (sy < bh) {
      const sliceSeed = seededUnit(frameTick * 7 + sliceIdx * 13);
      const sh = Math.min(bh - sy, Math.max(2, Math.floor(2 + sliceSeed * 5)));
      const dx = Math.round((seededUnit(frameTick * 11 + sliceIdx * 19) - 0.5) * (heavy ? 18 : 10));
      ctx.drawImage(buf, 0, sy, bw, sh, destX + dx, destY + sy, bw, sh);
      sy += sh;
      sliceIdx++;
    }
    // Heap block copy artifact protruding at badge edge
    const clipX = boxX + Math.floor(r2 * Math.max(12, boxW - 36));
    const copyW = Math.min(34, boxW - 8);
    ctx.drawImage(
      buf,
      clipX,
      boxY + 2,
      copyW,
      7,
      destX + clipX + Math.round((r1 - 0.5) * 26),
      destY + boxY + (r0 > 0.85 ? -4 : 11),
      copyW,
      7
    );
  }

  // Scattered 1px corrupt VRAM sparks above/around plate
  if (r0 > 0.45) {
    ctx.fillStyle = r1 > 0.5 ? '#22d3ee' : '#ff2e88';
    const px = destX + boxX + Math.round(r2 * boxW);
    const py = destY + Math.round(r1 * bh);
    ctx.fillRect(px, py, 3, 2);
  }
}

interface GlitchTitleBadgeProps {
  text: string;
  compact?: boolean;
  seedKey?: string;
  variant?: 'paradox' | 'blood_moon' | 'liminal' | 'hollow';
}

/**
 * Conflicting dual-layer UI title badge synced with the same race/corruption engine.
 */
export const GlitchTitleBadge: React.FC<GlitchTitleBadgeProps> = ({
  text,
  compact = false,
  seedKey = 'ui',
  variant = 'paradox',
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    const step = () => {
      if (!alive) return;
      setTick((t) => (t + 1) % 9999);
      const nextMs = Math.random() < 0.25 ? 52 : 135 + Math.floor(Math.random() * 140);
      timer = window.setTimeout(step, nextMs);
    };
    timer = window.setTimeout(step, 80);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  const seed = tick + (hashSeed(seedKey) % 101);
  const { burst, heavy, displayText, rogueText, r1, r2 } = buildConflictGlitchState(text, seed);
  const sliceTop = Math.floor(r1 * 55);
  const sliceBot = Math.max(5, 72 - sliceTop);
  const prefix = variant === 'blood_moon' ? '' : '▓';

  return (
    <span
      className={`px-tag glitch-title-badge${variant === 'blood_moon' ? ' is-blood-moon' : ''}${burst ? ' is-burst' : ''}`}
      style={{
        fontSize: compact ? 10 : undefined,
        padding: compact ? '1px 6px' : '2px 8px',
      }}
    >
      <span className="glitch-title-base">{prefix} {displayText}</span>
      <span
        aria-hidden="true"
        className="glitch-title-conflict-cyan"
        style={{
          clipPath: `inset(${sliceTop}% 0 ${sliceBot}% 0)`,
          transform: `translate(${burst ? Math.round((r1 - 0.5) * 8) : 1}px, ${heavy ? -1 : 0}px)`,
        }}
      >
        {prefix} {burst ? (variant === 'blood_moon' ? 'TAM_NGUYET_0x3' : rogueText) : displayText}
      </span>
      <span
        aria-hidden="true"
        className="glitch-title-conflict-mag"
        style={{
          clipPath: `inset(${Math.max(10, 100 - sliceBot)}% 0 ${Math.max(0, sliceTop - 15)}% 0)`,
          transform: `translate(${burst ? Math.round((r2 - 0.5) * -8) : -1}px, ${heavy ? 1 : 0}px)`,
        }}
      >
        {prefix} {heavy ? zalgoify(text, 2) : displayText}
      </span>
    </span>
  );
};
