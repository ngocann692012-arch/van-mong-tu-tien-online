import React, { useState } from 'react';
import {
  ALCHEMY_RECIPES,
  GONGFA_LIST,
  ITEMS,
  PETS,
  PVP_ZONES,
  QUESTS,
  REALMS,
  SKINS,
  WEAPONS,
  WEAPON_MAP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZONES,
  getZoneAtPoint,
} from '../../../shared/gameData';
import { PixelIcon } from './PixelIcons';
import type {
  AdminPlayerSummary,
  ClientMessage,
  LeaderboardEntry,
  MarketListing,
  PlayerPrivateState,
  PlayerPublicState,
  SectInfo,
} from '../../../shared/protocol';
import type { ModalId } from './HudOverlay';
import { sfx } from '../utils/sfx';

interface Props {
  modal: ModalId;
  self: PlayerPrivateState;
  players: PlayerPublicState[];
  sects: SectInfo[];
  market: MarketListing[];
  leaderboard: LeaderboardEntry[];
  adminAccounts: AdminPlayerSummary[];
  pixelateMap: boolean;
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  showOtherPlayers: boolean;
  showJoystick: boolean;
  onTogglePixelateMap: () => void;
  onToggleSfx: () => void;
  onToggleBgm: () => void;
  onToggleOtherPlayers: () => void;
  onToggleJoystick: () => void;
  onLogout: () => void;
  onClose: () => void;
  onSend: (msg: ClientMessage) => void;
  onNavigateToZone: (zoneId: string) => void;
}

