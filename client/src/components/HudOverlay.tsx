import React, { useEffect, useRef, useState } from 'react';
import { BACKROOMS_ZONES, GLITCH_ZONES, MARKET_POTION_IDS, PVP_ZONES, QUESTS, QUICK_EMOTES, REALMS, SKINS, SS2_ZONES, TRIAL_ZONES, WEAPON_MAP, WORLD_HEIGHT, WORLD_WIDTH, ZONES, type SkillSlotId, getZoneAtPoint } from '../../../shared/gameData';
import { BR_CHUNK_PX } from '../../../shared/backroomsGen';
import { getSeaMapDef, isSeaWorld } from '../../../shared/seaMaps';
import { zalgoify } from '../../../shared/unknownEngine';
import type { ChatChannel, ChatMessage, PlayerPrivateState, PlayerPublicState, WorldEntityState } from '../../../shared/protocol';
import { PixelIcon } from './PixelIcons';
import { VirtualJoystick } from './VirtualJoystick';
import { useSs2UiErasure } from './TamNguyetOverlays';
import { isChromeIos, isFullscreenActive, isIosNeedsPwaHint, toggleAppFullscreen } from '../utils/fullscreen';
import { sfx } from '../utils/sfx';

export type ModalId =
  | 'profile'
  | 'inspect'
  | 'daily'
  | 'breakthrough'
  | 'tuluyen'
  | 'congphap'
  | 'luyendan'
  | 'linhthu'
  | 'tongmon'
  | 'nhiemvu'
  | 'hanhtrang'
  | 'leaderboard'
  | 'admin'
  | 'map'
  | 'sea'
  | 'minigames'
  | 'settings'
  | null;

interface Props {
  self: PlayerPrivateState;
  players: PlayerPublicState[];
  entities?: WorldEntityState[];
  chats: ChatMessage[];
  activeModal: ModalId;
  showJoystick: boolean;
  sfxEnabled: boolean;
  lowMpWarnSlot?: SkillSlotId | null;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  brushDrawActive: boolean;
  inkColor: string;
  onToggleBrushDraw: () => void;
  onChangeInkColor: (color: string) => void;
  onToggleSfxQuick: () => void;
  onJoystickMove: (dx: number, dy: number) => void;
  onOpenModal: (m: ModalId) => void;
  onBasicAttack: () => void;
  onCastSkill: (skillId: SkillSlotId) => void;
  onToggleFly: () => void;
  onToggleAuto: () => void;
  onToggleMeditate: () => void;
  onBreakthrough: () => void;
  onActivateTuLinh: () => void;
  onSendChat: (channel: ChatChannel, text: string) => void;
  onNavigateToZone: (zoneId: string) => void;
  onUseQuickPill: () => void;
  onAdminQuickToggleGod?: () => void;
  onAdminQuickHealAll?: () => void;
  trialBoss?: WorldEntityState | null;
  onLeaveTrial?: () => void;
  unknownBoss?: WorldEntityState | null;
  onLeaveGlitch?: () => void;
  onQuickHeal?: () => void;
  onDash?: () => void;
  onActivateOverdrive?: () => void;
  onOpenGuide?: () => void;
  nearbyNpc?: WorldEntityState | null;
  onInteractNpc?: (ent: WorldEntityState) => void;
  backroomsNearby?: { kind: 'almond' | 'exit' | 'hollow_npc'; id: string; label: string } | null;
  onBackroomsAction?: () => void;
  onAdminLeaveBackrooms?: () => void;
  ss2BossPhase?: number;
  onKernelEraseLog?: (cmd: string, lines: string[]) => void;
}

