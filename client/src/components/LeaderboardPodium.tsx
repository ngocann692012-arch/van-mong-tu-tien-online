import React, { useEffect, useRef } from 'react';
import { REALMS, SKINS, TITLE_MAP, WEAPON_MAP, WEAPONS } from '../../../shared/gameData';
import type { LeaderboardEntry, SectLeaderboardEntry } from '../../../shared/protocol';
import { GlitchTitleBadge } from './GlitchTitleBadge';
import { PixelIcon } from './PixelIcons';

export type LbTabId = 'power' | 'level' | 'pvp' | 'beasts' | 'tower' | 'wealth' | 'sect';

const fmtNum = (n: number) =>
  n >= 1_000_000_000
    ? `${(n / 1_000_000_000).toFixed(2)}B`
    : n >= 1_000_000
      ? `${(n / 1_000_000).toFixed(2)}M`
      : n >= 1_000
        ? `${(n / 1000).toFixed(1)}K`
        : String(n);

function getMetricForTab(row: LeaderboardEntry, tab: LbTabId): { text: string; short: string; color: string } {
  if (tab === 'level') return { text: `Lv.${row.level || 1}`, short: `Lv.${row.level || 1}`, color: '#ffe27a' };
  if (tab === 'pvp') return { text: `${row.pvpKills} Hạ gục`, short: `${row.pvpKills} Kills`, color: '#ff7096' };
  if (tab === 'beasts') return { text: `${row.beastsKilled || 0} Yêu Thú`, short: `${row.beastsKilled || 0} Yêu`, color: '#ff9f43' };
  if (tab === 'tower') return { text: `Tầng ${row.towerFloor || 0}`, short: `Tầng ${row.towerFloor || 0}`, color: '#52e8b8' };
  if (tab === 'wealth') return { text: `${fmtNum(row.wealth || 0)} Tài Phú`, short: fmtNum(row.wealth || 0), color: '#7ee6ff' };
  return { text: `${fmtNum(row.combatPower)} LC`, short: `${fmtNum(row.combatPower)}`, color: '#f5c451' };
}

interface PixelBlockPalette {
  outline: string;
  topLight: string;
  topMid: string;
  topRim: string;
  frontHi: string;
  frontMid: string;
  frontDark: string;
  sideMid: string;
  sideDark: string;
  trim: string;
}

const PIXEL_BLOCK_THEMES: Record<1 | 2 | 3, PixelBlockPalette> = {
  1: {
    outline: '#090603',
    topLight: '#fff3ad',
    topMid: '#f5c451',
    topRim: '#ffe58f',
    frontHi: '#d49a22',
    frontMid: '#9c6610',
    frontDark: '#593405',
    sideMid: '#724607',
    sideDark: '#3c2103',
    trim: '#ffe896',
  },
  2: {
    outline: '#05080f',
    topLight: '#e0f4ff',
    topMid: '#7dd3fc',
    topRim: '#bae6fd',
    frontHi: '#428eb8',
    frontMid: '#265c80',
    frontDark: '#122f47',
    sideMid: '#1a425e',
    sideDark: '#0b2030',
    trim: '#bae6fd',
  },
  3: {
    outline: '#0b0503',
    topLight: '#ffdfb8',
    topMid: '#f2954b',
    topRim: '#fdba74',
    frontHi: '#ba5b22',
    frontMid: '#7e3711',
    frontDark: '#411805',
    sideMid: '#592309',
    sideDark: '#2c0f03',
    trim: '#fed7aa',
  },
};

