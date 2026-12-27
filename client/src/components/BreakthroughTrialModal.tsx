import React from 'react';
import { PixelIcon } from './PixelIcons';
import { ITEMS, REALMS, getRealmBossDef } from '../../../shared/gameData';
import type { ClientMessage, PlayerPrivateState, WorldEntityState } from '../../../shared/protocol';
import { sfx } from '../utils/sfx';

interface Props {
  self: PlayerPrivateState;
  entities: WorldEntityState[];
  onSend: (msg: ClientMessage) => void;
  onClose: () => void;
}

export const BreakthroughTrialModal: React.FC<Props> = ({ self, onSend, onClose }) => {
  const realm = REALMS[Math.min(REALMS.length - 1, self.realmId)];
  const nextRealm = REALMS[Math.min(REALMS.length - 1, self.realmId + 1)];
  const bossDef = getRealmBossDef(self.realmId);
  const isMajor = Boolean(realm.isMajorBreakthrough);
  const tuViReady = self.tuVi >= realm.maxTuVi || self.role === 'admin';
  const reqLevel = nextRealm.minLevel || 1;
  const levelReady = (self.level || 1) >= reqLevel || self.role === 'admin';
  const reqId = realm.breakthroughItemId;
  const reqQty = realm.breakthroughItemQty || 1;
  const reqItem = reqId ? ITEMS[reqId] : null;
  const ownedCatalyst = reqId ? self.inventory[reqId] || 0 : 0;
  const hasCatalyst = !reqId || ownedCatalyst >= reqQty || self.role === 'admin';
  const hasHoKiep = (self.tribulationBuffUntil || 0) > Date.now();
  const hoKiepCount = self.inventory['ho_kiep_dan'] || 0;

  if (self.realmId >= REALMS.length - 1) {
    return (
      <div className="px-box px-box-gold" style={{ padding: 14, textAlign: 'center' }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#f5c451' }}><PixelIcon name="star" size={13} /> Đã Đạt Đỉnh Chân Tiên Vĩnh Hằng!</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Boss Preview Card */}
      <div
        className="px-box"
        style={{
          padding: 12,
          borderColor: isMajor ? '#ff5268' : '#b876ff',
          background: isMajor ? 'rgba(64, 14, 34, 0.85)' : 'rgba(22, 18, 48, 0.88)',
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            background: 'radial-gradient(circle, rgba(168,118,255,0.28), rgba(10,12,26,0.95))',
            border: `2px solid ${isMajor ? '#ff5268' : '#c48bff'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              transform: 'scale(1.42)',
              backgroundImage: 'url(/assets/sprites/boss_sheet.png?v=4)',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: `0px -${(bossDef.realmId % 24) * 64}px`,
              imageRendering: 'pixelated',
            }}
          />
        </div>

        <div style={{ flex: 1, minWidth: 190 }}>
          <div style={{ fontSize: 11, color: isMajor ? '#ff8ca2' : '#c48bff', fontWeight: 700 }}>
            {isMajor ? 'ĐẠI CẢNH GIỚI · BÍ CẢNH TRẢM BOSS' : 'BÍ CẢNH ĐỘ KIẾP · THỦ HỘ CẢNH GIỚI'}
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#ffe27a', marginTop: 2 }}>
            <PixelIcon name="skull" size={13} /> {bossDef.name}
          </div>
          <div style={{ fontSize: 11, color: '#9aa8c7', marginTop: 1 }}>{bossDef.title}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6, fontSize: 12 }}>
            <span className="px-tag" style={{ borderColor: '#ff5268', color: '#ff96a8' }}>
              HP Boss: {bossDef.hp.toLocaleString('en-US')}
            </span>
            <span className="px-tag" style={{ borderColor: '#ffbe55', color: '#ffe28a' }}>
              Công: {bossDef.atk.toLocaleString('en-US')}
            </span>
            <span className="px-tag" style={{ borderColor: '#58e396', color: '#96ffe0' }}>
              → {nextRealm.name}
            </span>
          </div>
        </div>
      </div>

      {/* Requirements & Buffs */}
      <div className="px-box px-box-indigo" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
        <div style={{ color: '#dbe5ff' }}>
          Khi bấm vào Bí Cảnh, bạn sẽ được truyền tống tới <strong>Thiên Kiếp Độ Phá Đài</strong> để trực tiếp giao chiến với <strong>{bossDef.name}</strong>.
          <strong style={{ color: '#58e396' }}> Hạ gục Boss = Đột phá thành công 100%!</strong>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', fontSize: 11 }}>
          <span>
            Tu Vi:{' '}
            <strong style={{ color: tuViReady ? '#58e396' : '#ff6b7a' }}>
              {Math.min(100, Math.round((self.tuVi / Math.max(1, realm.maxTuVi)) * 100))}% {tuViReady ? '' : '(Cần 100%)'}
            </strong>
          </span>
          <span>
            Cấp Độ:{' '}
            <strong style={{ color: levelReady ? '#58e396' : '#ff6b7a' }}>
              Lv.{self.level || 1}/{reqLevel} {levelReady ? '' : `(Thiếu ${reqLevel - (self.level || 1)} Lv)`}
            </strong>
          </span>
          {reqItem && (
            <span>
              Vật phẩm:{' '}
              <strong style={{ color: hasCatalyst ? '#58e396' : '#ff6b7a' }}>
                {reqItem.name} ({ownedCatalyst}/{reqQty})
              </strong>
            </span>
          )}
          {hoKiepCount > 0 && !hasHoKiep && (
            <button
              className="px-btn"
              style={{ padding: '2px 8px', fontSize: 11, borderColor: '#b876ff', color: '#dfb0ff' }}
              onClick={() => {
                sfx.danhoi();
                onSend({ type: 'use_item', itemId: 'ho_kiep_dan' });
              }}
            >
              Dùng Hộ Kiếp Đan (+Hộ Thuẫn, còn {hoKiepCount})
            </button>
          )}
          {hasHoKiep && <span className="px-tag" style={{ borderColor: '#58e396', color: '#58e396' }}><PixelIcon name="check" size={13} /> Đã kích Hộ Kiếp</span>}
        </div>
      </div>

      {/* Enter Arena Button */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {self.worldId === 'trial' ? (
          <button
            className="px-btn px-btn-crimson"
            style={{ padding: '8px 14px', fontSize: 13 }}
            onClick={() => {
              sfx.click();
              onSend({ type: 'leave_breakthrough_trial' });
              onClose();
            }}
          >
            Rút Lui Về Đại Điện
          </button>
        ) : (
          <button
            className={`px-btn px-btn-gold ${tuViReady && levelReady && hasCatalyst ? 'anim-gold-ready' : ''}`}
            disabled={!tuViReady || !levelReady || !hasCatalyst}
            style={{ padding: '10px 18px', fontSize: 13, flex: 1 }}
            onClick={() => {
              sfx.breakthrough();
              onSend({ type: 'enter_breakthrough_trial' });
              onClose();
            }}
          >
            VÀO BÍ CẢNH TRẢM BOSS → {nextRealm.name}
          </button>
        )}
      </div>
    </div>
  );
};
