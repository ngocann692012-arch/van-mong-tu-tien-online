import React from 'react';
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

interface RankTheme {
  rank: 1 | 2 | 3;
  height: number;
  width: string;
  titleLabel: string;
  topBg: string;
  frontBg: string;
  sideBg: string;
  border: string;
  accent: string;
  glow: string;
  spriteScale: number;
}

const RANK_THEMES: Record<1 | 2 | 3, RankTheme> = {
  1: {
    rank: 1,
    height: 112,
    width: '36%',
    titleLabel: 'TOP 1 · ĐỆ NHẤT',
    topBg: 'linear-gradient(135deg, #fff1a8 0%, #f5c451 55%, #d9931a 100%)',
    frontBg: 'linear-gradient(180deg, #b87c14 0%, #6e4509 48%, #2e1b04 100%)',
    sideBg: 'linear-gradient(180deg, #754b08 0%, #3a2204 100%)',
    border: '#ffe58f',
    accent: '#ffd85c',
    glow: 'rgba(245, 196, 81, 0.55)',
    spriteScale: 1.78,
  },
  2: {
    rank: 2,
    height: 76,
    width: '31%',
    titleLabel: 'TOP 2 · Á QUÂN',
    topBg: 'linear-gradient(135deg, #e8f7ff 0%, #7dd3fc 55%, #38bdf8 100%)',
    frontBg: 'linear-gradient(180deg, #27688a 0%, #163b54 54%, #0c1f30 100%)',
    sideBg: 'linear-gradient(180deg, #16445e 0%, #0b2233 100%)',
    border: '#bae6fd',
    accent: '#7dd3fc',
    glow: 'rgba(56, 189, 248, 0.45)',
    spriteScale: 1.5,
  },
  3: {
    rank: 3,
    height: 58,
    width: '31%',
    titleLabel: 'TOP 3 · QUÝ QUÂN',
    topBg: 'linear-gradient(135deg, #fed7aa 0%, #fb923c 55%, #c2591b 100%)',
    frontBg: 'linear-gradient(180deg, #9a4419 0%, #59240b 55%, #2b1005 100%)',
    sideBg: 'linear-gradient(180deg, #63290e 0%, #2d1105 100%)',
    border: '#fdba74',
    accent: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.42)',
    spriteScale: 1.42,
  },
};

