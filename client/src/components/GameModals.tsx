import React, { useEffect, useState } from 'react';
import {
  ALCHEMY_RECIPES,
  DAILY_REWARDS,
  GONGFA_LIST,
  ITEMS,
  MARKET_POTION_IDS,
  PETS,
  PVP_SPAWN,
  PVP_ZONES,
  QUESTS,
  REALMS,
  SECT_RETURN_SPAWN,
  SKINS,
  TALENTS,
  TALENT_COMBOS,
  TALENT_MAP,
  TALENT_RARITIES,
  TITLES,
  TITLE_MAP,
  WEAPONS,
  WEAPON_MAP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZONES,
  type TalentId,
  canUseWeapon,
  computeTalentRerollCost,
  computeTalentSummary,
  getZoneAtPoint,
  isTitleUnlocked,
} from '../../../shared/gameData';
import { PixelIcon } from './PixelIcons';
import { GlitchTitleBadge } from './GlitchTitleBadge';
import {
  ACHIEVEMENTS,
  EQUIP_RARITIES,
  EQUIP_SLOTS,
  MAX_LEVEL,
  STAT_BRANCHES,
  computeAllocatedStatBonus,
  getForgeCost,
  getTowerFloorDef,
} from '../../../shared/expansion';
import type {
  AdminPlayerSummary,
  AntiCheatLogEntry,
  ClientMessage,
  GuideActionModal,
  LeaderboardEntry,
  MarketListing,
  PlayerPrivateState,
  PlayerPublicState,
  RecoveryRequestSummary,
  SectInfo,
  SectLeaderboardEntry,
  WorldEntityState,
} from '../../../shared/protocol';
import type { ModalId } from './HudOverlay';
import { BreakthroughTrialModal } from './BreakthroughTrialModal';
import { SeaWorldPanel } from './SeaWorldPanel';
import { MinigamesModal, type StoneResultPayload } from './MinigamesModal';
import { isSeaWorld } from '../../../shared/seaMaps';
import type { PvpSuperTheme } from '../utils/pvpSuperAnim';
import { AdminPlayerPicker } from './AdminPlayerPicker';
import { LeaderboardPodium } from './LeaderboardPodium';
import { sfx } from '../utils/sfx';

interface Props {
  modal: ModalId;
  self: PlayerPrivateState;
  players: PlayerPublicState[];
  entities: WorldEntityState[];
  inspectedPlayer: PlayerPublicState | null;
  sects: SectInfo[];
  market: MarketListing[];
  leaderboard: LeaderboardEntry[];
  sectLeaderboard?: SectLeaderboardEntry[];
  adminAccounts: AdminPlayerSummary[];
  antiCheatLogs?: AntiCheatLogEntry[];
  antiCheatSuspects?: AdminPlayerSummary[];
  recoveryRequests?: RecoveryRequestSummary[];
  pixelateMap: boolean;
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  showOtherPlayers: boolean;
  showJoystick: boolean;
  showCutIns?: boolean;
  onTogglePixelateMap: () => void;
  onToggleSfx: () => void;
  onToggleBgm: () => void;
  onToggleOtherPlayers: () => void;
  onToggleJoystick: () => void;
  onToggleCutIns?: () => void;
  onLogout: () => void;
  onClose: () => void;
  onSend: (msg: ClientMessage) => void;
  onInspectPlayer: (id: string) => void;
  onNavigateToZone: (zoneId: string) => void;
  initialBagTab?: 'bag' | 'market';
  onOpenSs2Intro?: () => void;
  onTestFakeBrick?: () => void;
  onPreviewPvpCutscene?: (theme: PvpSuperTheme) => void;
  lastStoneResult?: StoneResultPayload | null;
  onClearStoneResult?: () => void;
}

