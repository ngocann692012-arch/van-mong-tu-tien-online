import React, { useMemo, useState } from 'react';
import { REALMS, SKINS } from '../../../shared/gameData';
import type { AdminPlayerSummary } from '../../../shared/protocol';
import { sfx } from '../utils/sfx';

interface Props {
  accounts: AdminPlayerSummary[];
  selectedId: string;
  onSelect: (id: string) => void;
  showBannedButton?: React.ReactNode;
}

type FilterMode = 'all' | 'online' | 'admin' | 'muted';

export const AdminPlayerPicker: React.FC<Props> = ({
  accounts,
  selectedId,
  onSelect,
  showBannedButton,
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [expanded, setExpanded] = useState(true);

  const selectedAcc = useMemo(
    () => accounts.find((a) => a.id === selectedId) || accounts[0] || null,
    [accounts, selectedId]
  );

  const counts = useMemo(
    () => ({
      all: accounts.length,
      online: accounts.filter((a) => a.online).length,
      admin: accounts.filter((a) => a.role === 'admin').length,
      muted: accounts.filter((a) => a.muted).length,
    }),
    [accounts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts
      .filter((a) => {
        if (filterMode === 'online' && !a.online) return false;
        if (filterMode === 'admin' && a.role !== 'admin') return false;
        if (filterMode === 'muted' && !a.muted) return false;
        if (!q) return true;
        const realmName = REALMS[Math.min(REALMS.length - 1, a.realmId || 0)]?.name?.toLowerCase() || '';
        return (
          a.name.toLowerCase().includes(q) ||
          a.username.toLowerCase().includes(q) ||
          (a.lastIp || '').toLowerCase().includes(q) ||
          realmName.includes(q) ||
          a.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.id === selectedId && b.id !== selectedId) return -1;
        if (b.id === selectedId && a.id !== selectedId) return 1;
        if (a.online !== b.online) return a.online ? -1 : 1;
        return (b.level || 1) - (a.level || 1);
      });
  }, [accounts, filterMode, query, selectedId]);

  const selSkin = selectedAcc ? SKINS.find((s) => s.id === selectedAcc.skinId) || SKINS[0] : SKINS[0];
  const selRealm = selectedAcc ? REALMS[Math.min(REALMS.length - 1, selectedAcc.realmId || 0)] : REALMS[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      {/* Current Target Spotlight Card + Collapse Toggle + Banned List Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          background: 'linear-gradient(90deg, rgba(24, 34, 62, 0.96) 0%, rgba(12, 17, 32, 0.96) 100%)',
          border: '2px solid #f5c451',
          padding: '7px 10px',
        }}
      >
        {selectedAcc ? (
          <>
            <div
              style={{
                width: 40,
                height: 40,
                border: `2px solid ${selSkin.accent}`,
                background: '#080c17',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              <img
                src={selSkin.portraitUrl}
                alt={selectedAcc.name}
                style={{ width: 38, height: 38, objectFit: 'cover', imageRendering: 'pixelated' }}
              />
            </div>
            <div style={{ flex: 1, minWidth: 165 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 10, color: '#f5c451', fontWeight: 700 }}>ĐANG CHỌN:</span>
                <span style={{ fontSize: 13.5, fontWeight: 800, color: '#ffffff' }}>{selectedAcc.name}</span>
                <span style={{ fontSize: 11, color: '#72ffe0' }}>@{selectedAcc.username}</span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: selectedAcc.online ? '#58e396' : '#8594b8',
                  }}
                >
                  {selectedAcc.online ? '● Online' : '○ Offline'}
                </span>
                {selectedAcc.role === 'admin' && (
                  <span className="px-tag" style={{ fontSize: 9.5, color: '#ff78c8', borderColor: '#ff78c8' }}>
                    ADMIN
                  </span>
                )}
                {selectedAcc.muted && (
                  <span className="px-tag" style={{ fontSize: 9.5, color: '#ff6b8b', borderColor: '#ff6b8b' }}>
                    MUTED
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10.5, color: '#a8b7d9', marginTop: 2 }}>
                <span style={{ color: selRealm.badgeColor, fontWeight: 700 }}>{selRealm.name}</span>
                {' · '}Lv.{selectedAcc.level || 1}
                {selectedAcc.lastIp ? ` · IP: ${selectedAcc.lastIp}` : ''}
              </div>
            </div>
          </>
        ) : (
          <div style={{ flex: 1, fontSize: 12, color: '#9aa8c7' }}>Chưa có mục tiêu khả dụng.</div>
        )}

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`px-btn ${expanded ? 'px-btn-gold' : ''}`}
            style={{ fontSize: 11, padding: '5px 9px' }}
            onClick={() => {
              sfx.click();
              setExpanded((v) => !v);
            }}
          >
            {expanded ? 'Thu Gọn DS ▴' : `Chọn Đạo Hữu (${accounts.length}) ▾`}
          </button>
          {showBannedButton}
        </div>
      </div>

      {/* Expandable Searchable Player Card Grid */}
      {expanded && (
        <div
          style={{
            background: '#090d19',
            border: '2px solid #354166',
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }}
        >
          {/* Search Bar + Filter Pills */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 200px', display: 'flex', alignItems: 'center' }}>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm nhanh theo Tên, @username, Cảnh giới hoặc IP..."
                style={{
                  width: '100%',
                  background: '#11172a',
                  border: '2px solid #475788',
                  color: '#ffffff',
                  padding: '5px 28px 5px 9px',
                  fontSize: 12,
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  style={{
                    position: 'absolute',
                    right: 6,
                    background: 'transparent',
                    border: 'none',
                    color: '#ff8da1',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {(
                [
                  ['all', `Tất cả (${counts.all})`],
                  ['online', `● Online (${counts.online})`],
                  ['admin', `Admin (${counts.admin})`],
                  ['muted', `Muted (${counts.muted})`],
                ] as [FilterMode, string][]
              ).map(([mode, lbl]) => (
                <button
                  key={mode}
                  type="button"
                  className={`px-btn ${filterMode === mode ? 'px-btn-jade' : ''}`}
                  style={{ fontSize: 10.5, padding: '4px 7px' }}
                  onClick={() => {
                    sfx.click();
                    setFilterMode(mode);
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Player Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
              gap: 6,
              maxHeight: 210,
              overflowY: 'auto',
              paddingRight: 2,
            }}
          >
            {filtered.length === 0 ? (
              <div style={{ fontSize: 11.5, color: '#7f8db0', padding: '10px 6px' }}>
                Không tìm thấy đạo hữu nào khớp "{query}".
              </div>
            ) : (
              filtered.map((a) => {
                const isSel = a.id === selectedId;
                const sk = SKINS.find((s) => s.id === a.skinId) || SKINS[0];
                const rm = REALMS[Math.min(REALMS.length - 1, a.realmId || 0)];
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="vmt-admin-picker-card"
                    onClick={() => {
                      sfx.click();
                      onSelect(a.id);
                    }}
                    style={{
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 8px',
                      cursor: 'pointer',
                      border: `2px solid ${isSel ? '#f5c451' : a.online ? '#2d574b' : '#252f4c'}`,
                      background: isSel
                        ? 'linear-gradient(90deg, rgba(64, 48, 16, 0.92), rgba(26, 22, 12, 0.95))'
                        : 'rgba(15, 20, 36, 0.92)',
                      boxShadow: isSel ? '0 0 10px rgba(245, 196, 81, 0.35)' : undefined,
                      fontFamily: 'var(--font-pixel)',
                    }}
                  >
                    <img
                      src={sk.portraitUrl}
                      alt={a.name}
                      style={{
                        width: 32,
                        height: 32,
                        border: `1.5px solid ${sk.accent}`,
                        background: '#080c17',
                        objectFit: 'cover',
                        imageRendering: 'pixelated',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: isSel ? '#ffe28a' : '#eef3ff',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {a.name}
                        </span>
                        <span style={{ fontSize: 9.5, color: a.online ? '#58e396' : '#64748b' }}>
                          {a.online ? '●' : '○'}
                        </span>
                        {a.role === 'admin' && (
                          <span style={{ fontSize: 9, color: '#ff78c8', fontWeight: 700 }}>[AD]</span>
                        )}
                        {a.muted && (
                          <span style={{ fontSize: 9, color: '#ff6b8b', fontWeight: 700 }}>[M]</span>
                        )}
                      </div>
                      <div style={{ fontSize: 10, color: '#72ffe0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        @{a.username} · Lv.{a.level || 1}
                      </div>
                      <div style={{ fontSize: 9.5, color: rm.badgeColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {rm.name} {a.lastIp ? `· ${a.lastIp}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