/** Draw a crisp, 100% pixel-aligned 3D isometric pedestal block with Bayer dithering & pixel brick seams */
function drawPixelIsometricBlock(
  ctx: CanvasRenderingContext2D,
  frontX: number,
  topY: number,
  w: number,
  h: number,
  depth: number, // isometric bevel x-offset & y-lift
  pal: PixelBlockPalette,
  shimmerCol: number
) {
  // 1) Left Isometric Side Face (stepped pixel columns — ZERO jagged CSS skew bugs!)
  for (let i = 0; i < depth; i++) {
    const sx = frontX - depth + i;
    const sy = topY - depth + i;
    ctx.fillStyle = pal.outline;
    ctx.fillRect(sx, sy - 1, 1, h + 2);
    for (let py = 0; py < h; py++) {
      const shade = py < 3 ? pal.sideMid : (sx + py) % 2 === 0 && py > h * 0.55 ? pal.sideDark : pal.sideMid;
      ctx.fillStyle = shade;
      ctx.fillRect(sx, sy + py, 1, 1);
    }
    // Crisp dark top & bottom pixel borders on side edge
    ctx.fillStyle = pal.outline;
    ctx.fillRect(sx, sy, 1, 1);
    ctx.fillRect(sx, sy + h - 1, 1, 1);
  }
  // Left outer vertical outline
  ctx.fillStyle = pal.outline;
  ctx.fillRect(frontX - depth - 1, topY - depth, 1, h + 1);

  // 2) Top Isometric Deck (stepped horizontal pixel rows — seamless edge alignment!)
  for (let r = 0; r < depth; r++) {
    const rowY = topY - depth + r;
    const rowX = frontX - depth + r;
    // Outer outline
    ctx.fillStyle = pal.outline;
    ctx.fillRect(rowX - 1, rowY, 1, 1);
    ctx.fillRect(rowX + w, rowY, 1, 1);
    // Dithered gold/silver/bronze isometric deck surface
    for (let c = 0; c < w; c++) {
      let col = pal.topMid;
      if (r === 0) col = pal.outline;
      else if (r === 1 || c === 0 || c === w - 1) col = pal.topLight;
      else if (r === depth - 1) col = pal.topRim;
      else if ((c + r) % 4 === 0 && r < depth * 0.5) col = pal.topLight;
      ctx.fillStyle = col;
      ctx.fillRect(rowX + c, rowY, 1, 1);
    }
  }

  // 3) Front Face with Pixel Brick Shading, Bayer Checker Dithering & Stepped Gleam
  ctx.fillStyle = pal.outline;
  ctx.fillRect(frontX - 1, topY - 1, w + 2, h + 2);

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let col = pal.frontMid;
      if (py <= 1) col = pal.trim;
      else if (py < h * 0.28) col = (px + py) % 2 === 0 ? pal.frontHi : pal.frontMid;
      else if (py > h * 0.68) col = (px + py) % 2 === 0 ? pal.frontDark : pal.frontMid;

      // Pixel brick stone seams on block sides
      if ((py === Math.floor(h * 0.45) || py === Math.floor(h * 0.78)) && px > 2 && px < w - 3 && px % 5 !== 0) {
        col = pal.frontDark;
      }

      // Stepped pixel diagonal shimmer band sweeping across front block (subtle so #rank stays crystal clear!)
      const diag = px + Math.floor(py * 0.5);
      if (diag >= shimmerCol && diag <= shimmerCol + 2 && py > 2 && py < h - 2 && Math.abs(px - w * 0.5) > 13) {
        col = pal.topMid;
      }

      ctx.fillStyle = col;
      ctx.fillRect(frontX + px, topY + py, 1, 1);
    }
  }

  // Corner pixel rivets
  ctx.fillStyle = pal.topLight;
  ctx.fillRect(frontX + 2, topY + 3, 2, 2);
  ctx.fillRect(frontX + w - 4, topY + 3, 2, 2);
}

