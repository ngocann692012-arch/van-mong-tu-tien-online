import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MARKET_POTION_IDS, PVP_ZONES, SKINS, WEAPON_MAP, WORLD_WIDTH, ZONES } from '../../shared/gameData';
import { BR_NOCLIP_SPOT, isInBackroomsNoclipCorner } from '../../shared/backroomsGen';
import type {
  AdminPlayerSummary,
  AntiCheatLogEntry,
  ChatChannel,
  ChatMessage,
  ClientMessage,
  FloatingTextEvent,
  GuidePayload,
  InkStrokeEvent,
  LeaderboardEntry,
  MarketListing,
  PlayerPrivateState,
  PlayerPublicState,
  RecoveryRequestSummary,
  SectInfo,
  SectLeaderboardEntry,
  ServerMessage,
  VfxEvent,
  WorldEntityState,
} from '../../shared/protocol';
import { AuthGate } from './components/AuthGate';
import { GameCanvas, type ChatBubbleEntry, type ForceSyncState, type RemoteMovePacket } from './components/GameCanvas';
import { GameModals } from './components/GameModals';
import type { StoneResultPayload } from './components/MinigamesModal';
import { GlitchDialogueOverlay, NpcDialogueModal } from './components/GlitchAndNpcModal';
import {
  LastBreathOverlay,
  Ss2IntroOverlay,
  TamNguyetKernelTerminalOverlay,
  TamNguyetPhaseDialogueModal,
} from './components/TamNguyetOverlays';
import { FakeBrickBootOverlay } from './components/FakeBrickBootOverlay';
import {
  BackroomsDeathModal,
  BackroomsMimicSubtitle,
  BackroomsNpcLureModal,
} from './components/BackroomsModals';
import {
  resolvePvpSuperTheme,
  type PvpSuperAnimState,
  type PvpSuperTheme,
} from './utils/pvpSuperAnim';
import type { TamNguyetNpcId } from '../../shared/tamNguyetEngine';
import { NativeOsErrorPopups } from './components/NativeOsErrorPopups';
import { HudOverlay, type ModalId } from './components/HudOverlay';
import { NewbieGuideOverlay } from './components/NewbieGuideOverlay';
import { enterMobileFullscreenIfNeeded } from './utils/fullscreen';
import { initAntiCheatSession, sendSignedWs, startAntiCheatMonitor, stopAntiCheatMonitor } from './utils/antiCheat';
import { sfx } from './utils/sfx';

const SESSION_STORAGE_KEY = 'vmtt_session_token';