/** 3D Isometric Top-3 Pedestal Stage matching reference shape (#2 Left, #1 Tall Center, #3 Right) with Live Idle Sprites! */
export const LeaderboardPodium: React.FC<{
  tab: LbTabId;
  players: LeaderboardEntry[];
  sects: SectLeaderboardEntry[];
  selfId: string;
  onInspectPlayer: (id: string) => void;
}> = ({ tab, players, sects, selfId, onInspectPlayer }) => {
  const isSect = tab === 'sect';
  const top3Players = players.slice(0, 3);
  const top3Sects = sects.slice(0, 3);

  if ((!isSect && top3Players.length === 0) || (isSect && top3Sects.length === 0)) {
    return null;
  }

  // Visual podium arrangement strictly matches reference silhouette: Left = #2, Center = #1 (tallest), Right = #3
  const slots: { rank: 1 | 2 | 3; idx: number }[] = [
    { rank: 2, idx: 1 },
    { rank: 1, idx: 0 },
    { rank: 3, idx: 2 },
  ];

  return (
    <div className="vmt-podium-stage">
      {/* Ambient Animated Cosmic Spotlights & Drifting Spirit Sparkles */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(circle at 50% 42%, rgba(245, 196, 81, 0.16) 0%, transparent 45%), radial-gradient(circle at 18% 60%, rgba(56, 189, 248, 0.12) 0%, transparent 34%), radial-gradient(circle at 82% 64%, rgba(251, 146, 60, 0.12) 0%, transparent 34%)',
        }}
      />
      {[
        { left: '16%', top: '16%', col: '#7dd3fc', delay: '0s' },
        { left: '34%', top: '10%', col: '#fde047', delay: '0.5s' },
        { left: '50%', top: '6%', col: '#fff1a8', delay: '1.1s' },
        { left: '68%', top: '14%', col: '#fde047', delay: '0.3s' },
        { left: '84%', top: '20%', col: '#fdba74', delay: '0.9s' },
      ].map((sp, i) => (
        <span
          key={i}
          className="vmt-podium-sparkle"
          style={{
            position: 'absolute',
            left: sp.left,
            top: sp.top,
            width: 5,
            height: 5,
            background: sp.col,
            boxShadow: `0 0 8px ${sp.col}`,
            animationDelay: sp.delay,
            pointerEvents: 'none',
          }}
        />
      ))}

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: 6,
          paddingTop: 12,
        }}
      >
        {slots.map(({ rank, idx }) => {
          const theme = RANK_THEMES[rank];
          const pRow = !isSect ? top3Players[idx] : undefined;
          const sRow = isSect ? top3Sects[idx] : undefined;

          if (!pRow && !sRow) {
            return <div key={rank} style={{ width: theme.width }} />;
          }

          const skinIdx = pRow ? Math.max(0, SKINS.findIndex((s) => s.id === pRow.skinId)) : 0;
          const skinDef = SKINS[skinIdx] || SKINS[0];
          const realmDef = pRow ? REALMS[Math.min(REALMS.length - 1, pRow.realmId || 0)] : null;
          const metric = pRow ? getMetricForTab(pRow, tab) : null;
          const canInspect = Boolean(pRow && pRow.online && pRow.id !== selfId);
          const titleDef = pRow ? TITLE_MAP[pRow.titleId] : undefined;

          return (
            <div
              key={rank}
              className={`vmt-podium-col rank-${rank}`}
              onClick={() => {
                if (canInspect && pRow) onInspectPlayer(pRow.id);
              }}
              title={canInspect ? 'Bấm để xem Hồ Sơ cao thủ này' : undefined}
              style={{
                width: theme.width,
                minWidth: 96,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                cursor: canInspect ? 'pointer' : 'default',
                position: 'relative',
              }}
            >
              {/* Floating Crown / Medallion + Player Name + Title above Pedestal */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  marginBottom: 4,
                  textAlign: 'center',
                }}
              >
                <div
                  className={rank === 1 ? 'vmt-podium-crown' : ''}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: rank === 1 ? 11 : 10,
                    fontWeight: 800,
                    color: rank === 1 ? '#1a1102' : '#08101c',
                    background: theme.accent,
                    padding: '1px 7px',
                    border: `1.5px solid #ffffff`,
                    boxShadow: `0 0 12px ${theme.glow}`,
                  }}
                >
                  {rank === 1 && <PixelIcon name="crown" size={11} />}
                  <span>#{rank}</span>
                </div>

                <div
                  style={{
                    fontSize: rank === 1 ? 13 : 11.5,
                    fontWeight: 800,
                    color: '#ffffff',
                    textShadow: `0 2px 0 #000, 0 0 10px ${theme.glow}`,
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    padding: '0 4px',
                  }}
                >
                  {pRow ? pRow.name : sRow?.name}
                </div>

                {pRow && titleDef?.glitch && (
                  <div style={{ transform: 'scale(0.86)', transformOrigin: 'center' }}>
                    <GlitchTitleBadge
                      text={titleDef.name}
                      compact
                      seedKey={pRow.id}
                      variant={titleDef.glitchStyle}
                    />
                  </div>
                )}

                {pRow && realmDef && (
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 700,
                      color: realmDef.badgeColor,
                      background: 'rgba(8, 12, 24, 0.85)',
                      border: `1px solid ${realmDef.badgeColor}`,
                      padding: '0 5px',
                    }}
                  >
                    Lv.{pRow.level || 1} · {realmDef.name}
                  </span>
                )}

                {sRow && (
                  <span style={{ fontSize: 10, color: '#a8b7d9' }}>
                    Tông chủ: {sRow.leaderName}
                  </span>
                )}
              </div>

              {/* Character Standing on Top of Pedestal (Live Animated 4-Frame Skin Idle Sprite!) */}
              <div
                style={{
                  position: 'relative',
                  width: 96,
                  height: rank === 1 ? 94 : 80,
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  marginBottom: -10,
                  zIndex: 3,
                }}
              >
                {/* Rotating Halo Behind Top 1 */}
                {rank === 1 && (
                  <div
                    className="vmt-podium-aura-spin"
                    style={{
                      position: 'absolute',
                      width: 78,
                      height: 78,
                      bottom: 12,
                      borderRadius: '50%',
                      border: '2px dashed rgba(255, 224, 102, 0.55)',
                      boxShadow: `0 0 22px ${skinDef.accent}66`,
                      pointerEvents: 'none',
                    }}
                  />
                )}

                {pRow ? (
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      transform: `scale(${theme.spriteScale})`,
                      transformOrigin: 'bottom center',
                      filter: `drop-shadow(0 0 8px ${theme.glow}) drop-shadow(0 4px 2px rgba(0,0,0,0.85))`,
                    }}
                  >
                    <div
                      className="vmt-skin-idle"
                      style={{
                        backgroundPositionY: `${-skinIdx * 56}px`,
                      }}
                    />
                  </div>
                ) : (
                  /* Sect Crest Podium Totem for Sect Leaderboard tab */
                  <div
                    className="vmt-podium-crown"
                    style={{
                      width: 56,
                      height: 58,
                      marginBottom: 14,
                      background: 'linear-gradient(180deg, #1b2747 0%, #0d1324 100%)',
                      border: `2px solid ${theme.border}`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: `0 0 18px ${theme.glow}`,
                    }}
                  >
                    <PixelIcon name="tongmon" size={26} />
                    <span style={{ fontSize: 9, color: theme.accent, fontWeight: 700, marginTop: 2 }}>
                      {sRow?.memberCount || 0} đệ tử
                    </span>
                  </div>
                )}
              </div>

              {/* 3D Isometric Extruded Pedestal Block (Left Depth Side + Chamfered Top Face + Luminous Front Face!) */}
              <div style={{ position: 'relative', width: '100%', paddingLeft: 12 }}>
                {/* Top Isometric Surface */}
                <div
                  style={{
                    height: 14,
                    background: theme.topBg,
                    borderTop: `2px solid ${theme.border}`,
                    borderLeft: `2px solid ${theme.border}`,
                    borderRight: `2px solid ${theme.border}`,
                    transform: 'skewX(36deg)',
                    transformOrigin: 'bottom left',
                    boxShadow: `inset 0 2px 0 rgba(255,255,255,0.65), 0 -4px 16px ${theme.glow}`,
                  }}
                />

                {/* Main 3D Front & Left Side Row */}
                <div style={{ position: 'relative', display: 'flex' }}>
                  {/* 3D Left Side Shadow Face (chamfered vertical block matching reference angle!) */}
                  <div
                    style={{
                      position: 'absolute',
                      left: -10,
                      top: -14,
                      width: 10,
                      height: theme.height,
                      background: theme.sideBg,
                      borderLeft: `2px solid ${theme.border}`,
                      borderBottom: `2px solid ${theme.border}`,
                      transform: 'skewY(48deg)',
                      transformOrigin: 'top right',
                    }}
                  />

                  {/* Glowing 3D Front Face */}
                  <div
                    className="vmt-podium-front"
                    style={{
                      width: '100%',
                      height: theme.height,
                      background: theme.frontBg,
                      border: `2px solid ${theme.border}`,
                      boxShadow: `inset 0 2px 0 rgba(255,255,255,0.28), 0 0 18px ${theme.glow}`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      padding: '6px 4px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: rank === 1 ? 26 : 20,
                        fontWeight: 900,
                        color: theme.border,
                        textShadow: '0 3px 0 rgba(0,0,0,0.72)',
                        lineHeight: 1,
                      }}
                    >
                      {rank}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: '#ffffff',
                        background: 'rgba(6, 9, 18, 0.72)',
                        border: `1px solid ${theme.border}`,
                        padding: '2px 7px',
                        textShadow: '0 1px 0 #000',
                      }}
                    >
                      {metric ? metric.short : `${fmtNum(sRow?.totalCombatPower || 0)} LC`}
                    </div>
                    {pRow && (
                      <div style={{ fontSize: 9.5, color: 'rgba(235, 245, 255, 0.85)' }}>
                        {(WEAPON_MAP[pRow.weaponId || 'kiem'] || WEAPONS[0]).name}
                        {pRow.online ? ' · Online' : ''}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