export const GameModals: React.FC<Props> = ({
  modal,
  self,
  players,
  sects,
  market,
  leaderboard,
  adminAccounts,
  pixelateMap,
  sfxEnabled,
  bgmEnabled,
  showOtherPlayers,
  showJoystick,
  onTogglePixelateMap,
  onToggleSfx,
  onToggleBgm,
  onToggleOtherPlayers,
  onToggleJoystick,
  onLogout,
  onClose,
  onSend,
  onNavigateToZone,
}) => {
  const [bagTab, setBagTab] = useState<'bag' | 'market'>('bag');
  const [sectInput, setSectInput] = useState('');
  const [sellItem, setSellItem] = useState<string>('linh_thao');
  const [sellQty, setSellQty] = useState<number>(5);
  const [sellPrice, setSellPrice] = useState<number>(20);

  // Admin panel states
  const [giftTargetId, setGiftTargetId] = useState<string>('');
  const [giftItemId, setGiftItemId] = useState<string>('kim_dan_bao_lo');
  const [giftQty, setGiftQty] = useState<number>(5);
  const [giftStones, setGiftStones] = useState<number>(5000);
  const [giftJade, setGiftJade] = useState<number>(200);
  const [giftTuVi, setGiftTuVi] = useState<number>(1000);
  const [giftRealmId, setGiftRealmId] = useState<number>(12);
  const [broadcastText, setBroadcastText] = useState<string>('');

  if (!modal) return null;

  const realm = REALMS[Math.min(REALMS.length - 1, self.realmId)];
  const nextRealm = REALMS[Math.min(REALMS.length - 1, self.realmId + 1)];
  const currentZone = getZoneAtPoint(self.x, self.y, self.worldId);
  const tuViPct = Math.min(100, Math.round((self.tuVi / Math.max(1, self.maxTuVi)) * 100));

  const titleMap: Record<Exclude<ModalId, null>, string> = {
    tuluyen: 'TU LUYỆN & CẢNH GIỚI',
    congphap: 'TÀNG KINH CÁC · CÔNG PHÁP',
    luyendan: 'LUYỆN ĐAN CÁC · ĐAN LÔ',
    linhthu: 'LINH THÚ VIÊN',
    tongmon: 'TÔNG MÔN ĐẠI PHÁI',
    nhiemvu: 'NHIỆM VỤ TÔNG MÔN',
    hanhtrang: 'HÀNH TRANG & CHỢ ĐEN',
    leaderboard: 'BẢNG PHONG THẦN (BXH)',
    admin: '👑 THẦN QUYỀN ADMIN · ĐẠO TỔ',
    map: self.worldId === 'pvp' ? 'BẢN ĐỒ ĐẤU TRƯỜNG PVP' : 'BẢN ĐỒ VÂN MỘNG SƠN',
    settings: 'CÀI ĐẶT HỆ THỐNG',
  };

  const selectedTargetId = giftTargetId || adminAccounts.find((a) => a.id !== self.id)?.id || self.id;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 8, 16, 0.55)',
        zIndex: 30,
      }}
    >
      <div
        className="px-box px-box-gold anim-pop-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: modal === 'map' ? 'min(780px, 94vw)' : 'min(580px, 94vw)',
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 16,
          background: '#101628',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, borderBottom: '2px solid #283354', paddingBottom: 8 }}>
          <span style={{ fontSize: 17, fontWeight: 700, color: '#f5c451' }}>{titleMap[modal]}</span>
          <button
            className="px-btn px-btn-crimson"
            style={{ padding: '3px 10px', fontSize: 12 }}
            onClick={() => {
              sfx.click();
              onClose();
            }}
          >
            Đóng [X]
          </button>
        </div>

        {/* Body */}
        <div style={{ overflowY: 'auto', flex: 1, paddingRight: 4 }}>
          {modal === 'tuluyen' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>
                      {self.name} · <span style={{ color: realm.badgeColor }}>{realm.name}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#9aa8c7', marginTop: 2 }}>
                      Vị trí: {currentZone.name} (Hệ số Tụ Khí x{currentZone.qiMultiplier})
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, color: '#f5c451', fontWeight: 700 }}>Lực chiến: {self.combatPower.toLocaleString('en-US')}</div>
                    <div style={{ fontSize: 12, color: '#52e8b8' }}>+{Math.round(self.qiPerSec * self.qiMultiplier)} Linh Khí / giây</div>
                  </div>
                </div>

                <div style={{ fontSize: 12, marginBottom: 4, color: '#9aa8c7' }}>
                  Tu Vi hiện tại: <strong style={{ color: '#52e8b8' }}>{self.tuVi.toLocaleString('en-US')}</strong> / {self.maxTuVi.toLocaleString('en-US')} ({tuViPct}%)
                </div>
                <div className="px-bar-track" style={{ height: 16, marginBottom: 10 }}>
                  <div className="px-bar-fill" style={{ width: `${tuViPct}%`, background: 'linear-gradient(180deg, #52e8b8 0%, #248a68 100%)' }} />
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    className={`px-btn ${self.meditating ? 'px-btn-jade' : ''}`}
                    onClick={() => {
                      sfx.click();
                      onSend({ type: 'toggle_meditate' });
                    }}
                  >
                    {self.meditating ? 'Đang Ngồi Tụ Khí' : 'Ngồi Thiền Tụ Khí'}
                  </button>
                  <button
                    className={`px-btn px-btn-gold ${tuViPct >= 100 ? 'anim-gold-ready' : ''}`}
                    disabled={tuViPct < 100 || self.realmId >= REALMS.length - 1}
                    onClick={() => {
                      sfx.breakthrough();
                      onSend({ type: 'breakthrough' });
                    }}
                  >
                    {self.realmId >= REALMS.length - 1
                      ? 'Đạt Đỉnh Hóa Thần'
                      : `Đột Phá → ${nextRealm.name} (${Math.round(realm.breakthroughRate * 100)}%)`}
                  </button>
                  <button
                    className="px-btn"
                    onClick={() => {
                      sfx.click();
                      onNavigateToZone('dai-dien');
                      onClose();
                    }}
                  >
                    Tới Bát Quái Trận (x1.8)
                  </button>
                </div>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451' }}>
                    Môn Phái & Vũ Khí Tu Luyện ({(WEAPON_MAP[self.weaponId || 'kiem'] || WEAPONS[0]).sectName})
                  </div>
                  <span className="px-tag" style={{ color: (WEAPON_MAP[self.weaponId || 'kiem'] || WEAPONS[0]).accent }}>
                    {(WEAPON_MAP[self.weaponId || 'kiem'] || WEAPONS[0]).mechanicTitle}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#c7d3f0', marginBottom: 8 }}>
                  {(WEAPON_MAP[self.weaponId || 'kiem'] || WEAPONS[0]).mechanicDesc}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 6 }}>
                  {WEAPONS.map((w) => {
                    const active = self.weaponId === w.id;
                    return (
                      <button
                        key={w.id}
                        className={`px-btn ${active ? 'px-btn-gold' : ''}`}
                        onClick={() => {
                          sfx.basicSlash(w.id);
                          onSend({ type: 'change_weapon', weaponId: w.id });
                        }}
                        style={{ flexDirection: 'column', padding: '6px 4px', gap: 3, borderColor: active ? '#ffe28a' : w.color }}
                      >
                        <PixelIcon name={`weapon_${w.id}`} size={22} />
                        <span style={{ fontSize: 12, fontWeight: 700 }}>{w.name}</span>
                        <span style={{ fontSize: 9, opacity: 0.85 }}>{w.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 8 }}>Đổi Ngoại Hình / Skin (Nam & Nữ)</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {SKINS.map((sk) => {
                    const active = self.skinId === sk.id;
                    return (
                      <button
                        key={sk.id}
                        className={`px-btn ${active ? 'px-btn-gold' : ''}`}
                        onClick={() => {
                          sfx.click();
                          onSend({ type: 'change_skin', skinId: sk.id });
                        }}
                        style={{ flexDirection: 'column', padding: '6px 4px', gap: 2, borderColor: active ? '#f5c451' : sk.accent }}
                      >
                        <div
                          style={{
                            width: 56,
                            height: 56,
                            transform: 'scale(0.85)',
                            margin: '-4px 0',
                            backgroundImage: 'url(/assets/sprites/cultivator_sheet.png)',
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: `0px -${sk.row * 56}px`,
                            imageRendering: 'pixelated',
                          }}
                        />
                        <span style={{ fontSize: 11 }}>{sk.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 8 }}>Lộ Trình Cảnh Giới</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(125px, 1fr))', gap: 6 }}>
                  {REALMS.map((r) => {
                    const reached = self.realmId >= r.id;
                    const current = self.realmId === r.id;
                    return (
                      <div
                        key={r.id}
                        style={{
                          padding: '5px 8px',
                          border: `2px solid ${current ? '#f5c451' : reached ? '#2a6f59' : '#252f4d'}`,
                          background: current ? 'rgba(245, 196, 81, 0.16)' : reached ? 'rgba(62, 199, 154, 0.08)' : '#0b0f1c',
                          fontSize: 12,
                          color: current ? '#f5c451' : reached ? '#96ffe0' : '#6b7a9e',
                        }}
                      >
                        {r.name}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {modal === 'congphap' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {GONGFA_LIST.map((gf) => {
                const lv = self.gongfa[gf.id] || 0;
                const cost = gf.baseCost * (lv + 1);
                return (
                  <div key={gf.id} className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#8ce2ff' }}>
                        {gf.name} <span style={{ color: '#f5c451' }}>· Tầng {lv}/{gf.maxLevel}</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#9aa8c7', marginTop: 3 }}>{gf.bonusPerLevel}</div>
                    </div>
                    <button
                      className="px-btn px-btn-gold"
                      disabled={lv >= gf.maxLevel || self.spiritStones < cost}
                      onClick={() => {
                        sfx.skill();
                        onSend({ type: 'upgrade_gongfa', gongfaId: gf.id });
                      }}
                    >
                      {lv >= gf.maxLevel ? 'Đại Thành' : `Lĩnh Ngộ (${cost} Đá)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'luyendan' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: '#9aa8c7' }}>
                Thu thập Linh Thảo tại <strong style={{ color: '#58e396' }}>Dược Viên</strong> hoặc mua ở Chợ Đen để khai lò luyện đan.
              </div>
              {ALCHEMY_RECIPES.map((rec) => {
                const out = ITEMS[rec.outputItemId];
                const canCraft =
                  self.realmId >= rec.minRealmId &&
                  self.spiritStones >= rec.spiritStoneCost &&
                  rec.ingredients.every((ing) => (self.inventory[ing.itemId] || 0) >= ing.qty);
                return (
                  <div key={rec.id} className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#58e396' }}>
                        {out.name} x{rec.outputQty}
                      </div>
                      <div style={{ fontSize: 12, color: '#9aa8c7', marginTop: 2 }}>{out.description}</div>
                      <div style={{ fontSize: 12, color: '#f5c451', marginTop: 4 }}>
                        Nguyên liệu:{' '}
                        {rec.ingredients
                          .map((i) => `${ITEMS[i.itemId].name} (${self.inventory[i.itemId] || 0}/${i.qty})`)
                          .join(' + ')}{' '}
                        · {rec.spiritStoneCost} Linh Thạch
                      </div>
                    </div>
                    <button
                      className="px-btn px-btn-jade"
                      disabled={!canCraft}
                      onClick={() => {
                        sfx.skill();
                        onSend({ type: 'craft_pill', recipeId: rec.id });
                      }}
                    >
                      Khai Lò
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'linhthu' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {PETS.map((pet) => {
                const owned = self.ownedPets.includes(pet.id);
                const equipped = self.petId === pet.id;
                return (
                  <div key={pet.id} className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#7ee6ff' }}>
                        {pet.name} <span style={{ fontSize: 12, color: '#9aa8c7' }}>({pet.title})</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#eef3ff', marginTop: 3 }}>{pet.description}</div>
                    </div>
                    {owned ? (
                      <button
                        className={`px-btn ${equipped ? 'px-btn-jade' : 'px-btn-gold'}`}
                        onClick={() => {
                          sfx.click();
                          onSend({ type: 'equip_pet', petId: equipped ? null : pet.id });
                        }}
                      >
                        {equipped ? 'Đang Triệu Hồi' : 'Triệu Hồi'}
                      </button>
                    ) : (
                      <button
                        className="px-btn px-btn-gold"
                        disabled={self.spiritStones < pet.costSpiritStones}
                        onClick={() => {
                          sfx.breakthrough();
                          onSend({ type: 'buy_pet', petId: pet.id });
                        }}
                      >
                        Khế Ước ({pet.costSpiritStones})
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'tongmon' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="px-box px-box-indigo" style={{ padding: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  value={sectInput}
                  onChange={(e) => setSectInput(e.target.value)}
                  placeholder="Tên Tông Môn mới (phí 1,000 Linh Thạch)..."
                  style={{ flex: 1, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '6px 10px', fontSize: 13 }}
                />
                <button
                  className="px-btn px-btn-gold"
                  onClick={() => {
                    sfx.click();
                    onSend({ type: 'sect_create', name: sectInput });
                    setSectInput('');
                  }}
                >
                  Lập Tông Môn
                </button>
              </div>
              {sects.map((s) => (
                <div key={s.id} className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#f5c451' }}>
                      {s.name} <span style={{ fontSize: 12, color: '#52e8b8' }}>Lv.{s.level} · {s.memberCount} đệ tử</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#9aa8c7', marginTop: 2 }}>Tông Chủ: {s.leaderName}</div>
                    <div style={{ fontSize: 12, color: '#d2dcf5', marginTop: 4 }}>"{s.notice}"</div>
                  </div>
                  <button
                    className={`px-btn ${self.sectName === s.name ? 'px-btn-jade' : 'px-btn-gold'}`}
                    disabled={self.sectName === s.name}
                    onClick={() => {
                      sfx.click();
                      onSend({ type: 'sect_join', sectId: s.id });
                    }}
                  >
                    {self.sectName === s.name ? 'Đang Gia Nhập' : 'Gia Nhập'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {modal === 'nhiemvu' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {QUESTS.map((q) => {
                const isActive = self.activeQuestId === q.id;
                const progress = isActive ? self.questProgress : 0;
                const done = isActive && progress >= q.targetCount;
                const z = ZONES.find((zz) => zz.id === q.targetZoneId);
                return (
                  <div
                    key={q.id}
                    className={`px-box ${isActive ? 'px-box-gold' : 'px-box-indigo'}`}
                    style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: isActive ? '#f5c451' : '#9aa8c7' }}>
                        {q.title} {isActive ? `(${progress}/${q.targetCount})` : ''}
                      </div>
                      <div style={{ fontSize: 12, color: '#9aa8c7', marginTop: 3 }}>
                        Địa điểm: {z?.name} · Thưởng: +{q.rewardSpiritStones} Đá, +{q.rewardJade} Tiên Ngọc, +{q.rewardTuVi} Tu Vi
                      </div>
                    </div>
                    {isActive &&
                      (done ? (
                        <button
                          className="px-btn px-btn-gold anim-gold-ready"
                          onClick={() => {
                            sfx.pickup();
                            onSend({ type: 'claim_quest' });
                          }}
                        >
                          Nhận Thưởng
                        </button>
                      ) : (
                        <button
                          className="px-btn px-btn-jade"
                          onClick={() => {
                            sfx.click();
                            onNavigateToZone(q.targetZoneId);
                            onClose();
                          }}
                        >
                          Bay Tới
                        </button>
                      ))}
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'hanhtrang' && (
            <div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <button className={`px-btn ${bagTab === 'bag' ? 'px-btn-gold' : ''}`} onClick={() => setBagTab('bag')}>
                  Hành Trang Cá Nhân
                </button>
                <button className={`px-btn ${bagTab === 'market' ? 'px-btn-gold' : ''}`} onClick={() => setBagTab('market')}>
                  Chợ Đen Online ({market.length})
                </button>
              </div>

              {bagTab === 'bag' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }}>
                  {Object.entries(self.inventory).length === 0 && (
                    <div style={{ color: '#9aa8c7', fontSize: 13 }}>Hành trang trống. Hãy tới Dược Viên hái Linh Thảo!</div>
                  )}
                  {Object.entries(self.inventory).map(([itemId, qty]) => {
                    const item = ITEMS[itemId];
                    if (!item) return null;
                    return (
                      <div key={itemId} className="px-box px-box-indigo" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 14 }}>
                          <span style={{ color: item.rarity === 'tiên' ? '#f5c451' : item.rarity === 'linh' ? '#8ce2ff' : '#58e396' }}>{item.name}</span>
                          <span style={{ color: '#f5c451' }}>x{qty}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#9aa8c7', flex: 1 }}>{item.description}</div>
                        {item.effect && (
                          <button
                            className="px-btn px-btn-jade"
                            style={{ padding: '4px 8px', fontSize: 12 }}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'use_item', itemId });
                            }}
                          >
                            Sử Dụng
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* Quick Sell Form */}
                  <div className="px-box px-box-indigo" style={{ padding: 10, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <select
                      value={sellItem}
                      onChange={(e) => setSellItem(e.target.value)}
                      style={{ background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '5px 8px', fontFamily: 'var(--font-pixel)' }}
                    >
                      {Object.keys(self.inventory).map((id) => (
                        <option key={id} value={id}>
                          {ITEMS[id]?.name || id} (có {self.inventory[id]})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={sellQty}
                      onChange={(e) => setSellQty(Math.max(1, Number(e.target.value)))}
                      style={{ width: 62, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '5px 6px' }}
                    />
                    <span style={{ fontSize: 12, color: '#9aa8c7' }}>Giá/cái:</span>
                    <input
                      type="number"
                      min={1}
                      value={sellPrice}
                      onChange={(e) => setSellPrice(Math.max(1, Number(e.target.value)))}
                      style={{ width: 76, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '5px 6px' }}
                    />
                    <button
                      className="px-btn px-btn-gold"
                      onClick={() => {
                        sfx.click();
                        onSend({ type: 'market_list', itemId: sellItem, qty: sellQty, pricePerUnit: sellPrice });
                      }}
                    >
                      Đăng Bán
                    </button>
                  </div>

                  {market.map((m) => {
                    const item = ITEMS[m.itemId];
                    const total = m.qty * m.pricePerUnit;
                    const isMine = m.sellerId === self.id;
                    return (
                      <div key={m.id} className="px-box px-box-indigo" style={{ padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: '#58e396' }}>
                            {item?.name || m.itemId} x{m.qty}
                          </div>
                          <div style={{ fontSize: 12, color: '#9aa8c7' }}>
                            Người bán: {m.sellerName} · {m.pricePerUnit} Đá/cái (Tổng: {total.toLocaleString('en-US')})
                          </div>
                        </div>
                        <button
                          className={`px-btn ${isMine ? 'px-btn-crimson' : 'px-btn-gold'}`}
                          onClick={() => {
                            sfx.pickup();
                            onSend({ type: 'market_buy', listingId: m.id });
                          }}
                        >
                          {isMine ? 'Thu Hồi' : `Mua (${total})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {modal === 'leaderboard' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: '#9aa8c7' }}>
                <span>Vinh danh top cao thủ tu tiên & chiến tích Đấu Trường PvP (Admin ẩn danh không lên BXH).</span>
                <button
                  className="px-btn"
                  style={{ padding: '3px 8px', fontSize: 11 }}
                  onClick={() => {
                    sfx.click();
                    onSend({ type: 'get_leaderboard' });
                  }}
                >
                  Làm mới
                </button>
              </div>
              {leaderboard.length === 0 && <div style={{ color: '#9aa8c7', fontSize: 13 }}>Chưa có đạo hữu nào lên Bảng Phong Thần.</div>}
              {leaderboard.map((row, idx) => {
                const rDef = REALMS[Math.min(REALMS.length - 1, row.realmId)];
                const rankColor = idx === 0 ? '#f5c451' : idx === 1 ? '#d8e4f5' : idx === 2 ? '#e3965b' : '#7a8ab0';
                return (
                  <div
                    key={row.id}
                    className={`px-box ${idx === 0 ? 'px-box-gold' : 'px-box-indigo'}`}
                    style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 10 }}
                  >
                    <span style={{ fontSize: 16, fontWeight: 700, color: rankColor, width: 28 }}>#{idx + 1}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{row.name}</span>
                        <span className="px-tag" style={{ color: (WEAPON_MAP[row.weaponId || 'kiem'] || WEAPONS[0]).accent, borderColor: (WEAPON_MAP[row.weaponId || 'kiem'] || WEAPONS[0]).color }}>
                          {(WEAPON_MAP[row.weaponId || 'kiem'] || WEAPONS[0]).name}
                        </span>
                        <span className="px-tag" style={{ color: rDef.badgeColor, borderColor: rDef.badgeColor }}>
                          {rDef.name}
                        </span>
                        {row.online && <span style={{ fontSize: 10, color: '#58e396' }}>● Online</span>}
                      </div>
                      <div style={{ fontSize: 11, color: '#9aa8c7', marginTop: 2 }}>
                        {row.sectName || 'Tán Tu'} · Lực chiến: {(row.combatPower / 1000).toFixed(1)}K
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#ff6b8b' }}>{row.pvpKills} Hạ gục</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'admin' && self.role === 'admin' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="px-box" style={{ padding: 10, borderColor: '#ff5c7a', background: 'rgba(42, 10, 24, 0.72)' }}>
                <div style={{ fontSize: 12, color: '#ffd56b', marginBottom: 8 }}>
                  👑 Tài khoản đầu tiên đăng ký được đặc quyền Đạo Tổ (ẩn khỏi BXH, bất tử, phát quà, nâng cảnh giới, dịch chuyển).
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    className={`px-btn ${self.godMode ? 'px-btn-jade' : 'px-btn-crimson'}`}
                    onClick={() => {
                      sfx.skill('hothe');
                      onSend({ type: 'admin_toggle_godmode' });
                    }}
                  >
                    {self.godMode ? 'Bất Tử & 0 CD: ĐANG BẬT' : 'Bật Kim Thân Bất Tử'}
                  </button>
                  <button
                    className="px-btn px-btn-gold"
                    onClick={() => {
                      sfx.skill('danhoi');
                      onSend({ type: 'admin_heal_all' });
                    }}
                  >
                    Hồi Phục Toàn Server
                  </button>
                  <button
                    className="px-btn px-btn-purple"
                    onClick={() => {
                      sfx.breakthrough();
                      onSend({ type: 'admin_rain_gifts', spiritStones: 2000, immortalJade: 100, itemId: 'tu_khi_dan', qty: 3 });
                    }}
                  >
                    Mưa Quà Online (+2000 Đá, +100 Ngọc, +3 Đan)
                  </button>
                  <button
                    className="px-btn"
                    onClick={() => {
                      sfx.click();
                      onSend({ type: 'admin_get_accounts' });
                    }}
                  >
                    Làm mới DS ({adminAccounts.length})
                  </button>
                </div>
              </div>

              {/* World Broadcast */}
              <div className="px-box px-box-indigo" style={{ padding: 10, display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  placeholder="Phát loa Thiên Đạo toàn server..."
                  style={{ flex: 1, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '6px 10px', fontSize: 13 }}
                />
                <button
                  className="px-btn px-btn-gold"
                  onClick={() => {
                    if (!broadcastText.trim()) return;
                    sfx.breakthrough();
                    onSend({ type: 'admin_broadcast', text: broadcastText });
                    setBroadcastText('');
                  }}
                >
                  Phát Loa
                </button>
              </div>

              {/* Gift Items / Currencies / Realm to Any Player */}
              <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451' }}>🎁 Tặng Đồ & Ban Pháp Bảo Cho Đạo Hữu</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: '#9aa8c7' }}>Người nhận:</span>
                  <select
                    value={selectedTargetId}
                    onChange={(e) => setGiftTargetId(e.target.value)}
                    style={{ flex: 1, minWidth: 160, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '5px 8px', fontFamily: 'var(--font-pixel)' }}
                  >
                    {adminAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({REALMS[a.realmId]?.name}) {a.online ? '● Online' : '(Offline)'} {a.role === 'admin' ? '[ADMIN]' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 6 }}>
                  <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                    Vật phẩm:
                    <select
                      value={giftItemId}
                      onChange={(e) => setGiftItemId(e.target.value)}
                      style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }}
                    >
                      {Object.values(ITEMS).map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                    Số lượng:
                    <input
                      type="number"
                      min={0}
                      value={giftQty}
                      onChange={(e) => setGiftQty(Number(e.target.value))}
                      style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }}
                    />
                  </label>
                  <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                    Linh Thạch:
                    <input
                      type="number"
                      min={0}
                      value={giftStones}
                      onChange={(e) => setGiftStones(Number(e.target.value))}
                      style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }}
                    />
                  </label>
                  <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                    Tiên Ngọc:
                    <input
                      type="number"
                      min={0}
                      value={giftJade}
                      onChange={(e) => setGiftJade(Number(e.target.value))}
                      style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }}
                    />
                  </label>
                  <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                    Tu Vi:
                    <input
                      type="number"
                      min={0}
                      value={giftTuVi}
                      onChange={(e) => setGiftTuVi(Number(e.target.value))}
                      style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }}
                    />
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    className="px-btn px-btn-gold"
                    onClick={() => {
                      sfx.pickup();
                      onSend({
                        type: 'admin_gift',
                        targetAccountId: selectedTargetId,
                        itemId: giftItemId,
                        qty: giftQty,
                        spiritStones: giftStones,
                        immortalJade: giftJade,
                        tuVi: giftTuVi,
                      });
                    }}
                  >
                    Tặng Ngay
                  </button>

                  <select
                    value={giftRealmId}
                    onChange={(e) => setGiftRealmId(Number(e.target.value))}
                    style={{ background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 8px' }}
                  >
                    {REALMS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button
                    className="px-btn px-btn-jade"
                    onClick={() => {
                      sfx.breakthrough();
                      onSend({ type: 'admin_set_realm', targetAccountId: selectedTargetId, realmId: giftRealmId });
                    }}
                  >
                    Đặt Cảnh Giới
                  </button>
                  {adminAccounts.find((a) => a.id === selectedTargetId && a.online && a.id !== self.id) && (
                    <button
                      className="px-btn"
                      onClick={() => {
                        sfx.ngukiem();
                        onSend({ type: 'admin_teleport', targetPlayerId: selectedTargetId });
                        onClose();
                      }}
                    >
                      Bay Tới Người Này
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {modal === 'map' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: 12, color: '#9aa8c7' }}>
                  {self.worldId === 'pvp'
                    ? 'Đang ở Đấu Trường PvP! Đi xuống cầu thang nam hoặc bấm nút bên cạnh để về Sơn Môn.'
                    : 'Bấm vào đảo để Ngự Kiếm bay tới, hoặc đi xuống cuối cầu thang Cổng Sơn Môn để vào Đấu Trường PvP!'}
                </span>
                <button
                  className={`px-btn ${self.worldId === 'pvp' ? 'px-btn-jade' : 'px-btn-crimson'}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => {
                    sfx.ngukiem();
                    onSend({ type: 'teleport_world', target: self.worldId === 'pvp' ? 'sect' : 'pvp' });
                    onClose();
                  }}
                >
                  {self.worldId === 'pvp' ? '⛩ Về Cổng Sơn Môn' : '⚔ Tới Đấu Trường PvP'}
                </button>
              </div>
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16 / 9',
                  background: '#0d1528',
                  border: '2px solid #f5c451',
                  overflow: 'hidden',
                }}
              >
                <img
                  src={self.worldId === 'pvp' ? '/assets/pvp/pvp-arena-main.webp' : '/assets/map/sky-backdrop.webp'}
                  alt="Map"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55 }}
                />
                {(self.worldId === 'pvp' ? PVP_ZONES : ZONES).map((z) => {
                  const pxLeft = `${(z.centerX / WORLD_WIDTH) * 100}%`;
                  const pxTop = `${(z.centerY / WORLD_HEIGHT) * 100}%`;
                  const hereCount = players.filter((p) => getZoneAtPoint(p.x, p.y, self.worldId).id === z.id).length;
                  const isHere = currentZone.id === z.id;
                  return (
                    <button
                      key={z.id}
                      className={`px-btn ${isHere ? 'px-btn-gold' : ''}`}
                      onClick={() => {
                        sfx.skill();
                        onNavigateToZone(z.id);
                        onClose();
                      }}
                      style={{
                        position: 'absolute',
                        left: pxLeft,
                        top: pxTop,
                        transform: 'translate(-50%, -50%)',
                        padding: '4px 8px',
                        fontSize: 11,
                        flexDirection: 'column',
                        gap: 1,
                        borderColor: z.color,
                      }}
                    >
                      <span>{z.name}</span>
                      <span style={{ fontSize: 10, color: isHere ? '#1a1204' : '#52e8b8' }}>
                        x{z.qiMultiplier} · {hereCount} online
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {modal === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Hiệu ứng Pixel hóa nền Map</div>
                  <div style={{ fontSize: 12, color: '#9aa8c7' }}>Bật nếu muốn các đảo map cũng hiển thị theo lưới pixel sắc cạnh</div>
                </div>
                <button className={`px-btn ${pixelateMap ? 'px-btn-jade' : ''}`} onClick={onTogglePixelateMap}>
                  {pixelateMap ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                </button>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Âm thanh Kỹ Năng (SFX)</div>
                  <div style={{ fontSize: 12, color: '#9aa8c7' }}>Âm thanh Lôi Pháp, Vạn Kiếm, Kiếm Khí, Đột Phá</div>
                </div>
                <button className={`px-btn ${sfxEnabled ? 'px-btn-jade' : ''}`} onClick={onToggleSfx}>
                  {sfxEnabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                </button>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Nhạc Nền Cổ Phong (Ngũ Cung)</div>
                  <div style={{ fontSize: 12, color: '#9aa8c7' }}>Tiếng đàn cổ nhẹ nhàng thư giãn khi tu luyện</div>
                </div>
                <button className={`px-btn ${bgmEnabled ? 'px-btn-jade' : ''}`} onClick={onToggleBgm}>
                  {bgmEnabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                </button>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Hiển thị Đạo Hữu khác</div>
                  <div style={{ fontSize: 12, color: '#9aa8c7' }}>Ẩn bớt người chơi online xung quanh để tăng độ tập trung</div>
                </div>
                <button className={`px-btn ${showOtherPlayers ? 'px-btn-jade' : ''}`} onClick={onToggleOtherPlayers}>
                  {showOtherPlayers ? 'HIỂN THỊ' : 'ĐÃ ẨN'}
                </button>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Cần Điều Khiển Ảo (Mobile Joystick)</div>
                  <div style={{ fontSize: 12, color: '#9aa8c7' }}>Hiển thị cần gạt di chuyển góc trái dưới cho điện thoại & cảm ứng</div>
                </div>
                <button className={`px-btn ${showJoystick ? 'px-btn-jade' : ''}`} onClick={onToggleJoystick}>
                  {showJoystick ? 'HIỂN THỊ' : 'ĐÃ ẨN'}
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                <span style={{ fontSize: 12, color: '#9aa8c7' }}>Phím tắt: WASD/Click di chuyển · 1-4 Kỹ năng · Space Ngự Kiếm · C Tự Tu</span>
                <button className="px-btn px-btn-crimson" onClick={onLogout}>
                  Đăng Xuất
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