function loadSavedToken(): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(SESSION_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

export function App() {
  const [token, setToken] = useState<string | null>(loadSavedToken);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [self, setSelf] = useState<PlayerPrivateState | null>(null);
  const [players, setPlayers] = useState<PlayerPublicState[]>([]);
  const [entities, setEntities] = useState<WorldEntityState[]>([]);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [sects, setSects] = useState<SectInfo[]>([]);
  const [market, setMarket] = useState<MarketListing[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [sectLeaderboard, setSectLeaderboard] = useState<SectLeaderboardEntry[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminPlayerSummary[]>([]);
  const [antiCheatLogs, setAntiCheatLogs] = useState<AntiCheatLogEntry[]>([]);
  const [antiCheatSuspects, setAntiCheatSuspects] = useState<AdminPlayerSummary[]>([]);
  const [recoveryRequests, setRecoveryRequests] = useState<RecoveryRequestSummary[]>([]);
  const [inkStrokes, setInkStrokes] = useState<InkStrokeEvent[]>([]);
  const [brushDrawActive, setBrushDrawActive] = useState(false);
  const [inkColor, setInkColor] = useState('#ffe28a');
  const [vfxEvents, setVfxEvents] = useState<VfxEvent[]>([]);
  const [floatingTexts, setFloatingTexts] = useState<FloatingTextEvent[]>([]);
  const [toast, setToast] = useState<{ text: string; tone: string } | null>(null);
  const [activeModal, setActiveModal] = useState<ModalId>(null);
  const [bagInitialTab, setBagInitialTab] = useState<'bag' | 'market'>('bag');
  const [activeNpcDialogue, setActiveNpcDialogue] = useState<'npc_elder' | 'npc_alchemist' | 'npc_merchant' | null>(null);
  const [nearbyNpc, setNearbyNpc] = useState<WorldEntityState | null>(null);
  const [glitchPhase, setGlitchPhase] = useState<'none' | 'corridor_dialogue' | 'blackout' | 'boss_intro' | 'kicked_flash' | 'key_pickup_freeze' | 'clone_split_flash'>('none');
  const [ss2IntroOpen, setSs2IntroOpen] = useState(false);
  const [ss2PhaseDialogueNpc, setSs2PhaseDialogueNpc] = useState<TamNguyetNpcId | null>(null);
  const [ss2RitualVanished, setSs2RitualVanished] = useState<('elder' | 'merchant' | 'alchemist')[]>([]);
  const [lastBreathBanner, setLastBreathBanner] = useState<{ architectName: string; quote: string } | null>(null);
  const [fakeBrickState, setFakeBrickState] = useState<{ commandText: string } | null>(null);
  const [architectWarning, setArchitectWarning] = useState<string | null>(null);
  const [kernelLogs, setKernelLogs] = useState<{ id: string; commandText: string; lines: string[]; kind: string; expiresAt: number }[]>([]);
  const [kickedCommandText, setKickedCommandText] = useState<string>('/kick @player');
  const [activeGuide, setActiveGuide] = useState<GuidePayload | null>(null);
  const [lastStoneResult, setLastStoneResult] = useState<StoneResultPayload | null>(null);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [autoTarget, setAutoTarget] = useState<{ x: number; y: number } | null>(null);
  const [backroomsNoclipCharge, setBackroomsNoclipCharge] = useState(0);
  const [backroomsDropSeq, setBackroomsDropSeq] = useState(0);
  const [backroomsNearby, setBackroomsNearby] = useState<{ kind: 'almond' | 'exit' | 'hollow_npc'; id: string; label: string } | null>(null);
  const [collectedAlmonds, setCollectedAlmonds] = useState<string[]>([]);
  const [backroomsSanityBoostSeq, setBackroomsSanityBoostSeq] = useState(0);
  const [hollowDialogueOpen, setHollowDialogueOpen] = useState(false);
  const [hollowRuptureSeq, setHollowRuptureSeq] = useState(0);
  const [brDeathModalOpen, setBrDeathModalOpen] = useState(false);
  const [brLocalHp, setBrLocalHp] = useState<number | null>(null);
  const [brHealEventSeq, setBrHealEventSeq] = useState(0);
  const [brAttackEvent, setBrAttackEvent] = useState<{ seq: number; damage: number; range: number; isUlt: boolean } | null>(null);
  const [brMimicMsg, setBrMimicMsg] = useState<{ id: number; sender: string; text: string; distorted: boolean } | null>(null);
  const brMimicTimerRef = useRef<number | null>(null);
  const [pvpSuperTrigger, setPvpSuperTrigger] = useState<Omit<PvpSuperAnimState, 'startedAt' | 'durationMs'> | null>(null);
  const lastPvpSuperAtRef = useRef(0);
  const brNoclipRef = useRef({ count: 0, lastAt: 0, dropBusyUntil: 0 });
  const backroomsNearbyRef = useRef<{ kind: 'almond' | 'exit' | 'hollow_npc'; id: string; label: string } | null>(null);
  backroomsNearbyRef.current = backroomsNearby;

  const remoteMovesRef = useRef<Map<string, RemoteMovePacket>>(new Map());
  const chatBubblesRef = useRef<Map<string, ChatBubbleEntry>>(new Map());
  const forceSyncRef = useRef<ForceSyncState | null>(null);

  const [pixelateMap, setPixelateMap] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [bgmEnabled, setBgmEnabled] = useState(true);
  const [showOtherPlayers, setShowOtherPlayers] = useState(true);
  const [showJoystick, setShowJoystick] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 || navigator.maxTouchPoints > 0 : false
  );
  const [joystickVector, setJoystickVector] = useState({ dx: 0, dy: 0 });

  const wsRef = useRef<WebSocket | null>(null);
  const toastTimer = useRef<number | null>(null);
  const tokenRef = useRef<string | null>(token);
  tokenRef.current = token;
  const playerCacheRef = useRef<Map<string, PlayerPublicState>>(new Map());
  const entitiesRef = useRef<WorldEntityState[]>([]);
  entitiesRef.current = entities;
  const livePosRef = useRef<{ x: number; y: number; facing: string }>({ x: 1920, y: 1270, facing: 'down' });
  const castSeqRef = useRef(0);
  const consumedCidsRef = useRef<Map<string, number>>(new Map());
  const lastCutInAtRef = useRef(0);
  const [lowMpWarnSlot, setLowMpWarnSlot] = useState<'s1' | 's2' | 's3' | 's4' | null>(null);
  const [cutInBanner, setCutInBanner] = useState<{
    id: number;
    title: string;
    subtitle: string;
    accent: string;
    portraitUrl?: string;
    skinRow: number;
  } | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [showCutIns, setShowCutIns] = useState(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem('vmt_cutins') !== '0' : true;
    } catch {
      return true;
    }
  });
  const showCutInsRef = useRef(showCutIns);
  showCutInsRef.current = showCutIns;

  const clearSession = useCallback((notifyServer = false) => {
    const oldToken = tokenRef.current;
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    if (notifyServer && oldToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: oldToken }),
      }).catch(() => {});
    }
    wsRef.current?.close();
    wsRef.current = null;
    setToken(null);
    setSelf(null);
    setActiveModal(null);
  }, []);

  const showToast = useCallback((text: string, tone: 'info' | 'gold' | 'error' = 'info') => {
    setToast({ text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const clearSessionRef = useRef(clearSession);
  clearSessionRef.current = clearSession;

  const sendMsg = useCallback((msg: ClientMessage) => {
    sendSignedWs(wsRef.current, msg as unknown as Record<string, unknown>);
  }, []);

  const selfRef = useRef<PlayerPrivateState | null>(null);
  selfRef.current = self;
  const lastBasicAtRef = useRef(0);
  const skillTapGuardRef = useRef<Record<string, number>>({});

  const registerBackroomsCornerSpam = useCallback((weight: number) => {
    const cur = selfRef.current;
    if (!cur || cur.worldId !== 'sect') return;
    const now = Date.now();
    if (now < brNoclipRef.current.dropBusyUntil) return;
    if (now - brNoclipRef.current.lastAt < 200) return;
    const inCorner =
      isInBackroomsNoclipCorner(livePosRef.current.x, livePosRef.current.y) ||
      isInBackroomsNoclipCorner(cur.x, cur.y);
    if (!inCorner) {
      if (brNoclipRef.current.count > 0) {
        brNoclipRef.current.count = 0;
        setBackroomsNoclipCharge(0);
      }
      return;
    }
    if (now - brNoclipRef.current.lastAt > BR_NOCLIP_SPOT.windowMs) {
      brNoclipRef.current.count = 0;
    }
    const nextCount = brNoclipRef.current.count + weight;
    brNoclipRef.current.count = nextCount;
    brNoclipRef.current.lastAt = now;
    if (nextCount >= BR_NOCLIP_SPOT.requiredCasts) {
      brNoclipRef.current.count = 0;
      brNoclipRef.current.dropBusyUntil = now + 4500;
      setBackroomsNoclipCharge(0);
      setActiveModal(null);
      setActiveNpcDialogue(null);
      setCollectedAlmonds([]);
      setBackroomsNearby(null);
      sfx.backroomsNoclip('fall');
      setBackroomsDropSeq((s) => s + 1);
    } else {
      sfx.backroomsNoclip('charge');
      setBackroomsNoclipCharge(Math.min(BR_NOCLIP_SPOT.requiredCasts, Math.round(nextCount * 10) / 10));
    }
  }, []);

  const dispatchOptimisticVfx = useCallback(
    (cur: PlayerPrivateState, skillId: string, cid: string, isBasic: boolean) => {
      const px = livePosRef.current.x || cur.x;
      const py = livePosRef.current.y || cur.y;
      const wDef = WEAPON_MAP[cur.weaponId || 'kiem'] || WEAPON_MAP.kiem;
      const facing = livePosRef.current.facing || cur.facing || 'right';
      const fallbackAng = facing === 'left' ? Math.PI : facing === 'up' ? -Math.PI / 2 : facing === 'down' ? Math.PI / 2 : 0;
      const nearHostile = entitiesRef.current.find(
        (e) =>
          e.worldId === cur.worldId &&
          e.respawnAt <= Date.now() &&
          e.hp > 0 &&
          (e.kind === 'dummy' || e.kind === 'demon_beast' || e.kind === 'trial_boss' || e.kind === 'tower_boss' || e.kind === 'world_boss' || e.kind === 'unknown_boss' || e.kind === 'tam_nguyet_boss') &&
          Math.hypot(e.x - px, e.y - py) <= 460
      );
      let nearPvpEnemy: PlayerPublicState | undefined;
      if (!nearHostile && cur.worldId === 'pvp') {
        let bestD = 560;
        for (const pl of playerCacheRef.current.values()) {
          if (pl.id === cur.id || pl.worldId !== 'pvp' || pl.godMode) continue;
          const d = Math.hypot(pl.x - px, pl.y - py);
          if (d <= bestD) {
            bestD = d;
            nearPvpEnemy = pl;
          }
        }
      }
      const lockTarget = nearHostile || nearPvpEnemy;
      const ang = lockTarget ? Math.atan2(lockTarget.y - py, lockTarget.x - px) : fallbackAng;
      const tx = lockTarget ? lockTarget.x : Math.round(px + Math.cos(ang) * (isBasic ? 190 : 240));
      const ty = lockTarget ? lockTarget.y : Math.round(py + Math.sin(ang) * (isBasic ? 190 : 240));
      const resolvedSkillId = isBasic ? `basic_${wDef.id}` : wDef.skills.find((s) => s.slot === skillId)?.id || skillId;
      let kind: VfxEvent['kind'] = wDef.basicAttack.vfx;
      if (!isBasic) {
        const sk = wDef.skills.find((s) => s.slot === skillId);
        if (sk) {
          if (sk.slot === 's1') {
            kind = cur.skinId === 'special_vuonglam' ? 'vl_ma_tran' : cur.skinId === 'special_huyetnhan' ? 'huyet_lien' : 'hothe';
          } else if (sk.slot === 's2') {
            kind = cur.skinId === 'special_vuonglam' ? 'vl_huyet_an' : cur.skinId === 'special_huyetnhan' ? 'huyet_an' : cur.skinId === 'special_ultraman' ? 'ultraman_pillar' : cur.skinId === 'special_mio' ? 'mio_amp_drop' : 'loiphap';
          } else if (sk.slot === 's3') {
            kind = cur.skinId === 'special_vuonglam' ? 'vl_vuc_tham' : cur.skinId === 'special_huyetnhan' ? 'vuc_huyet' : 'danhoi';
          } else {
            kind = wDef.id === 'dao' ? 'dao_whirl' : wDef.id === 'thuong' ? 'thuong_barrage' : wDef.id === 'phap' ? 'phap_meteor' : wDef.id === 'cung' ? 'cung_rain' : wDef.id === 'quat' ? 'quat_tornado' : wDef.id === 'hoa' ? 'hoa_dragon' : cur.skinId === 'special_vuonglam' ? 'vl_huyet_long' : cur.skinId === 'special_huyetnhan' ? 'than_long' : cur.skinId === 'special_ultraman' ? 'ultraman_beam' : cur.skinId === 'special_mio' ? 'mio_amp_drop' : cur.skinId === 'special_thanhhuyen' ? 'ngoclong_ulti' : cur.skinId === 'admin_yui' ? 'guitar_encore' : 'vankiem';
          }
        }
      }
      const isCastCenter = isBasic || kind === 'vl_huyet_long' || kind === 'than_long' || kind === 'ngoclong_ulti' || kind === 'ultraman_beam' || kind === 'mio_amp_drop' || kind === 'guitar_encore' || kind === 'vankiem' || kind === 'dao_whirl' || kind === 'quat_tornado' || kind === 'hothe' || kind === 'danhoi' || kind === 'vl_ma_tran' || kind === 'vl_vuc_tham' || kind === 'huyet_lien' || kind === 'vuc_huyet';
      const optVfx: VfxEvent = {
        id: cid,
        cid,
        worldId: cur.worldId,
        ownerId: cur.worldId === 'trial' ? cur.id : undefined,
        kind,
        skillId: resolvedSkillId,
        casterSkinId: cur.skinId,
        x: isCastCenter ? px : tx,
        y: isCastCenter ? py : ty,
        tx: isCastCenter ? tx : px,
        ty: isCastCenter ? ty : py,
        color: wDef.accent,
        radius: skillId === 's4' ? 320 : 145,
        angle: ang,
      };
      consumedCidsRef.current.set(cid, Date.now());
      setVfxEvents([optVfx]);
      if (!isBasic && skillId === 's4' && showCutIns) {
        const sk = wDef.skills.find((s) => s.slot === 's4');
        const skinDef = SKINS.find((s) => s.id === cur.skinId) || SKINS[0];
        if (cur.worldId === 'pvp' && Date.now() - lastPvpSuperAtRef.current > 3200) {
          lastPvpSuperAtRef.current = Date.now();
          setPvpSuperTrigger({
            id: ++castSeqRef.current,
            theme: resolvePvpSuperTheme(cur.skinId, kind, resolvedSkillId),
            casterX: px,
            casterY: py,
            targetX: tx,
            targetY: ty,
            angle: ang,
            skillName: sk?.name || 'TUYỆT KỸ',
            casterName: cur.name,
            casterSkinId: cur.skinId,
            accent: wDef.accent,
            isOpponent: false,
          });
        } else if (cur.worldId !== 'pvp' && Date.now() - lastCutInAtRef.current > 1400) {
          lastCutInAtRef.current = Date.now();
          const skinIdx = Math.max(0, SKINS.findIndex((s) => s.id === cur.skinId));
          setCutInBanner({
            id: Date.now(),
            title: sk?.name || 'TUYỆT KỸ',
            subtitle: `${cur.name} · ${skinDef.label}`,
            accent: wDef.accent,
            portraitUrl: skinDef.portraitUrl,
            skinRow: skinIdx,
          });
          window.setTimeout(() => setCutInBanner(null), 920);
        }
      }
    },
    [showCutIns]
  );

  const triggerBasicAttack = useCallback(() => {
    const cur = selfRef.current;
    if (!cur) return;
    const now = Date.now();
    const minCd = Math.max(180, (WEAPON_MAP[cur.weaponId || 'kiem']?.basicAttack.cooldownMs || 320) - 30);
    if (!cur.godMode && now - lastBasicAtRef.current < minCd) return;
    lastBasicAtRef.current = now;
    const cid = `b_${++castSeqRef.current}`;
    dispatchOptimisticVfx(cur, 'basic', cid, true);
    sfx.basicSlash(cur.weaponId);
    sendMsg({ type: 'basic_attack', cid });
    if (cur.worldId === 'backrooms_l0') {
      const wDef = WEAPON_MAP[cur.weaponId || 'kiem'] || WEAPON_MAP.kiem;
      setBrAttackEvent({
        seq: castSeqRef.current,
        damage: Math.max(1800, Math.round((cur.combatPower || 20000) * 0.42)),
        range: wDef.basicAttack.range || 280,
        isUlt: false,
      });
    }
    registerBackroomsCornerSpam(0.5);
  }, [dispatchOptimisticVfx, registerBackroomsCornerSpam, sendMsg]);

  const triggerDash = useCallback(() => {
    const cur = selfRef.current;
    if (!cur) return;
    const now = Date.now();
    if (!cur.godMode && (cur.cooldowns?.['dash'] || 0) > now) return;
    sfx.ngukiem();
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(10); } catch { /* ignore */ }
    }
    sendMsg({ type: 'dash' });
  }, [sendMsg]);

  const triggerCastSkill = useCallback(
    (skillId: 's1' | 's2' | 's3' | 's4') => {
      const cur = selfRef.current;
      if (!cur) return;
      // Always allow spamming skills in the bottom-left Sect corner to destabilize reality & noclip into Level 0!
      if (cur.worldId === 'sect') {
        registerBackroomsCornerSpam(1);
      }
      const now = Date.now();
      const wDef = WEAPON_MAP[cur.weaponId || 'kiem'] || WEAPON_MAP.kiem;
      const sk = wDef.skills.find((s) => s.slot === skillId);
      if (!cur.godMode) {
        if ((cur.cooldowns?.[skillId] || 0) > now) return;
        if (now - (skillTapGuardRef.current[skillId] || 0) < 250) return;
        if (sk && cur.mp < sk.mpCost) {
          sfx.lowMp();
          setLowMpWarnSlot(skillId);
          window.setTimeout(() => setLowMpWarnSlot((prev) => (prev === skillId ? null : prev)), 320);
          return;
        }
      }
      skillTapGuardRef.current[skillId] = now;
      const cid = `s_${++castSeqRef.current}`;
      dispatchOptimisticVfx(cur, skillId, cid, false);
      sfx.skill(skillId, cur.weaponId);
      if (skillId === 's4' && typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(18); } catch { /* ignore */ }
      }
      sendMsg({ type: 'cast_skill', skillId, cid });
      if (cur.worldId === 'backrooms_l0') {
        if (skillId === 's3') {
          setBrHealEventSeq((s) => s + 1);
        } else {
          const mult = skillId === 's4' ? 2.4 : skillId === 's2' ? 1.4 : 0.95;
          setBrAttackEvent({
            seq: castSeqRef.current,
            damage: Math.max(3500, Math.round((cur.combatPower || 20000) * mult)),
            range: skillId === 's4' ? 420 : 340,
            isUlt: skillId === 's4',
          });
        }
      }
    },
    [dispatchOptimisticVfx, registerBackroomsCornerSpam, sendMsg]
  );

  // Switch BGM automatically between peaceful Sect pentatonic, Glitch Slowcore, SS2 Reversed Horror, and Backrooms 60Hz Hum!
  useEffect(() => {
    const inBackroomsAudio = self?.worldId === 'backrooms_l0';
    const inSs2Audio = !inBackroomsAudio && (self?.worldId === 'ss2' || ss2IntroOpen || Boolean(ss2PhaseDialogueNpc));
    const inGlitchAudio =
      !inBackroomsAudio &&
      !inSs2Audio &&
      (self?.worldId === 'glitch' ||
        glitchPhase === 'corridor_dialogue' ||
        glitchPhase === 'blackout' ||
        glitchPhase === 'boss_intro');
    sfx.setBackroomsAmbience(Boolean(inBackroomsAudio));
    sfx.setSs2BgmMode(Boolean(inSs2Audio));
    sfx.setGlitchBgmMode(Boolean(inGlitchAudio));
  }, [self?.worldId, glitchPhase, ss2IntroOpen, ss2PhaseDialogueNpc]);

  useEffect(() => {
    if (backroomsNoclipCharge <= 0) return;
    const t = window.setTimeout(() => {
      if (Date.now() - brNoclipRef.current.lastAt >= BR_NOCLIP_SPOT.windowMs - 100) {
        brNoclipRef.current.count = 0;
        setBackroomsNoclipCharge(0);
      }
    }, BR_NOCLIP_SPOT.windowMs);
    return () => window.clearTimeout(t);
  }, [backroomsNoclipCharge]);

  useEffect(() => {
    if (!token) return;
    let disposed = false;
    let receivedInit = false;
    let reconnectTimer: number | null = null;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const APP_CLIENT_REV = '20261228-v27';

const ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}&cv=${APP_CLIENT_REV}`);
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as ServerMessage;
        switch (msg.type) {
          case 'init':
            if (msg.clientRev && msg.clientRev !== APP_CLIENT_REV) {
              try {
                const reloadKey = `vmt_reloaded_${msg.clientRev}`;
                if (!window.sessionStorage.getItem(reloadKey)) {
                  window.sessionStorage.setItem(reloadKey, '1');
                  window.location.reload();
                  return;
                }
              } catch {
                // ignore
              }
            }
            receivedInit = true;
            remoteMovesRef.current.clear();
            setNearbyNpc(null);
            livePosRef.current = { x: msg.self.x, y: msg.self.y, facing: msg.self.facing };
            playerCacheRef.current.clear();
            for (const pl of msg.players) playerCacheRef.current.set(pl.id, pl);
            setSelf(msg.self);
            setPlayers(msg.players);
            setEntities(msg.entities);
            setChats(msg.chats);
            setSects(msg.sects);
            setMarket(msg.market);
            setLeaderboard(msg.leaderboard || []);
            setInkStrokes(msg.inkStrokes || []);
            initAntiCheatSession(msg.acSalt, msg.self.role === 'admin');
            if (msg.self.role !== 'admin') {
              startAntiCheatMonitor((kind, detail) => {
                sendSignedWs(ws, { type: 'ac_violation', kind, detail });
              });
            }
            if (msg.self.role === 'admin') {
              sendSignedWs(ws, { type: 'admin_get_accounts' });
              sendSignedWs(ws, { type: 'admin_get_anticheat' });
            } else {
              try {
                const seenKey = `vmt_guide_done_${msg.self.id}`;
                if (!window.localStorage.getItem(seenKey)) {
                  setActiveGuide({ mode: 'full', stepIndex: 0 });
                }
              } catch {
                // ignore storage access issues
              }
            }
            if (msg.offlineReport) {
              showToastRef.current(
                `Tu luyện ngoại tuyến ${Math.floor(msg.offlineReport.seconds / 60)} phút: +${msg.offlineReport.tuViGained} Tu Vi!`,
                'gold'
              );
            }
            break;
          case 'player_move':
            remoteMovesRef.current.set(msg.id, msg);
            break;
          case 'force_sync':
            remoteMovesRef.current.clear();
            livePosRef.current = { x: msg.x, y: msg.y, facing: livePosRef.current.facing };
            setSelf((prev) => (prev ? { ...prev, worldId: msg.worldId, x: msg.x, y: msg.y } : prev));
            forceSyncRef.current = {
              worldId: msg.worldId,
              x: msg.x,
              y: msg.y,
              nonce: (forceSyncRef.current?.nonce || 0) + 1,
            };
            break;
          case 'kicked':
            showToastRef.current(msg.reason, 'error');
            window.alert(msg.reason);
            clearSessionRef.current(false);
            break;
          case 'tick': {
            livePosRef.current = {
              x: msg.self.x,
              y: msg.self.y,
              facing: msg.self.facing || livePosRef.current.facing,
            };
            setSelf((prev) => (prev ? ({ ...prev, ...msg.self } as PlayerPrivateState) : (msg.self as PlayerPrivateState)));
            const aliveIds = new Set<string>();
            const mergedPlayers: PlayerPublicState[] = [];
            for (const pl of msg.players) {
              aliveIds.add(pl.id);
              const existing = playerCacheRef.current.get(pl.id);
              const merged = existing ? ({ ...existing, ...pl } as PlayerPublicState) : (pl as PlayerPublicState);
              playerCacheRef.current.set(pl.id, merged);
              mergedPlayers.push(merged);
            }
            for (const cachedId of playerCacheRef.current.keys()) {
              if (!aliveIds.has(cachedId)) playerCacheRef.current.delete(cachedId);
            }
            setPlayers(mergedPlayers);
            setEntities(msg.entities);
            if (msg.vfx && msg.vfx.length) {
              const nowC = Date.now();
              for (const [k, ts] of consumedCidsRef.current.entries()) {
                if (nowC - ts > 6000) consumedCidsRef.current.delete(k);
              }
              const freshVfx = msg.vfx.filter((v) => !(v.cid && consumedCidsRef.current.has(v.cid)));
              if (freshVfx.length > 0) {
                setVfxEvents(freshVfx);
              }
              for (const v of freshVfx) {
                if (v.worldId && v.worldId !== msg.self.worldId) continue;
                // Trigger real-time 60fps animated Super-Move choreography when an opponent casts Ultimate in PvP!
                if (
                  msg.self.worldId === 'pvp' &&
                  showCutInsRef.current &&
                  !v.skillId?.startsWith('basic_') &&
                  nowC - lastPvpSuperAtRef.current > 3200 &&
                  (v.kind === 'vl_huyet_long' ||
                    v.kind === 'than_long' ||
                    v.kind === 'ngoclong_ulti' ||
                    v.kind === 'ultraman_beam' ||
                    v.kind === 'guitar_encore' ||
                    v.kind === 'mio_amp_drop' ||
                    v.kind === 'vankiem' ||
                    v.kind === 'dao_whirl' ||
                    v.kind === 'thuong_barrage' ||
                    v.kind === 'phap_meteor' ||
                    v.kind === 'cung_rain' ||
                    v.kind === 'quat_tornado' ||
                    v.skillId === 'giang_son_nhu_hoa')
                ) {
                  lastPvpSuperAtRef.current = nowC;
                  const nearestCaster = mergedPlayers.find(
                    (pl) => pl.id !== msg.self.id && Math.hypot(pl.x - v.x, pl.y - v.y) < 360
                  );
                  const cWep = WEAPON_MAP[nearestCaster?.weaponId || 'kiem'] || WEAPON_MAP.kiem;
                  const ultSk = cWep.skills.find((s) => s.slot === 's4');
                  const cx = nearestCaster?.x ?? v.x;
                  const cy = nearestCaster?.y ?? v.y;
                  const tx = v.tx ?? msg.self.x;
                  const ty = v.ty ?? msg.self.y;
                  setPvpSuperTrigger({
                    id: ++castSeqRef.current,
                    theme: resolvePvpSuperTheme(v.casterSkinId || nearestCaster?.skinId, v.kind, v.skillId),
                    casterX: cx,
                    casterY: cy,
                    targetX: tx,
                    targetY: ty,
                    angle: Math.atan2(ty - cy, tx - cx),
                    skillName: ultSk?.name || 'TUYỆT KỸ',
                    casterName: nearestCaster?.name || 'Đối Thủ',
                    casterSkinId: v.casterSkinId || nearestCaster?.skinId,
                    accent: v.color || cWep.accent,
                    isOpponent: true,
                  });
                }
                const dSfx = Math.hypot((v.tx ?? v.x) - msg.self.x, (v.ty ?? v.y) - msg.self.y);
                const dSfxOrig = Math.hypot(v.x - msg.self.x, v.y - msg.self.y);
                if (Math.min(dSfx, dSfxOrig) > 780) continue;
                if (v.kind === 'thien_kiep') {
                  sfx.thienKiep((v.radius || 0) >= 240);
                } else if (v.casterSkinId === 'admin_yui' || v.kind === 'guitar_strum' || v.kind === 'guitar_encore') {
                  sfx.yuiGuitar(v.skillId || v.kind);
                } else if (v.casterSkinId === 'special_thanhhuyen' || v.kind === 'ngoclong_slash' || v.kind === 'ngoclong_ulti') {
                  sfx.thanhHuyen(v.skillId || v.kind);
                } else if (v.casterSkinId === 'special_ultraman' || v.kind === 'ultraman_slash' || v.kind === 'ultraman_beam' || v.kind === 'ultraman_pillar') {
                  sfx.ultramanBeam(v.skillId || v.kind);
                } else if (v.casterSkinId === 'special_mio' || v.kind === 'mio_bass_wave' || v.kind === 'mio_amp_drop') {
                  sfx.mioBass(v.skillId || v.kind);
                } else if (
                  v.casterSkinId === 'special_huyetnhan' ||
                  v.casterSkinId === 'special_vuonglam' ||
                  v.kind === 'huyet_trao' ||
                  v.kind === 'huyet_lien' ||
                  v.kind === 'huyet_an' ||
                  v.kind === 'vuc_huyet' ||
                  v.kind === 'than_long' ||
                  v.kind === 'vl_tram_nguyet' ||
                  v.kind === 'vl_ma_tran' ||
                  v.kind === 'vl_huyet_an' ||
                  v.kind === 'vl_vuc_tham' ||
                  v.kind === 'vl_huyet_long'
                ) {
                  sfx.huyetNhan(v.skillId || v.kind);
                } else if (v.kind === 'unknown_slash' || v.kind === 'unknown_beam' || v.kind === 'unknown_pillar' || v.kind === 'unknown_vortex') {
                  sfx.unknownAttack();
                } else if (v.kind === 'unknown_halo') {
                  sfx.unknownCmd();
                }
              }
            }
            if (msg.floatingTexts && msg.floatingTexts.length) {
              setFloatingTexts(msg.floatingTexts);
              const myX = msg.self.x;
              const myY = msg.self.y;
              const hasCritNear = msg.floatingTexts.some(
                (t) => t.kind === 'crit' && Math.hypot(t.x - myX, t.y - myY) <= 480
              );
              const hasHitNear = msg.floatingTexts.some(
                (t) => t.kind === 'dmg' && Math.hypot(t.x - myX, t.y - myY) <= 480
              );
              if (hasCritNear) sfx.hitConfirm(true);
              else if (hasHitNear) sfx.hitConfirm(false);
            }
            break;
          }
          case 'chat_msg':
            setChats((prev) => [...prev.slice(-60), msg.message]);
            if (msg.message.senderId && msg.message.senderId !== 'sys' && msg.message.channel !== 'system') {
              const nowMs = Date.now();
              chatBubblesRef.current.set(msg.message.senderId, {
                text: msg.message.text,
                color: msg.message.realmColor || '#f5c451',
                startedAt: nowMs,
                expiresAt: nowMs + 5600,
              });
            }
            break;
          case 'sects_update':
            setSects(msg.sects);
            break;
          case 'market_update':
            setMarket(msg.market);
            break;
          case 'leaderboard_update':
            setLeaderboard(msg.leaderboard);
            if (msg.sectLeaderboard) setSectLeaderboard(msg.sectLeaderboard);
            break;
          case 'admin_accounts':
            setAdminAccounts(msg.accounts);
            if (msg.recoveryRequests) setRecoveryRequests(msg.recoveryRequests);
            break;
          case 'admin_anticheat_data':
            setAntiCheatLogs(msg.logs || []);
            setAntiCheatSuspects(msg.suspects || []);
            break;
          case 'ink_stroke':
            setInkStrokes((prev) => [...prev.filter((s) => s.expiresAt > Date.now()).slice(-55), msg.stroke]);
            break;
          case 'guide_push':
            sfx.pickup();
            setActiveGuide(msg.guide);
            showToast(
              `Admin ${msg.guide.senderName || ''} vừa gửi bảng hướng dẫn cho bạn!`,
              'gold'
            );
            break;
          case 'glitch_kicked':
            sfx.unknownCmd();
            setKickedCommandText(msg.commandText || '/kick @player');
            setGlitchPhase('kicked_flash');
            showToastRef.current(msg.reason, 'error');
            window.setTimeout(() => setGlitchPhase('none'), 1600);
            break;
          case 'glitch_clone_split':
            sfx.unknownCmd();
            setKickedCommandText(msg.commandText || '/clone --split @player');
            setGlitchPhase('clone_split_flash');
            showToastRef.current(msg.reason, 'gold');
            window.setTimeout(() => setGlitchPhase('none'), 1350);
            break;
          case 'key_pickup_glitch':
            sfx.unknownFlee();
            setActiveModal(null);
            setGlitchPhase('key_pickup_freeze');
            window.setTimeout(() => {
              sendSignedWs(ws, { type: 'leave_glitch_world' });
              setGlitchPhase('none');
              sfx.pickup();
              showToastRef.current(
                `Đã thu hồi [${msg.itemName}] (+${msg.spiritStones.toLocaleString('en-US')} Đá & +${msg.immortalJade.toLocaleString('en-US')} Ngọc) về Sảnh!`,
                'gold'
              );
            }, 1050);
            break;
          case 'ss2_phase_dialogue':
            sfx.tamNguyetPhase();
            setActiveModal(null);
            setSs2PhaseDialogueNpc(msg.npc);
            break;
          case 'ss2_kernel_cmd': {
            sfx.tamNguyetTerminal();
            const entryId = `${Date.now()}_${Math.random()}`;
            const ttl = Math.max(2400, msg.durationMs || 3800);
            setKernelLogs((prev) => [
              ...prev.filter((l) => l.expiresAt > Date.now()),
              { id: entryId, commandText: msg.commandText, lines: msg.terminalLines, kind: msg.kind, expiresAt: Date.now() + ttl },
            ]);
            window.setTimeout(() => {
              setKernelLogs((prev) => prev.filter((l) => l.id !== entryId));
            }, ttl + 200);
            break;
          }
          case 'ss2_last_breath':
            sfx.tamNguyetRoar();
            setLastBreathBanner({ architectName: msg.architectName, quote: msg.quote });
            break;
          case 'ss2_fake_brick':
            setFakeBrickState({ commandText: msg.commandText });
            break;
          case 'ss2_victory':
            sfx.breakthrough();
            setSs2PhaseDialogueNpc(null);
            setLastBreathBanner(null);
            setFakeBrickState(null);
            setSs2RitualVanished([]);
            setKernelLogs([]);
            if (msg.architectWarning) {
              setArchitectWarning(msg.architectWarning);
              window.setTimeout(() => setArchitectWarning(null), 9500);
            }
            showToastRef.current(
              `HOÀN TẤT SS2! Giải cứu 3 NPC & nhận [${msg.titleName}] + ${msg.spiritStones.toLocaleString('en-US')} Đá + ${msg.immortalJade.toLocaleString('en-US')} Ngọc!`,
              'gold'
            );
            break;
          case 'minigame_stone_result':
            setLastStoneResult({
              tier: msg.tier,
              outcome: msg.outcome,
              label: msg.label,
              spiritStones: msg.spiritStones,
              immortalJade: msg.immortalJade,
              itemId: msg.itemId,
              itemQty: msg.itemQty,
            });
            break;
          case 'backrooms_escaped':
            sfx.backroomsNoclip('exit');
            setCollectedAlmonds([]);
            setBackroomsNearby(null);
            setHollowDialogueOpen(false);
            setBrDeathModalOpen(false);
            setBrLocalHp(null);
            setBrMimicMsg(null);
            showToastRef.current(
              `THOÁT KHỎI LEVEL 0 (Cách ${msg.distanceChunks} chunk)! Nhận [${msg.titleName}] + ${msg.spiritStones.toLocaleString('en-US')} Đá + ${msg.immortalJade.toLocaleString('en-US')} Ngọc!`,
              'gold'
            );
            break;
          case 'backrooms_hollow_reward':
            sfx.breakthrough();
            showToastRef.current(
              `HẠ GỤC HẮC NỊCH THỂ!! Mở khóa [${msg.titleName}] + ${msg.spiritStones.toLocaleString('en-US')} Đá + ${msg.immortalJade.toLocaleString('en-US')} Ngọc + 5 Hạnh Nhân Thủy!`,
              'gold'
            );
            break;
          case 'toast':
            showToastRef.current(msg.text, msg.tone || 'info');
            break;
        }
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      if (disposed || tokenRef.current !== token) return;
      if (!receivedInit) {
        fetch(`/api/auth/session?token=${encodeURIComponent(token)}`)
          .then((r) => {
            if (disposed) return;
            if (r.status === 401) {
              clearSessionRef.current(false);
            } else {
              reconnectTimer = window.setTimeout(() => setReconnectNonce((n) => n + 1), r.status === 503 ? 8000 : 800);
            }
          })
          .catch(() => {
            if (!disposed) {
              reconnectTimer = window.setTimeout(() => setReconnectNonce((n) => n + 1), 800);
            }
          });
      } else {
        reconnectTimer = window.setTimeout(() => setReconnectNonce((n) => n + 1), 450);
      }
    };

    return () => {
      disposed = true;
      stopAntiCheatMonitor();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws.close();
    };
  }, [token, reconnectNonce]);

  // Auto-enter fullscreen on first tap when running on mobile (covers auto-login reload)
  useEffect(() => {
    if (!self) return;
    const onFirstTouch = () => {
      void enterMobileFullscreenIfNeeded();
    };
    window.addEventListener('pointerdown', onFirstTouch, { once: true, passive: true });
    return () => window.removeEventListener('pointerdown', onFirstTouch);
  }, [Boolean(self)]);

  // Global combat & action hotkeys
  useEffect(() => {
    if (!self) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '1') {
        triggerCastSkill('s1');
      } else if (e.key === '2') {
        triggerCastSkill('s2');
      } else if (e.key === '3') {
        triggerCastSkill('s3');
      } else if (e.key === '4') {
        triggerCastSkill('s4');
      } else if (e.key.toLowerCase() === 'j' || e.key.toLowerCase() === 'f') {
        triggerBasicAttack();
      } else if (e.key.toLowerCase() === 'b' && self.weaponId === 'hoa') {
        sfx.click();
        setBrushDrawActive((v) => !v);
      } else if (e.key === ' ') {
        e.preventDefault();
        sfx.ngukiem();
        sendMsg({ type: 'toggle_fly' });
      } else if (e.key.toLowerCase() === 'c') {
        sfx.click();
        sendMsg({ type: 'toggle_auto' });
      } else if (e.key.toLowerCase() === 'q') {
        sfx.healPotion();
        sendMsg({ type: 'quick_heal' });
        if (self.worldId === 'backrooms_l0') setBrHealEventSeq((s) => s + 1);
      } else if (e.key.toLowerCase() === 'k' && !e.repeat) {
        triggerDash();
      } else if (e.key.toLowerCase() === 'e') {
        const brNear = backroomsNearbyRef.current;
        if (self.worldId === 'backrooms_l0' && brNear) {
          if (brNear.kind === 'hollow_npc') {
            sfx.click();
            setHollowDialogueOpen(true);
          } else if (brNear.kind === 'almond') {
            setCollectedAlmonds((prev) => (prev.includes(brNear.id) ? prev : [...prev, brNear.id]));
            setBackroomsSanityBoostSeq((s) => s + 1);
            setBrHealEventSeq((s) => s + 1);
            sfx.pickup();
            sendMsg({ type: 'backrooms_pickup', itemId: brNear.id });
          } else {
            sfx.backroomsNoclip('exit');
            sendMsg({ type: 'leave_backrooms_l0', exitId: brNear.id });
          }
        } else if ((self.overdriveCharge || 0) >= 100 && (self.overdriveUntil || 0) <= Date.now()) {
          sfx.breakthrough();
          sendMsg({ type: 'activate_overdrive' });
        }
      } else if (e.key === 'Escape') {
        setActiveModal(null);
        setActiveNpcDialogue(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [self, sendMsg]);

  const handleNavigateToZone = useCallback(
    (zoneId: string) => {
      if (!self) return;
      const list = self.worldId === 'pvp' ? PVP_ZONES : ZONES;
      const z = list.find((zz) => zz.id === zoneId);
      if (!z) return;
      if (!self.flying) {
        sendMsg({ type: 'toggle_fly' });
      }
      setAutoTarget({ x: z.centerX, y: z.centerY });
      showToast(`Đang Ngự Kiếm tới ${z.name}...`, 'info');
    },
    [self, sendMsg, showToast]
  );

  const handleInteractEntity = useCallback(
    (ent: WorldEntityState) => {
      if (ent.kind === 'elder') {
        sfx.click();
        setActiveNpcDialogue('npc_elder');
      } else if (ent.kind === 'alchemist') {
        sfx.click();
        setActiveNpcDialogue('npc_alchemist');
      } else if (ent.kind === 'merchant') {
        sfx.click();
        setActiveNpcDialogue('npc_merchant');
      } else if (ent.kind === 'pvp_stele') {
        sfx.click();
        sendMsg({ type: 'get_leaderboard' });
        setActiveModal('leaderboard');
      } else if (ent.kind === 'treasure' || ent.kind === 'ss2_key_drop') {
        sfx.pickup();
        sendMsg({ type: 'interact', entityId: ent.id });
      } else {
        sfx.skill();
        sendMsg({ type: 'interact', entityId: ent.id });
      }
    },
    [sendMsg]
  );

  const handleQuickHeal = useCallback(() => {
    if (!self) return;
    const total = MARKET_POTION_IDS.reduce((sum, id) => sum + (self.inventory[id] || 0), 0);
    if (total <= 0) {
      sfx.click();
      showToast('Hết thuốc hồi máu.', 'error');
      setBagInitialTab('market');
      setActiveModal('hanhtrang');
      return;
    }
    sfx.healPotion();
    sendMsg({ type: 'quick_heal' });
    if (self.worldId === 'backrooms_l0') setBrHealEventSeq((s) => s + 1);
  }, [self, sendMsg, showToast]);

  const handleUseQuickPill = useCallback(() => {
    if (!self) return;
    if ((self.inventory['tu_khi_dan'] || 0) > 0) {
      sendMsg({ type: 'use_item', itemId: 'tu_khi_dan' });
    } else if ((self.inventory['kim_dan_bao_lo'] || 0) > 0) {
      sendMsg({ type: 'use_item', itemId: 'kim_dan_bao_lo' });
    } else {
      showToast('Hết Tụ Khí Đan! Hãy sang Luyện Đan Các để luyện thêm.', 'error');
      setActiveModal('luyendan');
    }
  }, [self, sendMsg, showToast]);

  const ss2BossEnt = entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss');
  const currentSs2Phase = ss2BossEnt?.tamNguyetPhase || 0;
  const ss2FreedKey = ss2BossEnt?.freedNpcs?.join(',') || '';

  // Auto-close Phase Rescue Dialogue if our Co-op teammate already resolved it!
  useEffect(() => {
    if (ss2PhaseDialogueNpc && ss2BossEnt?.freedNpcs?.includes(ss2PhaseDialogueNpc)) {
      setSs2PhaseDialogueNpc(null);
    }
  }, [ss2PhaseDialogueNpc, ss2FreedKey]);

  // Auto-enter true Fullscreen ~20s BEFORE Fake Device Brick triggers (right upon entering Phase 2!)
  useEffect(() => {
    if (self?.worldId !== 'ss2' || currentSs2Phase < 2) return;
    const reqFs = () => {
      try {
        const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
        if (!document.fullscreenElement) {
          if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
          else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen().catch(() => {});
        }
      } catch {
        // ignore
      }
    };
    reqFs();
    window.addEventListener('pointerdown', reqFs, { once: true });
    window.addEventListener('keydown', reqFs, { once: true });
    return () => {
      window.removeEventListener('pointerdown', reqFs);
      window.removeEventListener('keydown', reqFs);
    };
  }, [self?.worldId, currentSs2Phase >= 2]);

  // Reset local 3-NPC ritual state whenever leaving Sect into SS2 & Backrooms horror state when leaving Level 0
  useEffect(() => {
    if (self?.worldId === 'ss2') {
      setSs2RitualVanished([]);
    }
    if (self?.worldId !== 'backrooms_l0') {
      setHollowDialogueOpen(false);
      setBrDeathModalOpen(false);
      setBrLocalHp(null);
      setBrMimicMsg(null);
    }
  }, [self?.worldId]);

  if (!token) {
    return (
      <AuthGate
        onAuthenticated={(res) => {
          try {
            window.localStorage.setItem(SESSION_STORAGE_KEY, res.token);
          } catch {
            // ignore
          }
          setToken(res.token);
        }}
      />
    );
  }

  if (!self) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#080c17',
          color: '#eef3ff',
        }}
      >
        <div className="px-box px-box-gold" style={{ padding: '18px 22px', textAlign: 'center', width: 'min(360px, 90vw)' }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#f5c451', marginBottom: 6 }}>
            VÂN MỘNG TU TIÊN ONLINE
          </div>
          <div style={{ fontSize: 13, color: '#72ffe0', marginBottom: 14 }}>
            Đang tự động đăng nhập & kết nối Sơn Môn...
          </div>
          <button
            className="px-btn px-btn-crimson"
            style={{ fontSize: 12 }}
            onClick={() => clearSession(true)}
          >
            Đổi Tài Khoản Khác
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      <GameCanvas
        self={self}
        players={players}
        entities={entities}
        inkStrokes={inkStrokes}
        incomingVfx={vfxEvents}
        incomingTexts={floatingTexts}
        remoteMovesRef={remoteMovesRef}
        chatBubblesRef={chatBubblesRef}
        forceSyncRef={forceSyncRef}
        autoTarget={autoTarget}
        joystickVector={joystickVector}
        pixelateMap={pixelateMap}
        showOtherPlayers={showOtherPlayers}
        brushDrawActive={brushDrawActive && self.weaponId === 'hoa'}
        inkColor={inkColor}
        glitchIntensity={
          glitchPhase === 'corridor_dialogue' || glitchPhase === 'key_pickup_freeze'
            ? 1
            : glitchPhase === 'kicked_flash' || glitchPhase === 'clone_split_flash'
              ? 0.92
              : (self.uiCorruptUntil || 0) > Date.now()
                ? 0.78
                : glitchPhase === 'boss_intro'
                  ? 0.5
                  : self.worldId === 'ss2'
                    ? (ss2PhaseDialogueNpc ? 0.72 : 0.34)
                    : self.worldId === 'glitch'
                      ? 0.24
                      : 0
        }
        freezeFrame={glitchPhase === 'key_pickup_freeze'}
        onClearAutoTarget={() => setAutoTarget(null)}
        onMoveSync={(x, y, vx, vy, facing, seq) => {
          livePosRef.current = { x, y, facing };
          sendMsg({ type: 'move', x, y, vx, vy, facing, seq });
        }}
        onInteractEntity={handleInteractEntity}
        onSelectPlayer={(pl) => {
          sfx.click();
          setInspectedPlayerId(pl.id);
          setActiveModal('inspect');
        }}
        onCommitInkStroke={(points, color) => {
          sfx.inkBrush();
          sendMsg({ type: 'draw_ink', points, color, attack: true });
        }}
        onCorridorGlitchTrigger={() => {
          sfx.glitch(true);
          setActiveModal(null);
          setActiveNpcDialogue(null);
          setGlitchPhase('corridor_dialogue');
        }}
        onNearbyNpcChange={setNearbyNpc}
        ss2RitualVanished={ss2RitualVanished}
        onEnterSs2Rift={() => setSs2IntroOpen(true)}
        backroomsNoclipCharge={backroomsNoclipCharge}
        backroomsDropSeq={backroomsDropSeq}
        collectedAlmonds={collectedAlmonds}
        backroomsSanityBoostSeq={backroomsSanityBoostSeq}
        onBackroomsEnterReady={() => sendMsg({ type: 'enter_backrooms_l0' })}
        onBackroomsNearbyChange={setBackroomsNearby}
        onBackroomsPickup={(itemId) => {
          setCollectedAlmonds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
          setBackroomsSanityBoostSeq((s) => s + 1);
          setBrHealEventSeq((s) => s + 1);
          sfx.pickup();
          sendMsg({ type: 'backrooms_pickup', itemId });
        }}
        onBackroomsExit={(exitId) => {
          sfx.backroomsNoclip('exit');
          sendMsg({ type: 'leave_backrooms_l0', exitId });
        }}
        hollowDialogueOpen={hollowDialogueOpen}
        hollowRuptureSeq={hollowRuptureSeq}
        backroomsAttackEvent={brAttackEvent}
        backroomsHealEventSeq={brHealEventSeq}
        onBackroomsOpenHollowNpc={() => setHollowDialogueOpen(true)}
        onBackroomsMimicChat={(m) => {
          const entry = { id: Date.now(), ...m };
          setBrMimicMsg(entry);
          if (brMimicTimerRef.current) window.clearTimeout(brMimicTimerRef.current);
          brMimicTimerRef.current = window.setTimeout(() => setBrMimicMsg(null), 5200);
        }}
        onBackroomsHollowDefeated={() => sendMsg({ type: 'backrooms_hollow_killed' })}
        onBackroomsPlayerShredDead={() => setBrDeathModalOpen(true)}
        onBackroomsLocalHpChange={(hp) => setBrLocalHp(hp)}
        pvpSuperTrigger={pvpSuperTrigger}
      />

      {brushDrawActive && self.weaponId === 'hoa' && (
        <div
          className="px-box px-box-jade"
          style={{
            position: 'fixed',
            top: 94,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '5px 12px',
            fontSize: 12,
            color: '#96ffe0',
            zIndex: 25,
            pointerEvents: 'none',
          }}
        >
          Thần Bút Hoạ Đạo đang bật: Kéo chuột / ngón tay trên bản đồ để vẽ tự do!
        </div>
      )}

      <HudOverlay
        self={self.worldId === 'backrooms_l0' && brLocalHp !== null ? { ...self, hp: brLocalHp } : self}
        players={players}
        entities={entities}
        lowMpWarnSlot={lowMpWarnSlot}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        chats={chats}
        activeModal={activeModal}
        showJoystick={showJoystick}
        sfxEnabled={sfxEnabled}
        brushDrawActive={brushDrawActive && self.weaponId === 'hoa'}
        inkColor={inkColor}
        onToggleBrushDraw={() => setBrushDrawActive((v) => !v)}
        onChangeInkColor={(c) => setInkColor(c)}
        onToggleSfxQuick={() => {
          const next = !sfxEnabled;
          sfx.enabled = next;
          sfx.setBgmEnabled(next && bgmEnabled);
          setSfxEnabled(next);
        }}
        onJoystickMove={(dx, dy) => setJoystickVector({ dx, dy })}
        onOpenModal={(m) => {
          if (m === 'leaderboard') sendMsg({ type: 'get_leaderboard' });
          if (m === 'admin') {
            sendMsg({ type: 'admin_get_accounts' });
            sendMsg({ type: 'admin_get_anticheat' });
          }
          setActiveModal(m);
        }}
        onAdminQuickToggleGod={() => sendMsg({ type: 'admin_toggle_godmode' })}
        onAdminQuickHealAll={() => sendMsg({ type: 'admin_heal_all' })}
        trialBoss={entities.find((e) => (e.kind === 'trial_boss' || e.kind === 'tower_boss') && e.respawnAt <= Date.now()) || null}
        onLeaveTrial={() => sendMsg({ type: 'leave_breakthrough_trial' })}
        unknownBoss={entities.find((e) => e.kind === 'unknown_boss' && e.respawnAt <= Date.now()) || null}
        onLeaveGlitch={() => sendMsg({ type: 'leave_glitch_world' })}
        onQuickHeal={handleQuickHeal}
        onDash={triggerDash}
        onActivateOverdrive={() => sendMsg({ type: 'activate_overdrive' })}
        onOpenGuide={() => setActiveGuide({ mode: 'full', stepIndex: 0 })}
        nearbyNpc={
          nearbyNpc && (nearbyNpc.worldId || 'sect') === (self.worldId || 'sect')
            ? nearbyNpc
            : null
        }
        onInteractNpc={handleInteractEntity}
        backroomsNearby={self.worldId === 'backrooms_l0' ? backroomsNearby : null}
        onBackroomsAction={() => {
          const brNear = backroomsNearbyRef.current;
          if (!brNear) return;
          if (brNear.kind === 'hollow_npc') {
            sfx.click();
            setHollowDialogueOpen(true);
          } else if (brNear.kind === 'almond') {
            setCollectedAlmonds((prev) => (prev.includes(brNear.id) ? prev : [...prev, brNear.id]));
            setBackroomsSanityBoostSeq((s) => s + 1);
            setBrHealEventSeq((s) => s + 1);
            sfx.pickup();
            sendMsg({ type: 'backrooms_pickup', itemId: brNear.id });
          } else {
            sfx.backroomsNoclip('exit');
            sendMsg({ type: 'leave_backrooms_l0', exitId: brNear.id });
          }
        }}
        onAdminLeaveBackrooms={() => sendMsg({ type: 'leave_backrooms_l0' })}
        onBasicAttack={triggerBasicAttack}
        onCastSkill={triggerCastSkill}
        onToggleFly={() => sendMsg({ type: 'toggle_fly' })}
        onToggleAuto={() => sendMsg({ type: 'toggle_auto' })}
        onToggleMeditate={() => sendMsg({ type: 'toggle_meditate' })}
        onBreakthrough={() => setActiveModal('breakthrough')}
        onActivateTuLinh={() => sendMsg({ type: 'activate_tulinh_buff' })}
        onSendChat={(channel: ChatChannel, text: string) => sendMsg({ type: 'chat', channel, text })}
        onNavigateToZone={handleNavigateToZone}
        onUseQuickPill={handleUseQuickPill}
        ss2BossPhase={
          entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss')?.tamNguyetPhase || 0
        }
        onKernelEraseLog={(cmd, lines) => {
          const entryId = `er_${Date.now()}_${Math.random()}`;
          setKernelLogs((prev) => [
            ...prev.filter((l) => l.expiresAt > Date.now()),
            { id: entryId, commandText: cmd, lines, kind: 'ui_erase', expiresAt: Date.now() + 3600 },
          ]);
          window.setTimeout(() => {
            setKernelLogs((prev) => prev.filter((l) => l.id !== entryId));
          }, 3750);
        }}
      />

      <GameModals
        modal={activeModal}
        self={self}
        players={players}
        entities={entities}
        inspectedPlayer={players.find((p) => p.id === inspectedPlayerId) || null}
        sects={sects}
        market={market}
        leaderboard={leaderboard}
        sectLeaderboard={sectLeaderboard}
        adminAccounts={adminAccounts}
        antiCheatLogs={antiCheatLogs}
        antiCheatSuspects={antiCheatSuspects}
        recoveryRequests={recoveryRequests}
        pixelateMap={pixelateMap}
        sfxEnabled={sfxEnabled}
        bgmEnabled={bgmEnabled}
        showOtherPlayers={showOtherPlayers}
        showJoystick={showJoystick}
        showCutIns={showCutIns}
        onTogglePixelateMap={() => setPixelateMap((v) => !v)}
        onToggleCutIns={() => {
          setShowCutIns((prev) => {
            const next = !prev;
            try {
              window.localStorage.setItem('vmt_cutins', next ? '1' : '0');
            } catch { /* ignore */ }
            return next;
          });
        }}
        onToggleSfx={() => {
          const next = !sfxEnabled;
          sfx.enabled = next;
          sfx.setBgmEnabled(next && bgmEnabled);
          setSfxEnabled(next);
        }}
        onToggleBgm={() => {
          const next = !bgmEnabled;
          sfx.setBgmEnabled(next && sfxEnabled);
          setBgmEnabled(next);
        }}
        onToggleOtherPlayers={() => setShowOtherPlayers((v) => !v)}
        onToggleJoystick={() => setShowJoystick((v) => !v)}
        onLogout={() => clearSession(true)}
        onClose={() => setActiveModal(null)}
        onSend={sendMsg}
        onInspectPlayer={(id) => {
          setInspectedPlayerId(id);
          setActiveModal('inspect');
        }}
        onNavigateToZone={handleNavigateToZone}
        initialBagTab={bagInitialTab}
        onOpenSs2Intro={() => setSs2IntroOpen(true)}
        onTestFakeBrick={() =>
          setFakeBrickState({ commandText: 'sudo dd if=/dev/tam_nguyet of=/dev/bootloader --force-brick' })
        }
        onPreviewPvpCutscene={(theme: PvpSuperTheme) => {
          const labels: Record<PvpSuperTheme, { skill: string; accent: string }> = {
            vuonglam: { skill: 'Huyết Long Tàn Thiên', accent: '#e11d48' },
            huyetnhan: { skill: 'Thần Long Huyết Ảnh', accent: '#ff1e56' },
            thanhhuyen: { skill: 'Cửu Thiên Thanh Long', accent: '#14b8a6' },
            ultraman: { skill: 'Spacium Beam', accent: '#38bdf8' },
            yui: { skill: 'Fuwa Fuwa Encore', accent: '#fb7185' },
            mio: { skill: 'Midnight Bass Drop', accent: '#8b5cf6' },
            dao: { skill: 'Ma Đạo Loạn Vũ', accent: '#f97316' },
            thuong: { skill: 'Bách Điểu Triều Phượng', accent: '#f59e0b' },
            phap: { skill: 'Thiên Hỏa Lưu Tinh', accent: '#a855f7' },
            hoa: { skill: 'Giang Sơn Như Họa', accent: '#2dd4bf' },
            cung: { skill: 'Lưu Tinh Vũ', accent: '#22c55e' },
            quat: { skill: 'Bão Táp Cuồng Phiến', accent: '#06b6d4' },
            xianxia: { skill: 'Vạn Kiếm Quy Tông', accent: '#38bdf8' },
          };
          const meta = labels[theme];
          const px = livePosRef.current.x || self.x;
          const py = livePosRef.current.y || self.y;
          const dir = livePosRef.current.facing === 'left' ? Math.PI : 0;
          lastPvpSuperAtRef.current = 0;
          const tx = Math.max(180, Math.min(WORLD_WIDTH - 180, px + Math.cos(dir) * 260));
          const ty = py + Math.sin(dir) * 260;
          const skinMap: Partial<Record<PvpSuperTheme, string>> = {
            vuonglam: 'special_vuonglam',
            huyetnhan: 'special_huyetnhan',
            thanhhuyen: 'special_thanhhuyen',
            ultraman: 'special_ultraman',
            yui: 'admin_yui',
            mio: 'special_mio',
          };
          setPvpSuperTrigger({
            id: ++castSeqRef.current,
            theme,
            casterX: px,
            casterY: py,
            targetX: tx,
            targetY: ty,
            angle: Math.atan2(ty - py, tx - px),
            skillName: meta.skill,
            casterName: self.name,
            casterSkinId: skinMap[theme] || self.skinId,
            accent: meta.accent,
            isOpponent: false,
          });
        }}
        lastStoneResult={lastStoneResult}
        onClearStoneResult={() => setLastStoneResult(null)}
      />

      {activeNpcDialogue && (
        <NpcDialogueModal
          npcId={activeNpcDialogue}
          canEnterSs2={self.role === 'admin'}
          canRitualSs2={
            self.role === 'admin' ||
            (Boolean(self.ss2GlobalUnlocked) &&
              (self.inventory['chia_khoa_ss2'] || 0) > 0 &&
              self.titleId === 'paradox_eraser')
          }
          vanishedNpcs={ss2RitualVanished}
          witnessedArchitect={(self.claimedAchievements || []).includes('witnessed_architect')}
          onTriggerNpcVanish={(npc) => {
            setSs2RitualVanished((prev) => {
              if (prev.includes(npc)) return prev;
              const next = [...prev, npc];
              if (next.length < 3) {
                showToastRef.current(
                  `${npc === 'elder' ? 'Trưởng Lão' : npc === 'merchant' ? 'Chưởng Quỹ' : 'Thanh Huyền'} đột ngột biến mất để lại vũng dịch tím! (${next.length}/3 NPC)`,
                  'error'
                );
              } else {
                showToastRef.current(
                  'CẢ 3 NPC ĐÃ BIẾN MẤT!! Bầu trời Tông Môn nhuộm máu — [Vết Nứt Tam Nguyệt] đã mở giữa Đại Điện!',
                  'gold'
                );
              }
              return next;
            });
          }}
          onOpenSs2Intro={() => setSs2IntroOpen(true)}
          onClose={() => setActiveNpcDialogue(null)}
          onOpenModal={(target) => {
            if (target === 'market') {
              setBagInitialTab('market');
              setActiveModal('hanhtrang');
            } else {
              setActiveModal(target);
            }
          }}
        />
      )}

      <NativeOsErrorPopups
        activeUntil={self.fakeErrorUntil || 0}
        inGlitchWorld={self.worldId === 'glitch' || self.worldId === 'ss2'}
      />

      {self.worldId === 'ss2' && (
        <TamNguyetKernelTerminalOverlay
          logs={kernelLogs}
          controlsInverted={(self.controlsInvertedUntil || 0) > Date.now()}
        />
      )}

      {ss2IntroOpen && (
        <Ss2IntroOverlay
          onCancel={() => setSs2IntroOpen(false)}
          onEnter={() => {
            setSs2IntroOpen(false);
            sendMsg({ type: 'enter_ss2_world' });
          }}
        />
      )}

      {ss2PhaseDialogueNpc && self.worldId === 'ss2' && (
        <TamNguyetPhaseDialogueModal
          npc={ss2PhaseDialogueNpc}
          onChoose={(npc, choiceId) => {
            setSs2PhaseDialogueNpc(null);
            sendMsg({ type: 'ss2_dialogue_choice', npc, choiceId });
          }}
        />
      )}

      {lastBreathBanner && self.worldId === 'ss2' && (
        <LastBreathOverlay
          architectName={lastBreathBanner.architectName}
          quote={lastBreathBanner.quote}
          onDone={() => setLastBreathBanner(null)}
        />
      )}

      {fakeBrickState && (
        <FakeBrickBootOverlay
          commandText={fakeBrickState.commandText}
          onComplete={() => setFakeBrickState(null)}
        />
      )}

      {self.worldId === 'backrooms_l0' && <BackroomsMimicSubtitle msg={brMimicMsg} />}

      {self.worldId === 'backrooms_l0' && hollowDialogueOpen && (
        <BackroomsNpcLureModal
          playerName={self.name}
          onTriggerRupture={() => {
            setHollowDialogueOpen(false);
            setHollowRuptureSeq((s) => s + 1);
          }}
        />
      )}

      {self.worldId === 'backrooms_l0' && brDeathModalOpen && (
        <BackroomsDeathModal
          playerName={self.name}
          onRespawnSect={() => {
            setBrDeathModalOpen(false);
            setBrLocalHp(null);
            setBrMimicMsg(null);
            sendMsg({ type: 'backrooms_player_died' });
          }}
        />
      )}

      {architectWarning && (
        <div
          style={{
            position: 'fixed',
            bottom: 72,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 146,
            maxWidth: 'min(640px, 94vw)',
            background: 'rgba(6, 1, 12, 0.96)',
            border: '2px solid #ff1454',
            boxShadow: '0 0 36px rgba(255, 20, 84, 0.6), -3px 0 0 #22d3ee, 3px 0 0 #ff1454',
            padding: '12px 16px',
            fontFamily: 'monospace',
            fontSize: 12.5,
            lineHeight: 1.5,
            color: '#ffd6e7',
            cursor: 'pointer',
          }}
          onClick={() => setArchitectWarning(null)}
        >
          <div style={{ fontSize: 10, color: '#ff5286', fontWeight: 700, marginBottom: 4 }}>
            [SYSTEM_INTERCEPT // SS3_ARCHITECT_SIGNAL]
          </div>
          <div>{architectWarning}</div>
        </div>
      )}

      {glitchPhase !== 'none' && (
        <GlitchDialogueOverlay
          phase={glitchPhase}
          kickedCommand={kickedCommandText}
          onFinishCorridor={() => {
            sfx.glitch(true);
            setGlitchPhase('blackout');
            window.setTimeout(() => {
              sendMsg({ type: 'enter_glitch_world' });
              setGlitchPhase('boss_intro');
            }, 1050);
          }}
          onFinishBossIntro={() => {
            sfx.glitch(false);
            setGlitchPhase('none');
          }}
        />
      )}

      <NewbieGuideOverlay
        guide={activeGuide}
        onClose={(markDone) => {
          if (markDone && self) {
            try {
              window.localStorage.setItem(`vmt_guide_done_${self.id}`, '1');
            } catch {
              // ignore
            }
          }
          setActiveGuide(null);
        }}
        onOpenModal={(m) => {
          setActiveModal(m);
        }}
        onSwitchToFullGuide={() => {
          setActiveGuide({ mode: 'full', stepIndex: 0 });
        }}
      />

      {/* ULTIMATE ANIME / MANHUA CUT-IN BANNER */}
      {cutInBanner && (
        <div
          key={cutInBanner.id}
          className="vmt-cutin-banner"
          style={{
            position: 'fixed',
            left: 'min(24px, 4vw)',
            top: '28%',
            zIndex: 48,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '8px 22px 8px 10px',
            background: `linear-gradient(90deg, rgba(10, 6, 18, 0.96) 0%, rgba(28, 10, 26, 0.92) 68%, rgba(0, 0, 0, 0) 100%)`,
            borderLeft: `5px solid ${cutInBanner.accent}`,
            borderTop: `2px solid ${cutInBanner.accent}`,
            borderBottom: `2px solid ${cutInBanner.accent}`,
            boxShadow: `0 0 28px ${cutInBanner.accent}66`,
          }}
        >
          <div
            style={{
              width: 54,
              height: 54,
              flexShrink: 0,
              border: `2px solid ${cutInBanner.accent}`,
              background: '#110c1c',
              overflow: 'hidden',
            }}
          >
            {cutInBanner.portraitUrl ? (
              <img
                src={cutInBanner.portraitUrl}
                alt={cutInBanner.subtitle}
                style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' }}
              />
            ) : (
              <div
                style={{
                  width: 56,
                  height: 56,
                  transform: 'scale(1.1)',
                  transformOrigin: 'top center',
                  backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=7)',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: `0px -${cutInBanner.skinRow * 56}px`,
                  imageRendering: 'pixelated',
                }}
              />
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: '#ffe28a', letterSpacing: 1.2, textTransform: 'uppercase' }}>
              {cutInBanner.subtitle}
            </span>
            <span
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: '#ffffff',
                textShadow: `2px 2px 0 #090612, 0 0 12px ${cutInBanner.accent}`,
                letterSpacing: 0.8,
              }}
            >
              {cutInBanner.title}!!
            </span>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`px-box ${toast.tone === 'gold' ? 'px-box-gold' : toast.tone === 'error' ? '' : 'px-box-jade'} anim-slide-up`}
          style={{
            position: 'fixed',
            top: 88,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 18px',
            fontSize: 13,
            fontWeight: 700,
            zIndex: 50,
            borderColor: toast.tone === 'error' ? '#de4c5e' : undefined,
            color: toast.tone === 'gold' ? '#f5c451' : toast.tone === 'error' ? '#ff9ca8' : '#96ffe0',
            pointerEvents: 'none',
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