export const HudOverlay: React.FC<Props> = ({
  self,
  players,
  entities = [],
  chats,
  activeModal,
  showJoystick,
  sfxEnabled,
  lowMpWarnSlot = null,
  focusMode = false,
  onToggleFocusMode,
  brushDrawActive,
  inkColor,
  onToggleBrushDraw,
  onChangeInkColor,
  onToggleSfxQuick,
  onJoystickMove,
  onOpenModal,
  onBasicAttack,
  onCastSkill,
  onToggleFly,
  onToggleAuto,
  onToggleMeditate,
  onBreakthrough,
  onActivateTuLinh,
  onSendChat,
  onNavigateToZone,
  onUseQuickPill,
  onAdminQuickToggleGod,
  onAdminQuickHealAll,
  trialBoss,
  onLeaveTrial,
  unknownBoss,
  onLeaveGlitch,
  onQuickHeal,
  onDash,
  onActivateOverdrive,
  onOpenGuide,
  nearbyNpc,
  onInteractNpc,
  backroomsNearby,
  onBackroomsAction,
  onAdminLeaveBackrooms,
  ss2BossPhase = 0,
  onKernelEraseLog,
}) => {
  const [chatExpanded, setChatExpanded] = useState(false);
  const [chatTab, setChatTab] = useState<ChatChannel>('world');
  const [chatInput, setChatInput] = useState('');
  const [unread, setUnread] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMode, setProfileMode] = useState<'full' | 'compact' | 'hidden'>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('vmt_profile_mode') : null;
      return saved === 'hidden' || saved === 'compact' || saved === 'full' ? saved : 'full';
    } catch {
      return 'full';
    }
  });
  const [iosHintOpen, setIosHintOpen] = useState(false);
  const [iosCopied, setIosCopied] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [isFs, setIsFs] = useState(isFullscreenActive);
  const [profilePullY, setProfilePullY] = useState(0);
  const [pillPullY, setPillPullY] = useState(0);

  const setAndSaveProfileMode = (next: 'full' | 'compact' | 'hidden') => {
    setProfileMode(next);
    try {
      window.localStorage.setItem('vmt_profile_mode', next);
    } catch {
      // ignore
    }
  };
  const [vp, setVp] = useState({
    w: typeof window !== 'undefined' ? Math.round(window.visualViewport?.width || window.innerWidth) : 1280,
    h: typeof window !== 'undefined' ? Math.round(window.visualViewport?.height || window.innerHeight) : 800,
  });

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const prevChatLen = useRef(chats.length);
  const holdAttackRef = useRef<number | null>(null);
  const suppressProfileClickUntilRef = useRef(0);
  const profileDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startAt: number;
    didDrag: boolean;
  }>({ active: false, pointerId: -1, startX: 0, startY: 0, startAt: 0, didDrag: false });
  const pillDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    didDrag: boolean;
  }>({ active: false, pointerId: -1, startY: 0, didDrag: false });

  const hideHudFromProfile = () => {
    sfx.click();
    if (onToggleFocusMode) {
      if (!focusMode) onToggleFocusMode();
    } else {
      setAndSaveProfileMode('hidden');
    }
  };

  const restoreHudFromPill = () => {
    sfx.click();
    if (focusMode && onToggleFocusMode) {
      onToggleFocusMode();
    }
    setAndSaveProfileMode('full');
  };

  const handleProfilePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement | null)?.closest('button')) return;
    profileDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startAt: performance.now(),
      didDrag: false,
    };
  };

  const handleProfilePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = profileDragRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY; // negative = pulling upward
    if (!st.didDrag) {
      // Non-oversensitive deadzone (16px) & clear upward angle before engaging pull-up
      if (-dy < 16 || -dy <= Math.abs(dx) * 1.4) return;
      st.didDrag = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic capture error
      }
    }
    const damped = Math.max(-44, Math.min(0, (dy + 16) * 0.68));
    setProfilePullY(damped);
  };

  const handleProfilePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = profileDragRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    st.active = false;
    setProfilePullY(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const elapsed = performance.now() - st.startAt;
    if (st.didDrag) {
      suppressProfileClickUntilRef.current = performance.now() + 280;
      // Deliberate gentle pull upward (~50px+, not accidental tap/flick) -> hide HUD UI!
      if (dy <= -50 && elapsed >= 60 && -dy > Math.abs(dx) * 1.3) {
        hideHudFromProfile();
      }
    }
  };

  useEffect(() => {
    const onResize = () =>
      setVp({
        w: Math.round(window.visualViewport?.width || window.innerWidth),
        h: Math.round(window.visualViewport?.height || window.innerHeight),
      });
    const onFs = () => setIsFs(isFullscreenActive());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    window.addEventListener('vmt-fullscreen-change', onFs);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      window.removeEventListener('vmt-fullscreen-change', onFs);
      if (holdAttackRef.current) window.clearInterval(holdAttackRef.current);
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 80);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (chats.length > prevChatLen.current && !chatExpanded) {
      setUnread((u) => Math.min(99, u + (chats.length - prevChatLen.current)));
    }
    prevChatLen.current = chats.length;
    if (chatExpanded && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chats, chatExpanded]);

  const isMobile = vp.w <= 860 || vp.h <= 500;
  const isCompactPortrait = vp.w <= 640;
  const isShortLandscape = vp.h <= 500 && vp.w > 540;

  const realm = REALMS[Math.min(REALMS.length - 1, self.realmId)];
  const weaponDef = WEAPON_MAP[self.weaponId || 'kiem'] || WEAPON_MAP.kiem;
  const currentZone = getZoneAtPoint(self.x, self.y, self.worldId);
  const currentSeaMap = getSeaMapDef(self.worldId);
  const minimapZones =
    currentSeaMap
      ? [currentZone]
      : self.worldId === 'backrooms_l0'
        ? BACKROOMS_ZONES
        : self.worldId === 'pvp'
          ? PVP_ZONES
          : self.worldId === 'trial'
            ? TRIAL_ZONES
            : self.worldId === 'glitch'
              ? GLITCH_ZONES
              : self.worldId === 'ss2'
                ? SS2_ZONES
                : ZONES.filter((z) => !z.hidden);
  const totalHealPotions = MARKET_POTION_IDS.reduce((sum, id) => sum + (self.inventory[id] || 0), 0);
  const healCdLeftMs = Math.max(0, (self.cooldowns?.['quick_heal'] || 0) - nowTick);
  const healLockedLeftMs = Math.max(0, (self.healLockedUntil || 0) - nowTick);
  const dashCdLeftMs = Math.max(0, (self.cooldowns?.['dash'] || 0) - nowTick);
  const activeQuest = QUESTS.find((q) => q.id === self.activeQuestId) || QUESTS[0];
  const questDone = self.questProgress >= activeQuest.targetCount;

  const tuViPct = Math.min(100, Math.round((self.tuVi / Math.max(1, self.maxTuVi)) * 100));
  const hpPct = Math.min(100, Math.round((self.hp / Math.max(1, self.maxHp)) * 100));
  const mpPct = Math.min(100, Math.round((self.mp / Math.max(1, self.maxMp)) * 100));

  const formatPower = (n: number) =>
    n >= 1_000_000_000
      ? `${(n / 1_000_000_000).toFixed(2)}B`
      : n >= 1_000_000
      ? `${(n / 1_000_000).toFixed(2)}M`
      : n >= 1000
      ? `${(n / 1000).toFixed(1)}K`
      : String(n);
  const formatCompact = (n: number) => {
    const abs = Math.abs(n);
    if (abs >= 1e21) return `${(n / 1e21).toFixed(1)}Sx`;
    if (abs >= 1e18) return `${(n / 1e18).toFixed(1)}Qi`;
    if (abs >= 1e15) return `${(n / 1e15).toFixed(1)}Qa`;
    if (abs >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
    if (abs >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
    if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (abs >= 10_000) return `${(n / 1e3).toFixed(1)}K`;
    return n.toLocaleString('en-US');
  };
  const visibleChats = self.worldId === 'glitch' ? chats : chats.filter((c) => c.realmTag !== 'GLITCH');
  const latestWorldChat = visibleChats[visibleChats.length - 1];
  const filteredChats = visibleChats.filter((c) => (chatTab === 'world' ? c.channel === 'world' || c.channel === 'system' : c.channel === chatTab));

  const skinDef = SKINS.find((s) => s.id === self.skinId) || SKINS[0];
  const skinRow = Math.max(0, SKINS.findIndex((s) => s.id === self.skinId));
  const doublePillLeft = Math.max(0, Math.ceil((self.doublePillUntil - nowTick) / 1000));
  const tuLinhLeft = Math.max(0, Math.ceil((self.tuLinhBuffUntil - nowTick) / 1000));
  const devLeft = Math.max(0, Math.ceil(((self.deviationUntil || 0) - nowTick) / 1000));

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sfx.click();
    onSendChat(chatTab, chatInput.trim());
    setChatInput('');
  };

  const leftMenus: { id: ModalId; label: string; icon: string }[] = [
    { id: 'tuluyen', label: 'Tu Luyện', icon: 'tuluyen' },
    { id: 'congphap', label: 'Công Pháp', icon: 'congphap' },
    { id: 'luyendan', label: 'Luyện Đan', icon: 'luyendan' },
    { id: 'linhthu', label: 'Linh Thú', icon: 'linhthu' },
  ];

  const rightMenus: { id: ModalId; label: string; icon: string }[] = [
    { id: 'tongmon', label: 'Tông Môn', icon: 'tongmon' },
    { id: 'nhiemvu', label: 'Nhiệm Vụ', icon: 'nhiemvu' },
    { id: 'hanhtrang', label: 'Hành Trang', icon: 'hanhtrang' },
    { id: 'minigames', label: 'Du Hí', icon: 'minigame' },
  ];

  const overdriveCharge = Math.min(100, Math.max(0, Math.round(self.overdriveCharge || 0)));
  const overdriveLeft = Math.max(0, Math.ceil(((self.overdriveUntil || 0) - nowTick) / 1000));
  const comboCount = self.comboCount || 0;
  const activeWorldEvent = self.worldEvent && self.worldEvent.endsAt > nowTick ? self.worldEvent : null;
  const worldEventLeft = activeWorldEvent ? Math.max(0, Math.ceil((activeWorldEvent.endsAt - nowTick) / 1000)) : 0;

  const isInGlitch = self.worldId === 'glitch' || self.worldId === 'ss2';
  const { getEraseBinding } = useSs2UiErasure(self.worldId === 'ss2', ss2BossPhase, onKernelEraseLog);
  const erCard = getEraseBinding('player_card');
  const erAdmin = getEraseBinding('admin_bar');
  const erZone = getEraseBinding('zone_banner');
  const erBoss = getEraseBinding('boss_banner');
  const erTopRight = getEraseBinding('top_right');
  const erDocks = getEraseBinding('side_docks');
  const erPill = getEraseBinding('bottom_pill');
  const erChat = getEraseBinding('chat');
  const isSevereCorrupt = (self.uiCorruptUntil || 0) > nowTick;
  const cdHackedLeft = Math.max(0, Math.ceil(((self.cdHackUntil || 0) - nowTick) / 1000));
  const jammedSlot = (self.jammedSkillUntil || 0) > nowTick ? self.jammedSkillSlot : null;
  const jammedLeft = Math.max(0, Math.ceil(((self.jammedSkillUntil || 0) - nowTick) / 1000));

  const effectiveProfileMode: 'full' | 'compact' | 'hidden' =
    focusMode ? 'hidden' : isMobile ? profileMode : profileMode === 'hidden' ? 'compact' : profileMode;

  const lockedTarget = (() => {
    if (self.worldId === 'trial' || self.worldId === 'glitch' || self.worldId === 'ss2') return null;
    let best: WorldEntityState | null = null;
    let bestScore = Infinity;
    for (const e of entities) {
      if (e.worldId !== self.worldId || e.respawnAt > nowTick || e.hp <= 0) continue;
      if (e.kind !== 'demon_beast' && e.kind !== 'dummy' && e.kind !== 'world_boss') continue;
      const dist = Math.hypot(e.x - self.x, e.y - self.y);
      if (dist > 520) continue;
      const recentlyHit = e.hitFlashUntil > nowTick - 5500 || e.hp < e.maxHp;
      if (!recentlyHit && !e.aggro) continue;
      const score = dist - (recentlyHit ? 260 : 0) - (e.kind === 'world_boss' ? 180 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  })();

  return (
    <div
      className={isSevereCorrupt ? 'glitch-hud-melt glitch-hud-severe' : isInGlitch ? 'glitch-hud-melt' : undefined}
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 10,
      }}
    >
      {isInGlitch && <div className="glitch-melt-drip-bar" />}
      {(isSevereCorrupt || cdHackedLeft > 0 || jammedLeft > 0) && (
        <div
          style={{
            position: 'fixed',
            top: isMobile ? 54 : 74,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 32,
            display: 'flex',
            gap: 6,
            flexWrap: 'wrap',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {isSevereCorrupt && (
            <span className="px-tag" style={{ color: '#ff48b0', borderColor: '#ff2e88', background: 'rgba(20,2,26,0.94)', fontSize: 10 }}>
              {zalgoify('/corrupt_ui :: UI TAN CHẢY', 1)}
            </span>
          )}
          {cdHackedLeft > 0 && (
            <span className="px-tag" style={{ color: '#d8b4fe', borderColor: '#a855f7', background: 'rgba(20,2,26,0.94)', fontSize: 10, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <PixelIcon name="warn" size={10} /> /cd_lock +75% ({cdHackedLeft}s)
            </span>
          )}
          {jammedLeft > 0 && jammedSlot && (
            <span className="px-tag" style={{ color: '#fda4af', borderColor: '#ff2e88', background: 'rgba(30,2,22,0.94)', fontSize: 10, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <PixelIcon name="ban" size={10} /> /ban_skill {jammedSlot.toUpperCase()} ({jammedLeft}s)
            </span>
          )}
        </div>
      )}
      {/* TOP-LEFT STACK: CHARACTER PROFILE + EXCLUSIVE ADMIN BAR (Never overlaps!) */}
      <div
        style={{
          position: 'absolute',
          top: isMobile ? 'calc(6px + var(--sa-t))' : 12,
          left: isMobile ? 'calc(6px + var(--sa-l))' : 12,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: isMobile ? 6 : 8,
          pointerEvents: 'none',
          zIndex: 25,
        }}
      >
      {!erCard.hidden && effectiveProfileMode === 'hidden' && (
        <div
          className={`px-box px-box-gold ${erCard.className}`}
          onPointerDown={(e) => {
            pillDragRef.current = { active: true, pointerId: e.pointerId, startY: e.clientY, didDrag: false };
          }}
          onPointerMove={(e) => {
            const st = pillDragRef.current;
            if (!st.active || st.pointerId !== e.pointerId) return;
            const dy = e.clientY - st.startY;
            if (dy > 10) {
              st.didDrag = true;
              setPillPullY(Math.min(20, (dy - 10) * 0.55));
            }
          }}
          onPointerUp={(e) => {
            const st = pillDragRef.current;
            if (!st.active || st.pointerId !== e.pointerId) return;
            const dy = e.clientY - st.startY;
            st.active = false;
            setPillPullY(0);
            if (!st.didDrag || dy >= 28) {
              restoreHudFromPill();
            }
          }}
          onPointerCancel={() => {
            pillDragRef.current.active = false;
            setPillPullY(0);
          }}
          title="Chạm hoặc kéo xuống để hiện lại giao diện"
          style={{
            position: 'relative',
            padding: '4px 8px',
            pointerEvents: 'auto',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            background: 'rgba(12, 16, 30, 0.82)',
            touchAction: 'none',
            transform: pillPullY ? `translate3d(0, ${pillPullY}px, 0)` : undefined,
            ...erCard.style,
          }}
        >
          <div style={{ width: 20, height: 20, border: '1px solid #f5c451', overflow: 'hidden', flexShrink: 0, background: '#172038' }}>
            {skinDef.portraitUrl ? (
              <img src={skinDef.portraitUrl} alt={skinDef.label} style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }} />
            ) : (
              <PixelIcon name="user" size={16} />
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, width: 34 }}>
            <div style={{ height: 3, background: '#1a2033' }}>
              <div style={{ width: `${hpPct}%`, height: '100%', background: '#ff5268' }} />
            </div>
            <div style={{ height: 3, background: '#1a2033' }}>
              <div style={{ width: `${mpPct}%`, height: '100%', background: '#4da8da' }} />
            </div>
          </div>
          <span style={{ fontSize: 10, color: '#ffe27a', fontWeight: 700 }}>▼</span>
        </div>
      )}

      {!erCard.hidden && effectiveProfileMode === 'compact' && (
        <div
          className={`px-box px-box-gold ${erCard.className}`}
          onPointerDown={handleProfilePointerDown}
          onPointerMove={handleProfilePointerMove}
          onPointerUp={handleProfilePointerEnd}
          onPointerCancel={handleProfilePointerEnd}
          title="Nắm kéo nhẹ lên trên để ẩn giao diện"
          style={{
            position: 'relative',
            padding: '4px 6px',
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            touchAction: 'none',
            cursor: profilePullY < 0 ? 'grabbing' : 'grab',
            transform: profilePullY ? `translate3d(0, ${profilePullY}px, 0)` : undefined,
            opacity: profilePullY ? Math.max(0.45, 1 + profilePullY / 68) : 1,
            ...erCard.style,
          }}
        >
          <div
            onClick={() => {
              if (performance.now() < suppressProfileClickUntilRef.current) return;
              sfx.click();
              onOpenModal('profile');
            }}
            style={{ width: 28, height: 28, border: `2px solid ${skinDef.portraitUrl ? skinDef.accent : '#f5c451'}`, overflow: 'hidden', cursor: 'pointer', background: '#172038', flexShrink: 0 }}
          >
            {skinDef.portraitUrl ? (
              <img src={skinDef.portraitUrl} alt={skinDef.label} style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }} />
            ) : (
              <PixelIcon name="user" size={20} />
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, width: 64 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {self.name}
            </div>
            <div className="px-bar-track" style={{ height: 6 }}>
              <div className="px-bar-fill" style={{ width: `${hpPct}%`, background: '#e03e52' }} />
            </div>
            <div className="px-bar-track" style={{ height: 5 }}>
              <div className="px-bar-fill" style={{ width: `${mpPct}%`, background: '#3b9be0' }} />
            </div>
          </div>
          <button
            className="px-btn"
            onClick={() => { sfx.click(); setAndSaveProfileMode('full'); }}
            title="Mở rộng thẻ Hồ Sơ"
            style={{ padding: '2px 5px', fontSize: 10 }}
          >
            +
          </button>
        </div>
      )}

      {!erCard.hidden && effectiveProfileMode === 'full' && (
      <div
        className={`px-box px-box-gold ${erCard.className}`}
        onPointerDown={handleProfilePointerDown}
        onPointerMove={handleProfilePointerMove}
        onPointerUp={handleProfilePointerEnd}
        onPointerCancel={handleProfilePointerEnd}
        title="Nắm kéo nhẹ lên để ẩn UI"
        style={{
          position: 'relative',
          width: isCompactPortrait ? 'min(182px, 47vw)' : isShortLandscape ? 216 : isMobile ? 228 : 342,
          padding: isCompactPortrait ? '4px 6px' : isMobile ? '5px 7px' : '10px 12px',
          pointerEvents: 'auto',
          display: 'flex',
          gap: isCompactPortrait ? 5 : isMobile ? 6 : 10,
          alignItems: 'center',
          touchAction: 'none',
          cursor: profilePullY < 0 ? 'grabbing' : 'grab',
          transform: profilePullY ? `translate3d(0, ${profilePullY}px, 0)` : undefined,
          opacity: profilePullY ? Math.max(0.42, 1 + profilePullY / 68) : 1,
          transition: profilePullY === 0 ? 'transform 0.16s steps(4), opacity 0.16s steps(4)' : undefined,
          ...erCard.style,
        }}
      >
        {/* Pixel Portrait → Opens Profile & Stats */}
        <div
          onClick={() => {
            if (performance.now() < suppressProfileClickUntilRef.current) return;
            sfx.click();
            onOpenModal('profile');
          }}
          title="Xem Hồ Sơ, Chỉ Số & Tuỳ Chỉnh Tên (Hoặc kéo nhẹ thẻ lên để ẩn UI)"
          style={{
            position: 'relative',
            width: isCompactPortrait ? 40 : isMobile ? 48 : 68,
            height: isCompactPortrait ? 40 : isMobile ? 48 : 68,
            flexShrink: 0,
            background: '#172038',
            border: `2px solid ${skinDef.portraitUrl ? skinDef.accent : '#f5c451'}`,
            cursor: 'pointer',
            overflow: 'hidden',
          }}
        >
          {skinDef.portraitUrl ? (
            <img
              src={skinDef.portraitUrl}
              alt={skinDef.label}
              style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' }}
            />
          ) : (
            <div
              style={{
                width: 56,
                height: 56,
                transform: isCompactPortrait ? 'scale(0.85)' : isMobile ? 'scale(1.0)' : 'scale(1.38)',
                transformOrigin: 'top center',
                marginLeft: isCompactPortrait ? -8 : isMobile ? -4 : 6,
                marginTop: 0,
                backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=7)',
                backgroundRepeat: 'no-repeat',
                backgroundPosition: `0px -${skinRow * 56}px`,
                imageRendering: 'pixelated',
              }}
            />
          )}
          <div
            style={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              background: '#f5c451',
              color: '#1a1204',
              fontSize: 10,
              fontWeight: 700,
              padding: '0 3px',
              lineHeight: '13px',
            }}
          >
            {realm.roman}
          </div>
        </div>

        {/* Name + Bars */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: isMobile ? 3 : 6, flexWrap: 'nowrap' }}>
            <span
              onClick={() => {
                if (performance.now() < suppressProfileClickUntilRef.current) return;
                sfx.click();
                onOpenModal('profile');
              }}
              title="Bấm để xem Hồ Sơ & Đổi Tên (hoặc kéo nhẹ lên để ẩn UI)"
              style={{
                fontSize: isCompactPortrait ? 12 : isMobile ? 13 : 16,
                fontWeight: 700,
                color: '#fff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                cursor: 'pointer',
              }}
            >
              {self.name}
            </span>
            {!isCompactPortrait && (
              <span className="px-tag" style={{ color: '#ffe27a', borderColor: '#f5c451', fontSize: 10, whiteSpace: 'nowrap', flexShrink: 0 }}>
                Lv.{self.level || 1}
              </span>
            )}
            {!isCompactPortrait && (
              <span className="px-tag" style={{ color: realm.badgeColor, borderColor: realm.badgeColor, fontSize: 10, whiteSpace: 'nowrap', flexShrink: 0 }}>
                {weaponDef.name} · {realm.shortTag} {realm.roman}
              </span>
            )}
            <span
              style={{
                marginLeft: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                color: '#f5c451',
                fontSize: isMobile ? 11 : 14,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              <PixelIcon name="sword" size={isMobile ? 11 : 14} />
              {formatPower(self.combatPower)}
            </span>
          </div>

          {/* KH Bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
            <span style={{ width: 18, fontSize: 10, color: '#9aa8c7', fontWeight: 700 }}>KH</span>
            <div className="px-bar-track" style={{ flex: 1, height: isMobile ? 9 : 12 }}>
              <div className="px-bar-fill" style={{ width: `${hpPct}%`, background: 'linear-gradient(180deg, #ff6b7a 0%, #c93244 100%)' }} />
            </div>
            {!isCompactPortrait && (
              <span style={{ minWidth: 44, textAlign: 'right', fontSize: 11, color: '#eef3ff' }}>{formatCompact(self.hp)}</span>
            )}
          </div>

          {/* LL Bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
            <span style={{ width: 18, fontSize: 10, color: '#9aa8c7', fontWeight: 700 }}>LL</span>
            <div className="px-bar-track" style={{ flex: 1, height: isMobile ? 9 : 12 }}>
              <div className="px-bar-fill" style={{ width: `${mpPct}%`, background: 'linear-gradient(180deg, #62c4ff 0%, #2b7eb8 100%)' }} />
            </div>
            {!isCompactPortrait && (
              <span style={{ minWidth: 44, textAlign: 'right', fontSize: 11, color: '#eef3ff' }}>{formatCompact(self.mp)}</span>
            )}
          </div>

          {/* TV Bar + Đột Phá Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 18, fontSize: 10, color: '#9aa8c7', fontWeight: 700 }}>TV</span>
            <div className="px-bar-track" style={{ flex: 1, height: isMobile ? 9 : 12 }}>
              <div className="px-bar-fill" style={{ width: `${tuViPct}%`, background: 'linear-gradient(180deg, #52e8b8 0%, #248a68 100%)' }} />
            </div>
            <span style={{ fontSize: 10, color: '#96ffe0', width: 26, textAlign: 'right' }}>{tuViPct}%</span>
            <button
              className={`px-btn px-btn-gold ${tuViPct >= 100 ? 'anim-gold-ready' : ''}`}
              style={{ padding: isMobile ? '1px 5px' : '2px 8px', fontSize: isMobile ? 10 : 12 }}
              onClick={() => {
                sfx.click();
                onBreakthrough();
              }}
              title="Mở Thử Thách Đột Phá (Vấn Đạo Tâm & QTE Xung Quan)"
            >
              Đột Phá
            </button>
          </div>
          {/* EXP Bar (Level 1 → 100) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
            <span style={{ width: 18, fontSize: 9, color: '#ffe27a', fontWeight: 700 }}>LV</span>
            <div className="px-bar-track" style={{ flex: 1, height: isMobile ? 6 : 8, borderColor: '#6d5724' }}>
              <div
                className="px-bar-fill"
                style={{
                  width: `${Math.min(100, Math.round(((self.exp || 0) / Math.max(1, self.maxExp || 120)) * 100))}%`,
                  background: 'linear-gradient(180deg, #ffe88a 0%, #d4942a 100%)',
                }}
              />
            </div>
            <span style={{ fontSize: 9, color: '#ffe27a', whiteSpace: 'nowrap' }}>
              Lv.{self.level || 1}{(self.statPointsFree || 0) > 0 ? ` (+${self.statPointsFree})` : ''}
            </span>
          </div>
          {devLeft > 0 && self.deviationKind && self.deviationKind !== 'none' && (
            <div
              style={{
                marginTop: 3,
                fontSize: 10,
                fontWeight: 700,
                padding: '1px 6px',
                border: `1px solid ${self.deviationKind === 'injured' ? '#ff9f6b' : '#ff4770'}`,
                background: self.deviationKind === 'injured' ? 'rgba(92,42,20,0.85)' : 'rgba(96,12,42,0.9)',
                color: self.deviationKind === 'injured' ? '#ffd1a8' : '#ff99b8',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <PixelIcon name={self.deviationKind === 'tau_hoa' ? 'fire' : self.deviationKind === 'bao_the' ? 'skull' : 'heart'} size={11} />
              <span>
                {self.deviationKind === 'tau_hoa'
                  ? `TẨU HỎA (+35% Công · ${devLeft}s)`
                  : self.deviationKind === 'bao_the'
                  ? `BẠO THỂ PHẢN PHỆ (${devLeft}s)`
                  : `Kinh Mạch Tổn Thương (${devLeft}s)`}
              </span>
            </div>
          )}
        </div>
      </div>
      )}

      {/* EXCLUSIVE ADMIN HUD BAR (Flows right beneath Profile — zero overlap!) */}
      {self.role === 'admin' && !erAdmin.hidden && !focusMode && (
        <div
          className={`px-box ${erAdmin.className}`}
          style={{
            position: 'relative',
            marginTop: isMobile ? 1 : 2,
            padding: isMobile ? '3px 6px' : '5px 8px',
            borderColor: '#ff5c7a',
            background: 'rgba(38, 10, 24, 0.94)',
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? 4 : 5,
            pointerEvents: 'auto',
            zIndex: 16,
            ...erAdmin.style,
          }}
        >
          <span style={{ fontSize: isMobile ? 10 : 11, fontWeight: 700, color: '#ffd56b', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <PixelIcon name="crown" size={12} />
            {!isMobile && 'ADMIN'}
          </span>
          <button
            className={`px-btn ${activeModal === 'admin' ? 'px-btn-gold' : 'px-btn-crimson'}`}
            style={{ padding: isMobile ? '2px 5px' : '2px 7px', fontSize: isMobile ? 10 : 11 }}
            onClick={() => {
              sfx.click();
              onOpenModal(activeModal === 'admin' ? null : 'admin');
            }}
          >
            {isMobile ? 'Admin' : 'Quyền Năng'}
          </button>
          <button
            className={`px-btn ${self.godMode ? 'px-btn-jade' : ''}`}
            style={{ padding: isMobile ? '2px 5px' : '2px 7px', fontSize: isMobile ? 10 : 11 }}
            onClick={() => {
              sfx.skill('hothe');
              onAdminQuickToggleGod?.();
            }}
            title="Bật/Tắt Bất Tử & Không Hồi Chiêu"
          >
            {self.godMode ? (isMobile ? 'Bất Tử' : 'Bất Tử: ON') : 'Bất Tử'}
          </button>
          <button
            className="px-btn px-btn-gold"
            style={{ padding: isMobile ? '2px 5px' : '2px 7px', fontSize: isMobile ? 10 : 11 }}
            onClick={() => {
              sfx.skill('danhoi');
              onAdminQuickHealAll?.();
            }}
            title="Hồi Phục Toàn Server"
          >
            Hồi All
          </button>
        </div>
      )}
      </div>

      {/* TOP-CENTER ZONE & QUEST BANNER */}
      {!erZone.hidden && !focusMode && (
      <div
        className={`px-box px-box-indigo ${erZone.className}`}
        onClick={() => {
          if (self.worldId === 'backrooms_l0') return;
          sfx.click();
          if (questDone) {
            onOpenModal('nhiemvu');
          } else {
            onNavigateToZone(activeQuest.targetZoneId);
          }
        }}
        title={questDone ? 'Bấm để nhận thưởng nhiệm vụ!' : 'Bấm để Ngự Kiếm tới khu vực nhiệm vụ'}
        style={{
          position: 'absolute',
          top:
            effectiveProfileMode === 'hidden' && isMobile
              ? 'calc(6px + var(--sa-t))'
              : isCompactPortrait
                ? 'calc(76px + var(--sa-t))'
                : isShortLandscape
                  ? 'calc(6px + var(--sa-t))'
                  : isMobile
                    ? 'calc(76px + var(--sa-t))'
                    : 12,
          left: isShortLandscape ? '48%' : '50%',
          transform: 'translateX(-50%)',
          padding: isShortLandscape ? '3px 8px' : isMobile ? '4px 10px' : '8px 20px',
          textAlign: 'center',
          pointerEvents: 'auto',
          cursor: 'pointer',
          minWidth: isCompactPortrait ? 175 : isShortLandscape ? 148 : 255,
          maxWidth: isShortLandscape ? 'calc(100vw - 470px)' : '90vw',
          ...erZone.style,
        }}
      >
        <div style={{ fontSize: isShortLandscape ? 10 : isMobile ? 11 : 14, fontWeight: 700, color: '#f5c451', letterSpacing: 0.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {currentZone.name} · {currentZone.subtitle.split('·')[0].trim()}
        </div>
        <div style={{ fontSize: isShortLandscape ? 10 : isMobile ? 11 : 13, color: self.worldId === 'backrooms_l0' ? '#e8df9e' : questDone ? '#ffe28a' : '#52e8b8', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          {self.worldId === 'backrooms_l0' ? (
            <>
              <PixelIcon name="warn" size={12} />
              <span style={{ fontFamily: 'monospace' }}>
                CHUNK ({Math.floor(self.x / BR_CHUNK_PX)}, {Math.floor(self.y / BR_CHUNK_PX)}) · MẤT TÍN HIỆU THỰC TẠI
              </span>
              {self.role === 'admin' && onAdminLeaveBackrooms && (
                <button
                  className="px-btn px-btn-crimson"
                  style={{ padding: '1px 5px', fontSize: 9, marginLeft: 4 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    sfx.click();
                    onAdminLeaveBackrooms();
                  }}
                >
                  Thoát L0
                </button>
              )}
            </>
          ) : self.worldId === 'glitch' ? (
            <>
              <PixelIcon name="warn" size={12} />
              <span>VÙNG LỖI · Dùng nút Hồi Máu & né kỹ năng để hạ [Unknown]!</span>
            </>
          ) : currentSeaMap ? (
            <>
              <PixelIcon name="sea" size={12} />
              <span>Tầng {currentSeaMap.order}/13 · Linh khí ×{currentSeaMap.qiMultiplier} · Rơi: {currentSeaMap.dropItemName}</span>
            </>
          ) : self.worldId === 'trial' ? (
            (self.activeTowerFloor || 0) > 0 ? (
              <>
                <PixelIcon name="tower" size={12} />
                <span>Tháp Trấn Ma · Tầng {self.activeTowerFloor}! Hạ Boss để leo tầng kế!</span>
              </>
            ) : (
              <>
                <PixelIcon name="sword" size={12} />
                <span>Hạ Boss Độ Kiếp để đột phá lên {REALMS[Math.min(REALMS.length - 1, self.realmId + 1)]?.name}!</span>
              </>
            )
          ) : (
            <span>NV: {activeQuest.title} ({self.questProgress}/{activeQuest.targetCount}) {questDone ? '[Hoàn Thành]' : ''}</span>
          )}
        </div>
        {activeWorldEvent && self.worldId === 'sect' && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              sfx.click();
              onOpenModal('minigames');
            }}
            style={{
              marginTop: 3,
              fontSize: isMobile ? 9.5 : 11,
              color: '#ffe27a',
              background: 'rgba(64, 34, 8, 0.88)',
              border: '1px solid #f5c451',
              padding: '2px 7px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <PixelIcon name={activeWorldEvent.kind === 'meteor_shower' ? 'meteor' : activeWorldEvent.kind === 'qi_tide' ? 'bolt' : 'gift'} size={12} />
            <span>
              Thiên Tượng: {activeWorldEvent.title} ({Math.floor(worldEventLeft / 60)}:{String(worldEventLeft % 60).padStart(2, '0')})
            </span>
          </div>
        )}
      </div>
      )}

      {/* LOCKED TARGET PLATE HUD (Displays nearby engaged monster / field boss!) */}
      {lockedTarget && (
        <div
          className="px-box"
          style={{
            position: 'absolute',
            top: focusMode ? 'calc(8px + var(--sa-t))' : isShortLandscape ? 'calc(44px + var(--sa-t))' : isMobile ? 'calc(114px + var(--sa-t))' : 68,
            left: '50%',
            transform: 'translateX(-50%)',
            width: isMobile ? 'min(220px, 56vw)' : 290,
            padding: isMobile ? '4px 8px' : '5px 10px',
            borderColor: lockedTarget.kind === 'world_boss' ? '#ff5268' : '#e5b340',
            background: 'rgba(14, 10, 24, 0.88)',
            pointerEvents: 'none',
            zIndex: 23,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: isMobile ? 10 : 12, fontWeight: 700, gap: 6 }}>
            <span style={{ color: lockedTarget.kind === 'world_boss' ? '#ff8ca0' : '#ffe28a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {lockedTarget.name}
            </span>
            <span style={{ fontSize: isMobile ? 9 : 10, color: '#9aa8c7', flexShrink: 0 }}>
              {Math.round(Math.hypot(lockedTarget.x - self.x, lockedTarget.y - self.y))}m
            </span>
          </div>
          <div className="px-bar-track" style={{ height: isMobile ? 7 : 9, borderColor: '#5c2638' }}>
            <div
              className="px-bar-fill"
              style={{
                width: `${Math.max(0, Math.min(100, (lockedTarget.hp / Math.max(1, lockedTarget.maxHp)) * 100))}%`,
                background: 'linear-gradient(90deg, #dc2626 0%, #f87171 100%)',
              }}
            />
          </div>
          <div style={{ fontSize: isMobile ? 9 : 10, color: '#cbd5e1', textAlign: 'right' }}>
            {formatCompact(lockedTarget.hp)} / {formatCompact(lockedTarget.maxHp)}
          </div>
        </div>
      )}

      {/* iOS SAFARI / CHROME FULLSCREEN GUIDE BANNER */}
      {iosHintOpen && (
        <div
          className="px-box px-box-gold"
          onClick={() => setIosHintOpen(false)}
          style={{
            position: 'absolute',
            top: isMobile ? 'calc(44px + var(--sa-t))' : 68,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(390px, 92%)',
            padding: '9px 12px',
            background: 'rgba(10, 14, 28, 0.97)',
            zIndex: 45,
            pointerEvents: 'auto',
            cursor: 'pointer',
            fontSize: 11,
            color: '#eef3ff',
            textAlign: 'center',
            lineHeight: 1.45,
          }}
        >
          <div style={{ color: '#ffe28a', fontWeight: 700, marginBottom: 4 }}>
            Toàn Màn Hình Trên {isChromeIos() ? 'Chrome iOS' : 'iPhone Safari'}
          </div>
          {isChromeIos() ? (
            <div style={{ marginBottom: 6 }}>
              Chrome iPhone bị Apple giới hạn thanh địa chỉ trong tab. Hãy mở game bằng{' '}
              <strong style={{ color: '#72ffe0' }}>Safari</strong> rồi bấm{' '}
              <strong style={{ color: '#ffe28a' }}>Chia sẻ (↑) → Thêm vào MH chính</strong> để full 100%!
            </div>
          ) : (
            <div style={{ marginBottom: 6 }}>
              Chạm <strong style={{ color: '#72ffe0' }}>aA / Menu Trang → Ẩn thanh công cụ</strong>, hoặc bấm{' '}
              <strong style={{ color: '#ffe28a' }}>Chia sẻ (↑) → Thêm vào MH chính</strong> để chạy như App Fullscreen!
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              className="px-btn px-btn-gold"
              style={{ padding: '3px 9px', fontSize: 10 }}
              onClick={(e) => {
                e.stopPropagation();
                sfx.click();
                const shareNav = navigator as Navigator & { share?: (d: { title?: string; url?: string }) => Promise<void> };
                if (shareNav.share) {
                  void shareNav.share({ title: 'Vân Mộng Tu Tiên Online', url: window.location.href }).catch(() => {});
                } else if (navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(window.location.href).then(() => setIosCopied(true)).catch(() => {});
                }
              }}
            >
              {iosCopied ? 'Đã Copy Link!' : 'Mở Chia Sẻ / Copy Link'}
            </button>
            <button
              className="px-btn"
              style={{ padding: '3px 9px', fontSize: 10 }}
              onClick={(e) => {
                e.stopPropagation();
                sfx.click();
                setIosHintOpen(false);
              }}
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* DEDICATED BREAKTHROUGH TRIAL BOSS BAR */}
      {self.worldId === 'trial' && (
        <div
          className="px-box"
          style={{
            position: 'absolute',
            top: isMobile ? 48 : 66,
            left: '50%',
            transform: 'translateX(-50%)',
            width: isMobile ? 'min(265px, 60vw)' : 420,
            padding: isMobile ? '5px 8px' : '8px 12px',
            borderColor: '#ff5268',
            background: 'rgba(24, 8, 22, 0.92)',
            pointerEvents: 'auto',
            zIndex: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: isMobile ? 10 : 13, fontWeight: 700, color: '#ffe27a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <PixelIcon name={(self.activeTowerFloor || 0) > 0 ? 'tower' : 'skull'} size={13} />
              <span>{trialBoss ? trialBoss.name : 'Đang triệu hồi Boss...'}</span>
            </span>
            <button
              className="px-btn px-btn-crimson"
              style={{ padding: '2px 7px', fontSize: isMobile ? 9 : 11, flexShrink: 0 }}
              onClick={() => {
                sfx.click();
                onLeaveTrial?.();
              }}
            >
              Rút Lui
            </button>
          </div>
          {trialBoss && (
            <>
              <div className="px-bar-track" style={{ height: isMobile ? 10 : 13, borderColor: '#ff5268' }}>
                <div
                  className="px-bar-fill px-bar-hp"
                  style={{ width: `${Math.max(0, Math.min(100, (trialBoss.hp / Math.max(1, trialBoss.maxHp)) * 100))}%` }}
                />
              </div>
              <div style={{ fontSize: isMobile ? 9 : 11, color: '#ff9eb0', textAlign: 'right' }}>
                HP: {trialBoss.hp.toLocaleString('en-US')} / {trialBoss.maxHp.toLocaleString('en-US')}
              </div>
            </>
          )}
        </div>
      )}

      {/* SS2 HIDDEN BOSS BAR: DỊ HỢP THỂ · TAM NGUYỆT */}
      {self.worldId === 'ss2' && !erBoss.hidden && (
        <div
          className={`px-box ${erBoss.className}`}
          style={{
            position: 'absolute',
            top: isMobile ? 48 : 66,
            left: '50%',
            transform: 'translateX(-50%)',
            width: isMobile ? 'min(300px, 74vw)' : 470,
            padding: isMobile ? '5px 8px' : '8px 12px',
            borderColor: '#ff245b',
            background: 'rgba(18, 2, 16, 0.95)',
            pointerEvents: 'auto',
            zIndex: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            boxShadow: '0 0 28px rgba(255, 36, 91, 0.55)',
            ...erBoss.style,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: isMobile ? 10 : 13, fontWeight: 700, color: '#ffe4ef', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <PixelIcon name="moon" size={12} />
              <span>{zalgoify('BOSS SS2: DỊ HỢP THỂ · TAM NGUYỆT', 1)}</span>
            </span>
            <span
              style={{
                fontSize: isMobile ? 9 : 10,
                fontWeight: 700,
                padding: '1px 6px',
                border: '1px solid ' + (players.filter((p) => p.worldId === 'ss2').length >= 2 ? '#59e8a8' : '#f5c451'),
                background: players.filter((p) => p.worldId === 'ss2').length >= 2 ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 196, 81, 0.18)',
                color: players.filter((p) => p.worldId === 'ss2').length >= 2 ? '#72ffe0' : '#ffd984',
                whiteSpace: 'nowrap',
              }}
            >
              {players.filter((p) => p.worldId === 'ss2').length >= 2 ? 'CO-OP 2/2' : '1/2 CO-OP'}
            </span>
          </div>
          <div
            className="px-bar-track"
            style={{
              height: isMobile ? 12 : 14,
              borderColor: '#ff245b',
              position: 'relative',
              background: '#09010d',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${42 + ((Math.floor(nowTick / 140) * 23) % 56)}%`,
                height: '100%',
                background: 'repeating-linear-gradient(90deg, #ff245b 0px, #ff245b 9px, #c026d3 9px, #c026d3 16px, #f5c451 16px, #f5c451 19px)',
              }}
            />
            <span
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isMobile ? 9 : 10.5,
                fontWeight: 700,
                color: '#ffffff',
                textShadow: '1px 1px 0 #000',
              }}
            >
              HP: NaN / NaN · GIẢI CỨU 3 NPC QUA 3 PHASE
            </span>
          </div>
        </div>
      )}

      {/* EASTER EGG UNKNOWN GLITCH BOSS BAR (HP: NaN / NaN) */}
      {self.worldId === 'glitch' && (
        <div
          className="px-box"
          style={{
            position: 'absolute',
            top: isMobile ? 48 : 66,
            left: '50%',
            transform: 'translateX(-50%)',
            width: isMobile ? 'min(285px, 68vw)' : 440,
            padding: isMobile ? '5px 8px' : '8px 12px',
            borderColor: '#e85cff',
            background: 'rgba(12, 4, 24, 0.94)',
            pointerEvents: 'auto',
            zIndex: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            boxShadow: '0 0 22px rgba(200, 92, 255, 0.45)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: isMobile ? 10 : 13, fontWeight: 700, color: '#f5d0fe', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <PixelIcon name="warn" size={12} />
              <span>{zalgoify(Math.floor(nowTick / 250) % 5 === 0 ? 'ERR_0x404' : 'Entity: Unknown', 1)}</span>
            </span>
          </div>
          <div
            className="px-bar-track"
            style={{
              height: isMobile ? 12 : 14,
              borderColor: '#c084fc',
              position: 'relative',
              background: '#080312',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${40 + ((Math.floor(nowTick / 160) * 19) % 58)}%`,
                height: '100%',
                background: 'repeating-linear-gradient(90deg, #b876ff 0px, #b876ff 8px, #ff2e88 8px, #ff2e88 14px, #38e8ff 14px, #38e8ff 18px)',
              }}
            />
            <span
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isMobile ? 9 : 10,
                fontWeight: 700,
                color: '#fff',
                textShadow: '0 1px 2px #000',
              }}
            >
              HP: NaN / NaN {unknownBoss?.unknownPhase ? `· PHASE ${unknownBoss.unknownPhase}` : ''}
            </span>
          </div>
          {unknownBoss?.kickCast && (
            <div
              style={{
                fontSize: isMobile ? 9 : 11,
                fontWeight: 700,
                color: '#67ffcb',
                background: '#05060b',
                border: '1px solid #ff2e88',
                padding: '2px 6px',
                fontFamily: 'monospace',
              }}
            >
              &gt; {unknownBoss.kickCast.commandText}
            </div>
          )}
        </div>
      )}

      {/* TOP-RIGHT CURRENCIES, QUICK BUTTONS & PIXEL MINIMAP */}
      {!erTopRight.hidden && (
      <div
        className={erTopRight.className}
        style={{
          position: 'absolute',
          top: isMobile ? 6 : 12,
          right: isMobile ? 6 : 12,
          display: 'flex',
          alignItems: 'flex-start',
          gap: isMobile ? 5 : 10,
          pointerEvents: 'auto',
          zIndex: 22,
          ...erTopRight.style,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: isMobile ? 4 : 6 }}>
          {/* Currencies Row */}
          <div style={{ display: 'flex', gap: isMobile ? 4 : 8, alignItems: 'center' }}>
            <div className="px-box px-box-indigo" style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 8, padding: isMobile ? '3px 6px' : '6px 10px' }}>
              <PixelIcon name="linhthach" size={isMobile ? 13 : 18} />
              <span style={{ fontSize: isMobile ? 11 : 15, fontWeight: 700 }}>
                {isMobile ? formatCompact(self.spiritStones) : self.spiritStones.toLocaleString('en-US')}
              </span>
            </div>

            <div className="px-box px-box-indigo" style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 8, padding: isMobile ? '3px 6px' : '6px 10px' }}>
              <PixelIcon name="tienngoc" size={isMobile ? 13 : 18} />
              <span style={{ fontSize: isMobile ? 11 : 15, fontWeight: 700 }}>
                {isMobile ? formatCompact(self.immortalJade) : self.immortalJade.toLocaleString('en-US')}
              </span>
            </div>
          </div>

          {isMobile ? (
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <button
                className={`px-btn ${mobileMenuOpen || questDone ? 'px-btn-gold' : ''}`}
                style={{ padding: '3px 8px', fontSize: 10, borderColor: '#f5c451', position: 'relative' }}
                onClick={() => {
                  sfx.click();
                  setMobileMenuOpen((v) => !v);
                }}
              >
                {mobileMenuOpen ? 'Đóng Menu' : 'Tính Năng'}
                {questDone && !mobileMenuOpen && (
                  <span style={{ marginLeft: 4, width: 6, height: 6, background: '#52e8b8', display: 'inline-block' }} />
                )}
              </button>
              <button
                className={`px-btn ${activeModal === 'sea' ? 'px-btn-gold' : ''}`}
                style={{ padding: '3px 7px', fontSize: 10, borderColor: '#38bdf8', color: '#7dd3fc' }}
                onClick={() => {
                  sfx.click();
                  setMobileMenuOpen(false);
                  onOpenModal(activeModal === 'sea' ? null : 'sea');
                }}
                title="Hải Đồ 13 Linh Vực"
              >
                <PixelIcon name="sea" size={13} />
              </button>
              <button
                className="px-btn"
                style={{ padding: '3px 7px', fontSize: 10, borderColor: '#52e8b8', color: '#96ffe0' }}
                onClick={() => {
                  sfx.click();
                  setMobileMenuOpen(false);
                  onOpenGuide?.();
                }}
                title="Hướng Dẫn Tân Thủ"
              >
                <PixelIcon name="help" size={13} />
              </button>
              <button
                className={`px-btn ${activeModal === 'settings' ? 'px-btn-gold' : ''}`}
                style={{ padding: '3px 7px', fontSize: 10, borderColor: '#5d6b8f' }}
                onClick={() => {
                  sfx.click();
                  setMobileMenuOpen(false);
                  onOpenModal(activeModal === 'settings' ? null : 'settings');
                }}
                title="Cài Đặt"
              >
                <PixelIcon name="gear" size={13} />
              </button>
            </div>
          ) : (
            /* Action Pills (Desktop): Hướng Dẫn, Hồ Sơ, Điểm Danh, BXH, Đan x2, Tụ Linh, Cài đặt */
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button
              className="px-btn"
              style={{ padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 9px', fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12, borderColor: '#52e8b8', color: '#96ffe0', whiteSpace: 'nowrap' }}
              onClick={() => {
                sfx.click();
                onOpenGuide?.();
              }}
              title="Mở Hướng Dẫn Tân Thủ"
            >
              ? HD
            </button>
            <button
              className={`px-btn ${activeModal === 'profile' ? 'px-btn-gold' : ''}`}
              style={{ padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 9px', fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12, borderColor: '#7ab8ff', color: '#a8d4ff', whiteSpace: 'nowrap' }}
              onClick={() => {
                sfx.click();
                onOpenModal(activeModal === 'profile' ? null : 'profile');
              }}
              title="Hồ Sơ Cá Nhân, Chỉ Số & Tuỳ Chỉnh Tên"
            >
              Hồ Sơ
            </button>
            <button
              className={`px-btn ${activeModal === 'daily' ? 'px-btn-gold' : ''}`}
              style={{
                position: 'relative',
                padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 9px',
                fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12,
                borderColor: '#58e396',
                color: '#96ffe0',
                whiteSpace: 'nowrap',
              }}
              onClick={() => {
                sfx.click();
                onOpenModal(activeModal === 'daily' ? null : 'daily');
              }}
              title="Điểm Danh Nhận Quà Mỗi Ngày"
            >
              Phúc Lợi
              {self.lastCheckinDay !== new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10) && (
                <span style={{ position: 'absolute', top: -3, right: -3, width: 7, height: 7, background: '#ff5268', border: '1px solid #fff' }} />
              )}
            </button>
            <button
              className={`px-btn ${activeModal === 'leaderboard' ? 'px-btn-gold' : ''}`}
              style={{ padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 9px', fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12, borderColor: '#f5c451', color: '#ffe28a', whiteSpace: 'nowrap' }}
              onClick={() => {
                sfx.click();
                onOpenModal(activeModal === 'leaderboard' ? null : 'leaderboard');
              }}
              title="Bảng Phong Thần (BXH)"
            >
              BXH
            </button>
            <button
              className={`px-btn ${doublePillLeft > 0 ? 'px-btn-purple' : ''}`}
              style={{ padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 10px', fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12, borderColor: '#b876ff', whiteSpace: 'nowrap' }}
              onClick={() => {
                sfx.click();
                onUseQuickPill();
              }}
              title="Uống Tụ Khí Đan (Đan x2)"
            >
              {doublePillLeft > 0 ? `x2(${doublePillLeft}s)` : 'Đan x2'}
            </button>
            <button
              className={`px-btn ${tuLinhLeft > 0 ? 'px-btn-jade' : ''}`}
              style={{ padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 10px', fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12, borderColor: '#3ec79a', color: '#8cf5cf', whiteSpace: 'nowrap' }}
              onClick={() => {
                sfx.click();
                onActivateTuLinh();
              }}
              title="Tiêu 10 Tiên Ngọc mở Tụ Linh x1.3 (3 phút)"
            >
              {tuLinhLeft > 0 ? `TL(${tuLinhLeft}s)` : 'Tụ Linh'}
            </button>
            <button
              className="px-btn"
              style={{ padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 10px', fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12, borderColor: '#38bdf8', color: '#7dd3fc', whiteSpace: 'nowrap', gap: 4 }}
              onClick={() => {
                sfx.click();
                onOpenModal(activeModal === 'sea' ? null : 'sea');
              }}
              title="Mở Hải Đồ 13 Linh Vực Thiên Quyết Đại Lục"
            >
              <PixelIcon name="sea" size={13} />
              <span>{isCompactPortrait ? '13Map' : 'Hải Đồ'}</span>
            </button>
            <button
              className="px-btn"
              style={{ padding: isCompactPortrait ? '2px 4px' : isMobile ? '2px 5px' : '3px 10px', fontSize: isCompactPortrait ? 9 : isMobile ? 10 : 12, borderColor: '#5d6b8f', whiteSpace: 'nowrap' }}
              onClick={() => {
                sfx.click();
                onOpenModal(activeModal === 'settings' ? null : 'settings');
              }}
            >
              Cài đặt
            </button>
          </div>
          )}
        </div>

        {/* PIXEL MINIMAP */}
        <div
          className="px-box px-box-gold"
          onClick={() => {
            if (self.worldId === 'backrooms_l0') {
              sfx.error();
              return;
            }
            sfx.click();
            onOpenModal(activeModal === 'map' ? null : 'map');
          }}
          title={self.worldId === 'backrooms_l0' ? 'Mất tín hiệu định vị tại Level 0' : 'Bấm mở Bản Đồ Toàn Cảnh Vân Mộng Sơn'}
          style={{
            width: isCompactPortrait ? 64 : isMobile ? 76 : 112,
            height: isCompactPortrait ? 48 : isMobile ? 56 : 82,
            background: self.worldId === 'backrooms_l0' ? '#1c190d' : '#0d1424',
            cursor: self.worldId === 'backrooms_l0' ? 'not-allowed' : 'pointer',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {self.worldId === 'backrooms_l0' ? (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(226, 214, 134, 0.14) 0px, rgba(226, 214, 134, 0.14) 2px, rgba(16, 14, 6, 0.5) 2px, rgba(16, 14, 6, 0.5) 4px)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'monospace',
                color: '#d9cc82',
                fontSize: isMobile ? 8 : 9.5,
                fontWeight: 700,
                textAlign: 'center',
                lineHeight: 1.25,
                textShadow: '0 1px 2px #000',
              }}
            >
              <span>NO SIGNAL</span>
              <span style={{ color: '#a89a52', fontSize: isMobile ? 7.5 : 8.5 }}>LVL 0 // ???</span>
            </div>
          ) : (
          <>
          {minimapZones.map((z) => {
            const mw = isCompactPortrait ? 58 : isMobile ? 70 : 106;
            const mh = isCompactPortrait ? 42 : isMobile ? 50 : 74;
            const mx = (z.centerX / WORLD_WIDTH) * mw;
            const my = (z.centerY / WORLD_HEIGHT) * mh;
            return (
              <div
                key={z.id}
                style={{
                  position: 'absolute',
                  left: Math.round(mx - 4),
                  top: Math.round(my - 3),
                  width: isMobile ? 8 : 12,
                  height: isMobile ? 5 : 8,
                  background: z.id === currentZone.id ? 'rgba(245, 196, 81, 0.5)' : 'rgba(62, 108, 168, 0.45)',
                  border: '1px solid rgba(150, 200, 255, 0.35)',
                }}
              />
            );
          })}
          {players.map((p) => {
            const mw = isCompactPortrait ? 58 : isMobile ? 70 : 106;
            const mh = isCompactPortrait ? 42 : isMobile ? 50 : 74;
            return (
              <div
                key={p.id}
                style={{
                  position: 'absolute',
                  left: Math.round((p.x / WORLD_WIDTH) * mw) - 2,
                  top: Math.round((p.y / WORLD_HEIGHT) * mh) - 2,
                  width: p.id === self.id ? 5 : 4,
                  height: p.id === self.id ? 5 : 4,
                  background: p.id === self.id ? '#52e8b8' : '#ff6b7a',
                }}
              />
            );
          })}
          <div
            style={{
              position: 'absolute',
              left: 3,
              bottom: 1,
              fontSize: isMobile ? 8 : 10,
              fontWeight: 700,
              color: '#f5c451',
              textShadow: '0 1px 2px #000',
            }}
          >
            Bản đồ ({players.length})
          </div>
          </>
          )}
        </div>
      </div>
      )}

      {/* MOBILE COLLAPSIBLE MENU DRAWER (keeps mobile screen clean!) */}
      {isMobile && mobileMenuOpen && !erDocks.hidden && (
        <div
          className="px-box px-box-gold"
          style={{
            position: 'absolute',
            top: 64,
            right: 6,
            width: 'min(308px, calc(100% - 12px))',
            padding: 8,
            pointerEvents: 'auto',
            zIndex: 35,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 5,
            background: 'rgba(10, 14, 28, 0.96)',
          }}
        >
          {[...leftMenus, ...rightMenus].map((m) => (
            <button
              key={m.id}
              className={`px-btn ${activeModal === m.id ? 'px-btn-gold' : ''}`}
              style={{ padding: '6px 4px', fontSize: 10, flexDirection: 'column', gap: 3, position: 'relative' }}
              onClick={() => {
                sfx.click();
                setMobileMenuOpen(false);
                onOpenModal(activeModal === m.id ? null : m.id);
              }}
            >
              <PixelIcon name={m.icon} size={15} />
              <span>{m.label}</span>
              {m.id === 'nhiemvu' && questDone && (
                <span style={{ position: 'absolute', top: 2, right: 4, color: '#52e8b8', fontSize: 10 }}>●</span>
              )}
            </button>
          ))}
          <button
            className={`px-btn ${activeModal === 'profile' ? 'px-btn-gold' : ''}`}
            style={{ padding: '6px 4px', fontSize: 10, borderColor: '#7ab8ff', color: '#a8d4ff' }}
            onClick={() => {
              sfx.click();
              setMobileMenuOpen(false);
              onOpenModal(activeModal === 'profile' ? null : 'profile');
            }}
          >
            Hồ Sơ
          </button>
          <button
            className={`px-btn ${activeModal === 'daily' ? 'px-btn-gold' : ''}`}
            style={{ padding: '6px 4px', fontSize: 10, borderColor: '#58e396', color: '#96ffe0' }}
            onClick={() => {
              sfx.click();
              setMobileMenuOpen(false);
              onOpenModal(activeModal === 'daily' ? null : 'daily');
            }}
          >
            Phúc Lợi
          </button>
          <button
            className={`px-btn ${activeModal === 'leaderboard' ? 'px-btn-gold' : ''}`}
            style={{ padding: '6px 4px', fontSize: 10, borderColor: '#c48bff', color: '#e1c4ff' }}
            onClick={() => {
              sfx.click();
              setMobileMenuOpen(false);
              onOpenModal(activeModal === 'leaderboard' ? null : 'leaderboard');
            }}
          >
            BXH
          </button>
          <button
            className={`px-btn ${doublePillLeft > 0 ? 'px-btn-purple' : ''}`}
            style={{ padding: '6px 4px', fontSize: 10, borderColor: '#b876ff' }}
            onClick={() => {
              sfx.click();
              setMobileMenuOpen(false);
              onUseQuickPill();
            }}
          >
            {doublePillLeft > 0 ? `x2(${doublePillLeft}s)` : 'Đan x2'}
          </button>
          <button
            className={`px-btn ${tuLinhLeft > 0 ? 'px-btn-jade' : ''}`}
            style={{ padding: '6px 4px', fontSize: 10, borderColor: '#3ec79a', color: '#8cf5cf' }}
            onClick={() => {
              sfx.click();
              setMobileMenuOpen(false);
              onActivateTuLinh();
            }}
          >
            {tuLinhLeft > 0 ? `TL(${tuLinhLeft}s)` : 'Tụ Linh'}
          </button>
          <button
            className="px-btn"
            style={{ padding: '6px 4px', fontSize: 10, borderColor: '#5d6b8f' }}
            onClick={() => {
              sfx.click();
              setMobileMenuOpen(false);
              onOpenModal('map');
            }}
          >
            Bản Đồ
          </button>
        </div>
      )}

      {/* LEFT MENU DOCK (Desktop only) */}
      {!isMobile && !erDocks.hidden && !focusMode && (
      <div
        className={erDocks.className}
        style={{
          position: 'absolute',
          left: 12,
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          pointerEvents: 'auto',
          ...erDocks.style,
        }}
      >
        {leftMenus.map((m) => (
          <button
            key={m.id}
            className={`px-btn hud-dock-btn ${activeModal === m.id ? 'px-btn-gold' : ''}`}
            onClick={() => {
              sfx.click();
              onOpenModal(activeModal === m.id ? null : m.id);
            }}
            style={{
              width: 76,
              height: 68,
              flexDirection: 'column',
              padding: 4,
              gap: 1,
            }}
          >
            <PixelIcon name={m.icon} size={24} />
            <span style={{ fontSize: 12 }}>{m.label}</span>
          </button>
        ))}
      </div>
      )}

      {/* RIGHT MENU DOCK (Desktop only) */}
      {!isMobile && !erDocks.hidden && !focusMode && (
      <div
        className={erDocks.className}
        style={{
          position: 'absolute',
          right: 12,
          top: '44%',
          transform: 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          pointerEvents: 'auto',
          ...erDocks.style,
        }}
      >
        {rightMenus.map((m) => (
          <button
            key={m.id}
            className={`px-btn hud-dock-btn ${activeModal === m.id ? 'px-btn-gold' : ''}`}
            onClick={() => {
              sfx.click();
              onOpenModal(activeModal === m.id ? null : m.id);
            }}
            style={{
              width: 76,
              height: 68,
              flexDirection: 'column',
              padding: 4,
              gap: 1,
            }}
          >
            <PixelIcon name={m.icon} size={24} />
            <span style={{ fontSize: 12 }}>{m.label}</span>
          </button>
        ))}
      </div>
      )}

      {/* MOBILE VIRTUAL JOYSTICK */}
      {showJoystick && (
        <div
          style={{
            position: 'absolute',
            left: isMobile ? 8 : 16,
            bottom: isShortLandscape ? 48 : isMobile ? 92 : 64,
            pointerEvents: 'auto',
          }}
        >
          <VirtualJoystick onMoveVector={onJoystickMove} />
        </div>
      )}

      {/* BOTTOM-LEFT TỤ KHÍ STATUS PILL + QUICK SOUND TOGGLE */}
      {!erPill.hidden && (
      <div
        className={erPill.className}
        style={{
          position: 'absolute',
          left: isMobile ? 8 : 12,
          bottom: isShortLandscape ? 8 : isMobile ? 50 : 14,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          pointerEvents: 'auto',
          ...erPill.style,
        }}
      >
        <button
          className="px-box px-box-jade"
          onClick={() => {
            sfx.click();
            onToggleMeditate();
          }}
          title="Bấm để bật/tắt Ngồi Thiền Tụ Khí"
          style={{
            padding: isMobile ? '5px 8px' : '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? 4 : 8,
            cursor: 'pointer',
            color: '#eef3ff',
          }}
        >
          <span
            className={self.meditating || self.autoCultivate ? 'anim-pulse-dot' : ''}
            style={{
              width: 8,
              height: 8,
              background: self.meditating || self.autoCultivate ? '#3ec79a' : '#64748b',
              display: 'inline-block',
            }}
          />
          <span style={{ fontSize: isMobile ? 11 : 14, fontWeight: 700, color: '#96ffe0' }}>
            Tụ Khí: +{Math.round(self.qiPerSec * self.qiMultiplier)}/s
          </span>
          <span style={{ fontSize: isMobile ? 11 : 14, fontWeight: 700, color: '#f5c451' }}>x{self.qiMultiplier}</span>
        </button>

        <button
          className="px-btn"
          style={{ padding: isMobile ? '5px 7px' : '8px 10px', borderColor: sfxEnabled ? '#3ec79a' : '#5d6b8f' }}
          onClick={onToggleSfxQuick}
          title="Bật/Tắt Âm Thanh & Nhạc Nền"
        >
          <PixelIcon name={sfxEnabled ? 'sound_on' : 'sound_off'} size={isMobile ? 13 : 16} />
        </button>
        <button
          className="px-btn"
          style={{
            padding: isMobile ? '5px 7px' : '8px 10px',
            borderColor: isFs ? '#f5c451' : '#5d6b8f',
            fontSize: isMobile ? 11 : 13,
            lineHeight: 1,
          }}
          onClick={() => {
            sfx.click();
            void toggleAppFullscreen().then((active) => {
              setIsFs(active);
              if (active && isIosNeedsPwaHint()) {
                setIosHintOpen(true);
              }
            });
          }}
          title={isFs ? 'Thoát Toàn Màn Hình' : 'Mở Toàn Màn Hình'}
        >
          {isFs ? 'THOÁT FS' : 'FS'}
        </button>
      </div>
      )}

      {/* 1-TAP BACKROOMS LEVEL 0 INTERACTION PROMPT (Almond Water / Exit Anomaly) */}
      {self.worldId === 'backrooms_l0' && backroomsNearby && !activeModal && !chatExpanded && onBackroomsAction && (
        <div
          style={{
            position: 'absolute',
            bottom: isCompactPortrait ? 52 : isShortLandscape ? 48 : 62,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 25,
            pointerEvents: 'auto',
          }}
        >
          <button
            className="px-btn px-btn-gold"
            onClick={() => onBackroomsAction()}
            style={{
              padding: isMobile ? '6px 14px' : '8px 18px',
              fontSize: isMobile ? 12 : 14,
              fontWeight: 700,
              gap: 6,
              whiteSpace: 'nowrap',
              background: backroomsNearby.kind === 'exit' ? '#f5f2dc' : '#242011',
              color: backroomsNearby.kind === 'exit' ? '#171408' : '#f4e99e',
              borderColor: backroomsNearby.kind === 'exit' ? '#ffffff' : '#dfd280',
              boxShadow: '0 4px 0 #121006, 0 0 20px rgba(236, 224, 146, 0.48)',
            }}
          >
            <PixelIcon name={backroomsNearby.kind === 'exit' ? 'key' : backroomsNearby.kind === 'hollow_npc' ? 'chat' : 'flask'} size={15} />
            <span>[E] {backroomsNearby.label}</span>
          </button>
        </div>
      )}

      {/* 1-TAP NEARBY NPC INTERACTION PROMPT (Mobile & Desktop friendly!) */}
      {nearbyNpc && !activeModal && !chatExpanded && onInteractNpc && (
        <div
          style={{
            position: 'absolute',
            bottom: isCompactPortrait ? 52 : isShortLandscape ? 48 : 62,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 24,
            pointerEvents: 'auto',
          }}
        >
          <button
            className="px-btn px-btn-gold anim-gold-ready"
            onClick={() => {
              sfx.click();
              onInteractNpc(nearbyNpc);
            }}
            style={{
              padding: isMobile ? '6px 14px' : '8px 18px',
              fontSize: isMobile ? 12 : 14,
              fontWeight: 700,
              gap: 6,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 0 #1a1204, 0 0 18px rgba(245, 196, 81, 0.45)',
            }}
          >
            <PixelIcon name={nearbyNpc.kind === 'ss2_key_drop' ? 'key' : 'chat'} size={15} />
            <span>
              {nearbyNpc.kind === 'ss2_key_drop'
                ? 'Nhặt: Chìa Khóa SS2!'
                : `Nói Chuyện: ${nearbyNpc.name}`}
            </span>
          </button>
        </div>
      )}

      {/* BOTTOM-CENTER CHAT (DEAD-CENTERED VIA LEFT/RIGHT MARGIN AUTO — NEVER SHIFTS!) */}
      {!erChat.hidden && (!focusMode || chatExpanded) && (!chatExpanded ? (
        <div
          className={`px-box px-box-gold ${erChat.className}`}
          onClick={() => {
            sfx.click();
            setChatExpanded(true);
            setUnread(0);
          }}
          style={{
            position: 'absolute',
            bottom: isMobile ? 8 : 14,
            left: 0,
            right: 0,
            margin: '0 auto',
            width: isCompactPortrait
              ? 'calc(100% - 16px)'
              : isShortLandscape
                ? 'min(320px, calc(100% - 440px))'
                : 'min(480px, calc(100% - 520px))',
            maxWidth: 480,
            padding: isMobile ? '6px 10px' : '8px 12px',
            pointerEvents: 'auto',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            zIndex: 18,
            ...erChat.style,
          }}
        >
          <PixelIcon name="chat" size={16} />
          <span className="px-tag" style={{ color: '#62c4ff', borderColor: '#3a78ad', flexShrink: 0 }}>
            Thế Giới
          </span>
          <span
            style={{
              flex: 1,
              fontSize: isMobile ? 12 : 13,
              color: '#dde5f7',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {latestWorldChat ? `${latestWorldChat.senderName}: ${latestWorldChat.text}` : 'Chưa có lời nhắn...'}
          </span>
          {unread > 0 && (
            <span style={{ background: '#de4c5e', color: '#fff', fontSize: 11, fontWeight: 700, padding: '1px 6px' }}>
              {unread}
            </span>
          )}
          <span style={{ color: '#9aa8c7', fontSize: 13 }}>^</span>
        </div>
      ) : (
        <div
          className="px-box px-box-gold anim-slide-up"
          style={{
            position: 'absolute',
            bottom: isMobile ? 8 : 18,
            left: 0,
            right: 0,
            margin: '0 auto',
            width: 'min(520px, calc(100% - 16px))',
            padding: isMobile ? 10 : 12,
            pointerEvents: 'auto',
            zIndex: 45,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 8, flexWrap: 'wrap' }}>
            {(
              [
                ['world', 'Thế Giới'],
                ['sect', 'Tông Môn'],
                ['party', 'Đội'],
                ['system', 'Hệ Thống'],
              ] as [ChatChannel, string][]
            ).map(([ch, label]) => (
              <button
                key={ch}
                className={`px-btn ${chatTab === ch ? 'px-btn-gold' : ''}`}
                style={{ padding: isMobile ? '3px 7px' : '4px 10px', fontSize: isMobile ? 11 : 12 }}
                onClick={() => {
                  sfx.click();
                  setChatTab(ch);
                }}
              >
                {label}
              </button>
            ))}
            <button
              className="px-btn"
              style={{ marginLeft: 'auto', padding: isMobile ? '3px 7px' : '4px 10px', fontSize: isMobile ? 11 : 12 }}
              onClick={() => {
                sfx.click();
                setChatExpanded(false);
              }}
            >
              Thu gọn v
            </button>
          </div>

          <div
            ref={chatScrollRef}
            style={{
              height: isMobile ? 155 : 190,
              overflowY: 'auto',
              background: 'rgba(8, 11, 20, 0.78)',
              border: '2px solid #26314f',
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {filteredChats.map((msg) => (
              <div key={msg.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: isMobile ? 12 : 13 }}>
                <span className="px-tag" style={{ color: msg.realmColor, borderColor: msg.realmColor, flexShrink: 0, fontSize: 10 }}>
                  {msg.realmTag}
                </span>
                <div style={{ flex: 1, lineHeight: 1.35, color: msg.channel === 'system' ? '#f5c451' : '#eef3ff', minWidth: 0, wordBreak: 'break-word' }}>
                  {msg.channel !== 'system' && <strong style={{ color: '#fff' }}>{msg.senderName}: </strong>}
                  <span>{msg.text}</span>
                </div>
                <span style={{ fontSize: 10, color: '#6b7a9e', flexShrink: 0 }}>{msg.timestamp}</span>
              </div>
            ))}
          </div>

          {/* Quick Emote Chips (Pops pixel bubble over player head!) */}
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
            {QUICK_EMOTES.map((em) => (
              <button
                key={em}
                type="button"
                className="px-btn"
                style={{ padding: '2px 6px', fontSize: 10, borderColor: '#3a4a78', color: '#ffe28a' }}
                onClick={() => {
                  sfx.click();
                  onSendChat(chatTab === 'system' ? 'world' : chatTab, em);
                }}
              >
                {em}
              </button>
            ))}
          </div>

          <form onSubmit={submitChat} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Nhập lời nhắn cho đạo hữu..."
              maxLength={160}
              style={{
                flex: 1,
                minWidth: 0,
                background: '#0a0e1a',
                border: '2px solid #354166',
                color: '#fff',
                padding: '7px 9px',
                fontSize: 13,
                outline: 'none',
              }}
            />
            <button type="submit" className="px-btn px-btn-gold" style={{ padding: '6px 14px', fontSize: 13, flexShrink: 0 }}>
              Gửi
            </button>
          </form>
        </div>
      ))}

      {/* BOTTOM-RIGHT ERGONOMIC THUMB-ARC SKILL CLUSTER (Guaranteed 0px Overlap on Mobile!) */}
      {(() => {
        const atkSize = isShortLandscape ? 58 : isMobile ? 68 : 84;
        const skSize = isShortLandscape ? 46 : isMobile ? 52 : 62;
        const radius = isShortLandscape ? 94 : isMobile ? 110 : 132;
        const arcLayout: { slot: SkillSlotId; icon: string; angleDeg: number }[] = [
          {
            slot: 's2',
            icon:
              self.weaponId === 'hoa'
                ? 'brush'
                : self.weaponId === 'guitar'
                ? 'guitar_note'
                : self.weaponId === 'ngoclong'
                ? 'jade_dragon'
                : self.weaponId === 'spacium'
                ? 'spacium_beam'
                : self.weaponId === 'bass'
                ? 'bass_amp'
                : self.weaponId === 'co_than_an'
                ? 'trigram'
                : self.weaponId === 'huyet_bai'
                ? 'fire'
                : 'loiphap',
            angleDeg: 180,
          },
          {
            slot: 's4',
            icon:
              self.weaponId === 'hoa'
                ? 'brush'
                : self.weaponId === 'guitar'
                ? 'guitar_star'
                : self.weaponId === 'ngoclong'
                ? 'jade_dragon'
                : self.weaponId === 'spacium'
                ? 'spacium_beam'
                : self.weaponId === 'bass'
                ? 'bass_amp'
                : self.weaponId === 'co_than_an' || self.weaponId === 'huyet_bai'
                ? 'dragon'
                : 'vankiem',
            angleDeg: 148,
          },
          {
            slot: 's1',
            icon:
              self.weaponId === 'guitar' || self.weaponId === 'bass'
                ? 'guitar_note'
                : self.weaponId === 'ngoclong'
                ? 'jade_lotus'
                : self.weaponId === 'co_than_an'
                ? 'moon'
                : 'hothe',
            angleDeg: 116,
          },
          {
            slot: 's3',
            icon: self.weaponId === 'ngoclong' ? 'jade_lotus' : self.weaponId === 'co_than_an' ? 'fire' : 'danhoi',
            angleDeg: 84,
          },
        ];
        const clusterW = Math.round(atkSize / 2 + radius + skSize / 2 + 12);
        const clusterH = Math.round(atkSize / 2 + radius + skSize / 2 + (self.weaponId === 'hoa' ? (isShortLandscape ? 58 : 72) : isShortLandscape ? 32 : 40));
        const inkPalette = ['#141824', '#ff4d6d', '#ffe28a', '#4de8c2', '#c37dff'];
        const healBtnSize = isShortLandscape ? 46 : isMobile ? 52 : 60;

        return (
          <>
            {/* STANDALONE SEPARATE THÂN PHÁP DASH BUTTON */}
            <button
              className={`px-btn skill-arc-btn ${dashCdLeftMs <= 0 ? 'px-btn-gold' : ''}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onDash?.();
              }}
              title="Thân Pháp Lướt Né (Phím K) — Miễn nhiễm sát thương 0.4s & dễ kích hoạt Né Hoàn Hảo"
              style={{
                position: 'absolute',
                ...(isCompactPortrait
                  ? {
                      left: 10 + healBtnSize + 8,
                      bottom: showJoystick ? 184 : 58,
                    }
                  : {
                      right: Math.round((isMobile ? 8 : 14) + atkSize / 2 + radius + skSize / 2 + (isMobile ? 16 : 24) + healBtnSize + 8),
                      bottom: isShortLandscape ? 8 : 14,
                    }),
                width: healBtnSize,
                height: healBtnSize,
                flexDirection: 'column',
                padding: 3,
                gap: 1,
                borderColor: dashCdLeftMs <= 0 ? '#72ffe0' : '#475569',
                boxShadow: '0 4px 10px rgba(0, 0, 0, 0.65)',
                pointerEvents: 'auto',
                zIndex: 22,
              }}
            >
              <PixelIcon name="dash" size={isShortLandscape ? 16 : isMobile ? 18 : 22} />
              <span style={{ fontSize: isShortLandscape ? 8 : isMobile ? 9 : 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
                Lướt
              </span>
              {!isMobile && (
                <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 8, color: '#96ffe0' }}>K</span>
              )}
              {dashCdLeftMs > 0 && (
                <div className="skill-cd-overlay">
                  {(dashCdLeftMs / 1000).toFixed(1)}s
                </div>
              )}
            </button>

            {/* STANDALONE SEPARATE QUICK-HEAL POTION BUTTON (Never overlaps any skill button!) */}
            <button
              className={`px-btn skill-arc-btn ${totalHealPotions > 0 ? 'px-btn-jade' : ''}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onQuickHeal?.();
              }}
              title="Hồi Máu"
              style={{
                position: 'absolute',
                ...(isCompactPortrait
                  ? {
                      left: 10,
                      bottom: showJoystick ? 184 : 58,
                    }
                  : {
                      right: Math.round((isMobile ? 8 : 14) + atkSize / 2 + radius + skSize / 2 + (isMobile ? 16 : 24)),
                      bottom: isShortLandscape ? 8 : 14,
                    }),
                width: healBtnSize,
                height: healBtnSize,
                flexDirection: 'column',
                padding: 3,
                gap: 1,
                borderColor:
                  healLockedLeftMs > 0
                    ? '#d946ef'
                    : totalHealPotions <= 0
                      ? '#475569'
                      : hpPct <= 45
                        ? '#ff4260'
                        : '#52e8b8',
                borderWidth: healLockedLeftMs > 0 || (hpPct <= 45 && totalHealPotions > 0) ? 3 : 2,
                boxShadow:
                  healLockedLeftMs > 0
                    ? '0 0 14px rgba(217, 70, 239, 0.85)'
                    : hpPct <= 45 && totalHealPotions > 0 && healCdLeftMs === 0
                      ? '0 0 14px rgba(255, 66, 96, 0.85)'
                      : '0 4px 10px rgba(0, 0, 0, 0.65)',
                pointerEvents: 'auto',
                zIndex: 22,
              }}
            >
              <PixelIcon name={healLockedLeftMs > 0 ? 'skull' : 'luyendan'} size={isShortLandscape ? 16 : isMobile ? 18 : 22} />
              <span style={{ fontSize: isShortLandscape ? 8 : isMobile ? 9 : 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
                {healLockedLeftMs > 0 ? 'Bị Khóa' : totalHealPotions > 0 ? `Hồi x${totalHealPotions}` : 'Hết'}
              </span>
              {!isMobile && (
                <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 9, color: '#d1fae5' }}>Q</span>
              )}
              {(healLockedLeftMs > 0 || healCdLeftMs > 0) && (
                <div className="skill-cd-overlay" style={healLockedLeftMs > 0 ? { background: 'rgba(88, 12, 92, 0.88)', color: '#ff85b3', gap: 2 } : undefined}>
                  {healLockedLeftMs > 0 ? (
                    <>
                      <PixelIcon name="lock" size={11} />
                      <span>{Math.ceil(healLockedLeftMs / 1000)}s</span>
                    </>
                  ) : (
                    `${Math.ceil(healCdLeftMs / 1000)}s`
                  )}
                </div>
              )}
            </button>

            <div
              style={{
                position: 'absolute',
                right: isMobile ? 8 : 14,
                bottom: isCompactPortrait ? 52 : isShortLandscape ? 8 : 14,
                width: clusterW,
                height: clusterH,
                pointerEvents: 'none',
              }}
            >
              {/* Stacked Top-Right of Skill Cluster: Brush Bar (Hoạ) + NGỰ KIẾM & TỰ TU */}
              <div
                style={{
                  position: 'absolute',
                  top: self.weaponId === 'hoa' && isShortLandscape ? -14 : 0,
                  right: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-end',
                  gap: 4,
                  pointerEvents: 'none',
                }}
              >
                {self.weaponId === 'hoa' && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      pointerEvents: 'auto',
                      background: 'rgba(10, 14, 26, 0.9)',
                      border: `2px solid ${brushDrawActive ? '#4de8c2' : '#354166'}`,
                      padding: '2px 5px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <button
                      className={`px-btn ${brushDrawActive ? 'px-btn-jade' : 'px-btn-gold'}`}
                      onClick={() => {
                        sfx.click();
                        onToggleBrushDraw();
                      }}
                      title="Bật chế độ vẽ tự do trên bản đồ (Phím B)"
                      style={{ padding: isMobile ? '2px 6px' : '4px 9px', fontSize: isMobile ? 10 : 11, gap: 4, fontFamily: 'var(--font-skill-px)', whiteSpace: 'nowrap' }}
                    >
                      <PixelIcon name="brush" size={12} />
                      <span>{brushDrawActive ? 'VẼ: BẬT' : 'BÚT VẼ'}</span>
                    </button>
                    {inkPalette.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onChangeInkColor(col);
                          if (!brushDrawActive) onToggleBrushDraw();
                        }}
                        title="Chọn màu mực"
                        style={{
                          width: isMobile ? 15 : 18,
                          height: isMobile ? 15 : 18,
                          background: col,
                          border: inkColor === col ? '2px solid #fff' : '2px solid #4a5880',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      />
                    ))}
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    gap: isShortLandscape ? 4 : 6,
                    pointerEvents: 'auto',
                    alignItems: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {comboCount >= 2 && (
                    <span
                      className="px-tag"
                      style={{
                        color: '#ffe27a',
                        borderColor: '#f5c451',
                        background: 'rgba(56, 22, 10, 0.92)',
                        fontSize: isShortLandscape ? 9 : 11,
                        fontWeight: 700,
                      }}
                    >
                      COMBO x{comboCount}
                    </span>
                  )}

                  <button
                    className={`px-btn ${overdriveLeft > 0 ? 'px-btn-crimson' : overdriveCharge >= 100 ? 'px-btn-gold anim-gold-ready' : ''}`}
                    onClick={() => {
                      if (overdriveCharge >= 100 && overdriveLeft <= 0) {
                        sfx.breakthrough();
                        onActivateOverdrive?.();
                      }
                    }}
                    disabled={overdriveCharge < 100 && overdriveLeft <= 0}
                    title="Nộ Khí Thiên Nhân Hợp Nhất (Phím E): +35% Công, -20% Hồi Chiêu trong 10 giây"
                    style={{
                      padding: isShortLandscape ? '2px 5px' : isMobile ? '3px 7px' : '4px 9px',
                      fontSize: isShortLandscape ? 9 : isMobile ? 10 : 11,
                      gap: 4,
                      fontFamily: 'var(--font-skill-px)',
                      whiteSpace: 'nowrap',
                      borderColor: overdriveLeft > 0 ? '#ff4260' : overdriveCharge >= 100 ? '#f5c451' : '#5d6b8f',
                    }}
                  >
                    <PixelIcon name="overdrive" size={isShortLandscape ? 11 : 13} />
                    <span>
                      {overdriveLeft > 0
                        ? `NỘ ${overdriveLeft}s`
                        : overdriveCharge >= 100
                        ? 'BÙNG NỘ [E]'
                        : `NỘ ${overdriveCharge}%`}
                    </span>
                  </button>

                  <button
                    className={`px-btn ${self.autoCultivate ? 'px-btn-jade' : ''}`}
                    onClick={() => {
                      sfx.click();
                      onToggleAuto();
                    }}
                    title="Tự Động Tu Luyện & Đánh Quái (C)"
                    style={{ padding: isShortLandscape ? '2px 5px' : isMobile ? '3px 7px' : '4px 10px', fontSize: isShortLandscape ? 9 : isMobile ? 10 : 11, fontFamily: 'var(--font-skill-px)', whiteSpace: 'nowrap' }}
                  >
                    {self.autoCultivate ? 'TỰ TU: BẬT' : 'TỰ TU: TẮT'}
                  </button>

                  <button
                    className={`px-btn ${self.flying ? 'px-btn-jade' : 'px-btn-gold'}`}
                    onClick={() => {
                      sfx.ngukiem();
                      onToggleFly();
                    }}
                    title="Ngự Kiếm Phi Hành (Space)"
                    style={{ padding: isShortLandscape ? '2px 6px' : isMobile ? '3px 8px' : '4px 10px', fontSize: isShortLandscape ? 9 : isMobile ? 10 : 11, gap: 4, fontFamily: 'var(--font-skill-px)', whiteSpace: 'nowrap' }}
                  >
                    <PixelIcon name="ngukiem" size={isShortLandscape ? 11 : 14} />
                    <span>{self.flying ? 'ĐANG BAY' : 'NGỰ KIẾM'}</span>
                  </button>
                </div>
              </div>

              {/* 4 Fanned Weapon-Specific Skill Buttons (Cleanly spaced, 0px overlap!) */}
              {arcLayout.map(({ slot, icon, angleDeg }) => {
                const sk = weaponDef.skills.find((s) => s.slot === slot)!;
                const readyAt = self.cooldowns[sk.slot] || 0;
                const leftMs = Math.max(0, readyAt - nowTick);
                const cdSec = Math.ceil(leftMs / 1000);
                const cdRatio = Math.min(1, leftMs / sk.cooldownMs);
                const rad = (angleDeg * Math.PI) / 180;
                const cx = atkSize / 2 - Math.cos(rad) * radius;
                const cy = atkSize / 2 + Math.sin(rad) * radius;
                const isJammed = jammedSlot === sk.slot;
                const noMp = !self.godMode && self.mp < sk.mpCost;
                const warnNoMp = lowMpWarnSlot === sk.slot;

                return (
                  <button
                    key={sk.id}
                    className={`px-btn skill-arc-btn ${isJammed ? 'skill-jammed' : ''} ${warnNoMp ? 'vmt-skill-insufficient' : ''}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onCastSkill(sk.slot);
                    }}
                    title={`${sk.name} (${sk.hotkey}) - ${sk.mpCost} LL: ${sk.description}`}
                    style={{
                      position: 'absolute',
                      right: Math.round(cx - skSize / 2),
                      bottom: Math.round(cy - skSize / 2),
                      width: skSize,
                      height: skSize,
                      flexDirection: 'column',
                      padding: 2,
                      gap: 1,
                      borderColor: isJammed || warnNoMp ? '#ff2e88' : leftMs > 0 || noMp ? '#3a466e' : sk.color,
                      opacity: noMp && leftMs === 0 && !warnNoMp ? 0.68 : 1,
                      pointerEvents: 'auto',
                    }}
                  >
                    <PixelIcon name={icon} size={isShortLandscape ? 17 : isMobile ? 19 : 23} />
                    <span style={{ fontSize: isShortLandscape ? 8 : isMobile ? 9 : 10, lineHeight: 1.05, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: warnNoMp ? '#ff859d' : undefined }}>
                      {isJammed ? 'ERR' : warnNoMp ? 'Hết LL' : sk.name}
                    </span>
                    {!isMobile && (
                      <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 9, color: '#9aa8c7' }}>{sk.hotkey}</span>
                    )}
                    {isJammed ? (
                      <div className="skill-cd-overlay" style={{ color: '#ff48b0', fontSize: 11, gap: 2 }}>
                        <PixelIcon name="ban" size={11} />
                        <span>{jammedLeft}s</span>
                      </div>
                    ) : leftMs > 0 ? (
                      <>
                        <div className="skill-cd-bar" style={{ height: `${Math.round((1 - cdRatio) * 100)}%` }} />
                        <div className="skill-cd-overlay" style={{ color: cdHackedLeft > 0 ? '#d8b4fe' : '#f5c451' }}>
                          {cdSec}s
                        </div>
                      </>
                    ) : null}
                  </button>
                );
              })}

              {/* Big Primary Spam Attack Button */}
              <button
                className="px-btn px-btn-gold skill-arc-btn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  onBasicAttack();
                  if (holdAttackRef.current) window.clearInterval(holdAttackRef.current);
                  holdAttackRef.current = window.setInterval(() => {
                    onBasicAttack();
                  }, Math.max(260, weaponDef.basicAttack.cooldownMs));
                }}
                onPointerUp={() => {
                  if (holdAttackRef.current) {
                    window.clearInterval(holdAttackRef.current);
                    holdAttackRef.current = null;
                  }
                }}
                onPointerCancel={() => {
                  if (holdAttackRef.current) {
                    window.clearInterval(holdAttackRef.current);
                    holdAttackRef.current = null;
                  }
                }}
                title={`${weaponDef.basicAttack.name}: ${weaponDef.basicAttack.desc} (Phím J / F)`}
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: atkSize,
                  height: atkSize,
                  flexDirection: 'column',
                  gap: 2,
                  borderColor: weaponDef.accent,
                  borderWidth: 3,
                  pointerEvents: 'auto',
                }}
              >
                <PixelIcon name={`weapon_${weaponDef.id}`} size={isShortLandscape ? 24 : isMobile ? 27 : 33} />
                <span style={{ fontSize: isShortLandscape ? 9 : isMobile ? 10 : 11, fontWeight: 700, whiteSpace: 'nowrap', color: '#1a1204' }}>{weaponDef.basicAttack.name}</span>
              </button>
            </div>
          </>
        );
      })()}
    </div>
  );
};
