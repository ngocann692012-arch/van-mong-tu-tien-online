import React, { useEffect, useState } from 'react';
import { PixelIcon } from './PixelIcons';
import { SEA_MAPS, type SeaMapDef, isSeaWorld } from '../../../shared/seaMaps';
import { REALMS } from '../../../shared/gameData';
import type { ClientMessage, PlayerPrivateState, PlayerPublicState } from '../../../shared/protocol';
import { sfx } from '../utils/sfx';
import { preloadMapImage } from '../utils/mapImageCache';

interface Props {
  self: PlayerPrivateState;
  players: PlayerPublicState[];
  onSend: (msg: ClientMessage) => void;
  onClose: () => void;
}

export const SeaWorldPanel: React.FC<Props> = ({ self, players, onSend, onClose }) => {
  const activeSea = SEA_MAPS.find((m) => m.id === self.worldId);
  const [selectedId, setSelectedId] = useState<string>(activeSea?.id || SEA_MAPS[0].id);
  const selected: SeaMapDef = SEA_MAPS.find((m) => m.id === selectedId) || SEA_MAPS[0];

  // Immediately preload the selected Sea Map in high priority so teleporting renders in 0ms!
  useEffect(() => {
    void preloadMapImage(selected.imageUrl, true);
  }, [selected.imageUrl]);
  const isAdmin = self.role === 'admin';
  const curRealmName = REALMS[Math.min(REALMS.length - 1, self.realmId)]?.name || 'Phàm Nhân';

  const canEnter = (m: SeaMapDef) =>
    isAdmin || ((self.level || 1) >= m.minLevel && self.realmId >= m.minRealmId);

  const fmtCompact = (n: number) => {
    if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
    if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return String(n);
  };

  const enterMap = (m: SeaMapDef) => {
    if (!canEnter(m)) {
      sfx.error();
      return;
    }
    void preloadMapImage(m.imageUrl, true);
    sfx.ngukiem();
    onSend({ type: 'teleport_world', target: m.id });
    onClose();
  };

  const unlockedCount = SEA_MAPS.filter((m) => canEnter(m)).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Top Status Bar */}
      <div
        className="px-box px-box-indigo"
        style={{
          padding: '8px 10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
        }}
      >
        <div style={{ fontSize: 12, color: '#d7e2ff' }}>
          <strong style={{ color: '#f5c451' }}><PixelIcon name="sea" size={13} /> THIÊN QUYẾT ĐẠI LỤC · 13 LINH VỰC</strong>
          <div style={{ fontSize: 11, color: '#9aa8c7', marginTop: 2 }}>
            Hiện tại: <span style={{ color: '#72ffe0' }}>Lv.{self.level || 1}</span> ·{' '}
            <span style={{ color: '#ffe27a' }}>{curRealmName}</span> · Đã mở{' '}
            <strong style={{ color: '#58e396' }}>
              {unlockedCount}/{SEA_MAPS.length}
            </strong>{' '}
            lĩnh vực {isAdmin ? '(Admin mở toàn bộ)' : ''}
          </div>
        </div>
        {isSeaWorld(self.worldId) && (
          <button
            className="px-btn px-btn-jade"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onClick={() => {
              sfx.ngukiem();
              onSend({ type: 'teleport_world', target: 'sect' });
              onClose();
            }}
          >
            Về Cổng Sơn Môn
          </button>
        )}
      </div>

      {/* Main Responsive Split: Interactive World Map + Selected Realm Detail */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 10,
          alignItems: 'start',
        }}
      >
        {/* Interactive World Map of Thiên Quyết Đại Lục */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '832 / 1120',
            maxHeight: 370,
            background: '#081224',
            border: '2px solid #f5c451',
            overflow: 'hidden',
          }}
        >
          <img
            src="/assets/sea/world_map_thien_quyet.webp"
            alt="Bản đồ Thiên Quyết Đại Lục"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              filter: 'brightness(0.92) contrast(1.06)',
            }}
          />
          {SEA_MAPS.map((m) => {
            const unlocked = canEnter(m);
            const isSel = m.id === selected.id;
            const isHere = self.worldId === m.id;
            const countHere = players.filter((p) => p.worldId === m.id).length;
            return (
              <button
                key={m.id}
                onClick={() => {
                  sfx.click();
                  setSelectedId(m.id);
                }}
                title={`${m.order}. ${m.name} (Lv.${m.minLevel} · ${m.minRealmName})`}
                style={{
                  position: 'absolute',
                  left: `${m.pinX}%`,
                  top: `${m.pinY}%`,
                  transform: `translate(-50%, -50%) scale(${isSel ? 1.24 : 1})`,
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: `2px solid ${isHere ? '#58e396' : isSel ? '#ffffff' : unlocked ? m.color : '#64748b'}`,
                  background: isHere
                    ? '#065f46'
                    : isSel
                      ? m.color
                      : unlocked
                        ? 'rgba(11, 18, 34, 0.88)'
                        : 'rgba(15, 23, 42, 0.85)',
                  color: isSel && !isHere ? '#0a0f1c' : unlocked ? '#ffffff' : '#94a3b8',
                  fontSize: 10,
                  fontWeight: 800,
                  cursor: 'pointer',
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: isSel
                    ? `0 0 12px ${m.color}, 0 0 4px #ffffff`
                    : unlocked
                      ? `0 0 6px ${m.color}`
                      : 'none',
                  zIndex: isSel ? 5 : 2,
                }}
              >
                {unlocked ? m.order : ''}
                {countHere > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -7,
                      right: -7,
                      background: '#10b981',
                      color: '#04120c',
                      borderRadius: 99,
                      padding: '0 4px',
                      fontSize: 8,
                      fontWeight: 800,
                    }}
                  >
                    {countHere}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Realm Preview & Teleport Card */}
        <div
          className="px-box"
          style={{
            padding: 10,
            borderColor: selected.color,
            background: 'rgba(12, 18, 34, 0.94)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden', border: `1px solid ${selected.color}` }}>
            <img
              src={selected.imageUrl}
              alt={selected.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <div
              style={{
                position: 'absolute',
                left: 6,
                top: 6,
                background: 'rgba(6, 10, 20, 0.86)',
                border: `1px solid ${selected.color}`,
                padding: '2px 7px',
                fontSize: 10,
                fontWeight: 700,
                color: selected.color,
              }}
            >
              TẦNG {selected.order} / 13 · LINH KHÍ ×{selected.qiMultiplier}
            </div>
            {self.worldId === selected.id && (
              <div
                style={{
                  position: 'absolute',
                  right: 6,
                  top: 6,
                  background: '#065f46',
                  border: '1px solid #58e396',
                  padding: '2px 7px',
                  fontSize: 10,
                  fontWeight: 700,
                  color: '#d1fae5',
                }}
              >
                ĐANG Ở ĐÂY
              </div>
            )}
          </div>

          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: selected.color }}>{selected.name}</div>
            <div style={{ fontSize: 11, color: '#9aa8c7' }}>{selected.subtitle}</div>
            <div style={{ fontSize: 11, color: '#cfd9f2', marginTop: 4, lineHeight: 1.4 }}>{selected.lore}</div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
              fontSize: 11,
              background: 'rgba(6, 10, 22, 0.72)',
              padding: 7,
              border: '1px solid #263354',
            }}
          >
            <div>
              <span style={{ color: '#9aa8c7' }}>Yêu cầu Cấp:</span>{' '}
              <strong style={{ color: (self.level || 1) >= selected.minLevel || isAdmin ? '#58e396' : '#ff6b81' }}>
                Lv.{selected.minLevel}
              </strong>
            </div>
            <div>
              <span style={{ color: '#9aa8c7' }}>Cảnh giới:</span>{' '}
              <strong style={{ color: self.realmId >= selected.minRealmId || isAdmin ? '#58e396' : '#ff6b81' }}>
                {selected.minRealmName}
              </strong>
            </div>
            <div>
              <span style={{ color: '#9aa8c7' }}>Quái thường:</span>{' '}
              <span style={{ color: '#e2e8f0' }}>{selected.mobName}</span>
            </div>
            <div>
              <span style={{ color: '#9aa8c7' }}>EXP / Quái:</span>{' '}
              <strong style={{ color: '#72ffe0' }}>+{fmtCompact(selected.mobExp)}</strong>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <span style={{ color: '#9aa8c7' }}><PixelIcon name="crown" size={13} /> Boss Linh Vực:</span>{' '}
              <strong style={{ color: '#ffe27a' }}>{selected.bossName}</strong> (HP {fmtCompact(selected.bossHp)} · +{fmtCompact(selected.bossExp)} EXP · +{fmtCompact(selected.bossJade)} Ngọc)
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <span style={{ color: '#9aa8c7' }}><PixelIcon name="linhthach" size={13} /> Rơi Thánh Vật Đột Phá:</span>{' '}
              <strong style={{ color: '#f472b6' }}>{selected.dropItemName}</strong> ({Math.round(selected.mobDropChance * 100)}% quái · Boss chắc chắn rơi ×{selected.bossDropQty})
            </div>
          </div>

          <button
            className={`px-btn ${canEnter(selected) ? 'px-btn-gold' : ''}`}
            disabled={!canEnter(selected) || self.worldId === selected.id}
            style={{
              width: '100%',
              padding: '8px 12px',
              fontSize: 13,
              opacity: canEnter(selected) && self.worldId !== selected.id ? 1 : 0.65,
            }}
            onClick={() => enterMap(selected)}
          >
            {self.worldId === selected.id
              ? 'Đang ở Linh Vực này'
              : canEnter(selected)
                ? `Truyền Tống tới ${selected.name}`
                : `Cần Lv.${selected.minLevel} & ${selected.minRealmName}`}
          </button>
        </div>
      </div>

      {/* Compact Scrollable List of All 13 Realms */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))',
          gap: 6,
        }}
      >
        {SEA_MAPS.map((m) => {
          const unlocked = canEnter(m);
          const isSel = m.id === selected.id;
          const isHere = self.worldId === m.id;
          return (
            <button
              key={m.id}
              className={`px-btn ${isSel ? 'px-btn-gold' : ''}`}
              onClick={() => {
                sfx.click();
                setSelectedId(m.id);
              }}
              style={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                padding: '5px 7px',
                gap: 2,
                textAlign: 'left',
                borderColor: isHere ? '#58e396' : isSel ? '#f5c451' : unlocked ? m.color : '#334155',
                opacity: unlocked ? 1 : 0.68,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: isSel ? '#1a1204' : m.color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%' }}>
                {unlocked ? `${m.order}.` : ''} {m.name}
              </div>
              <div style={{ fontSize: 9.5, color: isSel ? '#2d1f06' : '#9aa8c7' }}>
                Lv.{m.minLevel} · {m.minRealmName} · ×{m.qiMultiplier}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