export const GameModals: React.FC<Props> = ({
  modal,
  self,
  players,
  entities,
  inspectedPlayer,
  sects,
  market,
  leaderboard,
  sectLeaderboard = [],
  adminAccounts,
  antiCheatLogs = [],
  antiCheatSuspects = [],
  recoveryRequests = [],
  pixelateMap,
  sfxEnabled,
  bgmEnabled,
  showOtherPlayers,
  showJoystick,
  showCutIns = true,
  onTogglePixelateMap,
  onToggleSfx,
  onToggleBgm,
  onToggleOtherPlayers,
  onToggleJoystick,
  onToggleCutIns,
  onLogout,
  onClose,
  onSend,
  onInspectPlayer,
  onNavigateToZone,
  initialBagTab,
  onOpenSs2Intro,
  onTestFakeBrick,
  onPreviewPvpCutscene,
  lastStoneResult = null,
  onClearStoneResult,
}) => {
  const [bagTab, setBagTab] = useState<'bag' | 'market'>(initialBagTab || 'bag');
  useEffect(() => {
    if (modal === 'hanhtrang' && initialBagTab) setBagTab(initialBagTab);
  }, [modal, initialBagTab]);
  const [profileTab, setProfileTab] = useState<'overview' | 'stats' | 'forge' | 'tower' | 'achievements'>('overview');
  const [lbTab, setLbTab] = useState<'power' | 'level' | 'pvp' | 'beasts' | 'tower' | 'wealth' | 'sect'>('power');
  const [sectInput, setSectInput] = useState('');
  const [sellItem, setSellItem] = useState<string>('linh_thao');
  const [sellQty, setSellQty] = useState<number>(5);
  const [sellPrice, setSellPrice] = useState<number>(20);

  // Profile & inspect states
  const [profileName, setProfileName] = useState(self.name);
  const [profileBio, setProfileBio] = useState(self.bio || '');
  const [inspectGiftStones, setInspectGiftStones] = useState(100);
  const [copiedProfileId, setCopiedProfileId] = useState<string | null>(null);
  const copyPlayerId = (id: string) => {
    sfx.click();
    navigator.clipboard?.writeText(id).catch(() => {});
    setCopiedProfileId(id);
    setTimeout(() => setCopiedProfileId((cur) => (cur === id ? null : cur)), 1500);
  };
  const renderIdBadge = (id: string, username?: string) => {
    const displayId = username ? `@${username}` : id;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        <span style={{ fontSize: 11, color: '#8da2cc' }}>ID:</span>
        <code style={{ fontSize: 11, color: '#72ffe0', background: '#090d18', border: '1px solid #2b3a63', padding: '1px 6px', userSelect: 'all', wordBreak: 'break-all' }}>
          {displayId}
        </code>
        <button
          type="button"
          className="px-btn"
          style={{ fontSize: 10, padding: '1px 6px' }}
          onClick={() => copyPlayerId(displayId)}
        >
          {copiedProfileId === displayId ? 'Đã Copy' : 'Copy'}
        </button>
      </div>
    );
  };

  // Admin panel states
  const [giftTargetId, setGiftTargetId] = useState<string>('');
  const [giftItemId, setGiftItemId] = useState<string>('kim_dan_bao_lo');
  const [giftQty, setGiftQty] = useState<number>(5);
  const [giftStones, setGiftStones] = useState<number>(5000);
  const [giftJade, setGiftJade] = useState<number>(200);
  const [giftTuVi, setGiftTuVi] = useState<number>(1000);
  const [giftRealmId, setGiftRealmId] = useState<number>(12);
  const [broadcastText, setBroadcastText] = useState<string>('');
  const [banReason, setBanReason] = useState<string>('Vi phạm quy tắc Sơn Môn');
  const [permaConfirm, setPermaConfirm] = useState<{ id: string; step: 1 | 2 } | null>(null);
  const [acBanConfirm, setAcBanConfirm] = useState<{ logId: string; step: 1 | 2 } | null>(null);
  const [showBannedList, setShowBannedList] = useState(false);
  const [lockedTalentSlots, setLockedTalentSlots] = useState<number[]>([]);
  const [recAccountMap, setRecAccountMap] = useState<Record<string, string>>({});
  const [recPassMap, setRecPassMap] = useState<Record<string, string>>({});
  const [guideTitle, setGuideTitle] = useState<string>('Chỉ Dẫn Tân Thủ Từ Admin');
  const [guideMessage, setGuideMessage] = useState<string>('');
  const [guideActionModal, setGuideActionModal] = useState<GuideActionModal | ''>('');
  const [inspectGuideText, setInspectGuideText] = useState<string>('');
  const [statForm, setStatForm] = useState<{
    loadedId: string;
    spiritStones: number;
    immortalJade: number;
    tuVi: number;
    level: number;
    towerFloor: number;
    weaponLevel: number;
    pvpKills: number;
    chaosStacks: number;
    bonusHp: number;
    bonusMp: number;
    bonusAtk: number;
    bonusCritPct: number;
    bonusQiPct: number;
    talents: TalentId[];
  }>({
    loadedId: '',
    spiritStones: 0,
    immortalJade: 0,
    tuVi: 0,
    level: 1,
    towerFloor: 0,
    weaponLevel: 0,
    pvpKills: 0,
    chaosStacks: 0,
    bonusHp: 0,
    bonusMp: 0,
    bonusAtk: 0,
    bonusCritPct: 0,
    bonusQiPct: 0,
    talents: ['tam_linh_can', 'ban_tay_kheo_leo', 'mat_tinh'],
  });
  const [inlineBreakthrough, setInlineBreakthrough] = useState(false);

  useEffect(() => {
    setInlineBreakthrough(false);
    setPermaConfirm(null);
    if (modal === 'profile') {
      setProfileName(self.name);
      setProfileBio(self.bio || '');
    }
  }, [modal, self.name, self.bio]);

  const activeAdminTargets = adminAccounts.filter((a) => !a.banned);
  const bannedAdminTargets = adminAccounts.filter((a) => a.banned);
  const validGiftTarget = activeAdminTargets.some((a) => a.id === giftTargetId) ? giftTargetId : '';
  const selectedTargetId = validGiftTarget || activeAdminTargets.find((a) => a.id !== self.id)?.id || self.id;

  useEffect(() => {
    if (modal !== 'admin') return;
    const acc = adminAccounts.find((a) => a.id === selectedTargetId);
    if (!acc) return;
    const ab = acc.adminBonus || {};
    const curTals: TalentId[] = [...(acc.talents && acc.talents.length > 0 ? acc.talents : (['tam_linh_can', 'ban_tay_kheo_leo', 'mat_tinh'] as TalentId[]))].slice(0, 3);
    while (curTals.length < 3) curTals.push('tam_linh_can');
    setStatForm({
      loadedId: acc.id,
      spiritStones: acc.spiritStones || 0,
      immortalJade: acc.immortalJade || 0,
      tuVi: acc.tuVi || 0,
      level: acc.level || 1,
      towerFloor: acc.towerFloor || 0,
      weaponLevel: acc.weaponLevel || 0,
      pvpKills: acc.pvpKills || 0,
      chaosStacks: acc.chaosStacks || 0,
      bonusHp: ab.hp || 0,
      bonusMp: ab.mp || 0,
      bonusAtk: ab.atk || 0,
      bonusCritPct: ab.critPct || 0,
      bonusQiPct: ab.qiPct || 0,
      talents: curTals,
    });
  }, [modal, selectedTargetId, adminAccounts]);

  if (!modal) return null;

  const realm = REALMS[Math.min(REALMS.length - 1, self.realmId)];
  const nextRealm = REALMS[Math.min(REALMS.length - 1, self.realmId + 1)];
  const currentZone = getZoneAtPoint(self.x, self.y, self.worldId);
  const tuViPct = Math.min(100, Math.round((self.tuVi / Math.max(1, self.maxTuVi)) * 100));

  const titleMap: Record<Exclude<ModalId, null>, string> = {
    profile: 'HỒ SƠ ĐẠO HỮU · CHỈ SỐ & TUỲ CHỈNH',
    inspect: `HỒ SƠ ĐẠO HỮU: ${inspectedPlayer?.name || 'Đạo Hữu'}`,
    daily: 'ĐIỂM DANH HÀNG NGÀY · PHÚC LỢI 7 NGÀY',
    breakthrough: 'THỬ THÁCH ĐỘT PHÁ · VẤN ĐẠO TÂM & THIÊN KIẾP',
    tuluyen: 'TU LUYỆN & CẢNH GIỚI',
    congphap: 'TÀNG KINH CÁC · CÔNG PHÁP',
    luyendan: 'LUYỆN ĐAN CÁC · ĐAN LÔ',
    linhthu: 'LINH THÚ VIÊN',
    tongmon: 'TÔNG MÔN ĐẠI PHÁI',
    nhiemvu: 'NHIỆM VỤ TÔNG MÔN',
    hanhtrang: 'HÀNH TRANG & CHỢ ĐEN',
    leaderboard: 'BẢNG PHONG THẦN (BXH)',
    admin: 'THẦN QUYỀN ADMIN · ĐẠO TỔ',
    map: self.worldId === 'pvp' ? 'BẢN ĐỒ ĐẤU TRƯỜNG PVP' : 'BẢN ĐỒ VÂN MỘNG SƠN',
    sea: 'THIÊN QUYẾT HẢI ĐỒ · 13 LINH VỰC',
    minigames: 'DU HÍ TU TIÊN · MINIGAME & THIÊN TƯỢNG',
    settings: 'CÀI ĐẶT HỆ THỐNG',
  };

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
          width: modal === 'map' || modal === 'sea' ? 'min(820px, 95vw)' : modal === 'minigames' ? 'min(700px, 95vw)' : 'min(580px, 94vw)',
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
          {modal === 'breakthrough' && (
            <BreakthroughTrialModal self={self} entities={entities} onSend={onSend} onClose={onClose} />
          )}

          {modal === 'minigames' && (
            <MinigamesModal
              self={self}
              onSend={onSend}
              onClose={onClose}
              lastStoneResult={lastStoneResult}
              onClearStoneResult={() => onClearStoneResult?.()}
            />
          )}

          {modal === 'profile' && (() => {
            const wDef = WEAPON_MAP[self.weaponId || 'kiem'] || WEAPONS[0];
            const tDef = TITLE_MAP[self.titleId || 'tan_tu'] || TITLES[0];
            const skinDef = SKINS.find((s) => s.id === self.skinId) || SKINS[0];
            const skinRow = Math.max(0, SKINS.findIndex((s) => s.id === self.skinId));
            const activePet = PETS.find((p) => p.id === self.petId);
            const claimableAchCount = ACHIEVEMENTS.filter(
              (a) =>
                !(self.claimedAchievements || []).includes(a.id) &&
                a.check({
                  level: self.level || 1,
                  realmId: self.realmId,
                  beastsKilled: self.beastsKilled || 0,
                  pvpKills: self.pvpKills || 0,
                  towerFloor: self.towerFloor || 0,
                  perfectDodges: self.perfectDodges || 0,
                  equipCount: Object.keys(self.equipment || {}).length,
                })
            ).length;
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Sub-tabs inside Profile for all progression features */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['overview', 'Hồ Sơ & Đạo Lữ'],
                      ['stats', `Tiềm Năng${(self.statPointsFree || 0) > 0 ? ` (+${self.statPointsFree})` : ''}`],
                      ['forge', 'Pháp Bảo (4 Ô)'],
                      ['tower', `Tháp Trấn Ma (T.${self.towerFloor || 0})`],
                      ['achievements', `Thành Tựu${claimableAchCount > 0 ? ` (${claimableAchCount}!)` : ''}`],
                    ] as const
                  ).map(([tid, label]) => (
                    <button
                      key={tid}
                      className={`px-btn ${profileTab === tid ? 'px-btn-gold' : ''}`}
                      style={{ fontSize: 11, padding: '4px 9px' }}
                      onClick={() => {
                        sfx.click();
                        setProfileTab(tid);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {profileTab === 'stats' && (() => {
                  const sp = self.statPoints || { vit: 0, str: 0, agi: 0, spi: 0 };
                  const free = self.statPointsFree || 0;
                  const bonus = computeAllocatedStatBonus(sp);
                  return (
                    <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: '#f5c451' }}>
                            <PixelIcon name="minigame" size={13} /> Điểm Tiềm Năng · Lv.{self.level || 1} / {MAX_LEVEL}
                          </div>
                          <div style={{ fontSize: 11, color: '#9aa8c7' }}>
                            Mỗi lần lên Level nhận +3 điểm tự cộng vào 4 nhánh để xây lối chơi riêng!
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="px-tag" style={{ color: '#ffe27a', borderColor: '#f5c451', fontSize: 12 }}>
                            Điểm trống: {free}
                          </span>
                          <button
                            className="px-btn"
                            style={{ fontSize: 11, padding: '4px 8px' }}
                            onClick={() => {
                              sfx.click();
                              onSend({ type: 'reset_stats' });
                            }}
                          >
                            Tẩy Điểm ({(self.level || 1) < 30 || self.role === 'admin' ? 'Miễn phí' : '500 Đá'})
                          </button>
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                        {STAT_BRANCHES.map((br) => (
                          <div key={br.id} style={{ background: '#0b1020', border: `2px solid ${br.color}55`, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: br.color }}>{br.icon} {br.name}</span>
                              <span style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{sp[br.id] || 0} điểm</span>
                            </div>
                            <div style={{ fontSize: 11, color: '#b5c4e6' }}>{br.desc}</div>
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {[1, 10, 100].map((amt) => (
                                <button
                                  key={amt}
                                  disabled={free <= 0}
                                  className="px-btn px-btn-jade"
                                  style={{ fontSize: 11, padding: '3px 7px', opacity: free <= 0 ? 0.45 : 1 }}
                                  onClick={() => {
                                    sfx.pickup();
                                    onSend({ type: 'allocate_stat', branch: br.id, amount: amt });
                                  }}
                                >
                                  +{amt}
                                </button>
                              ))}
                              <button
                                disabled={free <= 0}
                                className="px-btn px-btn-gold"
                                style={{ fontSize: 11, padding: '3px 7px', opacity: free <= 0 ? 0.45 : 1 }}
                                onClick={() => {
                                  sfx.pickup();
                                  onSend({ type: 'allocate_stat', branch: br.id, amount: free });
                                }}
                              >
                                +Max
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div style={{ fontSize: 11, color: '#96ffe0', background: 'rgba(18,34,42,0.7)', padding: '6px 10px', border: '1px solid #2e665e' }}>
                        Tổng cộng từ Tiềm Năng: +{bonus.hp} HP · +{bonus.atk} Công · +{bonus.mp} MP · +{bonus.critPct.toFixed(1)}% Crit · +{bonus.defPct.toFixed(1)}% Thủ · +{bonus.speedPct.toFixed(1)}% Tốc · +{bonus.qiPct.toFixed(1)}% Tụ Khí
                      </div>
                    </div>
                  );
                })()}

                {profileTab === 'forge' && (
                  <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#f5c451' }}><PixelIcon name="sword" size={13} /> Lò Rèn Pháp Bảo &amp; Trang Bị (4 Ô)</div>
                        <div style={{ fontSize: 11, color: '#9aa8c7' }}>
                          Dùng Linh Thạch &amp; Yêu Đan (đang có {self.inventory['yeu_dan'] || 0} Yêu Đan) để rèn nâng bậc trang bị từ Phàm → Tiên Phẩm!
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                      {EQUIP_SLOTS.map((sl) => {
                        const eq = self.equipment?.[sl.id];
                        const cost = getForgeCost(eq?.tier || 0);
                        const rar = eq ? EQUIP_RARITIES[eq.rarity] : null;
                        const canAfford =
                          self.role === 'admin' ||
                          (self.spiritStones >= cost.spiritStones && (self.inventory['yeu_dan'] || 0) >= cost.yeuDan);
                        return (
                          <div key={sl.id} style={{ background: '#0b1020', border: `2px solid ${rar ? rar.color : '#2c395e'}`, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: rar ? rar.color : '#fff' }}>{sl.icon} {sl.label}</span>
                              {rar && <span className="px-tag" style={{ color: rar.color, borderColor: rar.color, fontSize: 10 }}>{rar.label}</span>}
                            </div>
                            {eq ? (
                              <>
                                <div style={{ fontSize: 12, fontWeight: 700, color: '#ffe28a' }}>{eq.name}</div>
                                <div style={{ fontSize: 11, color: '#c4d4f5' }}>
                                  {eq.atk > 0 ? `+${eq.atk} Công ` : ''}
                                  {eq.hp > 0 ? `+${eq.hp} HP ` : ''}
                                  {eq.mp > 0 ? `+${eq.mp} MP ` : ''}
                                  {eq.critPct > 0 ? `+${eq.critPct}% Crit ` : ''}
                                  {eq.qiPct > 0 ? `+${eq.qiPct}% Tụ Khí` : ''}
                                </div>
                              </>
                            ) : (
                              <div style={{ fontSize: 11, color: '#7f8eb3' }}>Chưa rèn ({sl.mainStat})</div>
                            )}
                            <button
                              className={`px-btn ${canAfford ? 'px-btn-gold' : ''}`}
                              disabled={!canAfford || (eq?.tier || 0) >= 20}
                              style={{ fontSize: 11, padding: '5px 8px', marginTop: 'auto' }}
                              onClick={() => {
                                sfx.breakthrough();
                                onSend({ type: 'forge_equipment', slot: sl.id });
                              }}
                            >
                              {(eq?.tier || 0) >= 20
                                ? 'Đã Đạt Bậc Tối Đa (+20)'
                                : `Rèn Bậc +${(eq?.tier || 0) + 1} (${cost.spiritStones.toLocaleString('en-US')} Đá · ${cost.yeuDan} Yêu Đan)`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {profileTab === 'tower' && (() => {
                  const nextFl = Math.min(200, (self.towerFloor || 0) + 1);
                  const fDef = getTowerFloorDef(nextFl);
                  return (
                    <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 700, color: '#52e8b8' }}><PixelIcon name="tower" size={13} /> Tháp Trấn Ma Vô Tận (1 → 200 Tầng)</div>
                          <div style={{ fontSize: 12, color: '#c4d4f5', marginTop: 2 }}>
                            Kỷ lục của bạn: <strong style={{ color: '#ffe27a' }}>Tầng {self.towerFloor || 0}</strong> · Nguồn cày <strong>EXP lên Lv.100</strong> &amp; Tiên Ngọc nhanh nhất!
                          </div>
                        </div>
                      </div>
                      <div className="px-box" style={{ padding: 10, borderColor: fDef.isMilestone ? '#f5c451' : '#52e8b8', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ width: 76, height: 76, background: '#090d18', border: '2px solid #52e8b8', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: 64, height: 64, transform: 'scale(1.18)',
                              backgroundImage: 'url(/assets/sprites/boss_sheet.png?v=4)', backgroundRepeat: 'no-repeat',
                              backgroundPosition: `0px -${fDef.spriteRow * 64}px`, imageRendering: 'pixelated',
                            }}
                          />
                        </div>
                        <div style={{ flex: 1, minWidth: 180 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: '#ffe27a' }}>
                            {fDef.isMilestone ? '* TẦNG MỐC · ' : ''}{fDef.bossName}
                          </div>
                          <div style={{ fontSize: 11, color: '#ff8ea2', marginTop: 3 }}>
                            HP: {fDef.hp.toLocaleString('en-US')} · Công: {fDef.atk.toLocaleString('en-US')}
                          </div>
                          <div style={{ fontSize: 11, color: '#96ffe0', marginTop: 3 }}>
                            Thưởng: +{fDef.rewardExp.toLocaleString('en-US')} EXP · +{fDef.rewardStones.toLocaleString('en-US')} Đá · +{fDef.rewardJade} Tiên Ngọc{fDef.isMilestone ? ' +1 Hộ Kiếp Đan' : ''}
                          </div>
                        </div>
                        <button
                          className="px-btn px-btn-gold anim-gold-ready"
                          style={{ padding: '10px 16px', fontSize: 13 }}
                          onClick={() => {
                            sfx.breakthrough();
                            onSend({ type: 'enter_tower' });
                            onClose();
                          }}
                        >
                          VÀO TẦNG {nextFl}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {profileTab === 'achievements' && (
                  <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#f5c451' }}>
                      <PixelIcon name="trophy" size={13} /> Thành Tựu &amp; Mốc Thưởng Level (Lv.10 → Lv.100)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(235px, 1fr))', gap: 8 }}>
                      {ACHIEVEMENTS.map((ach) => {
                        const claimed = (self.claimedAchievements || []).includes(ach.id);
                        const ready =
                          !claimed &&
                          ach.check({
                            level: self.level || 1,
                            realmId: self.realmId,
                            beastsKilled: self.beastsKilled || 0,
                            pvpKills: self.pvpKills || 0,
                            towerFloor: self.towerFloor || 0,
                            perfectDodges: self.perfectDodges || 0,
                            equipCount: Object.keys(self.equipment || {}).length,
                          });
                        return (
                          <div
                            key={ach.id}
                            style={{
                              background: claimed ? '#0a0f1c' : ready ? 'rgba(42, 34, 14, 0.92)' : '#0d1324',
                              border: `2px solid ${claimed ? '#2b3858' : ready ? '#f5c451' : '#2c395e'}`,
                              padding: 9,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                              opacity: claimed ? 0.65 : 1,
                            }}
                          >
                            <div style={{ fontSize: 12, fontWeight: 700, color: ready ? '#ffe27a' : '#fff' }}>
                              {ach.icon} {ach.name}
                            </div>
                            <div style={{ fontSize: 11, color: '#9aa8c7' }}>{ach.desc}</div>
                            <div style={{ fontSize: 10, color: '#58e396' }}>
                              Thưởng: +{ach.rewardStones.toLocaleString('en-US')} Đá · +{ach.rewardJade} Ngọc{ach.rewardItemId ? ` · +${ach.rewardItemQty || 1} ${ITEMS[ach.rewardItemId]?.name || ach.rewardItemId}` : ''}
                            </div>
                            <button
                              className={`px-btn ${ready ? 'px-btn-gold' : ''}`}
                              disabled={!ready}
                              style={{ fontSize: 10, padding: '4px 8px', marginTop: 2 }}
                              onClick={() => {
                                sfx.pickup();
                                onSend({ type: 'claim_achievement', achievementId: ach.id });
                              }}
                            >
                              {claimed ? 'Đã Nhận' : ready ? 'Nhận Thưởng Ngay' : 'Chưa Đạt'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {profileTab === 'overview' && (
                  <>
                {/* Pending Dao Partner Invite Banner */}
                {self.partnerRequestFrom && (
                  <div className="px-box" style={{ padding: 10, borderColor: '#ff78c8', background: 'rgba(58, 16, 44, 0.9)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontSize: 12, color: '#ffd2ee' }}>
                      <PixelIcon name="star" size={13} /> <strong>{self.partnerRequestFrom.name}</strong> (@{self.partnerRequestFrom.username || self.partnerRequestFrom.id}) muốn kết làm <strong>Đạo Lữ</strong> cùng bạn (+20% EXP &amp; Tụ Khí khi ở gần)!
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="px-btn px-btn-gold" style={{ fontSize: 11, padding: '4px 10px' }} onClick={() => { sfx.pickup(); onSend({ type: 'partner_respond', accept: true }); }}>
                        <PixelIcon name="check" size={13} /> Đồng Ý
                      </button>
                      <button className="px-btn" style={{ fontSize: 11, padding: '4px 10px' }} onClick={() => { sfx.click(); onSend({ type: 'partner_respond', accept: false }); }}>
                        <PixelIcon name="cross" size={13} /> Từ Chối
                      </button>
                    </div>
                  </div>
                )}

                {/* Character Header Card */}
                <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ width: 72, height: 72, background: '#172038', border: `2px solid ${skinDef.portraitUrl ? skinDef.accent : '#f5c451'}`, overflow: 'hidden', flexShrink: 0 }}>
                    {skinDef.portraitUrl ? (
                      <img src={skinDef.portraitUrl} alt={skinDef.label} style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' }} />
                    ) : (
                      <div
                        style={{
                          width: 56, height: 56, transform: 'scale(1.4)', transformOrigin: 'top center', marginLeft: 8,
                          backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=7)', backgroundRepeat: 'no-repeat',
                          backgroundPosition: `0px -${skinRow * 56}px`, imageRendering: 'pixelated',
                        }}
                      />
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 190 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 18, fontWeight: 700, color: '#fff' }}>{self.name}</span>
                      <span className="px-tag" style={{ color: '#ffe27a', borderColor: '#f5c451' }}>Lv.{self.level || 1}/{MAX_LEVEL}</span>
                      {tDef.glitch ? (
                        <GlitchTitleBadge text={tDef.name} seedKey={self.id} variant={tDef.glitchStyle} />
                      ) : (
                        <span className="px-tag" style={{ color: tDef.color, borderColor: tDef.color }}>{tDef.name}</span>
                      )}
                      <span className="px-tag" style={{ color: realm.badgeColor, borderColor: realm.badgeColor }}>{realm.name}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#9aa8c7', marginTop: 3 }}>
                      Môn Phái: <strong style={{ color: wDef.accent }}>{wDef.sectName}</strong> · Vũ Khí: <strong style={{ color: '#ffbe55' }}>{wDef.name}{self.weaponLevel > 0 ? ` +${self.weaponLevel}` : ''}</strong> · Tông Môn: <strong style={{ color: '#58e396' }}>{self.sectName || 'Tán Tu'}</strong>
                    </div>
                    {renderIdBadge(self.id, self.username)}
                    <div style={{ fontSize: 11, color: '#ffd98a', marginTop: 4 }}>
                      EXP: {(self.exp || 0).toLocaleString('en-US')} / {(self.maxExp || 120).toLocaleString('en-US')} · Tháp Trấn Ma: <strong>Tầng {self.towerFloor || 0}</strong> · Né Hoàn Hảo: <strong>{self.perfectDodges || 0}</strong>
                    </div>
                    {self.partnerName && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 5 }}>
                        <span style={{ fontSize: 12, color: '#ff96d2' }}><PixelIcon name="star" size={13} /> Đạo Lữ: <strong>{self.partnerName}</strong> (+20% EXP &amp; Tụ Khí khi gần)</span>
                        <button className="px-btn px-btn-jade" style={{ fontSize: 10, padding: '2px 7px' }} onClick={() => { sfx.ngukiem(); onSend({ type: 'partner_teleport' }); onClose(); }}>
                          <PixelIcon name="bolt" size={13} /> Bay Tới Đạo Lữ
                        </button>
                        <button className="px-btn" style={{ fontSize: 10, padding: '2px 7px' }} onClick={() => { sfx.click(); onSend({ type: 'partner_break' }); }}>
                          Giải Ước
                        </button>
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: '#ffe28a', fontStyle: 'italic', marginTop: 4 }}>"{self.bio}"</div>
                  </div>
                </div>

                {/* Detailed Combat & Cultivation Stats */}
                <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 8 }}><PixelIcon name="sword" size={13} /> Bảng Chỉ Số Chi Tiết</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8, fontSize: 12 }}>
                    <div style={{ background: '#0b1020', border: '1px solid #283558', padding: '6px 8px' }}>
                      <div style={{ color: '#9aa8c7' }}>Lực Chiến</div>
                      <div style={{ color: '#f5c451', fontWeight: 700, fontSize: 15 }}>{self.combatPower.toLocaleString('en-US')}</div>
                    </div>
                    <div style={{ background: '#0b1020', border: '1px solid #283558', padding: '6px 8px' }}>
                      <div style={{ color: '#9aa8c7' }}>Khí Huyết (HP)</div>
                      <div style={{ color: '#ff6b7a', fontWeight: 700, fontSize: 14 }}>{self.hp.toLocaleString('en-US')} / {self.maxHp.toLocaleString('en-US')}</div>
                    </div>
                    <div style={{ background: '#0b1020', border: '1px solid #283558', padding: '6px 8px' }}>
                      <div style={{ color: '#9aa8c7' }}>Linh Lực (MP)</div>
                      <div style={{ color: '#62c4ff', fontWeight: 700, fontSize: 14 }}>{self.mp.toLocaleString('en-US')} / {self.maxMp.toLocaleString('en-US')}</div>
                    </div>
                    <div style={{ background: '#0b1020', border: '1px solid #283558', padding: '6px 8px' }}>
                      <div style={{ color: '#9aa8c7' }}>Công Kích & Bạo Kích</div>
                      <div style={{ color: '#ffb84d', fontWeight: 700, fontSize: 14 }}>{self.atk.toLocaleString('en-US')} · {Math.round((self.critChance || 0.25) * 100)}% Crit</div>
                    </div>
                    <div style={{ background: '#0b1020', border: '1px solid #283558', padding: '6px 8px' }}>
                      <div style={{ color: '#9aa8c7' }}>Tốc Độ Tụ Khí</div>
                      <div style={{ color: '#52e8b8', fontWeight: 700, fontSize: 14 }}>+{Math.round(self.qiPerSec * self.qiMultiplier)}/s (x{self.qiMultiplier})</div>
                    </div>
                    <div style={{ background: '#0b1020', border: '1px solid #283558', padding: '6px 8px' }}>
                      <div style={{ color: '#9aa8c7' }}>Linh Thú Đồng Hành</div>
                      <div style={{ color: '#7ee6ff', fontWeight: 700, fontSize: 13 }}>{activePet ? activePet.name : 'Chưa triệu hồi'}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8, fontSize: 12, color: '#c7d3f0' }}>
                    <span><PixelIcon name="sword" size={13} /> PvP Hạ gục: <strong style={{ color: '#ff6b8b' }}>{self.pvpKills}</strong></span>
                    <span><PixelIcon name="linhthu" size={13} /> Yêu Thú diệt: <strong style={{ color: '#ff9640' }}>{self.beastsKilled}</strong></span>
                    <span><PixelIcon name="luyendan" size={13} /> Đan đã luyện: <strong style={{ color: '#58e396' }}>{self.pillsCrafted}</strong></span>
                    <span><PixelIcon name="gift" size={13} /> Bảo Rương mở: <strong style={{ color: '#f5c451' }}>{self.treasuresOpened}</strong></span>
                  </div>
                </div>

                {/* Customize Name & Bio */}
                <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451' }}><PixelIcon name="brush" size={13} /> Tuỳ Chỉnh Đạo Hiệu & Châm Ngôn</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
                    <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                      Đạo Hiệu (Tên nhân vật, 2–18 ký tự):
                      <input
                        type="text"
                        maxLength={18}
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        style={{ width: '100%', marginTop: 3, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '6px 8px' }}
                      />
                    </label>
                    <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                      Đạo Tâm / Châm Ngôn (tối đa 64 ký tự):
                      <input
                        type="text"
                        maxLength={64}
                        value={profileBio}
                        onChange={(e) => setProfileBio(e.target.value)}
                        style={{ width: '100%', marginTop: 3, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '6px 8px' }}
                      />
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      className="px-btn px-btn-gold"
                      onClick={() => {
                        sfx.pickup();
                        onSend({ type: 'update_profile', name: profileName, bio: profileBio });
                      }}
                    >
                      Lưu Đạo Hiệu & Châm Ngôn
                    </button>
                  </div>
                </div>

                {/* Titles Selection */}
                <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 8 }}><PixelIcon name="codex" size={13} /> Danh Hiệu Tu Chân (Hiện Trên Đầu Nhân Vật)</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 6 }}>
                    {TITLES.map((t) => {
                      const unlocked = isTitleUnlocked(t.id, {
                        role: self.role,
                        realmId: self.realmId,
                        pillsCrafted: self.pillsCrafted,
                        pvpKills: self.pvpKills,
                        beastsKilled: self.beastsKilled,
                        unknownDefeated: Boolean(
                          self.titleId === 'paradox_eraser' ||
                          (self.inventory?.['chia_khoa_ss2'] || 0) > 0 ||
                          (self.claimedAchievements || []).includes('unknown_slayer')
                        ),
                        tamNguyetDefeated: Boolean(
                          self.titleId === 'tam_nguyet_slayer' ||
                          (self.inventory?.['manh_ky_uc_tam_vi'] || 0) > 0 ||
                          (self.claimedAchievements || []).includes('tam_nguyet_slayer')
                        ),
                        backroomsEscaped: Boolean(
                          self.backroomsEscaped ||
                          self.titleId === 'backrooms_escapee' ||
                          (self.claimedAchievements || []).includes('backrooms_escapee')
                        ),
                        hollowDefeated: Boolean(
                          self.titleId === 'hollow_survivor' ||
                          (self.claimedAchievements || []).includes('hollow_survivor')
                        ),
                      });
                      const equipped = self.titleId === t.id;
                      return (
                        <button
                          key={t.id}
                          disabled={!unlocked}
                          className={`px-btn ${equipped ? 'px-btn-gold' : ''}`}
                          style={{
                            flexDirection: 'column', alignItems: 'flex-start', padding: '6px 8px', gap: 2,
                            borderColor: equipped ? '#ffe28a' : unlocked ? t.color : '#26304d',
                            opacity: unlocked ? 1 : 0.48,
                          }}
                          onClick={() => {
                            sfx.click();
                            onSend({ type: 'update_profile', titleId: t.id });
                          }}
                        >
                          {t.glitch ? (
                            <GlitchTitleBadge text={t.name} compact seedKey={`opt_${self.id}`} variant={t.glitchStyle} />
                          ) : (
                            <span style={{ fontSize: 12, fontWeight: 700, color: equipped ? '#1a1204' : t.color }}>{t.name}</span>
                          )}
                          <span style={{ fontSize: 10, color: equipped ? '#3a2705' : '#9aa8c7' }}>
                            {equipped ? 'Đang đeo' : unlocked ? 'Bấm để đeo' : t.unlockDesc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                  </>
                )}
              </div>
            );
          })()}

          {modal === 'inspect' && (
            inspectedPlayer ? (() => {
              const pRealm = REALMS[Math.min(REALMS.length - 1, inspectedPlayer.realmId)];
              const pWeapon = WEAPON_MAP[inspectedPlayer.weaponId || 'kiem'] || WEAPONS[0];
              const pTitle = TITLE_MAP[inspectedPlayer.titleId || 'tan_tu'] || TITLES[0];
              const pSkinDef = SKINS.find((s) => s.id === inspectedPlayer.skinId) || SKINS[0];
              const pSkinRow = Math.max(0, SKINS.findIndex((s) => s.id === inspectedPlayer.skinId));
              const matchingSect = sects.find((s) => s.name === inspectedPlayer.sectName);
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div style={{ width: 68, height: 68, background: '#172038', border: `2px solid ${pSkinDef.portraitUrl ? pSkinDef.accent : inspectedPlayer.role === 'admin' ? '#ff5c7a' : '#3ec79a'}`, overflow: 'hidden', flexShrink: 0 }}>
                      {pSkinDef.portraitUrl ? (
                        <img src={pSkinDef.portraitUrl} alt={pSkinDef.label} style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' }} />
                      ) : (
                        <div
                          style={{
                            width: 56, height: 56, transform: 'scale(1.35)', transformOrigin: 'top center', marginLeft: 6,
                            backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=7)', backgroundRepeat: 'no-repeat',
                            backgroundPosition: `0px -${pSkinRow * 56}px`, imageRendering: 'pixelated',
                          }}
                        />
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 17, fontWeight: 700, color: '#fff' }}>
                          {inspectedPlayer.role === 'admin' ? '' : ''}{inspectedPlayer.name}
                        </span>
                        <span className="px-tag" style={{ color: '#ffe27a', borderColor: '#f5c451' }}>Lv.{inspectedPlayer.level || 1}</span>
                        {pTitle.glitch ? (
                          <GlitchTitleBadge text={pTitle.name} seedKey={inspectedPlayer.id} variant={pTitle.glitchStyle} />
                        ) : (
                          <span className="px-tag" style={{ color: pTitle.color, borderColor: pTitle.color }}>{pTitle.name}</span>
                        )}
                        <span className="px-tag" style={{ color: pRealm.badgeColor, borderColor: pRealm.badgeColor }}>{pRealm.name}</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#9aa8c7', marginTop: 3 }}>
                        Môn Phái: <strong style={{ color: pWeapon.accent }}>{pWeapon.sectName}</strong> · Tông Môn: <strong style={{ color: '#58e396' }}>{inspectedPlayer.sectName || 'Tán Tu'}</strong> · Tháp: <strong style={{ color: '#52e8b8' }}>Tầng {inspectedPlayer.towerFloor || 0}</strong>
                        {inspectedPlayer.partnerName ? <> · Đạo Lữ: <strong style={{ color: '#ff96d2' }}>{inspectedPlayer.partnerName}</strong></> : null}
                      </div>
                      {renderIdBadge(inspectedPlayer.id, inspectedPlayer.username)}
                      <div style={{ fontSize: 12, color: '#ffe28a', fontStyle: 'italic', marginTop: 4 }}>"{inspectedPlayer.bio || 'Nhất niệm thành tiên'}"</div>
                    </div>
                  </div>

                  <div className="px-box px-box-indigo" style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 8, fontSize: 12 }}>
                    <div><span style={{ color: '#9aa8c7' }}>Lực Chiến:</span> <strong style={{ color: '#f5c451' }}>{inspectedPlayer.combatPower.toLocaleString('en-US')}</strong></div>
                    <div><span style={{ color: '#9aa8c7' }}>Khí Huyết:</span> <strong style={{ color: '#ff6b7a' }}>{inspectedPlayer.hp}/{inspectedPlayer.maxHp}</strong></div>
                    <div><span style={{ color: '#9aa8c7' }}>Công Kích:</span> <strong style={{ color: '#ffb84d' }}>{inspectedPlayer.atk || pRealm.baseAtk}</strong></div>
                    <div><span style={{ color: '#9aa8c7' }}>Bạo Kích:</span> <strong style={{ color: '#ffe28a' }}>{Math.round((inspectedPlayer.critChance || 0.25) * 100)}%</strong></div>
                    <div><span style={{ color: '#9aa8c7' }}>PvP Hạ gục:</span> <strong style={{ color: '#ff6b8b' }}>{inspectedPlayer.pvpKills}</strong></div>
                    <div><span style={{ color: '#9aa8c7' }}>Yêu Thú diệt:</span> <strong style={{ color: '#ff9640' }}>{inspectedPlayer.beastsKilled || 0}</strong></div>
                  </div>

                  <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#58e396' }}><PixelIcon name="star" size={13} /> Giao Lưu Đạo Hữu</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        type="number"
                        min={10}
                        value={inspectGiftStones}
                        onChange={(e) => setInspectGiftStones(Math.max(10, Number(e.target.value)))}
                        style={{ width: 90, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '5px 8px' }}
                      />
                      <button
                        className="px-btn px-btn-gold"
                        onClick={() => {
                          sfx.pickup();
                          onSend({ type: 'send_gift_player', targetAccountId: inspectedPlayer.id, spiritStones: inspectGiftStones });
                        }}
                      >
                        Tặng {inspectGiftStones} Linh Thạch
                      </button>
                      {matchingSect && self.sectName !== matchingSect.name && (
                        <button
                          className="px-btn px-btn-jade"
                          onClick={() => {
                            sfx.click();
                            onSend({ type: 'sect_join', sectId: matchingSect.id });
                          }}
                        >
                          Vào [{matchingSect.name}]
                        </button>
                      )}
                      {!self.partnerId && !inspectedPlayer.partnerName && (
                        <button
                          className="px-btn"
                          style={{ borderColor: '#ff78c8', color: '#ffb8e6' }}
                          onClick={() => {
                            sfx.pickup();
                            onSend({ type: 'partner_invite', targetAccountId: inspectedPlayer.id });
                          }}
                        >
                          Mời Kết Đạo Lữ
                        </button>
                      )}
                      {self.worldId !== 'pvp' && (
                        <button
                          className="px-btn px-btn-crimson"
                          onClick={() => {
                            sfx.ngukiem();
                            onSend({ type: 'teleport_world', target: 'pvp' });
                            onClose();
                          }}
                        >
                          Mời Tới Đấu Trường PvP
                        </button>
                      )}
                    </div>
                  </div>

                  {self.role === 'admin' && inspectedPlayer.id !== self.id && (
                    <div className="px-box" style={{ padding: 10, borderColor: '#ff5c7a', background: 'rgba(42, 10, 24, 0.72)' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#ffd56b', marginBottom: 6 }}><PixelIcon name="crown" size={13} /> Thần Quyền Admin Nhanh</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="px-btn" onClick={() => { sfx.ngukiem(); onSend({ type: 'admin_teleport', targetPlayerId: inspectedPlayer.id }); onClose(); }}>
                          Bay Tới
                        </button>
                        <button className="px-btn px-btn-jade" onClick={() => { sfx.ngukiem(); onSend({ type: 'admin_teleport_player', targetAccountId: inspectedPlayer.id, toSelf: true }); }}>
                          Triệu Hồi Về Đây
                        </button>
                        <button className="px-btn px-btn-gold" onClick={() => { sfx.pickup(); onSend({ type: 'admin_gift', targetAccountId: inspectedPlayer.id, spiritStones: 2000, immortalJade: 50 }); }}>
                          +2000 Đá & +50 Ngọc
                        </button>
                        <button className="px-btn px-btn-crimson" onClick={() => { onSend({ type: 'admin_ban', targetAccountId: inspectedPlayer.id, banned: true, reason: 'Vi phạm Sơn Môn' }); onClose(); }}>
                          <PixelIcon name="ban" size={13} /> Ban
                        </button>
                      </div>
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,92,122,0.35)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#96ffe0' }}><PixelIcon name="codex" size={13} /> Chèn Hướng Dẫn Vào UI Đạo Hữu Này:</div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          <button
                            className="px-btn px-btn-jade"
                            style={{ fontSize: 11, padding: '3px 8px' }}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: inspectedPlayer.id, mode: 'full' });
                            }}
                          >
                            Bật Full HD Tân Thủ
                          </button>
                          <button
                            className="px-btn"
                            style={{ fontSize: 11, padding: '3px 8px', borderColor: '#ff7d6b', color: '#ffb4a8' }}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: inspectedPlayer.id, mode: 'step', stepIndex: 2 });
                            }}
                          >
                            HD Chiến Đấu & Né Đòn
                          </button>
                          <button
                            className="px-btn"
                            style={{ fontSize: 11, padding: '3px 8px', borderColor: '#c48bff', color: '#e2c4ff' }}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: inspectedPlayer.id, mode: 'step', stepIndex: 3 });
                            }}
                          >
                            HD Đột Phá Boss
                          </button>
                        </div>
                        <div style={{ display: 'flex', gap: 5 }}>
                          <input
                            type="text"
                            maxLength={320}
                            placeholder="Hoặc nhập hướng dẫn riêng chèn thẳng vào UI người này..."
                            value={inspectGuideText}
                            onChange={(e) => setInspectGuideText(e.target.value)}
                            style={{ flex: 1, background: '#090d18', border: '2px solid #3c4d7a', color: '#fff', padding: '4px 8px', fontSize: 11 }}
                          />
                          <button
                            className="px-btn px-btn-gold"
                            style={{ fontSize: 11, padding: '4px 10px' }}
                            onClick={() => {
                              if (!inspectGuideText.trim()) return;
                              sfx.pickup();
                              onSend({
                                type: 'admin_send_guide',
                                targetAccountId: inspectedPlayer.id,
                                mode: 'custom',
                                title: `Chỉ Dẫn Từ Admin ${self.name}`,
                                message: inspectGuideText.trim(),
                              });
                              setInspectGuideText('');
                            }}
                          >
                            Chèn UI
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })() : (
              <div style={{ color: '#9aa8c7', fontSize: 13 }}>Đạo hữu này hiện đã rời khỏi khu vực hoặc offline.</div>
            )
          )}

          {modal === 'daily' && (() => {
            const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
            const claimedToday = self.lastCheckinDay === today;
            const nextDay = (self.checkinStreak % DAILY_REWARDS.length) + 1;
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#f5c451' }}>
                      Chuỗi Điểm Danh: <span style={{ color: '#58e396' }}>{self.checkinStreak} ngày</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#9aa8c7' }}>
                      Đăng nhập mỗi ngày nhận Linh Thạch, Tiên Ngọc & Đan Dược quý giá!
                    </div>
                  </div>
                  <button
                    className={`px-btn ${claimedToday ? '' : 'px-btn-gold anim-gold-ready'}`}
                    disabled={claimedToday}
                    onClick={() => {
                      sfx.breakthrough();
                      onSend({ type: 'claim_daily' });
                    }}
                  >
                    {claimedToday ? 'Đã Nhận Hôm Nay' : `Điểm Danh Ngày ${nextDay}`}
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
                  {DAILY_REWARDS.map((r) => {
                    const isNext = !claimedToday && r.day === nextDay;
                    const isDone = claimedToday ? r.day <= Math.max(1, ((self.checkinStreak - 1) % 7) + 1) : r.day < nextDay;
                    return (
                      <div
                        key={r.day}
                        className={`px-box ${isNext ? 'px-box-gold' : 'px-box-indigo'}`}
                        style={{ padding: 10, opacity: isDone ? 0.68 : 1 }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 700, color: isNext ? '#ffe28a' : '#7ee6ff', marginBottom: 4 }}>
                          {r.label} {isDone ? '' : isNext ? '* Hôm Nay' : ''}
                        </div>
                        <div style={{ fontSize: 11, color: '#eef3ff' }}><PixelIcon name="linhthach" size={13} /> +{r.spiritStones.toLocaleString('en-US')} Linh Thạch</div>
                        <div style={{ fontSize: 11, color: '#96ffe0' }}><PixelIcon name="star" size={13} /> +{r.immortalJade} Tiên Ngọc</div>
                        <div style={{ fontSize: 11, color: '#f5c451' }}><PixelIcon name="star" size={13} /> +{r.tuVi} Tu Vi</div>
                        {r.itemId && (
                          <div style={{ fontSize: 11, color: '#ff9ec4', marginTop: 2 }}>
                            <PixelIcon name="gift" size={13} /> +{r.qty}x {ITEMS[r.itemId]?.name}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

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

                {self.realmId < REALMS.length - 1 && (() => {
                  const reqId = realm.breakthroughItemId;
                  const reqQty = realm.breakthroughItemQty || 1;
                  const reqItem = reqId ? ITEMS[reqId] : null;
                  const ownedCatalyst = reqId ? (self.inventory[reqId] || 0) : 0;
                  const hoKiepCount = self.inventory['ho_kiep_dan'] || 0;
                  const hasHoKiepBuff = (self.tribulationBuffUntil || 0) > Date.now();
                  const effectiveRate = Math.min(95, Math.round((realm.breakthroughRate + (hasHoKiepBuff ? 0.2 : 0)) * 100));
                  return (
                    <div
                      style={{
                        background: realm.isMajorBreakthrough ? 'rgba(92, 34, 130, 0.28)' : 'rgba(20, 30, 56, 0.65)',
                        border: `1px solid ${realm.isMajorBreakthrough ? '#b876ff' : '#35456e'}`,
                        padding: '8px 10px',
                        marginBottom: 10,
                        fontSize: 12,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                        <strong style={{ color: realm.isMajorBreakthrough ? '#dfb0ff' : '#ffe28a' }}>
                          {realm.isMajorBreakthrough ? 'Đại Cảnh Giới · Thiên Kiếp Độ Phá' : 'Tiểu Cảnh Giới · Lôi Kiếp'}
                        </strong>
                        <span style={{ color: '#58e396', fontWeight: 700 }}>
                          Tỉ lệ thành công: {effectiveRate}% {hasHoKiepBuff ? '(Hộ Kiếp +20%)' : ''}
                        </span>
                      </div>
                      <div style={{ color: '#c7d3f0', fontSize: 11, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                        <span>
                          {reqItem
                            ? <>Vật phẩm độ kiếp: <strong style={{ color: ownedCatalyst >= reqQty ? '#58e396' : '#ff7b89' }}>{reqItem.name} ({ownedCatalyst}/{reqQty})</strong></>
                            : 'Không cần vật phẩm phụ trợ (thất bại chỉ mất 15% Tu Vi)'}
                        </span>
                        {hoKiepCount > 0 && !hasHoKiepBuff && (
                          <button
                            className="px-btn"
                            style={{ padding: '2px 8px', fontSize: 11, borderColor: '#b876ff', color: '#dfb0ff' }}
                            onClick={() => {
                              sfx.danhoi();
                              onSend({ type: 'use_item', itemId: 'ho_kiep_dan' });
                            }}
                          >
                            Dùng Hộ Kiếp Đan (+20% · còn {hoKiepCount})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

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
                    disabled={(tuViPct < 100 && self.role !== 'admin') || self.realmId >= REALMS.length - 1}
                    onClick={() => {
                      sfx.click();
                      setInlineBreakthrough(true);
                    }}
                  >
                    {self.realmId >= REALMS.length - 1
                      ? 'Đạt Đỉnh Hóa Thần'
                      : `Mở Thử Thách Độ Kiếp → ${nextRealm.name}`}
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
                {inlineBreakthrough && (
                  <div style={{ marginTop: 12 }}>
                    <BreakthroughTrialModal self={self} entities={entities} onSend={onSend} onClose={onClose} />
                  </div>
                )}
              </div>

              {/* Thiên Phú · Linh Căn & Mệnh Cách (3 Ô, Khóa Ô, Bảo Hiểm & Combo) */}
              {(() => {
                const slots = self.talents || [];
                const tSum = computeTalentSummary(slots, {
                  weaponId: self.weaponId,
                  hpRatio: self.hp / Math.max(1, self.maxHp),
                  chaosStacks: self.chaosStacks || 0,
                });
                const cost = computeTalentRerollCost(lockedTalentSlots.length);
                const pityEpic = self.pityEpic || 0;
                const pityLeg = self.pityLeg || 0;
                const toggleSlotLock = (idx: number) => {
                  sfx.click();
                  setLockedTalentSlots((prev) => {
                    if (prev.includes(idx)) return prev.filter((x) => x !== idx);
                    if (prev.length >= 2) return [prev[1], idx];
                    return [...prev, idx];
                  });
                };
                return (
                  <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#c48bff' }}>
                        <PixelIcon name="star" size={13} /> Thiên Phú Mệnh Cách (3 Ô · Bảo Hiểm &amp; Combo)
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 10 }}>
                        <span className="px-tag" style={{ borderColor: '#b876ff', color: '#dfb0ff' }}>
                          Bảo hiểm Tím: {pityEpic}/50
                        </span>
                        <span className="px-tag" style={{ borderColor: '#f5c451', color: '#ffe28a' }}>
                          Bảo hiểm Vàng/Đỏ: {pityLeg}/100
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 8, marginBottom: 8 }}>
                      {[0, 1, 2].map((idx) => {
                        const tid = slots[idx];
                        const tDef = tid ? TALENT_MAP[tid] : undefined;
                        const meta = tDef ? TALENT_RARITIES[tDef.rarity] : TALENT_RARITIES.pham;
                        const locked = lockedTalentSlots.includes(idx);
                        return (
                          <div
                            key={idx}
                            style={{
                              padding: '8px 10px',
                              border: `2px solid ${locked ? '#f5c451' : meta.border}`,
                              background: meta.bg,
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: 6,
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: meta.color }}>
                                  {tDef?.name || 'Chưa thức tỉnh'}
                                </span>
                                <span style={{ fontSize: 10, padding: '1px 5px', border: `1px solid ${meta.border}`, color: meta.color }}>
                                  {meta.label}
                                </span>
                              </div>
                              <div style={{ fontSize: 11, color: '#d7e3fc', marginTop: 4, lineHeight: 1.35 }}>
                                {tDef?.desc || 'Bấm Tẩy Luyện để nhận Thiên Phú.'}
                              </div>
                            </div>
                            <button
                              className={`px-btn ${locked ? 'px-btn-gold' : ''}`}
                              style={{ fontSize: 10, padding: '3px 6px', alignSelf: 'flex-end' }}
                              onClick={() => toggleSlotLock(idx)}
                            >
                              {locked ? 'Đã Khóa Ô' : 'Khóa Ô Này'}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {tSum.activeCombos.length > 0 && (
                      <div style={{ display: 'grid', gap: 4, marginBottom: 8 }}>
                        {tSum.activeCombos.map((c) => (
                          <div
                            key={c.id}
                            style={{
                              background: 'rgba(245, 196, 81, 0.16)',
                              border: '1px solid #f5c451',
                              padding: '5px 8px',
                              fontSize: 11,
                              color: '#ffe27a',
                            }}
                          >
                            <strong>Combo Ẩn [{c.name}]:</strong> {c.desc}
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ fontSize: 11, color: '#9aa8c7' }}>
                        Tổng: Tu luyện {tSum.qiPct >= 0 ? `+${tSum.qiPct}%` : `${tSum.qiPct}%`}
                        {tSum.cdrPct > 0 ? ` · Hồi chiêu -${tSum.cdrPct}%` : ''}
                        {tSum.breakthroughPct > 0 ? ` · Đột phá +${tSum.breakthroughPct}%` : ''}
                        {tSum.hasAbsorbTribulation ? ` · Lôi Kiếp (Tầng ${self.chaosStacks || 0})` : ''}
                      </div>
                      <button
                        className="px-btn px-btn-purple"
                        disabled={self.role !== 'admin' && self.spiritStones < cost}
                        onClick={() => {
                          sfx.breakthrough();
                          onSend({ type: 'reroll_talents', lockedIndices: lockedTalentSlots });
                        }}
                      >
                        Tẩy Luyện ({self.role === 'admin' ? 'Admin Free' : `${cost.toLocaleString('en-US')} Đá`})
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Weapon Tempering / Cường Hóa Vũ Khí */}
              {(() => {
                const wLv = self.weaponLevel || 0;
                const curWeapon = WEAPON_MAP[self.weaponId || 'kiem'] || WEAPONS[0];
                const stoneCost = (wLv + 1) * 350;
                const yeuDanCost = wLv + 1;
                const ownedYeuDan = self.inventory['yeu_dan'] || 0;
                const rate = wLv < 4 ? 100 : Math.max(38, Math.round((1 - (wLv - 3) * 0.055) * 100));
                const canForge = wLv < 15 && self.spiritStones >= stoneCost && ownedYeuDan >= yeuDanCost;
                return (
                  <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#ffbe55' }}>
                        <PixelIcon name="sword" size={13} /> Lò Rèn Binh Khí · {curWeapon.name} {wLv > 0 ? `+${wLv}` : '+0'}
                      </div>
                      <span className="px-tag" style={{ color: '#58e396' }}>
                        Hiện tại: +{wLv * 8}% ATK · +{wLv}% Crit
                      </span>
                    </div>
                    {wLv >= 15 ? (
                      <div style={{ fontSize: 12, color: '#f5c451' }}><PixelIcon name="star" size={13} /> Binh khí đã đạt đỉnh phong Thần Binh +15 (+120% ATK)!</div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ fontSize: 11, color: '#c7d3f0' }}>
                          Nâng lên <strong style={{ color: '#f5c451' }}>+{wLv + 1}</strong> (tỉ lệ {rate}%, trượt không tụt cấp):{' '}
                          <span style={{ color: self.spiritStones >= stoneCost ? '#96ffe0' : '#ff7b89' }}>
                            {stoneCost.toLocaleString('en-US')} Linh Thạch
                          </span>{' '}
                          +{' '}
                          <span style={{ color: ownedYeuDan >= yeuDanCost ? '#96ffe0' : '#ff7b89' }}>
                            {ownedYeuDan}/{yeuDanCost} Yêu Đan
                          </span>
                        </div>
                        <button
                          className={`px-btn ${canForge ? 'px-btn-gold' : ''}`}
                          disabled={!canForge}
                          onClick={() => {
                            sfx.basicSlash(self.weaponId);
                            onSend({ type: 'upgrade_weapon' });
                          }}
                        >
                          Cường Hóa +{wLv + 1}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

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
                    const unlocked = canUseWeapon(w.id, self.role, self.unlockedSkins);
                    const reqSkinLabel = w.requiredSkinId ? SKINS.find((s) => s.id === w.requiredSkinId)?.label : undefined;
                    return (
                      <button
                        key={w.id}
                        disabled={!unlocked}
                        className={`px-btn ${active ? 'px-btn-gold' : ''}`}
                        title={
                          unlocked
                            ? `${w.weaponLabel}: ${w.mechanicDesc}`
                            : `Vũ khí độc quyền — Cần sở hữu Skin [${reqSkinLabel || w.requiredSkinId}] mới có thể dùng!`
                        }
                        onClick={() => {
                          if (!unlocked) {
                            sfx.error();
                            return;
                          }
                          sfx.basicSlash(w.id);
                          onSend({ type: 'change_weapon', weaponId: w.id });
                        }}
                        style={{
                          flexDirection: 'column',
                          padding: '6px 4px',
                          gap: 3,
                          borderColor: active ? '#ffe28a' : unlocked ? w.color : '#2c3552',
                          opacity: unlocked ? 1 : 0.48,
                          cursor: unlocked ? 'pointer' : 'not-allowed',
                          background:
                            w.requiredSkinId && unlocked && !active
                              ? w.id === 'guitar'
                                ? 'linear-gradient(180deg, rgba(84,26,58,0.75), rgba(34,18,46,0.9))'
                                : w.id === 'spacium'
                                  ? 'linear-gradient(180deg, rgba(20,56,112,0.82), rgba(26,20,48,0.92))'
                                  : w.id === 'bass'
                                    ? 'linear-gradient(180deg, rgba(58,34,108,0.82), rgba(24,18,46,0.92))'
                                    : 'linear-gradient(180deg, rgba(24,58,68,0.78), rgba(18,24,44,0.9))'
                              : undefined,
                        }}
                      >
                        <PixelIcon name={`weapon_${w.id}`} size={22} />
                        <span style={{ fontSize: 12, fontWeight: 700, color: active ? '#1a1204' : unlocked ? w.accent : '#8a97b8' }}>
                          {!unlocked ? '' : w.requiredSkinId ? '* ' : ''}
                          {w.name}
                        </span>
                        <span style={{ fontSize: 9, opacity: 0.88 }}>
                          {unlocked ? w.title : `Cần ${reqSkinLabel || w.requiredSkinId}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-box px-box-indigo" style={{ padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 8 }}>
                  Đổi Ngoại Hình / Skin (Nam &amp; Nữ
                  {self.role === 'admin' || (self.unlockedSkins || []).length > 0 ? ' · Có Skin Đặc Biệt' : ''})
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {SKINS.filter((sk) => !sk.adminOnly || self.role === 'admin' || (self.unlockedSkins || []).includes(sk.id)).map((sk) => {
                    const active = self.skinId === sk.id;
                    const isSpecial = Boolean(sk.adminOnly);
                    return (
                      <button
                        key={sk.id}
                        className={`px-btn ${active ? 'px-btn-gold' : ''}`}
                        onClick={() => {
                          sfx.click();
                          onSend({ type: 'change_skin', skinId: sk.id });
                        }}
                        style={{
                          flexDirection: 'column',
                          padding: '6px 4px',
                          gap: 3,
                          borderColor: active ? '#f5c451' : sk.accent,
                          background:
                            isSpecial && !active
                              ? sk.id === 'special_thanhhuyen'
                                ? 'linear-gradient(180deg, rgba(24,58,68,0.88), rgba(18,24,44,0.92))'
                                : sk.id === 'special_ultraman'
                                  ? 'linear-gradient(180deg, rgba(22,52,110,0.88), rgba(44,18,38,0.92))'
                                  : sk.id === 'special_mio'
                                    ? 'linear-gradient(180deg, rgba(58,34,108,0.88), rgba(22,18,46,0.92))'
                                    : sk.id === 'special_huyetnhan'
                                      ? 'linear-gradient(180deg, rgba(102,12,34,0.92), rgba(26,6,18,0.96))'
                                      : 'linear-gradient(180deg, rgba(84,26,58,0.85), rgba(34,18,46,0.9))'
                              : undefined,
                          gridColumn: isSpecial ? 'span 3' : undefined,
                        }}
                      >
                        {isSpecial ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '2px 8px' }}>
                            {sk.portraitUrl && (
                              <img
                                src={sk.portraitUrl}
                                alt={sk.label}
                                style={{ width: 48, height: 48, imageRendering: 'pixelated', border: `2px solid ${sk.accent}` }}
                              />
                            )}
                            <div
                              style={{
                                width: 56,
                                height: 56,
                                transform: 'scale(0.95)',
                                backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=7)',
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: `0px -${sk.row * 56}px`,
                                imageRendering: 'pixelated',
                              }}
                            />
                            <div style={{ textAlign: 'left' }}>
                              <div style={{ fontSize: 12, fontWeight: 700, color: active ? '#1a1204' : sk.accent }}>
                                {sk.id === 'special_thanhhuyen'
                                  ? ''
                                  : sk.id === 'special_ultraman'
                                    ? ''
                                    : sk.id === 'special_mio'
                                      ? ''
                                      : sk.id === 'special_huyetnhan'
                                        ? ''
                                        : ''}
                                {sk.label}
                              </div>
                              <div style={{ fontSize: 10, opacity: 0.9 }}>
                                {sk.tagline || 'Ngoại hình đặc biệt · Hoạt ảnh chiêu thức riêng'}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div
                              style={{
                                width: 56,
                                height: 56,
                                transform: 'scale(0.85)',
                                margin: '-4px 0',
                                backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=7)',
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: `0px -${sk.row * 56}px`,
                                imageRendering: 'pixelated',
                              }}
                            />
                            <span style={{ fontSize: 11 }}>{sk.label}</span>
                          </>
                        )}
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
              <div style={{ fontSize: 11, color: '#9aa8c7' }}>
                Công pháp vượt Tầng 10 cần Nguyên Anh I hoặc Thiên Phú <strong style={{ color: '#e2e8f0' }}>Ngũ Hành Tạp Linh Căn</strong> / <strong style={{ color: '#ff5268' }}>Hỗn Độn Thần Thể</strong>.
              </div>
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
                    const isSs2Key = itemId === 'chia_khoa_ss2';
                    const isSs2Relic = itemId === 'manh_ky_uc_tam_vi' || itemId === 'vat_pham_an_ss2';
                    return (
                      <div
                        key={itemId}
                        className="px-box px-box-indigo"
                        style={{
                          padding: 10,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          borderColor: isSs2Relic ? '#ff245b' : isSs2Key ? '#e85cff' : undefined,
                          background: isSs2Relic ? 'rgba(38, 6, 28, 0.94)' : isSs2Key ? 'rgba(32, 10, 48, 0.92)' : undefined,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 14 }}>
                          <span style={{ color: isSs2Relic ? '#ff6ea8' : isSs2Key ? '#f5d0fe' : item.rarity === 'tiên' ? '#f5c451' : item.rarity === 'linh' ? '#8ce2ff' : '#58e396' }}>
                            {isSs2Key ? '' : itemId === 'manh_ky_uc_tam_vi' ? '' : itemId === 'vat_pham_an_ss2' ? '' : ''}{item.name}
                          </span>
                          <span style={{ color: '#f5c451' }}>x{qty}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#9aa8c7', flex: 1 }}>{item.description}</div>
                        {isSs2Key && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {self.role === 'admin' && onOpenSs2Intro && (
                              <button
                                className="px-btn glitch-btn-shattered"
                                style={{ padding: '6px 8px', fontSize: 11.5 }}
                                onClick={() => {
                                  sfx.tamNguyetPhase();
                                  onClose();
                                  onOpenSs2Intro();
                                }}
                              >
                                [ADMIN] Mở Cổng SS2: Dị Hợp Thể · Tam Nguyệt
                              </button>
                            )}
                            {self.role !== 'admin' && (
                              <div style={{ fontSize: 10, color: '#ff85b3', textAlign: 'center' }}>
                                <PixelIcon name="lock" size={13} /> Cổng SS2 [Tam Nguyệt] đang khóa thử nghiệm (Chỉ Admin)!
                              </div>
                            )}
                            <button
                              className="px-btn px-btn-gold"
                              style={{ padding: '5px 8px', fontSize: 11 }}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    'Dùng 1 [Chìa Khóa SS2] để đổi lấy 25,000,000 Linh Thạch + 2,500,000 Tiên Ngọc ngay?\n(Chọn Hủy nếu muốn giữ để vào Boss Ẩn SS2!)'
                                  )
                                ) {
                                  sfx.breakthrough();
                                  onSend({ type: 'redeem_ss2_key' });
                                }
                              }}
                            >
                              Đổi 25M Đá + 2.5M Ngọc
                            </button>
                          </div>
                        )}
                        {isSs2Relic && (
                          <button
                            className="px-btn glitch-btn-shattered"
                            style={{ padding: '6px 8px', fontSize: 12 }}
                            onClick={() => {
                              sfx.breakthrough();
                              onSend({ type: 'use_item', itemId });
                            }}
                          >
                            {itemId === 'manh_ky_uc_tam_vi' ? 'Hấp Thụ Ký Ức Vĩnh Viễn' : 'Giải Phong Vật Phẩm Ẩn (?)'}
                          </button>
                        )}
                        {item.effect && (
                          <button
                            className="px-btn px-btn-jade"
                            style={{ padding: '4px 8px', fontSize: 12 }}
                            onClick={() => {
                              if (item.isHealPotion) {
                                sfx.healPotion();
                                onSend({ type: 'quick_heal', itemId });
                              } else {
                                sfx.pickup();
                                onSend({ type: 'use_item', itemId });
                              }
                            }}
                          >
                            {item.isHealPotion ? 'Uống Hồi Máu' : 'Sử Dụng'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* QUẦY ĐỔI & NHẬN THƯỞNG KHO BÁU SS1 / SS2 */}
                  <div className="px-box" style={{ padding: 10, borderColor: '#f5c451', background: 'rgba(28, 10, 38, 0.88)' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#ffe27a', marginBottom: 6 }}>
                      <PixelIcon name="gift" size={13} /> Quầy Đổi &amp; Nhận Thưởng Kho Báu SS1 / SS2 · Chưởng Quỹ Chợ Đen
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 8 }}>
                      <div className="px-box px-box-indigo" style={{ padding: 8, borderColor: '#e879f9', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 13 }}>
                          <span style={{ color: '#f0abfc' }}><PixelIcon name="key" size={13} /> Chìa Khóa SS2</span>
                          <span style={{ fontSize: 11, color: '#ffe27a' }}>Có: {self.inventory['chia_khoa_ss2'] || 0}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#cbd5e1', flex: 1 }}>
                          Đổi nhận ngay 5.000.000 Linh Thạch + 50.000 Tiên Ngọc, hoặc giữ lại + đeo danh hiệu [Kẻ Xóa Sổ Nghịch Lí] để làm Nghi Thức 3 NPC mở cổng SS2!
                        </div>
                        <button
                          className="px-btn px-btn-gold"
                          disabled={(self.inventory['chia_khoa_ss2'] || 0) <= 0}
                          style={{ padding: '5px 8px', fontSize: 11, opacity: (self.inventory['chia_khoa_ss2'] || 0) > 0 ? 1 : 0.45 }}
                          onClick={() => {
                            sfx.breakthrough();
                            onSend({ type: 'redeem_ss2_key' });
                          }}
                        >
                          Đổi Thưởng (+5M Đá · +50K Ngọc)
                        </button>
                      </div>

                      <div className="px-box px-box-indigo" style={{ padding: 8, borderColor: '#ff4d8d', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 13 }}>
                          <span style={{ color: '#ff85b3' }}><PixelIcon name="codex" size={13} /> Mảnh Ký Ức (Tam Vị)</span>
                          <span style={{ fontSize: 11, color: '#ffe27a' }}>Có: {self.inventory['manh_ky_uc_tam_vi'] || 0}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#cbd5e1', flex: 1 }}>
                          Chiến lợi phẩm từ Boss Ẩn SS2 [Dị Hợp Thể · Tam Nguyệt]. Hấp thụ nhận ngay lượng Tu Vi khổng lồ &amp; linh lực cực đại!
                        </div>
                        <button
                          className="px-btn px-btn-purple"
                          disabled={(self.inventory['manh_ky_uc_tam_vi'] || 0) <= 0}
                          style={{ padding: '5px 8px', fontSize: 11, opacity: (self.inventory['manh_ky_uc_tam_vi'] || 0) > 0 ? 1 : 0.45 }}
                          onClick={() => {
                            sfx.breakthrough();
                            onSend({ type: 'use_item', itemId: 'manh_ky_uc_tam_vi' });
                          }}
                        >
                          Hấp Thụ Mảnh Ký Ức
                        </button>
                      </div>

                      <div className="px-box px-box-indigo" style={{ padding: 8, borderColor: '#a855f7', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 13 }}>
                          <span style={{ color: '#c48bff' }}><PixelIcon name="warn" size={13} /> Vật Phẩm Ẩn (?)</span>
                          <span style={{ fontSize: 11, color: '#ffe27a' }}>Có: {self.inventory['vat_pham_an_ss2'] || 0}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#cbd5e1', flex: 1 }}>
                          Dấu ấn của [THE ARCHITECT] rơi ra sau khi cắt đứt 6 dây rối Phase Last Breath. Chìa khóa mở Tầng Mã Gốc (SS3)!
                        </div>
                        <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#67ffcb', textAlign: 'center', padding: '4px 6px', background: '#0b0414', border: '1px solid #6b21a8' }}>
                          {(self.inventory['vat_pham_an_ss2'] || 0) > 0 ? 'ĐÃ SỞ HỮU · CHỜ SS3' : 'Hạ Boss SS2 để nhận'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* NPC Chưởng Quỹ Chợ Đen — Quầy Thuốc Hồi Máu (Essential for Easter Egg Boss!) */}
                  <div className="px-box" style={{ padding: 10, borderColor: '#52e8b8', background: 'rgba(10, 28, 30, 0.85)' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#58e396', marginBottom: 6 }}>
                      <PixelIcon name="luyendan" size={13} /> Quầy Thuốc · Chưởng Quỹ Chợ Đen
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                      {MARKET_POTION_IDS.map((pid) => {
                        const pItem = ITEMS[pid];
                        if (!pItem || !pItem.shopPrice) return null;
                        const owned = self.inventory[pid] || 0;
                        return (
                          <div key={pid} className="px-box px-box-indigo" style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 13 }}>
                              <span style={{ color: pItem.rarity === 'tiên' ? '#f5c451' : pItem.rarity === 'linh' ? '#8ce2ff' : '#58e396' }}>
                                {pItem.name}
                              </span>
                              <span style={{ fontSize: 11, color: '#9aa8c7' }}>Có: {owned}</span>
                            </div>
                            <div style={{ fontSize: 11, color: '#cbd5e1', flex: 1 }}>{pItem.description}</div>
                            <div style={{ fontSize: 11, color: '#ffe27a' }}>Giá: {pItem.shopPrice.toLocaleString('en-US')} Linh Thạch</div>
                            <div style={{ display: 'flex', gap: 4 }}>
                              {[1, 5, 10].map((q) => (
                                <button
                                  key={q}
                                  className="px-btn px-btn-jade"
                                  style={{ flex: 1, padding: '3px 4px', fontSize: 11 }}
                                  onClick={() => {
                                    sfx.pickup();
                                    onSend({ type: 'buy_shop_potion', itemId: pid, qty: q });
                                  }}
                                >
                                  Mua x{q}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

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

          {modal === 'leaderboard' && (() => {
            const sorted = [...leaderboard].sort((a, b) => {
              if (lbTab === 'level') return (b.level || 1) - (a.level || 1) || b.realmId - a.realmId || b.combatPower - a.combatPower;
              if (lbTab === 'pvp') return b.pvpKills - a.pvpKills || b.combatPower - a.combatPower;
              if (lbTab === 'beasts') return (b.beastsKilled || 0) - (a.beastsKilled || 0) || b.combatPower - a.combatPower;
              if (lbTab === 'tower') return (b.towerFloor || 0) - (a.towerFloor || 0) || (b.level || 1) - (a.level || 1);
              if (lbTab === 'wealth') return (b.wealth || 0) - (a.wealth || 0) || b.combatPower - a.combatPower;
              return b.combatPower - a.combatPower || (b.level || 1) - (a.level || 1);
            });
            const fmtNum = (n: number) =>
              n >= 1_000_000_000 ? `${(n / 1_000_000_000).toFixed(2)}B` : n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M` : n >= 1_000 ? `${(n / 1000).toFixed(1)}K` : String(n);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, color: '#b8c7e8', flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ fontWeight: 600 }}>Bảng Phong Thần · 7 Hạng Mục</span>
                  <button
                    className="px-btn"
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={() => {
                      sfx.click();
                      onSend({ type: 'get_leaderboard' });
                    }}
                  >
                    Làm mới
                  </button>
                </div>

                {/* 7 Leaderboard Category Tabs */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['power', 'Lực Chiến'],
                      ['level', 'Cấp Độ'],
                      ['pvp', 'PvP'],
                      ['beasts', 'Yêu Thú'],
                      ['tower', 'Trấn Ma Tháp'],
                      ['wealth', 'Phú Hào'],
                      ['sect', 'Tông Môn'],
                    ] as const
                  ).map(([tabId, label]) => (
                    <button
                      key={tabId}
                      className={`px-btn ${lbTab === tabId ? 'px-btn-gold' : ''}`}
                      style={{ fontSize: 12, padding: '5px 10px' }}
                      onClick={() => {
                        sfx.click();
                        setLbTab(tabId);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Self Rank Summary Strip (if player is ranked in top 60) */}
                {lbTab !== 'sect' && (() => {
                  const myIdx = sorted.findIndex((r) => r.id === self.id);
                  if (myIdx === -1) return null;
                  const myRow = sorted[myIdx];
                  return (
                    <div
                      className="px-box px-box-jade"
                      style={{
                        padding: '7px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                        fontSize: 12.5,
                      }}
                    >
                      <span>
                        Vị trí của bạn: <strong style={{ color: '#ffe27a' }}>Hạng #{myIdx + 1}</strong> · {myRow.name}
                      </span>
                      <span style={{ color: '#72ffe0', fontWeight: 700, fontFamily: 'var(--font-mono-px)', fontSize: 15 }}>
                        Lv.{myRow.level || 1} · {fmtNum(myRow.combatPower)} LC
                      </span>
                    </div>
                  );
                })()}

                {lbTab === 'sect' ? (
                  sectLeaderboard.length === 0 ? (
                    <div style={{ color: '#9aa8c7', fontSize: 13 }}>Chưa có dữ liệu Tông Môn.</div>
                  ) : (
                    <>
                      <LeaderboardPodium
                        tab={lbTab}
                        players={sorted}
                        sects={sectLeaderboard}
                        selfId={self.id}
                        onInspectPlayer={onInspectPlayer}
                      />
                      {sectLeaderboard.slice(3).map((sr, relIdx) => {
                        const idx = relIdx + 3;
                        return (
                          <div key={sr.id} className="px-box px-box-indigo vmt-lb-row" style={{ padding: '9px 12px', display: 'flex', alignItems: 'center', gap: 12 }}>
                            <span style={{ fontSize: 17, fontWeight: 700, fontFamily: 'var(--font-mono-px)', color: '#9cb2de', width: 34 }}>#{idx + 1}</span>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: 14.5, color: '#fff' }}><PixelIcon name="tongmon" size={14} /> {sr.name}</div>
                              <div style={{ fontSize: 12, color: '#a8b7d9', marginTop: 2 }}>
                                Chưởng Môn: {sr.leaderName} · {sr.memberCount} đệ tử · Lv TB: {sr.avgLevel}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right', fontSize: 15.5, fontWeight: 700, fontFamily: 'var(--font-mono-px)', color: '#f5c451' }}>
                              {fmtNum(sr.totalCombatPower)} LC
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )
                ) : sorted.length === 0 ? (
                  <div style={{ color: '#9aa8c7', fontSize: 13 }}>Chưa có đạo hữu nào lên Bảng Phong Thần.</div>
                ) : (
                  <>
                    <LeaderboardPodium
                      tab={lbTab}
                      players={sorted}
                      sects={sectLeaderboard}
                      selfId={self.id}
                      onInspectPlayer={onInspectPlayer}
                    />
                    {sorted.slice(3, 30).map((row, relIdx) => {
                      const idx = relIdx + 3;
                      const rDef = REALMS[Math.min(REALMS.length - 1, row.realmId)];
                      const skDef = SKINS.find((s) => s.id === row.skinId) || SKINS[0];
                      const rightMetric =
                        lbTab === 'level'
                          ? { text: `Lv.${row.level || 1}`, color: '#ffe27a' }
                          : lbTab === 'pvp'
                          ? { text: `${row.pvpKills} Hạ gục`, color: '#ff6b8b' }
                          : lbTab === 'beasts'
                          ? { text: `${row.beastsKilled || 0} Yêu Thú`, color: '#ff9640' }
                          : lbTab === 'tower'
                          ? { text: `Tầng ${row.towerFloor || 0}`, color: '#52e8b8' }
                          : lbTab === 'wealth'
                          ? { text: `${fmtNum(row.wealth || 0)} Tài Phú`, color: '#7ee6ff' }
                          : { text: `${fmtNum(row.combatPower)} LC`, color: '#f5c451' };
                      return (
                        <div
                          key={row.id}
                          onClick={() => {
                            if (row.online && row.id !== self.id) {
                              sfx.click();
                              onInspectPlayer(row.id);
                            }
                          }}
                          title={row.online && row.id !== self.id ? 'Bấm để xem Hồ Sơ Đạo Hữu' : undefined}
                          className="px-box px-box-indigo vmt-lb-row"
                          style={{
                            padding: '8px 12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 11,
                            cursor: row.online && row.id !== self.id ? 'pointer' : 'default',
                          }}
                        >
                          <span
                            style={{
                              fontSize: 17,
                              fontWeight: 700,
                              fontFamily: 'var(--font-mono-px)',
                              color: '#9cb2de',
                              width: 34,
                              flexShrink: 0,
                            }}
                          >
                            #{idx + 1}
                          </span>

                          <div style={{ position: 'relative', flexShrink: 0 }}>
                            <img
                              src={skDef.portraitUrl}
                              alt={row.name}
                              style={{
                                width: 38,
                                height: 38,
                                border: `2px solid ${skDef.accent}`,
                                background: '#090d18',
                                objectFit: 'cover',
                                imageRendering: 'pixelated',
                                display: 'block',
                              }}
                            />
                            {row.online && (
                              <span
                                style={{
                                  position: 'absolute',
                                  right: -2,
                                  bottom: -2,
                                  width: 8,
                                  height: 8,
                                  background: '#58e396',
                                  border: '1.5px solid #090d18',
                                }}
                              />
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700, fontSize: 14.5, color: '#ffffff' }}>{row.name}</span>
                              {row.username && <span style={{ fontSize: 11.5, color: '#72ffe0' }}>@{row.username}</span>}
                              {TITLE_MAP[row.titleId]?.glitch && (
                                <GlitchTitleBadge text={TITLE_MAP[row.titleId].name} compact seedKey={row.id} variant={TITLE_MAP[row.titleId].glitchStyle} />
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                              <span className="px-tag" style={{ color: '#ffe27a', borderColor: '#f5c451', fontSize: 11, fontWeight: 600 }}>
                                Lv.{row.level || 1}
                              </span>
                              <span className="px-tag" style={{ color: rDef.badgeColor, borderColor: rDef.badgeColor, fontSize: 11, fontWeight: 600 }}>
                                {rDef.name}
                              </span>
                              <span style={{ fontSize: 12, color: '#a8b7d9' }}>
                                {row.sectName || 'Tán Tu'} · {(WEAPON_MAP[row.weaponId || 'kiem'] || WEAPONS[0]).name}
                              </span>
                            </div>
                          </div>

                          <div
                            style={{
                              textAlign: 'right',
                              flexShrink: 0,
                              background: '#0a0f1d',
                              border: `1.5px solid ${rightMetric.color}`,
                              padding: '4px 8px',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 15.5,
                                fontWeight: 700,
                                fontFamily: 'var(--font-mono-px)',
                                color: rightMetric.color,
                                letterSpacing: '0.4px',
                                lineHeight: 1.1,
                              }}
                            >
                              {rightMetric.text}
                            </div>
                            {lbTab !== 'power' && (
                              <div style={{ fontSize: 10.5, color: '#9aa8c7', marginTop: 2 }}>
                                {fmtNum(row.combatPower)} LC
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            );
          })()}

          {modal === 'admin' && self.role === 'admin' && (() => {
            const targetAcc = adminAccounts.find((a) => a.id === selectedTargetId);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="px-box" style={{ padding: 10, borderColor: '#ff5c7a', background: 'rgba(42, 10, 24, 0.72)' }}>
                  <div style={{ fontSize: 12, color: '#ffd56b', marginBottom: 8 }}>
                    <PixelIcon name="crown" size={13} /> Đặc Quyền Đạo Tổ: Bất tử, mưa quà, điều phối người chơi, ban/unban, mở sự kiện Boss & Bảo Rương.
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
                      Mưa Quà (+2000 Đá, +100 Ngọc)
                    </button>
                    <button
                      className="px-btn px-btn-gold"
                      onClick={() => {
                        sfx.pickup();
                        onSend({ type: 'admin_spawn_event', eventType: 'treasure' });
                      }}
                    >
                      Rải 3 Bảo Rương
                    </button>
                    {onOpenSs2Intro && (
                      <button
                        className="px-btn glitch-btn-shattered"
                        onClick={() => {
                          sfx.tamNguyetPhase();
                          onClose();
                          onOpenSs2Intro();
                        }}
                      >
                        Thử Nghiệm SS2: Tam Nguyệt (Admin)
                      </button>
                    )}
                    <button
                      className="px-btn"
                      style={{ borderColor: '#dfd280', color: '#f4e99e', background: '#242011' }}
                      onClick={() => {
                        sfx.backroomsNoclip('charge');
                        onSend({ type: 'admin_teleport', worldId: 'backrooms_l0' });
                        onClose();
                      }}
                    >
                      Vào The Backrooms: Level 0 (Admin)
                    </button>
                    {onPreviewPvpCutscene && (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', width: '100%' }}>
                        {(
                          [
                            ['vuonglam', 'PvP: Vương Lâm'],
                            ['huyetnhan', 'PvP: Huyết Nhãn'],
                            ['thanhhuyen', 'PvP: Thanh Huyền'],
                            ['ultraman', 'PvP: Ultraman'],
                            ['yui', 'PvP: Yui Guitar'],
                            ['mio', 'PvP: Mio Bass'],
                            ['dao', 'PvP: Đao'],
                            ['thuong', 'PvP: Thương'],
                            ['phap', 'PvP: Pháp'],
                            ['hoa', 'PvP: Họa'],
                            ['cung', 'PvP: Cung'],
                            ['quat', 'PvP: Quạt'],
                            ['xianxia', 'PvP: Vạn Kiếm'],
                          ] as [PvpSuperTheme, string][]
                        ).map(([th, lbl]) => (
                          <button
                            key={th}
                            className="px-btn px-btn-gold"
                            style={{ fontSize: 10, padding: '4px 7px' }}
                            onClick={() => {
                              sfx.click();
                              onClose();
                              onPreviewPvpCutscene(th);
                            }}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      className={`px-btn ${self.ss2GlobalUnlocked ? 'px-btn-jade' : 'px-btn-crimson'}`}
                      onClick={() => {
                        sfx.click();
                        onSend({ type: 'admin_toggle_ss2_unlock' });
                      }}
                    >
                      {self.ss2GlobalUnlocked ? 'SS2 Toàn Server: ĐANG MỞ' : 'SS2 Toàn Server: CHỈ ADMIN'}
                    </button>
                    {onTestFakeBrick && (
                      <button
                        className="px-btn px-btn-purple"
                        onClick={() => {
                          sfx.click();
                          onClose();
                          onTestFakeBrick();
                        }}
                      >
                        Xem Thử Màn Hình Giả Brick
                      </button>
                    )}
                    <button
                      className="px-btn px-btn-crimson"
                      onClick={() => {
                        sfx.skill('loiphap');
                        onSend({ type: 'admin_spawn_event', eventType: 'boss' });
                      }}
                    >
                      Triệu Hồi Yêu Vương
                    </button>
                    <button
                      className="px-btn px-btn-crimson"
                      onClick={() => {
                        if (!window.confirm('Xác nhận Nerf & Cân Bằng lại chỉ số của TOÀN BỘ người chơi thường trên server (giữ nguyên tài khoản & vật phẩm, Admin miễn nhiễm)?')) return;
                        sfx.breakthrough();
                        onSend({ type: 'admin_rebalance_all' });
                      }}
                    >
                      Nerf Toàn Server
                    </button>
                    <button
                      className="px-btn"
                      onClick={() => {
                        sfx.click();
                        onSend({ type: 'admin_get_accounts' });
                        onSend({ type: 'admin_get_anticheat' });
                      }}
                    >
                      Làm mới DS ({adminAccounts.length})
                    </button>
                  </div>
                </div>

                {/* Anti-Cheat & Suspect Anomaly Monitor */}
                <div className="px-box" style={{ padding: 10, borderColor: '#ff245b', background: 'rgba(32, 8, 22, 0.88)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#ff5278' }}>
                      <PixelIcon name="shield" size={13} /> THIÊN ĐẠO ANTI-CHEAT · GIÁM SÁT CONSOLE & NGHI VẤN ({antiCheatSuspects.length} nghi vấn · {antiCheatLogs.length} log)
                    </div>
                    <button
                      className="px-btn"
                      style={{ fontSize: 10, padding: '3px 8px', borderColor: '#ff5278' }}
                      onClick={() => {
                        sfx.click();
                        onSend({ type: 'admin_get_anticheat' });
                      }}
                    >
                      Quét Lại
                    </button>
                  </div>

                  {antiCheatSuspects.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#ffe27a' }}><PixelIcon name="warn" size={13} /> Tài khoản có chỉ số / tiến độ bất thường:</div>
                      {antiCheatSuspects.map((s) => (
                        <div
                          key={s.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 6,
                            flexWrap: 'wrap',
                            background: '#160a1c',
                            border: '1px solid #6b1d3a',
                            padding: '5px 8px',
                          }}
                        >
                          <div style={{ fontSize: 11, color: '#f1f5f9' }}>
                            <strong style={{ color: '#ff8da1' }}>{s.name}</strong> (@{s.username}) · Lv.{s.level || 1} · {REALMS[Math.min(REALMS.length - 1, s.realmId)]?.name} · LC:{' '}
                            <strong style={{ color: '#ffe27a' }}>{(s.combatPower || 0).toLocaleString('en-US')}</strong> · Quái: {s.beastsKilled}
                          </div>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              className="px-btn px-btn-gold"
                              style={{ fontSize: 10, padding: '3px 7px' }}
                              onClick={() => {
                                sfx.click();
                                onSend({ type: 'admin_nerf_player', targetAccountId: s.id, mode: 'rebalance' });
                              }}
                            >
                              Nerf
                            </button>
                            <button
                              className="px-btn"
                              style={{ fontSize: 10, padding: '3px 7px', borderColor: '#f97316', color: '#fdba74' }}
                              onClick={() => {
                                if (!window.confirm(`Reset toàn bộ cảnh giới & cấp độ của @${s.username} về Lv.1 Luyện Khí I?`)) return;
                                sfx.error();
                                onSend({ type: 'admin_nerf_player', targetAccountId: s.id, mode: 'hard_reset' });
                              }}
                            >
                              Reset Lv1
                            </button>
                            <button
                              className="px-btn px-btn-crimson"
                              style={{ fontSize: 10, padding: '3px 7px' }}
                              onClick={() => {
                                if (!window.confirm(`BAN VĨNH VIỄN + IP tài khoản @${s.username}?`)) return;
                                sfx.error();
                                onSend({ type: 'admin_ban', targetAccountId: s.id, banned: true, perma: true, reason: 'Anti-Cheat: Chỉ số gian lận bất thường' });
                              }}
                            >
                              Ban IP
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {(() => {
                    const pendingLogs = antiCheatLogs.filter((lg) => (lg.status || 'pending') === 'pending');
                    const historyLogs = antiCheatLogs.filter((lg) => lg.status && lg.status !== 'pending');
                    return (
                      <>
                        {pendingLogs.length === 0 ? (
                          <div style={{ fontSize: 11, color: '#9aa8c7' }}>
                            <PixelIcon name="check" size={13} /> Không có yêu cầu Anti-Cheat nào đang chờ duyệt. Khi phát hiện Console / Script / Hack, hệ thống sẽ gửi yêu cầu lên đây để Admin xem xét trước khi Ban (không tự ban nhầm!).
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: '#ff8da1' }}>
                              <PixelIcon name="warn" size={13} /> Yêu Cầu Chờ Admin Xem Xét ({pendingLogs.length}) — Không tự ban bừa:
                            </div>
                            {pendingLogs.map((lg) => (
                              <div
                                key={lg.id}
                                style={{
                                  fontSize: 11,
                                  background: '#170a1e',
                                  border: `1.5px solid ${lg.severity === 'high' || lg.severity === 'ban' ? '#ff245b' : lg.severity === 'medium' || lg.severity === 'kick' ? '#f59e0b' : '#38bdf8'}`,
                                  padding: '7px 9px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 5,
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                                  <span>
                                    <strong style={{ color: lg.severity === 'high' || lg.severity === 'ban' ? '#ff4d6d' : lg.severity === 'medium' || lg.severity === 'kick' ? '#fbbf24' : '#7dd3fc' }}>
                                      [{(lg.severity || 'medium').toUpperCase()}]
                                    </strong>{' '}
                                    <strong style={{ color: '#ffe27a' }}>{lg.name}</strong> (@{lg.username}) · <strong>{lg.reason}</strong>
                                    {lg.hits && lg.hits > 1 ? <span style={{ color: '#fb7185' }}> (×{lg.hits})</span> : null}
                                  </span>
                                  <span style={{ color: '#94a3b8', fontSize: 10 }}>
                                    {lg.ip ? `IP: ${lg.ip} · ` : ''}{new Date(lg.createdAt).toLocaleTimeString('vi-VN')}
                                  </span>
                                </div>
                                {lg.detail && <div style={{ fontSize: 10.5, color: '#cbd5e1' }}>Chi tiết: {lg.detail}</div>}
                                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                                  <button
                                    className="px-btn px-btn-jade"
                                    style={{ fontSize: 10, padding: '3px 8px' }}
                                    onClick={() => {
                                      sfx.click();
                                      onSend({ type: 'admin_resolve_anticheat', logId: lg.id, action: 'dismiss' });
                                    }}
                                  >
                                    [OK] Bỏ Qua (An Toàn)
                                  </button>
                                  <button
                                    className="px-btn"
                                    style={{ fontSize: 10, padding: '3px 8px' }}
                                    onClick={() => {
                                      sfx.click();
                                      onSend({ type: 'admin_resolve_anticheat', logId: lg.id, action: 'kick', reason: lg.reason });
                                    }}
                                  >
                                    Kick Cảnh Cáo
                                  </button>
                                  <button
                                    className="px-btn px-btn-gold"
                                    style={{ fontSize: 10, padding: '3px 8px' }}
                                    onClick={() => {
                                      sfx.click();
                                      onSend({ type: 'admin_resolve_anticheat', logId: lg.id, action: 'nerf' });
                                    }}
                                  >
                                    Nerf
                                  </button>
                                  <button
                                    className="px-btn px-btn-crimson"
                                    style={{ fontSize: 10, padding: '3px 8px' }}
                                    onClick={() => {
                                      sfx.click();
                                      setAcBanConfirm({ logId: lg.id, step: 1 });
                                    }}
                                  >
                                    Duyệt Ban IP (2 Bước)
                                  </button>
                                </div>
                                {acBanConfirm?.logId === lg.id && (
                                  <div
                                    style={{
                                      marginTop: 4,
                                      padding: '7px 9px',
                                      background: acBanConfirm.step === 2 ? '#2b0914' : '#1e0b1a',
                                      border: `2px solid ${acBanConfirm.step === 2 ? '#ff245b' : '#f59e0b'}`,
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      gap: 8,
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <div style={{ fontSize: 10.5, color: acBanConfirm.step === 2 ? '#ffb3c1' : '#ffe29e', flex: 1, minWidth: 200 }}>
                                      {acBanConfirm.step === 1
                                        ? `Xác nhận Bước 1/2: Bạn đã kiểm tra bằng chứng của ${lg.name} (@${lg.username} · IP: ${lg.ip || '?'}) và muốn tiến hành Ban Vĩnh Viễn?`
                                        : `Xác nhận Bước 2/2 (CUỐI CÙNG): Bấm chấp nhận để PHONG ẤN VĨNH VIỄN + KHÓA IP @${lg.username} ngay bây giờ!`}
                                    </div>
                                    <div style={{ display: 'flex', gap: 5 }}>
                                      <button
                                        className="px-btn"
                                        style={{ fontSize: 10, padding: '3px 8px' }}
                                        onClick={() => setAcBanConfirm(null)}
                                      >
                                        Hủy
                                      </button>
                                      {acBanConfirm.step === 1 ? (
                                        <button
                                          className="px-btn px-btn-gold"
                                          style={{ fontSize: 10, padding: '3px 9px' }}
                                          onClick={() => {
                                            sfx.click();
                                            setAcBanConfirm({ logId: lg.id, step: 2 });
                                          }}
                                        >
                                          Tiếp Tục Bước 1/2 →
                                        </button>
                                      ) : (
                                        <button
                                          className="px-btn px-btn-crimson"
                                          style={{ fontSize: 10, padding: '3px 9px', borderColor: '#ff245b' }}
                                          onClick={() => {
                                            sfx.error();
                                            onSend({
                                              type: 'admin_resolve_anticheat',
                                              logId: lg.id,
                                              action: 'ban',
                                              confirmStep: 2,
                                              reason: `Anti-Cheat: ${lg.reason}`,
                                            });
                                            setAcBanConfirm(null);
                                          }}
                                        >
                                          CHẤP NHẬN BAN VĨNH VIỄN (2/2)
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {historyLogs.length > 0 && (
                          <div style={{ maxHeight: 110, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 3, opacity: 0.78 }}>
                            <div style={{ fontSize: 10, color: '#94a3b8' }}>Lịch sử đã xử lý gần đây ({historyLogs.length}):</div>
                            {historyLogs.slice(0, 12).map((lg) => (
                              <div key={lg.id} style={{ fontSize: 10, background: '#0b0813', border: '1px solid #2a243d', padding: '3px 6px', display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                                <span>
                                  <strong style={{ color: lg.status === 'banned' ? '#ff4d6d' : lg.status === 'dismissed' ? '#58e396' : '#fbbf24' }}>
                                    [{(lg.status || 'done').toUpperCase()}]
                                  </strong>{' '}
                                  @{lg.username} · {lg.reason}
                                </span>
                                <span style={{ color: '#64748b' }}>{new Date(lg.createdAt).toLocaleTimeString('vi-VN')}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    );
                  })()}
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

                {/* Gift Items / Currencies / Realm / Teleport / Ban Player */}
                <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451' }}><PixelIcon name="bolt" size={13} /> Quản Lý Đạo Hữu, Tặng Quà, Dịch Chuyển & Ban</div>
                  <AdminPlayerPicker
                    accounts={activeAdminTargets}
                    selectedId={selectedTargetId}
                    onSelect={(id) => {
                      setGiftTargetId(id);
                      setPermaConfirm(null);
                    }}
                    showBannedButton={
                      <button
                        type="button"
                        className={`px-btn ${showBannedList ? 'px-btn-crimson' : ''}`}
                        style={{ fontSize: 11, padding: '5px 8px' }}
                        onClick={() => setShowBannedList((v) => !v)}
                      >
                        Đã Ban ({bannedAdminTargets.length})
                      </button>
                    }
                  />
                  {showBannedList && (
                    <div style={{ background: '#0b0e19', border: '2px solid #6b2434', padding: 8, display: 'grid', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ fontSize: 11, color: '#ff8ea3', fontWeight: 700 }}>
                          Danh Sách Đã Phong Ấn ({bannedAdminTargets.length}) — Tài khoản vẫn giữ nguyên trong DB:
                        </div>
                        {bannedAdminTargets.length > 0 && (
                          <button
                            className="px-btn px-btn-jade"
                            style={{ fontSize: 10, padding: '3px 7px' }}
                            onClick={() => {
                              if (!window.confirm('Gỡ toàn bộ tài khoản bị Anti-Cheat ban nhầm và mở toàn bộ IP liên quan?')) return;
                              sfx.pickup();
                              onSend({ type: 'admin_unban_all_ac' });
                            }}
                          >
                            Gỡ Hết Ban Anti-Cheat
                          </button>
                        )}
                      </div>
                      {bannedAdminTargets.length === 0 ? (
                        <div style={{ fontSize: 11, color: '#7f8db0' }}>Chưa có tài khoản nào bị phong ấn.</div>
                      ) : (
                        bannedAdminTargets.map((a) => (
                          <div
                            key={a.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              flexWrap: 'wrap',
                              background: '#13182a',
                              border: '1px solid #39243a',
                              padding: '5px 8px',
                            }}
                          >
                            <div style={{ fontSize: 11, color: '#d7e0f5' }}>
                              <span style={{ color: '#ffd978', fontWeight: 700 }}>{a.name}</span> (@{a.username}) ·{' '}
                              <span style={{ color: a.permaBanned ? '#ff5268' : '#ff9d52', fontWeight: 700 }}>
                                {a.permaBanned ? 'BAN VĨNH VIỄN (IP)' : 'TẠM BAN'}
                              </span>
                              {a.lastIp ? <span style={{ color: '#8da2cc' }}> · IP: {a.lastIp}</span> : null}
                              {a.banReason ? <div style={{ color: '#9ca8c9', fontSize: 10 }}>Lý do: {a.banReason}</div> : null}
                            </div>
                            <button
                              className="px-btn px-btn-jade"
                              style={{ fontSize: 11, padding: '4px 8px' }}
                              onClick={() => {
                                sfx.pickup();
                                onSend({ type: 'admin_ban', targetAccountId: a.id, banned: false });
                              }}
                            >
                              Mở Ban & Gỡ IP
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 6 }}>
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
                      <input type="number" min={0} value={giftQty} onChange={(e) => setGiftQty(Number(e.target.value))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }} />
                    </label>
                    <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                      Linh Thạch:
                      <input type="number" min={0} value={giftStones} onChange={(e) => setGiftStones(Number(e.target.value))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }} />
                    </label>
                    <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                      Tiên Ngọc:
                      <input type="number" min={0} value={giftJade} onChange={(e) => setGiftJade(Number(e.target.value))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }} />
                    </label>
                    <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                      Tu Vi:
                      <input type="number" min={0} value={giftTuVi} onChange={(e) => setGiftTuVi(Number(e.target.value))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 6px' }} />
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
                      Tặng Quà
                    </button>
                    <button
                      className="px-btn"
                      onClick={() => {
                        sfx.pickup();
                        onSend({ type: 'admin_grant_pet', targetAccountId: selectedTargetId, petId: 'crane' });
                      }}
                    >
                      +Tiên Hạc
                    </button>
                    <button
                      className="px-btn"
                      onClick={() => {
                        sfx.pickup();
                        onSend({ type: 'admin_grant_pet', targetAccountId: selectedTargetId, petId: 'fox' });
                      }}
                    >
                      +Hỏa Hồ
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
                  </div>

                  {/* Admin Custom Stats & Talents Editor */}
                  {targetAcc && (
                    <div style={{ borderTop: '1px solid #283354', paddingTop: 8, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#72ffe0' }}>
                          <PixelIcon name="codex" size={13} /> Tuỳ Chỉnh Chỉ Số &amp; Thiên Phú · {targetAcc.name}
                        </div>
                        <span style={{ fontSize: 10, color: '#9aa8c7' }}>
                          ATK {targetAcc.atk?.toLocaleString('en-US') || '?'} · HP {targetAcc.maxHp?.toLocaleString('en-US') || '?'} · Vũ khí +{targetAcc.weaponLevel || 0} · Lực chiến {targetAcc.combatPower.toLocaleString('en-US')}
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))', gap: 6 }}>
                        <label style={{ fontSize: 10, color: '#9aa8c7' }}>
                          Linh Thạch (Đặt):
                          <input type="number" min={0} value={statForm.spiritStones} onChange={(e) => setStatForm((f) => ({ ...f, spiritStones: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#9aa8c7' }}>
                          Tiên Ngọc (Đặt):
                          <input type="number" min={0} value={statForm.immortalJade} onChange={(e) => setStatForm((f) => ({ ...f, immortalJade: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#ffe27a' }}>
                          Cấp Độ Level (1-{MAX_LEVEL}):
                          <input type="number" min={1} max={MAX_LEVEL} value={statForm.level} onChange={(e) => setStatForm((f) => ({ ...f, level: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #8a6c24', color: '#ffe27a', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#52e8b8' }}>
                          Tầng Tháp Trấn Ma:
                          <input type="number" min={0} max={200} value={statForm.towerFloor} onChange={(e) => setStatForm((f) => ({ ...f, towerFloor: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #2b6e5e', color: '#52e8b8', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#9aa8c7' }}>
                          Tu Vi (tối đa {targetAcc.maxTuVi?.toLocaleString('en-US') || ''}):
                          <input type="number" min={0} value={statForm.tuVi} onChange={(e) => setStatForm((f) => ({ ...f, tuVi: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#9aa8c7' }}>
                          Cấp Vũ Khí (0-15):
                          <input type="number" min={0} max={15} value={statForm.weaponLevel} onChange={(e) => setStatForm((f) => ({ ...f, weaponLevel: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#9aa8c7' }}>
                          Số Kill PvP:
                          <input type="number" min={0} value={statForm.pvpKills} onChange={(e) => setStatForm((f) => ({ ...f, pvpKills: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#9aa8c7' }}>
                          Tầng Lôi Kiếp (HĐ):
                          <input type="number" min={0} max={99} value={statForm.chaosStacks} onChange={(e) => setStatForm((f) => ({ ...f, chaosStacks: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#ff9ec4' }}>
                          Bonus HP (+/-):
                          <input type="number" value={statForm.bonusHp} onChange={(e) => setStatForm((f) => ({ ...f, bonusHp: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#8ce2ff' }}>
                          Bonus MP (+/-):
                          <input type="number" value={statForm.bonusMp} onChange={(e) => setStatForm((f) => ({ ...f, bonusMp: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#ffbe55' }}>
                          Bonus Công (+/-):
                          <input type="number" value={statForm.bonusAtk} onChange={(e) => setStatForm((f) => ({ ...f, bonusAtk: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#f5c451' }}>
                          Bonus Crit % (+/-):
                          <input type="number" value={statForm.bonusCritPct} onChange={(e) => setStatForm((f) => ({ ...f, bonusCritPct: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                        <label style={{ fontSize: 10, color: '#58e396' }}>
                          Bonus Tụ Khí % (+/-):
                          <input type="number" value={statForm.bonusQiPct} onChange={(e) => setStatForm((f) => ({ ...f, bonusQiPct: Number(e.target.value) }))} style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px' }} />
                        </label>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 6 }}>
                        {[0, 1, 2].map((slotIdx) => (
                          <label key={slotIdx} style={{ fontSize: 10, color: '#c48bff' }}>
                            Ô Thiên Phú {slotIdx + 1}:
                            <select
                              value={statForm.talents[slotIdx] || 'tam_linh_can'}
                              onChange={(e) => {
                                const val = e.target.value as TalentId;
                                setStatForm((f) => {
                                  const next = [...f.talents];
                                  next[slotIdx] = val;
                                  return { ...f, talents: next };
                                });
                              }}
                              style={{ width: '100%', marginTop: 2, background: '#090d18', border: '1px solid #59398a', color: '#fff', padding: '4px 6px', fontSize: 11 }}
                            >
                              {TALENTS.map((tl) => (
                                <option key={tl.id} value={tl.id}>
                                  [{TALENT_RARITIES[tl.rarity].label}] {tl.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="px-btn px-btn-jade"
                          style={{ fontSize: 11, padding: '5px 10px' }}
                          onClick={() => {
                            sfx.breakthrough();
                            onSend({
                              type: 'admin_set_player_stats',
                              targetAccountId: targetAcc.id,
                              spiritStones: statForm.spiritStones,
                              immortalJade: statForm.immortalJade,
                              tuVi: statForm.tuVi,
                              level: statForm.level,
                              towerFloor: statForm.towerFloor,
                              weaponLevel: statForm.weaponLevel,
                              pvpKills: statForm.pvpKills,
                              chaosStacks: statForm.chaosStacks,
                              adminBonus: {
                                hp: statForm.bonusHp,
                                mp: statForm.bonusMp,
                                atk: statForm.bonusAtk,
                                critPct: statForm.bonusCritPct,
                                qiPct: statForm.bonusQiPct,
                              },
                              talents: statForm.talents,
                              healFull: true,
                            });
                          }}
                        >
                          Lưu &amp; Áp Dụng Chỉ Số
                        </button>
                        {targetAcc.role !== 'admin' && (
                          <>
                            <button
                              className="px-btn px-btn-gold"
                              style={{ fontSize: 11, padding: '5px 9px' }}
                              onClick={() => {
                                sfx.click();
                                onSend({ type: 'admin_nerf_player', targetAccountId: targetAcc.id, mode: 'rebalance' });
                              }}
                            >
                              Nerf Chuẩn Hóa
                            </button>
                            <button
                              className="px-btn px-btn-crimson"
                              style={{ fontSize: 11, padding: '5px 9px' }}
                              onClick={() => {
                                if (!window.confirm(`Reset toàn bộ cảnh giới & cấp độ của ${targetAcc.name} (@${targetAcc.username}) về Lv.1 Luyện Khí I?`)) return;
                                sfx.error();
                                onSend({ type: 'admin_nerf_player', targetAccountId: targetAcc.id, mode: 'hard_reset' });
                              }}
                            >
                              Hard Reset Lv.1
                            </button>
                          </>
                        )}
                        <button
                          className="px-btn"
                          style={{ fontSize: 11, padding: '5px 10px' }}
                          onClick={() => {
                            sfx.click();
                            setStatForm((f) => ({ ...f, bonusHp: 0, bonusMp: 0, bonusAtk: 0, bonusCritPct: 0, bonusQiPct: 0, chaosStacks: 0 }));
                            onSend({
                              type: 'admin_set_player_stats',
                              targetAccountId: targetAcc.id,
                              chaosStacks: 0,
                              adminBonus: { hp: 0, mp: 0, atk: 0, critPct: 0, qiPct: 0 },
                              healFull: true,
                            });
                          }}
                        >
                          ↺ Reset Bonus = 0
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Admin Special Skin Grant / Revoke Controls */}
                  {targetAcc && (
                    <div style={{ borderTop: '1px solid #283354', paddingTop: 8, marginTop: 4 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#ff9ec4', marginBottom: 6 }}>
                        <PixelIcon name="star" size={13} /> Ban / Thu Hồi Skin Đặc Biệt cho {targetAcc.name}:
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {SKINS.filter((s) => s.adminOnly).map((sk) => {
                          const hasSkin = targetAcc.role === 'admin' || (targetAcc.unlockedSkins || []).includes(sk.id);
                          return (
                            <button
                              key={sk.id}
                              className={`px-btn ${hasSkin ? 'px-btn-crimson' : 'px-btn-jade'}`}
                              style={{ fontSize: 11, padding: '4px 8px', borderColor: sk.accent }}
                              onClick={() => {
                                sfx.pickup();
                                onSend({
                                  type: 'admin_grant_skin',
                                  targetAccountId: targetAcc.id,
                                  skinId: sk.id,
                                  grant: !hasSkin,
                                  equipNow: true,
                                });
                              }}
                            >
                              {hasSkin
                                ? `X Thu Hồi ${sk.label}`
                                : `Ban ${sk.label}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Teleport & Moderation Controls */}
                  {targetAcc && (
                    <div style={{ borderTop: '1px solid #283354', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {targetAcc.online && targetAcc.id !== self.id && (
                          <>
                            <button
                              className="px-btn"
                              onClick={() => {
                                sfx.ngukiem();
                                onSend({ type: 'admin_teleport', targetPlayerId: targetAcc.id });
                                onClose();
                              }}
                            >
                              Bay Tới Người Này
                            </button>
                            <button
                              className="px-btn px-btn-jade"
                              onClick={() => {
                                sfx.ngukiem();
                                onSend({ type: 'admin_teleport_player', targetAccountId: targetAcc.id, toSelf: true });
                              }}
                            >
                              Triệu Hồi Về Đây
                            </button>
                            <button
                              className="px-btn px-btn-crimson"
                              onClick={() => {
                                sfx.ngukiem();
                                onSend({ type: 'admin_teleport_player', targetAccountId: targetAcc.id, worldId: 'pvp', x: PVP_SPAWN.x, y: PVP_SPAWN.y });
                              }}
                            >
                              Đưa Vào PvP
                            </button>
                            <button
                              className="px-btn"
                              onClick={() => {
                                sfx.ngukiem();
                                onSend({ type: 'admin_teleport_player', targetAccountId: targetAcc.id, worldId: 'sect', x: SECT_RETURN_SPAWN.x, y: SECT_RETURN_SPAWN.y });
                              }}
                            >
                              Đưa Về Sơn Môn
                            </button>
                          </>
                        )}
                      </div>

                      {targetAcc.id !== self.id && (
                        <div style={{ display: 'grid', gap: 6 }}>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                            <input
                              type="text"
                              value={banReason}
                              onChange={(e) => setBanReason(e.target.value)}
                              placeholder="Lý do Kick / Ban..."
                              style={{ flex: 1, minWidth: 150, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '4px 8px', fontSize: 12 }}
                            />
                            <button
                              className={`px-btn ${targetAcc.muted ? 'px-btn-jade' : ''}`}
                              onClick={() => onSend({ type: 'admin_mute', targetAccountId: targetAcc.id, muted: !targetAcc.muted })}
                            >
                              {targetAcc.muted ? 'Mở Chat' : 'Cấm Chat'}
                            </button>
                            {targetAcc.online && (
                              <button
                                className="px-btn"
                                onClick={() => onSend({ type: 'admin_kick', targetAccountId: targetAcc.id, reason: banReason })}
                              >
                                Kick
                              </button>
                            )}
                            <button
                              className={`px-btn ${targetAcc.banned ? 'px-btn-jade' : 'px-btn-crimson'}`}
                              onClick={() => {
                                onSend({ type: 'admin_ban', targetAccountId: targetAcc.id, banned: !targetAcc.banned, reason: banReason });
                                setPermaConfirm(null);
                                if (!targetAcc.banned) setGiftTargetId('');
                              }}
                            >
                              {targetAcc.banned ? 'Giải Phong Ấn (Unban)' : 'Ban Tài Khoản'}
                            </button>
                            {targetAcc.role !== 'admin' && !targetAcc.banned && (
                              <button
                                className="px-btn px-btn-crimson"
                                style={{ borderColor: '#ff2f55', background: '#4a0d1c', color: '#ffd4dc' }}
                                onClick={() => setPermaConfirm({ id: targetAcc.id, step: 1 })}
                              >
                                Ban Vĩnh Viễn (IP)
                              </button>
                            )}
                          </div>
                          {permaConfirm?.id === targetAcc.id && (
                            <div
                              style={{
                                background: permaConfirm.step === 2 ? '#2b0914' : '#1f0c18',
                                border: `2px solid ${permaConfirm.step === 2 ? '#ff2f55' : '#d96b38'}`,
                                padding: '8px 10px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8,
                                flexWrap: 'wrap',
                              }}
                            >
                              <div style={{ fontSize: 11, color: permaConfirm.step === 2 ? '#ffb3c1' : '#ffd59e', flex: 1, minWidth: 220 }}>
                                {permaConfirm.step === 1
                                  ? `Xác nhận lần 1/2: Bạn muốn Ban VĨNH VIỄN ${targetAcc.name} (@${targetAcc.username}) & khóa IP (${targetAcc.lastIp || 'sẽ khóa IP gần nhất'}) — chặn tạo acc mới?`
                                  : `Xác nhận lần 2/2 (CUỐI CÙNG): Phong ấn vĩnh viễn tài khoản & IP này ngay bây giờ? Tài khoản không bị xóa khỏi DB và sẽ chuyển sang mục "Đã Ban".`}
                              </div>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  className="px-btn"
                                  style={{ fontSize: 11, padding: '4px 8px' }}
                                  onClick={() => setPermaConfirm(null)}
                                >
                                  Hủy
                                </button>
                                {permaConfirm.step === 1 ? (
                                  <button
                                    className="px-btn px-btn-gold"
                                    style={{ fontSize: 11, padding: '4px 10px' }}
                                    onClick={() => setPermaConfirm({ id: targetAcc.id, step: 2 })}
                                  >
                                    Tiếp tục (1/2) →
                                  </button>
                                ) : (
                                  <button
                                    className="px-btn px-btn-crimson"
                                    style={{ fontSize: 11, padding: '4px 10px', borderColor: '#ff2f55' }}
                                    onClick={() => {
                                      onSend({
                                        type: 'admin_ban',
                                        targetAccountId: targetAcc.id,
                                        banned: true,
                                        perma: true,
                                        reason: banReason,
                                      });
                                      setPermaConfirm(null);
                                      setGiftTargetId('');
                                    }}
                                  >
                                    XÁC NHẬN BAN VĨNH VIỄN (2/2)
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Live Admin Guide Injection into Target Player's UI */}
                      <div
                        style={{
                          marginTop: 8,
                          padding: 10,
                          background: 'rgba(14, 28, 44, 0.85)',
                          border: '2px solid #52e8b8',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#72ffe0' }}>
                            <PixelIcon name="codex" size={13} /> Chèn Hướng Dẫn Trực Tiếp Vào UI Của {targetAcc.name}
                          </div>
                          <span style={{ fontSize: 10, color: targetAcc.online ? '#58e396' : '#ff8c9e' }}>
                            {targetAcc.online ? '● Đang Online (nhận ngay)' : '○ Đang Offline'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          <button
                            className="px-btn px-btn-jade"
                            style={{ fontSize: 11, padding: '4px 8px' }}
                            disabled={!targetAcc.online}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: targetAcc.id, mode: 'full' });
                            }}
                          >
                            Bật Full HD Tân Thủ (5 bước)
                          </button>
                          <button
                            className="px-btn"
                            style={{ fontSize: 11, padding: '4px 8px' }}
                            disabled={!targetAcc.online}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: targetAcc.id, mode: 'step', stepIndex: 1 });
                            }}
                          >
                            B2: Tu Luyện
                          </button>
                          <button
                            className="px-btn"
                            style={{ fontSize: 11, padding: '4px 8px' }}
                            disabled={!targetAcc.online}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: targetAcc.id, mode: 'step', stepIndex: 2 });
                            }}
                          >
                            B3: Chiến Đấu & Né Đòn
                          </button>
                          <button
                            className="px-btn"
                            style={{ fontSize: 11, padding: '4px 8px' }}
                            disabled={!targetAcc.online}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: targetAcc.id, mode: 'step', stepIndex: 3 });
                            }}
                          >
                            B4: Đột Phá Boss
                          </button>
                          <button
                            className="px-btn"
                            style={{ fontSize: 11, padding: '4px 8px' }}
                            disabled={!targetAcc.online}
                            onClick={() => {
                              sfx.pickup();
                              onSend({ type: 'admin_send_guide', targetAccountId: targetAcc.id, mode: 'step', stepIndex: 4 });
                            }}
                          >
                            * B5: Thiên Phú
                          </button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 6 }}>
                          <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                            Tiêu đề bảng hướng dẫn tùy chỉnh:
                            <input
                              type="text"
                              maxLength={72}
                              value={guideTitle}
                              onChange={(e) => setGuideTitle(e.target.value)}
                              style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#ffe28a', padding: '5px 8px', fontSize: 11 }}
                            />
                          </label>
                          <label style={{ fontSize: 11, color: '#9aa8c7' }}>
                            Kèm nút mở nhanh tính năng (tuỳ chọn):
                            <select
                              value={guideActionModal}
                              onChange={(e) => setGuideActionModal(e.target.value as GuideActionModal | '')}
                              style={{ width: '100%', marginTop: 2, background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '5px 8px', fontSize: 11 }}
                            >
                              <option value="">Không kèm nút tắt</option>
                              <option value="tuluyen">Mở Tu Luyện & Vũ Khí</option>
                              <option value="congphap">Mở Công Pháp</option>
                              <option value="luyendan">Mở Luyện Đan</option>
                              <option value="linhthu">Mở Linh Thú</option>
                              <option value="breakthrough">Mở Đột Phá Boss</option>
                              <option value="profile">* Mở Hồ Sơ & Thiên Phú</option>
                              <option value="map">Mở Bản Đồ</option>
                              <option value="nhiemvu">Mở Nhiệm Vụ</option>
                              <option value="daily">Mở Điểm Danh Phúc Lợi</option>
                              <option value="hanhtrang">Mở Hành Trang</option>
                              <option value="tongmon">Mở Tông Môn</option>
                            </select>
                          </label>
                        </div>

                        <textarea
                          rows={2}
                          maxLength={500}
                          placeholder="Nhập hướng dẫn chi tiết cho đạo hữu này (sẽ hiện ngay thành bảng nổi đẹp mắt trên màn hình của họ)..."
                          value={guideMessage}
                          onChange={(e) => setGuideMessage(e.target.value)}
                          style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#eef3ff', padding: '6px 8px', fontSize: 12, fontFamily: 'inherit', resize: 'vertical' }}
                        />

                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            className="px-btn px-btn-gold"
                            style={{ fontSize: 11, padding: '5px 12px' }}
                            disabled={!targetAcc.online || !guideMessage.trim()}
                            onClick={() => {
                              const labelMap: Record<string, string> = {
                                tuluyen: 'Mở Tu Luyện & Vũ Khí',
                                congphap: 'Mở Công Pháp',
                                luyendan: 'Mở Luyện Đan',
                                linhthu: 'Mở Linh Thú',
                                breakthrough: 'Mở Đột Phá Boss',
                                profile: 'Mở Hồ Sơ & Thiên Phú',
                                map: 'Mở Bản Đồ',
                                nhiemvu: 'Mở Nhiệm Vụ',
                                daily: 'Mở Phúc Lợi Điểm Danh',
                                hanhtrang: 'Mở Hành Trang',
                                tongmon: 'Mở Tông Môn',
                              };
                              sfx.pickup();
                              onSend({
                                type: 'admin_send_guide',
                                targetAccountId: targetAcc.id,
                                mode: 'custom',
                                title: guideTitle.trim() || `Hướng Dẫn Từ Admin ${self.name}`,
                                message: guideMessage.trim(),
                                actionModal: guideActionModal || undefined,
                                actionLabel: guideActionModal ? labelMap[guideActionModal] : undefined,
                              });
                              setGuideMessage('');
                            }}
                          >
                            Chèn Hướng Dẫn Tùy Chỉnh Vào UI {targetAcc.name}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Forgot Password / Username Requests from Players */}
                <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#72ffe0' }}>
                    <PixelIcon name="key" size={13} /> Yêu Cầu Quên Tài Khoản / Mật Khẩu ({recoveryRequests.filter((r) => r.status === 'pending').length} chờ duyệt)
                  </div>
                  {recoveryRequests.length === 0 ? (
                    <div style={{ fontSize: 11, color: '#7f8db0' }}>Chưa có yêu cầu khôi phục nào.</div>
                  ) : (
                    <div style={{ display: 'grid', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                      {recoveryRequests.map((req) => {
                        const matchedDefault =
                          adminAccounts.find((a) => a.username === req.matchedUsername)?.id ||
                          adminAccounts.find((a) => a.id !== self.id)?.id ||
                          '';
                        const chosenAccId = recAccountMap[req.id] ?? matchedDefault;
                        const passInput = recPassMap[req.id] ?? '';
                        return (
                          <div
                            key={req.id}
                            style={{
                              background: req.status === 'pending' ? '#131b30' : '#0c101d',
                              border: `1px solid ${req.status === 'pending' ? '#3a6ea5' : '#26304c'}`,
                              padding: 8,
                              display: 'grid',
                              gap: 6,
                              fontSize: 11,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                              <div>
                                Gợi ý: <strong style={{ color: '#ffe27a' }}>{req.hintName}</strong>
                                {req.clientIp ? <span style={{ color: '#8da2cc' }}> · IP: {req.clientIp}</span> : null}
                                {req.matchedUsername ? (
                                  <span style={{ color: '#58e396' }}> · Khớp: {req.matchedName} (@{req.matchedUsername})</span>
                                ) : null}
                              </div>
                              <span
                                style={{
                                  fontWeight: 700,
                                  color: req.status === 'approved' ? '#58e396' : req.status === 'rejected' ? '#ff6b8b' : '#f5c451',
                                }}
                              >
                                {req.status === 'approved'
                                  ? `Đã cấp @${req.resolvedUsername} / MK: ${req.tempPassword}`
                                  : req.status === 'rejected'
                                  ? 'X Từ chối'
                                  : 'Chờ Admin duyệt'}
                              </span>
                            </div>
                            {req.note && <div style={{ color: '#c0cdeb' }}>Lời nhắn: {req.note}</div>}
                            {req.status === 'pending' && (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                <select
                                  value={chosenAccId}
                                  onChange={(e) => setRecAccountMap((m) => ({ ...m, [req.id]: e.target.value }))}
                                  style={{ flex: 1, minWidth: 160, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px', fontSize: 11 }}
                                >
                                  {adminAccounts.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.name} (@{a.username}) · IP: {a.lastIp || '?'}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={passInput}
                                  onChange={(e) => setRecPassMap((m) => ({ ...m, [req.id]: e.target.value }))}
                                  placeholder="MK mới (trống = ngẫu nhiên)"
                                  style={{ width: 170, background: '#090d18', border: '1px solid #354166', color: '#fff', padding: '4px 6px', fontSize: 11 }}
                                />
                                <button
                                  className="px-btn px-btn-jade"
                                  style={{ fontSize: 11, padding: '4px 8px' }}
                                  onClick={() =>
                                    onSend({
                                      type: 'admin_resolve_recovery',
                                      requestId: req.id,
                                      action: 'approve',
                                      targetAccountId: chosenAccId,
                                      newPassword: passInput || undefined,
                                    })
                                  }
                                >
                                  [OK] Cấp Lại
                                </button>
                                <button
                                  className="px-btn px-btn-crimson"
                                  style={{ fontSize: 11, padding: '4px 8px' }}
                                  onClick={() =>
                                    onSend({
                                      type: 'admin_resolve_recovery',
                                      requestId: req.id,
                                      action: 'reject',
                                    })
                                  }
                                >
                                  [X] Từ Chối
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {modal === 'sea' && (
            <SeaWorldPanel self={self} players={players} onSend={onSend} onClose={onClose} />
          )}

          {modal === 'map' && (
            <div>
              {isSeaWorld(self.worldId) ? (
                <SeaWorldPanel self={self} players={players} onSend={onSend} onClose={onClose} />
              ) : (
              <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: 12, color: '#9aa8c7' }}>
                  {self.worldId === 'pvp'
                    ? 'Đang ở Đấu Trường PvP! Đi xuống cầu thang nam hoặc bấm nút bên cạnh để về Sơn Môn.'
                    : 'Bấm vào đảo để Ngự Kiếm bay tới, hoặc bấm Hải Đồ 13 Linh Vực để ra Thiên Quyết Đại Lục!'}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="px-btn px-btn-gold"
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={() => {
                      sfx.click();
                      onSend({ type: 'teleport_world', target: 'sea_thai_duong' });
                      onClose();
                    }}
                    title="Truyền tống nhanh tới Thái Dương Tiên Đô hoặc mở Hải Đồ trên thanh công cụ"
                  >
                    Tới Thái Dương Đô
                  </button>
                  <button
                    className={`px-btn ${self.worldId === 'pvp' ? 'px-btn-jade' : 'px-btn-crimson'}`}
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={() => {
                      sfx.ngukiem();
                      onSend({ type: 'teleport_world', target: self.worldId === 'pvp' ? 'sect' : 'pvp' });
                      onClose();
                    }}
                  >
                    {self.worldId === 'pvp' ? 'Về Cổng Sơn Môn' : 'Tới Đấu Trường PvP'}
                  </button>
                </div>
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
                {(self.worldId === 'pvp' ? PVP_ZONES : ZONES.filter((zz) => !zz.hidden)).map((z) => {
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
              </>
              )}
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

              {onToggleCutIns && (
                <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>Cut-In Chân Dung Tuyệt Kỹ</div>
                    <div style={{ fontSize: 12, color: '#9aa8c7' }}>Hiện dải ảnh chân dung & tên chiêu khi tung Ultimate</div>
                  </div>
                  <button className={`px-btn ${showCutIns ? 'px-btn-jade' : ''}`} onClick={onToggleCutIns}>
                    {showCutIns ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                  </button>
                </div>
              )}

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