/** 100% Pixel-Art 3D Top-3 Podium Stage (Canvas Pixel Diorama + Crisp Pixel Plaques) */
export const LeaderboardPodium: React.FC<{
  tab: LbTabId;
  players: LeaderboardEntry[];
  sects: SectLeaderboardEntry[];
  selfId: string;
  onInspectPlayer: (id: string) => void;
}> = ({ tab, players, sects, selfId, onInspectPlayer }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteImgRef = useRef<HTMLImageElement | null>(null);

  const isSect = tab === 'sect';
  const top3Players = players.slice(0, 3);
  const top3Sects = sects.slice(0, 3);
  const hasData = isSect ? top3Sects.length > 0 : top3Players.length > 0;

  // Visual podium layout matching reference: Left = #2, Center Tall = #1, Right = #3
  const p2 = !isSect ? top3Players[1] : undefined;
  const p1 = !isSect ? top3Players[0] : undefined;
  const p3 = !isSect ? top3Players[2] : undefined;
  const s2 = isSect ? top3Sects[1] : undefined;
  const s1 = isSect ? top3Sects[0] : undefined;
  const s3 = isSect ? top3Sects[2] : undefined;

  useEffect(() => {
    if (!hasData) return;
    if (!spriteImgRef.current) {
      const img = new Image();
      img.src = '/assets/sprites/cultivator_sheet.png?v=7';
      spriteImgRef.current = img;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Logical pixel resolution (crisp pixel grid!)
    const W = 336;
    const H = 136;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    let rafId = 0;
    let lastDraw = 0;

    // Fixed geometry matching the 3 columns (#2 left, #1 center tallest, #3 right)
    const slots = [
      { rank: 2 as const, frontX: 22, w: 84, h: 42, depth: 9, player: p2, sect: s2 },
      { rank: 1 as const, frontX: 126, w: 92, h: 64, depth: 10, player: p1, sect: s1 },
      { rank: 3 as const, frontX: 238, w: 84, h: 30, depth: 9, player: p3, sect: s3 },
    ];
    const baseY = 132;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      // Throttle cleanly to ~16fps pixel cadence (authentic crisp stepped animation, ultra-light CPU!)
      if (now - lastDraw < 62) return;
      lastDraw = now;
      const tick = Math.floor(now / 120);

      ctx.imageSmoothingEnabled = false;

      // 1) Crisp 3-Band Stepped Pixel Night Sky + Bayer Dither Bands
      ctx.fillStyle = '#080c18';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0d1428';
      ctx.fillRect(0, 28, W, H - 28);
      ctx.fillStyle = '#131d38';
      ctx.fillRect(0, 66, W, H - 66);
      // 1px checker dither along horizon bands
      ctx.fillStyle = '#0d1428';
      for (let x = 0; x < W; x += 2) ctx.fillRect(x, 27, 1, 1);
      ctx.fillStyle = '#131d38';
      for (let x = 0; x < W; x += 2) ctx.fillRect(x, 65, 1, 1);

      // 2) Twinkling Pixel Cross-Stars (+)
      const stars = [
        [24, 14], [68, 9], [106, 22], [156, 11], [198, 17], [248, 12], [296, 18], [316, 36], [42, 42], [218, 34],
      ];
      stars.forEach(([sx, sy], i) => {
        const blink = (tick + i * 3) % 10;
        ctx.fillStyle = blink < 2 ? '#fff3ad' : blink < 5 ? '#72ffe0' : '#42527a';
        ctx.fillRect(sx, sy, 1, 1);
        if (blink < 2) {
          ctx.fillRect(sx - 1, sy, 3, 1);
          ctx.fillRect(sx, sy - 1, 1, 3);
        }
      });

      // 3) Distant Pixel Mountain Silhouette & Floating Pixel Clouds
      ctx.fillStyle = '#090f20';
      for (let x = 0; x < W; x += 2) {
        const mh = Math.floor(14 + Math.sin(x * 0.04) * 7 + Math.cos(x * 0.09) * 4);
        ctx.fillRect(x, baseY - mh, 2, mh);
      }

      // 4) Pixel Rotating Bagua Halo Behind Top 1 (Stepped pixel squares — ZERO circle blur!)
      const c1X = 126 + Math.floor(92 / 2) - 5;
      const c1TopDeckY = baseY - 64 - 5;
      const haloCY = c1TopDeckY - 29;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + (tick * 0.08);
        const rx = Math.round(c1X + Math.cos(a) * 32);
        const ry = Math.round(haloCY + Math.sin(a) * 26);
        ctx.fillStyle = i % 2 === 0 ? '#f5c451' : '#ffe896';
        ctx.fillRect(rx - 1, ry - 1, 2, 2);
      }

      // 5) Rising Pixel Qi Embers around Top 3
      for (let p = 0; p < 12; p++) {
        const px = (p * 29 + 18) % (W - 20);
        const py = H - 8 - ((tick * 2 + p * 17) % (H - 18));
        ctx.fillStyle = p % 3 === 0 ? '#ffe58f' : p % 2 === 0 ? '#72ffe0' : '#7dd3fc';
        ctx.fillRect(px, py, 2, 2);
      }

      // 6) Draw Pedestal #2 (Left), #3 (Right), #1 (Center Front) + Pixel Idle Skins!
      const spriteImg = spriteImgRef.current;
      const idleFrame = Math.floor(now / 220) % 4;

      const drawOrder = [slots[0], slots[2], slots[1]];
      for (const s of drawOrder) {
        if (!s.player && !s.sect) continue;
        const topY = baseY - s.h;
        const pal = PIXEL_BLOCK_THEMES[s.rank];
        const shimmerCol = ((tick * 3 + s.rank * 35) % (s.w + 90)) - 20;

        drawPixelIsometricBlock(ctx, s.frontX, topY, s.w, s.h, s.depth, pal, shimmerCol);

        // Center of isometric top deck
        const deckCenterX = Math.round(s.frontX - s.depth * 0.5 + s.w * 0.5);
        const deckCenterY = Math.round(topY - s.depth * 0.45);

        // Crisp dark pixel shadow oval directly beneath standing character
        ctx.fillStyle = '#070912';
        ctx.fillRect(deckCenterX - 11, deckCenterY - 1, 22, 3);
        ctx.fillRect(deckCenterX - 8, deckCenterY - 2, 16, 5);

        if (s.player && spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
          const skinIdx = Math.max(0, SKINS.findIndex((sk) => sk.id === s.player!.skinId));
          // Standing cleanly centered ON the pedestal deck!
          const drawX = Math.round(deckCenterX - 28);
          const drawY = Math.round(deckCenterY - 51);
          ctx.drawImage(spriteImg, idleFrame * 56, skinIdx * 56, 56, 56, drawX, drawY, 56, 56);
        } else if (s.sect) {
          // Carved glowing Pixel Sect Banner Totem standing atop pedestal
          const bx = deckCenterX;
          const by = deckCenterY;
          ctx.fillStyle = '#070a14';
          ctx.fillRect(bx - 12, by - 36, 24, 34);
          ctx.fillStyle = pal.frontMid;
          ctx.fillRect(bx - 10, by - 34, 20, 30);
          ctx.fillStyle = pal.topLight;
          ctx.fillRect(bx - 8, by - 30, 16, 2);
          ctx.fillRect(bx - 4, by - 24, 8, 12);
          ctx.fillStyle = '#f5c451';
          ctx.fillRect(bx - 2, by - 22, 4, 8);
        }

        // Pixel Engraved Rank Number cleanly inside upper center of front block
        const numX = Math.round(s.frontX + s.w * 0.5);
        const numY = Math.round(topY + Math.min(21, s.h * 0.45));
        ctx.font = '14px "DeterminationMono", "DepartureMonoViet", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = pal.outline;
        ctx.fillText(`#${s.rank}`, numX + 1, numY + 1);
        ctx.fillText(`#${s.rank}`, numX - 1, numY);
        ctx.fillStyle = pal.topLight;
        ctx.fillText(`#${s.rank}`, numX, numY);
      }

      // Pixel floor trim strip across bottom
      ctx.fillStyle = '#050811';
      ctx.fillRect(0, H - 4, W, 4);
      ctx.fillStyle = '#253152';
      ctx.fillRect(0, H - 4, W, 1);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [hasData, p1, p2, p3, s1, s2, s3]);

  if (!hasData) return null;

  const colItems = [
    { rank: 2 as const, p: p2, s: s2 },
    { rank: 1 as const, p: p1, s: s1 },
    { rank: 3 as const, p: p3, s: s3 },
  ];

  const colPal = {
    1: { border: '#f5c451', bg: '#1e1607', txt: '#ffe896', crownBg: '#f5c451', crownTxt: '#1a1102' },
    2: { border: '#7dd3fc', bg: '#0c1b2c', txt: '#bae6fd', crownBg: '#7dd3fc', crownTxt: '#061523' },
    3: { border: '#fb923c', bg: '#211208', txt: '#fed7aa', crownBg: '#f2954b', crownTxt: '#1e0b03' },
  };

  return (
    <div className="vmt-podium-stage" style={{ padding: 0 }}>
      {/* Top 3 Pixel Nameplate Header Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1.12fr 1fr',
          gap: 8,
          padding: '10px 10px 6px',
          background: '#090e1c',
          borderBottom: '2px solid #263354',
          alignItems: 'end',
        }}
      >
        {colItems.map(({ rank, p, s }) => {
          const pal = colPal[rank];
          if (!p && !s) return <div key={rank} />;
          const rDef = p ? REALMS[Math.min(REALMS.length - 1, p.realmId || 0)] : null;
          const titleDef = p ? TITLE_MAP[p.titleId] : undefined;
          const canInspect = Boolean(p && p.online && p.id !== selfId);

          return (
            <div
              key={rank}
              className={`vmt-podium-col rank-${rank}`}
              onClick={() => {
                if (canInspect && p) onInspectPlayer(p.id);
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                cursor: canInspect ? 'pointer' : 'default',
                textAlign: 'center',
                minWidth: 0,
              }}
            >
              <div
                className={rank === 1 ? 'vmt-px-tag-badge vmt-podium-crown' : 'vmt-px-tag-badge'}
                style={{
                  background: pal.crownBg,
                  borderColor: '#ffffff',
                  color: pal.crownTxt,
                  fontSize: rank === 1 ? 12 : 11,
                  letterSpacing: '0.4px',
                }}
              >
                {rank === 1 && <PixelIcon name="crown" size={12} />}
                <span>TOP {rank}</span>
              </div>

              <div
                style={{
                  fontSize: rank === 1 ? 14.5 : 13,
                  fontWeight: 700,
                  color: '#ffffff',
                  textShadow: '0 2px 0 #000',
                  maxWidth: '100%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {p ? p.name : s?.name}
              </div>

              {p && titleDef?.glitch && (
                <div style={{ transform: 'scale(0.92)', transformOrigin: 'center' }}>
                  <GlitchTitleBadge
                    text={titleDef.name}
                    compact
                    seedKey={p.id}
                    variant={titleDef.glitchStyle}
                  />
                </div>
              )}

              {p && rDef && (
                <span
                  className="px-tag"
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: rDef.badgeColor,
                    borderColor: rDef.badgeColor,
                    background: '#0b1120',
                    padding: '2px 7px',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  Lv.{p.level || 1} · {rDef.name}
                </span>
              )}

              {s && (
                <span style={{ fontSize: 11, color: '#b8c6e6' }}>
                  {s.leaderName} · {s.memberCount} đệ tử
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* True 100% Pixel-Art 3D Isometric Pedestal & Idle Skin Canvas Stage */}
      <div style={{ position: 'relative', width: '100%', background: '#080c18' }}>
        <canvas
          ref={canvasRef}
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            aspectRatio: '336 / 136',
            imageRendering: 'pixelated',
          }}
        />
        <div style={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: '1fr 1.12fr 1fr' }}>
          {colItems.map(({ rank, p }) => {
            const canInspect = Boolean(p && p.online && p.id !== selfId);
            return (
              <div
                key={rank}
                onClick={() => {
                  if (canInspect && p) onInspectPlayer(p.id);
                }}
                title={canInspect ? `Bấm xem hồ sơ ${p?.name}` : undefined}
                style={{ cursor: canInspect ? 'pointer' : 'default' }}
              />
            );
          })}
        </div>
      </div>

      {/* Crisp Pixel Stat Plaques Footer beneath the 3 Pedestals */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1.12fr 1fr',
          gap: 8,
          padding: '8px 10px 10px',
          background: '#090e1c',
          borderTop: '2px solid #263354',
        }}
      >
        {colItems.map(({ rank, p, s }) => {
          const pal = colPal[rank];
          if (!p && !s) return <div key={rank} />;
          const metric = p ? getMetricForTab(p, tab) : null;
          const weap = p ? (WEAPON_MAP[p.weaponId || 'kiem'] || WEAPONS[0]).name : '';
          return (
            <div
              key={rank}
              style={{
                border: `2px solid ${pal.border}`,
                background: pal.bg,
                padding: '6px 8px',
                textAlign: 'center',
                boxShadow: 'inset 0 -2px 0 rgba(0,0,0,0.45)',
              }}
            >
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#ffffff',
                  fontFamily: 'var(--font-mono-px)',
                  letterSpacing: '0.5px',
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1.15,
                }}
              >
                {metric ? metric.text : `${fmtNum(s?.totalCombatPower || 0)} LC`}
              </div>
              <div style={{ fontSize: 11, color: pal.txt, marginTop: 2 }}>
                {p ? `${weap}${p.online ? ' · ● Online' : ''}` : `Lv TB: ${s?.avgLevel || 1}`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
