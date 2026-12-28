import React, { useEffect, useRef } from 'react';
import {
  PVP_TO_SECT_PORTAL,
  PVP_ZONES,
  REALMS,
  SECT_TO_PVP_PORTAL,
  SKINS,
  TITLE_MAP,
  TRIAL_EXIT_PORTAL,
  TRIAL_ZONES,
  WEAPON_MAP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZONES,
  type WeaponId,
  type WorldId,
  clampToNearestWalkable,
  getBridgeElevationAt,
  isPointWalkable,
} from '../../../shared/gameData';
import { getSeaMapDef, isSeaWorld } from '../../../shared/seaMaps';
import {
  BR_CHUNK_PX,
  BR_SPAWN,
  findBackroomsAlmondNear,
  findBackroomsExitNear,
  isBackroomsWalkable,
  resolveBackroomsMove,
} from '../../../shared/backroomsGen';
import {
  clearBackroomsBakedCache,
  drawBackroomsAtmosphereOverlay,
  drawBackroomsNoclipOverlay,
  drawBackroomsWorld,
  drawSectNoclipCornerFx,
  type BackroomsDropAnim,
  type BackroomsHallucination,
} from '../utils/backroomsRenderer';
import {
  drawPvpSuperScreenOverlay,
  drawPvpSuperWorldLayer,
  getPvpSuperCameraMod,
  PVP_SUPER_DURATION_MS,
  type PvpSuperAnimState,
} from '../utils/pvpSuperAnim';
import {
  applyPlayerAttackToHollow,
  createInitialHollowState,
  repelHollowFromPlayer,
  startHollowTransformation,
  stepHollowEngine,
  triggerPlayerShredDeath,
  type HollowEntityState,
} from '../../../shared/backroomsEntityEngine';
import {
  drawHollowScreenOverlay,
  drawHollowWorldLayer,
  HOLLOW_SPRITE_URL,
} from '../utils/backroomsEntityRenderer';
import { sfx } from '../utils/sfx';
import { getCachedMapImage, getSeaPreviewImage, preloadMapImage, preloadMapImagesBatch, warmAllSeaPreviews } from '../utils/mapImageCache';
import {
  MAX_INK_REACH_PX,
  MAX_INK_TOTAL_LEN_PX,
} from '../../../shared/combatLogic';
import {
  zalgoify,
} from '../../../shared/unknownEngine';
import {
  type ActiveVfx,
  type BurstParticle,
  type ShockRing,
  renderUniqueSkillVfx,
} from '../utils/skillVfxRenderer';
import {
  type GroundDecal,
  createGroundDecalFromVfx,
  renderPixelGroundDecals,
} from '../utils/pixelGroundDecals';
import { drawConflictGlitchTitle } from './GlitchTitleBadge';
import type {
  FacingDir,
  FloatingTextEvent,
  InkStrokeEvent,
  PlayerPrivateState,
  PlayerPublicState,
  VfxEvent,
  WorldEntityState,
} from '../../../shared/protocol';

export interface RemoteMovePacket {
  id: string;
  worldId: WorldId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: FacingDir;
  flying: boolean;
  anim: PlayerPublicState['anim'];
  seq: number;
}

export interface ChatBubbleEntry {
  text: string;
  color: string;
  startedAt: number;
  expiresAt: number;
}

export interface ForceSyncState {
  worldId: WorldId;
  x: number;
  y: number;
  nonce: number;
}

function wrapPixelLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines = 3): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 2) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(4, lines[maxLines - 1].length - 2))}..`;
  }
  return lines.length ? lines : [text.slice(0, 22)];
}

function drawPixelChatBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  bubble: ChatBubbleEntry,
  nowMs: number
) {
  const leftMs = bubble.expiresAt - nowMs;
  if (leftMs <= 0) return;
  const ageMs = nowMs - bubble.startedAt;
  const popOffset = ageMs < 140 ? Math.round((1 - ageMs / 140) * 6) : 0;
  const alpha = leftMs < 650 ? Math.max(0.05, leftMs / 650) : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '13px "Galmuri11", "Chakra Petch", monospace';
  const lines = wrapPixelLines(ctx, bubble.text, 174, 3);
  const lineH = 16;
  let maxTextW = 34;
  for (const ln of lines) maxTextW = Math.max(maxTextW, ctx.measureText(ln).width);
  const bw = Math.round(maxTextW + 18);
  const bh = lines.length * lineH + 10;
  const bx = Math.round(x - bw / 2);
  const by = Math.round(topY - bh - 10 + popOffset);

  // Outer pixel frame + body
  ctx.fillStyle = '#070a14';
  ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
  ctx.fillStyle = 'rgba(13, 19, 36, 0.96)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = bubble.color;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

  // Stepped pixel tail pointing down
  const tx = Math.round(x);
  ctx.fillStyle = '#070a14';
  ctx.fillRect(tx - 5, by + bh, 10, 4);
  ctx.fillRect(tx - 3, by + bh + 4, 6, 3);
  ctx.fillStyle = 'rgba(13, 19, 36, 0.96)';
  ctx.fillRect(tx - 3, by + bh - 1, 6, 4);
  ctx.fillStyle = bubble.color;
  ctx.fillRect(tx - 5, by + bh, 2, 3);
  ctx.fillRect(tx + 3, by + bh, 2, 3);
  ctx.fillRect(tx - 3, by + bh + 3, 6, 2);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef3ff';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], tx, by + 16 + i * lineH);
  }
  ctx.restore();
}

interface MapManifest {
  worldWidth: number;
  worldHeight: number;
  skyBackdrop: string;
  clouds: { id: string; file: string; w: number; h: number }[];
  islands: {
    id: string;
    name: string;
    file: string;
    x: number;
    y: number;
    w: number;
    h: number;
    z: number;
    layer: string;
    bobAmp: number;
    bobSpeed: number;
  }[];
  occluders?: {
    id: string;
    islandId: string;
    file: string;
    x: number;
    y: number;
    w: number;
    h: number;
    sortY: number;
  }[];
}

interface CultivatorMeta {
  frameWidth: number;
  frameHeight: number;
  skins: { id: string; label: string; gender: string }[];
  animations: Record<string, { startCol: number; frames: number; fps: number }>;
}

interface EntitiesMeta {
  frameWidth: number;
  frameHeight: number;
  entities: Record<string, { row: number; frames: number }>;
}

interface VfxMeta {
  frameWidth: number;
  frameHeight: number;
  effects: Record<string, { row: number; frames: number; fps: number }>;
}

function drawHeldWeapon(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  x: number,
  y: number,
  facing: FacingDir,
  isCasting: boolean,
  tSec: number,
  weaponLevel = 0
) {
  const dirSign = facing === 'left' ? -1 : 1;
  const hx = x + dirSign * 26;
  const hy = y - 28 + Math.sin(tSec * 4) * 2;
  const swing = isCasting ? dirSign * 0.85 : dirSign * 0.25;

  ctx.save();
  ctx.translate(Math.round(hx), Math.round(hy));
  ctx.rotate(swing);
  ctx.imageSmoothingEnabled = false;

  if (weaponLevel >= 3) {
    const pulse = 0.28 + Math.abs(Math.sin(tSec * 5)) * 0.35;
    ctx.fillStyle = weaponLevel >= 7 ? `rgba(196, 120, 255, ${pulse})` : `rgba(245, 196, 81, ${pulse})`;
    ctx.fillRect(-6, -30, 12, 34);
  }

  switch (weaponId) {
    case 'kiem':
      ctx.fillStyle = '#9c7221';
      ctx.fillRect(-2, 4, 4, 8);
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-6, 2, 12, 3);
      ctx.fillStyle = '#72ffe0';
      ctx.fillRect(-2, -26, 4, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -24, 2, 22);
      break;
    case 'dao':
      ctx.fillStyle = '#7d2a18';
      ctx.fillRect(-2, 5, 4, 8);
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-5, 3, 10, 3);
      ctx.fillStyle = '#ff6b4a';
      ctx.fillRect(-3, -24, 7, 27);
      ctx.fillStyle = '#ffe6b3';
      ctx.fillRect(2, -24, 2, 24);
      break;
    case 'thuong':
      ctx.fillStyle = '#9c6428';
      ctx.fillRect(-2, -16, 4, 34);
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(-5, -18, 10, 4);
      ctx.fillStyle = '#ffd147';
      ctx.fillRect(-3, -32, 6, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -30, 2, 10);
      break;
    case 'phap':
      ctx.fillStyle = '#5e3aa8';
      ctx.fillRect(-2, -14, 4, 30);
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-4, -18, 8, 4);
      ctx.fillStyle = '#c37dff';
      ctx.fillRect(-5, -28, 10, 10);
      ctx.fillStyle = '#fff0fa';
      ctx.fillRect(-2, -25, 4, 4);
      break;
    case 'hoa':
      ctx.fillStyle = '#8f5018';
      ctx.fillRect(-2, -10, 4, 24);
      ctx.fillStyle = '#ffe28a';
      ctx.fillRect(-3, -15, 6, 5);
      ctx.fillStyle = '#182038';
      ctx.fillRect(-4, -24, 8, 9);
      ctx.fillStyle = '#4de8c2';
      ctx.fillRect(-2, -25, 4, 3);
      break;
    case 'cung':
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(0, -20, 4, 4);
      ctx.fillRect(4, -16, 4, 24);
      ctx.fillRect(0, 8, 4, 4);
      ctx.fillStyle = '#d8e8ff';
      ctx.fillRect(-2, -16, 2, 24);
      ctx.fillStyle = '#6eff87';
      ctx.fillRect(-4, -5, 16, 3);
      break;
    case 'quat':
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-3, 0, 6, 8);
      ctx.fillStyle = '#35bdd1';
      ctx.fillRect(-12, -14, 24, 14);
      ctx.fillStyle = '#a8f9ff';
      ctx.fillRect(-10, -16, 20, 4);
      ctx.fillStyle = '#ffe28a';
      ctx.fillRect(-5, -10, 3, 6);
      ctx.fillRect(2, -10, 3, 6);
      break;
    case 'guitar': {
      // Yui's iconic Cherry Sunburst Les Paul ("Giita") — Rockstar Slung Concert Strumming!
      const strumOsc = isCasting ? Math.sin(tSec * 36) : Math.sin(tSec * 4.5);
      ctx.translate(-dirSign * 2, isCasting ? -4 + Math.abs(strumOsc) * -2 : Math.sin(tSec * 4.2) * 1.5);
      ctx.rotate(isCasting ? -dirSign * 0.72 + strumOsc * 0.16 : -dirSign * 0.42 + strumOsc * 0.05);
      // Black/Gold Shoulder Guitar Strap
      ctx.fillStyle = '#291c2b';
      ctx.fillRect(-10, -2, 20, 3);
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-8, -2, 2, 3);
      ctx.fillRect(6, -2, 2, 3);
      // Neck & dark rosewood fretboard with glowing beat frets!
      ctx.fillStyle = '#3a1c12';
      ctx.fillRect(-2, -28, 4, 20);
      ctx.fillStyle = isCasting ? '#ffe27a' : '#d6b48a';
      ctx.fillRect(-2, -24, 4, 1);
      ctx.fillRect(-2, -19, 4, 1);
      ctx.fillRect(-2, -14, 4, 1);
      ctx.fillStyle = '#9c5e2b';
      ctx.fillRect(-4, -31, 8, 5);
      // Golden tuning pegs
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(-6, -30, 2, 2);
      ctx.fillRect(4, -30, 2, 2);
      // Cherry Sunburst Les Paul Body
      ctx.fillStyle = '#b5281c';
      ctx.fillRect(-9, -10, 18, 18);
      ctx.fillStyle = '#e0602c';
      ctx.fillRect(-7, -8, 14, 14);
      ctx.fillStyle = '#ffc44d';
      ctx.fillRect(-5, -6, 10, 10);
      // Cream Pickguard & Vibrating Golden Strings
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(1, -5, 4, 7);
      const strShift = isCasting ? Math.round(Math.sin(tSec * 52)) : 0;
      ctx.fillStyle = isCasting ? '#ff9be0' : '#ffe27a';
      ctx.fillRect(-1 + strShift, -26, 1, 25);
      ctx.fillRect(1 - strShift, -26, 1, 25);
      // Radiating sonic beat ripples + strumming pick glint when attacking!
      if (isCasting) {
        ctx.save();
        const waveR = 11 + ((tSec * 38) % 14);
        ctx.strokeStyle = 'rgba(230, 40, 142, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -1, waveR, -0.9, 0.9);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(235, 180, 36, 0.82)';
        ctx.beginPath();
        ctx.arc(0, -1, waveR * 0.72, Math.PI - 0.9, Math.PI + 0.9);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'ngoclong':
      // Thanh Long Ngọc Hoàn (Luminous Jade-Silver Celestial Halo Ring + Emerald Dragon Core)
      ctx.translate(dirSign * 2, -6);
      ctx.rotate(tSec * 2.2);
      ctx.fillStyle = '#61afb1';
      ctx.fillRect(-10, -10, 20, 4);
      ctx.fillRect(-10, 6, 20, 4);
      ctx.fillRect(-10, -10, 4, 20);
      ctx.fillRect(6, -10, 4, 20);
      ctx.fillStyle = '#a9eedf';
      ctx.fillRect(-8, -11, 16, 2);
      ctx.fillRect(-8, 9, 16, 2);
      ctx.fillStyle = '#d8ccf0';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -1, 2, 2);
      break;
  }
  ctx.restore();
}

interface ActiveFloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  kind: string;
  startedAt: number;
}

interface Props {
  self: PlayerPrivateState;
  players: PlayerPublicState[];
  entities: WorldEntityState[];
  inkStrokes: InkStrokeEvent[];
  incomingVfx: VfxEvent[];
  incomingTexts: FloatingTextEvent[];
  remoteMovesRef: React.MutableRefObject<Map<string, RemoteMovePacket>>;
  chatBubblesRef: React.MutableRefObject<Map<string, ChatBubbleEntry>>;
  forceSyncRef: React.MutableRefObject<ForceSyncState | null>;
  autoTarget: { x: number; y: number } | null;
  joystickVector: { dx: number; dy: number };
  pixelateMap: boolean;
  showOtherPlayers: boolean;
  brushDrawActive: boolean;
  inkColor: string;
  onClearAutoTarget: () => void;
  onMoveSync: (x: number, y: number, vx: number, vy: number, facing: FacingDir, seq: number) => void;
  onInteractEntity: (entity: WorldEntityState) => void;
  onSelectPlayer: (player: PlayerPublicState) => void;
  onCommitInkStroke: (points: { x: number; y: number }[], color: string) => void;
  onCorridorGlitchTrigger?: () => void;
  onNearbyNpcChange?: (entity: WorldEntityState | null) => void;
  glitchIntensity?: number;
  freezeFrame?: boolean;
  ss2RitualVanished?: ('elder' | 'merchant' | 'alchemist')[];
  onEnterSs2Rift?: () => void;
  backroomsNoclipCharge?: number;
  backroomsDropSeq?: number;
  collectedAlmonds?: string[];
  backroomsSanityBoostSeq?: number;
  onBackroomsEnterReady?: () => void;
  onBackroomsNearbyChange?: (nearby: { kind: 'almond' | 'exit' | 'hollow_npc'; id: string; label: string } | null) => void;
  onBackroomsPickup?: (itemId: string) => void;
  onBackroomsExit?: (exitId: string) => void;
  hollowDialogueOpen?: boolean;
  hollowRuptureSeq?: number;
  backroomsAttackEvent?: { seq: number; damage: number; range: number; isUlt: boolean } | null;
  backroomsHealEventSeq?: number;
  onBackroomsOpenHollowNpc?: () => void;
  onBackroomsMimicChat?: (msg: { sender: string; text: string; distorted: boolean }) => void;
  onBackroomsHollowDefeated?: () => void;
  onBackroomsPlayerShredDead?: () => void;
  onBackroomsLocalHpChange?: (hp: number) => void;
  pvpSuperTrigger?: Omit<PvpSuperAnimState, 'startedAt' | 'durationMs'> | null;
}

interface Motes {
  x: number;
  y: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  color: string;
}

export const GameCanvas: React.FC<Props> = ({
  self,
  players,
  entities,
  inkStrokes,
  incomingVfx,
  incomingTexts,
  remoteMovesRef,
  chatBubblesRef,
  forceSyncRef,
  autoTarget,
  joystickVector,
  pixelateMap,
  showOtherPlayers,
  brushDrawActive,
  inkColor,
  onClearAutoTarget,
  onMoveSync,
  onInteractEntity,
  onSelectPlayer,
  onCommitInkStroke,
  onCorridorGlitchTrigger,
  onNearbyNpcChange,
  glitchIntensity = 0,
  freezeFrame = false,
  ss2RitualVanished = [],
  onEnterSs2Rift,
  backroomsNoclipCharge = 0,
  backroomsDropSeq = 0,
  collectedAlmonds = [],
  backroomsSanityBoostSeq = 0,
  onBackroomsEnterReady,
  onBackroomsNearbyChange,
  onBackroomsPickup,
  onBackroomsExit,
  hollowDialogueOpen = false,
  hollowRuptureSeq = 0,
  backroomsAttackEvent = null,
  backroomsHealEventSeq = 0,
  onBackroomsOpenHollowNpc,
  onBackroomsMimicChat,
  onBackroomsHollowDefeated,
  onBackroomsPlayerShredDead,
  onBackroomsLocalHpChange,
  pvpSuperTrigger = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef({
    self,
    players,
    entities,
    inkStrokes,
    autoTarget,
    joystickVector,
    pixelateMap,
    showOtherPlayers,
    brushDrawActive,
    inkColor,
    glitchIntensity,
    freezeFrame,
    ss2RitualVanished,
    backroomsNoclipCharge,
    collectedAlmonds,
    hollowDialogueOpen,
  });
  stateRef.current = {
    self,
    players,
    entities,
    inkStrokes,
    autoTarget,
    joystickVector,
    pixelateMap,
    showOtherPlayers,
    brushDrawActive,
    inkColor,
    glitchIntensity,
    freezeFrame,
    ss2RitualVanished,
    backroomsNoclipCharge,
    collectedAlmonds,
    hollowDialogueOpen,
  };

  const callbacksRef = useRef({
    onClearAutoTarget,
    onMoveSync,
    onInteractEntity,
    onSelectPlayer,
    onCommitInkStroke,
    onCorridorGlitchTrigger,
    onNearbyNpcChange,
    onEnterSs2Rift,
    onBackroomsEnterReady,
    onBackroomsNearbyChange,
    onBackroomsPickup,
    onBackroomsExit,
    onBackroomsOpenHollowNpc,
    onBackroomsMimicChat,
    onBackroomsHollowDefeated,
    onBackroomsPlayerShredDead,
    onBackroomsLocalHpChange,
  });
  callbacksRef.current = {
    onClearAutoTarget,
    onMoveSync,
    onInteractEntity,
    onSelectPlayer,
    onCommitInkStroke,
    onCorridorGlitchTrigger,
    onNearbyNpcChange,
    onEnterSs2Rift,
    onBackroomsEnterReady,
    onBackroomsNearbyChange,
    onBackroomsPickup,
    onBackroomsExit,
    onBackroomsOpenHollowNpc,
    onBackroomsMimicChat,
    onBackroomsHollowDefeated,
    onBackroomsPlayerShredDead,
    onBackroomsLocalHpChange,
  };
  const lastNearbyNpcIdRef = useRef<string | null>(null);
  const lastBrNearbyKeyRef = useRef<string | null>(null);
  const brDropRef = useRef<BackroomsDropAnim>({
    active: false,
    startedAt: 0,
    stage: 'done',
    enteredSent: false,
    splashPlayed: false,
  });
  const brSanityRef = useRef(100);
  const brHallucinationRef = useRef<BackroomsHallucination | null>(null);
  const brNextHallucAtRef = useRef(0);
  const hollowRef = useRef<HollowEntityState | null>(null);
  const brLocalHpRef = useRef<number>(self.maxHp || 1000);
  const pvpSuperRef = useRef<PvpSuperAnimState | null>(null);

  useEffect(() => {
    if (hollowRuptureSeq > 0 && hollowRef.current) {
      startHollowTransformation(hollowRef.current, performance.now());
    }
  }, [hollowRuptureSeq]);

  useEffect(() => {
    if (backroomsHealEventSeq > 0 && stateRef.current.self.worldId === 'backrooms_l0') {
      const mx = stateRef.current.self.maxHp || 1000;
      brLocalHpRef.current = Math.min(mx, brLocalHpRef.current + Math.round(mx * 0.5));
      callbacksRef.current.onBackroomsLocalHpChange?.(brLocalHpRef.current);
      if (hollowRef.current) {
        const pNow = performance.now();
        const pushed = repelHollowFromPlayer(hollowRef.current, localPosRef.current.x, localPosRef.current.y, pNow);
        if (pushed) {
          ringsRef.current.push({ x: localPosRef.current.x, y: localPosRef.current.y, maxRadius: 240, color: '#72ffe0', life: 0, maxLife: 0.45 });
          shakeRef.current.amp = Math.max(shakeRef.current.amp, 8);
          textListRef.current.push({
            id: `br_repel_${pNow}`,
            x: hollowRef.current.x,
            y: hollowRef.current.y - 72,
            text: 'ĐẨY LÙI & CHOÁNG!',
            color: '#72ffe0',
            kind: 'crit',
            startedAt: pNow,
          });
        }
      }
    }
  }, [backroomsHealEventSeq]);

  useEffect(() => {
    if (!backroomsAttackEvent || stateRef.current.self.worldId !== 'backrooms_l0') return;
    const h = hollowRef.current;
    if (!h) return;
    const now = performance.now();
    const res = applyPlayerAttackToHollow(
      h,
      localPosRef.current.x,
      localPosRef.current.y,
      backroomsAttackEvent.damage,
      backroomsAttackEvent.range,
      now,
      backroomsAttackEvent.isUlt
    );
    if (res.hit) {
      shakeRef.current.amp = Math.max(shakeRef.current.amp, backroomsAttackEvent.isUlt ? 10 : 5);
      textListRef.current.push({
        id: `br_hit_${now}_${Math.random()}`,
        x: h.x + (Math.random() - 0.5) * 32,
        y: h.y - 54,
        text: `${res.crit ? 'CRIT! ' : ''}-${res.dmg.toLocaleString('en-US')}`,
        color: res.crit || backroomsAttackEvent.isUlt ? '#ffe28a' : '#ff6b8b',
        kind: res.crit || backroomsAttackEvent.isUlt ? 'crit' : 'damage',
        startedAt: now,
      });
      if (res.killed) {
        sfx.backroomsHollow('hollow_die');
        shakeRef.current.amp = Math.max(shakeRef.current.amp, 16);
        callbacksRef.current.onBackroomsHollowDefeated?.();
      }
    }
  }, [backroomsAttackEvent]);

  useEffect(() => {
    if (pvpSuperTrigger) {
      const sDef = SKINS.find((s) => s.id === (pvpSuperTrigger.casterSkinId || stateRef.current.self.skinId));
      if (sDef?.portraitUrl) {
        void preloadMapImage(sDef.portraitUrl, true);
      }
      pvpSuperRef.current = {
        ...pvpSuperTrigger,
        startedAt: -1,
        durationMs: PVP_SUPER_DURATION_MS,
      };
      sfx.pvpCutsceneSlam(pvpSuperTrigger.theme);
    }
  }, [pvpSuperTrigger]);

  useEffect(() => {
    if (backroomsDropSeq > 0) {
      brDropRef.current = {
        active: true,
        startedAt: -1,
        stage: 'sinking',
        enteredSent: false,
        splashPlayed: false,
      };
      brSanityRef.current = 100;
      brHallucinationRef.current = null;
      brNextHallucAtRef.current = performance.now() + 18000;
    }
  }, [backroomsDropSeq]);

  useEffect(() => {
    if (backroomsSanityBoostSeq > 0) {
      brSanityRef.current = Math.min(100, brSanityRef.current + 38);
      if (stateRef.current.self.worldId === 'backrooms_l0') {
        const mx = stateRef.current.self.maxHp || 1000;
        brLocalHpRef.current = Math.min(mx, brLocalHpRef.current + Math.round(mx * 0.45));
        callbacksRef.current.onBackroomsLocalHpChange?.(brLocalHpRef.current);
        if (hollowRef.current) {
          repelHollowFromPlayer(hollowRef.current, localPosRef.current.x, localPosRef.current.y, performance.now());
        }
      }
    }
  }, [backroomsSanityBoostSeq]);
  const corridorRef = useRef({ wallHit: false, wallHitX: 0, triggered: false, darkness: 0 });
  const glitchBufRef = useRef<HTMLCanvasElement | null>(null);
  const titleGlitchBufRef = useRef<HTMLCanvasElement | null>(null);
  const glitchFreezeUntilRef = useRef(0);
  const lastGlitchCaptureAtRef = useRef(0);
  const ss2RiftTriggeredRef = useRef(false);
  const activeStrokeRef = useRef<{ x: number; y: number }[] | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokeLenRef = useRef<number>(0);

  const localPosRef = useRef({ x: self.x, y: self.y, facing: self.facing, init: false });
  if (!localPosRef.current.init) {
    localPosRef.current = { x: self.x, y: self.y, facing: self.facing, init: true };
  }

  const remoteSmoothRef = useRef<
    Map<
      string,
      {
        rx: number;
        ry: number;
        tx: number;
        ty: number;
        vx: number;
        vy: number;
        facing: FacingDir;
        anim: PlayerPublicState['anim'];
        flying: boolean;
        lastSeq: number;
        lastPacketAt: number;
      }
    >
  >(new Map());
  const moveSeqRef = useRef(0);
  const lastForceSyncNonceRef = useRef(0);
  const entityVisRef = useRef<
    Map<
      string,
      {
        rx: number;
        ry: number;
        vx: number;
        vy: number;
        srvX: number;
        srvY: number;
        srvAt: number;
        facing: 'left' | 'right';
        walkPhase: number;
        speed: number;
      }
    >
  >(new Map());
  const keysRef = useRef<Set<string>>(new Set());
  const clickTargetRef = useRef<{ x: number; y: number; entityId?: string } | null>(null);
  const cameraRef = useRef({
    x: self.x,
    y: self.y,
    zoom: typeof window !== 'undefined' && window.innerWidth < 768 ? 0.68 : 0.92,
  });

  const vfxListRef = useRef<ActiveVfx[]>([]);
  const decalsRef = useRef<GroundDecal[]>([]);
  const textListRef = useRef<ActiveFloatingText[]>([]);
  const burstsRef = useRef<BurstParticle[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const shakeRef = useRef({ amp: 0, flashAlpha: 0, flashColor: '#b8e8ff', zoomPunch: 0 });
  const afterimagesRef = useRef<
    { x: number; y: number; facing: FacingDir; skinIdx: number; col: number; color: string; life: number; maxLife: number }[]
  >([]);
  const hpTrailRef = useRef<Map<string, number>>(new Map());

  // Clear lingering VFX / texts / screen shake whenever switching worlds (sect <-> pvp <-> trial <-> ss2)
  useEffect(() => {
    vfxListRef.current = [];
    decalsRef.current = [];
    textListRef.current = [];
    burstsRef.current = [];
    ringsRef.current = [];
    entityVisRef.current.clear();
    afterimagesRef.current = [];
    hpTrailRef.current.clear();
    ss2RiftTriggeredRef.current = false;
    shakeRef.current = { amp: 0, flashAlpha: 0, flashColor: '#b8e8ff', zoomPunch: 0 };
    const isMob = typeof window !== 'undefined' && window.innerWidth < 768;
    if (self.worldId === 'ss2') {
      cameraRef.current.zoom = isMob ? 0.56 : 0.72;
    } else {
      cameraRef.current.zoom = isMob ? 0.68 : 0.92;
    }
  }, [self.worldId]);

  useEffect(() => {
    const now = performance.now();
    const curSelf = stateRef.current.self;
    const lp = localPosRef.current;
    if (incomingVfx.length > 0) {
      for (const v of incomingVfx) {
        if (v.worldId && curSelf && v.worldId !== curSelf.worldId) continue;
        const dOrig = Math.hypot(v.x - lp.x, v.y - lp.y);
        const dTgt = v.tx !== undefined && v.ty !== undefined ? Math.hypot(v.tx - lp.x, v.ty - lp.y) : dOrig;
        const dist = Math.min(dOrig, dTgt);
        if (dist > 1100) continue;

        vfxListRef.current.push({ ...v, startedAt: now });
        const decal = createGroundDecalFromVfx(v, now);
        if (decal) {
          decalsRef.current.push(decal);
          if (decalsRef.current.length > 28) {
            decalsRef.current.shift();
          }
        }
        if (v.kind === 'boss_telegraph') continue;

        const shakeFalloff = dist <= 560 ? Math.max(0, 1 - dist / 560) : 0;
        const applyShake = (amp: number, flashAlpha = 0, flashColor = '#b8e8ff', zoomPunch = 0) => {
          if (shakeFalloff <= 0.02) return;
          const nextAmp = amp * shakeFalloff;
          const nextFlash = flashAlpha * shakeFalloff;
          const resolvedZoom = zoomPunch > 0 ? zoomPunch : amp >= 10 ? 0.026 : 0;
          const nextZoom = resolvedZoom * shakeFalloff;
          if (nextAmp >= shakeRef.current.amp) {
            shakeRef.current.amp = nextAmp;
          }
          if (nextFlash > shakeRef.current.flashAlpha) {
            shakeRef.current.flashAlpha = nextFlash;
            shakeRef.current.flashColor = flashColor;
          }
          if (nextZoom > shakeRef.current.zoomPunch) {
            shakeRef.current.zoomPunch = nextZoom;
          }
        };

        // Spawn procedural particle bursts, shockwaves & distance-attenuated screen shake!
        const spawnBursts = (cx: number, cy: number, count: number, colors: string[], speed: number, gravity = 180) => {
          for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = speed * (0.4 + Math.random() * 0.8);
            burstsRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 45,
              size: Math.random() > 0.5 ? 5 : 4,
              color: colors[i % colors.length],
              life: 0,
              maxLife: 0.35 + Math.random() * 0.35,
              gravity,
            });
          }
        };

        if ((v.casterSkinId === 'admin_yui' || v.kind === 'guitar_strum' || v.kind === 'guitar_encore') && v.kind !== 'thien_kiep' && v.kind !== 'dotpha') {
          const isUlt =
            v.kind === 'vankiem' ||
            v.kind === 'dao_whirl' ||
            v.kind === 'thuong_barrage' ||
            v.kind === 'phap_meteor' ||
            v.kind === 'cung_rain' ||
            v.kind === 'quat_tornado' ||
            (v.kind === 'guitar_encore' && v.skillId !== 'basic_guitar_chord3') ||
            v.skillId === 'fuwa_fuwa_encore' ||
            v.skillId === 'giang_son_nhu_hoa';
          applyShake(isUlt ? 10 : 4, isUlt ? 0.08 : 0.02, '#e6288e');
          const px = v.x;
          const py = v.y;
          ringsRef.current.push({ x: px, y: py, maxRadius: isUlt ? 240 : 105, color: '#e6288e', life: 0, maxLife: isUlt ? 0.78 : 0.42 });
          if (isUlt) {
            ringsRef.current.push({ x: px, y: py, maxRadius: 145, color: '#ebb424', life: -0.14, maxLife: 0.64 });
            ringsRef.current.push({ x: px, y: py, maxRadius: 310, color: '#f482c4', life: -0.26, maxLife: 0.86 });
          }
          spawnBursts(px, py - 24, isUlt ? 46 : 16, ['#e6288e', '#f482c4', '#ebb424', '#22c4a0'], isUlt ? 290 : 195, 70);
        } else if ((v.casterSkinId === 'special_thanhhuyen' || v.kind === 'ngoclong_slash' || v.kind === 'ngoclong_ulti') && v.kind !== 'thien_kiep' && v.kind !== 'dotpha') {
          const isUlt =
            v.kind === 'vankiem' ||
            v.kind === 'dao_whirl' ||
            v.kind === 'thuong_barrage' ||
            v.kind === 'phap_meteor' ||
            v.kind === 'cung_rain' ||
            v.kind === 'quat_tornado' ||
            v.kind === 'ngoclong_ulti' ||
            v.skillId === 'cuu_thien_thanh_long' ||
            v.skillId === 'giang_son_nhu_hoa';
          applyShake(isUlt ? 11 : 4.5, isUlt ? 0.08 : 0.02, '#3c9e9f');
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: isUlt ? 255 : 112, color: '#1d767a', life: 0, maxLife: isUlt ? 0.82 : 0.44 });
          if (isUlt) {
            ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 155, color: '#3c9e9f', life: -0.14, maxLife: 0.68 });
            ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 330, color: '#b8a8dc', life: -0.28, maxLife: 0.9 });
          }
          spawnBursts(v.x, v.y - 26, isUlt ? 48 : 16, ['#1d767a', '#3c9e9f', '#72d8c5', '#b8a8dc'], isUlt ? 300 : 200, 50);
        } else if ((v.casterSkinId === 'special_ultraman' || v.kind === 'ultraman_slash' || v.kind === 'ultraman_beam' || v.kind === 'ultraman_pillar') && v.kind !== 'thien_kiep' && v.kind !== 'dotpha') {
          const isUlt = v.kind === 'ultraman_beam' || v.skillId === 'spacium_beam';
          applyShake(isUlt ? 11 : 4.5, isUlt ? 0.09 : 0.02, '#226ce6');
          const bx = v.tx ?? v.x;
          const by = v.ty ?? v.y;
          ringsRef.current.push({ x: bx, y: by, maxRadius: isUlt ? 250 : 110, color: '#226ce6', life: 0, maxLife: isUlt ? 0.8 : 0.42 });
          spawnBursts(bx, by - 22, isUlt ? 44 : 18, ['#226ce6', '#36c2f0', '#d83a4a', '#99dcff'], isUlt ? 310 : 210, 60);
        } else if ((v.casterSkinId === 'special_mio' || v.kind === 'mio_bass_wave' || v.kind === 'mio_amp_drop') && v.kind !== 'thien_kiep' && v.kind !== 'dotpha') {
          const isUlt = v.skillId === 'mio_bass_solo' || v.kind === 'mio_amp_drop';
          applyShake(isUlt ? 10 : 4.5, isUlt ? 0.08 : 0.02, '#6f42e8');
          const bx = v.skillId === 'mio_bass_solo' ? v.x : v.tx ?? v.x;
          const by = v.skillId === 'mio_bass_solo' ? v.y : v.ty ?? v.y;
          ringsRef.current.push({ x: bx, y: by, maxRadius: isUlt ? 245 : 115, color: '#6f42e8', life: 0, maxLife: isUlt ? 0.82 : 0.44 });
          spawnBursts(bx, by - 22, isUlt ? 46 : 18, ['#6f42e8', '#b399ff', '#4b55c9', '#8c62ff'], isUlt ? 290 : 195, 75);
        } else if (
          (v.casterSkinId === 'special_vuonglam' ||
            v.kind === 'vl_tram_nguyet' ||
            v.kind === 'vl_ma_tran' ||
            v.kind === 'vl_huyet_an' ||
            v.kind === 'vl_vuc_tham' ||
            v.kind === 'vl_huyet_long') &&
          v.kind !== 'thien_kiep' &&
          v.kind !== 'dotpha'
        ) {
          const isUlt = v.kind === 'vl_huyet_long' || v.skillId === 'vl_phong_rong_mau';
          applyShake(isUlt ? 14 : 6, isUlt ? 0.11 : 0.03, '#7a0009', isUlt ? 0.032 : 0.01);
          const bx = isUlt ? v.x : v.tx ?? v.x;
          const by = isUlt ? v.y : v.ty ?? v.y;
          ringsRef.current.push({ x: bx, y: by, maxRadius: isUlt ? 335 : 145, color: '#b80012', life: 0, maxLife: isUlt ? 0.95 : 0.48 });
          if (isUlt) {
            ringsRef.current.push({ x: bx, y: by, maxRadius: 215, color: '#ec0814', life: -0.14, maxLife: 0.72 });
          }
          spawnBursts(bx, by - 24, isUlt ? 64 : 24, ['#7a0009', '#b80012', '#ec0814', '#ff2a2a'], isUlt ? 340 : 225, 60);
        } else if (
          (v.casterSkinId === 'special_huyetnhan' ||
            v.kind === 'huyet_trao' ||
            v.kind === 'huyet_lien' ||
            v.kind === 'huyet_an' ||
            v.kind === 'vuc_huyet' ||
            v.kind === 'than_long') &&
          v.kind !== 'thien_kiep' &&
          v.kind !== 'dotpha'
        ) {
          const isUlt = v.kind === 'than_long' || v.skillId === 'than_long_huyet_anh';
          applyShake(isUlt ? 14 : 5, isUlt ? 0.11 : 0.02, '#a3082a');
          const bx = isUlt ? v.x : v.tx ?? v.x;
          const by = isUlt ? v.y : v.ty ?? v.y;
          ringsRef.current.push({ x: bx, y: by, maxRadius: isUlt ? 340 : 135, color: '#d40a37', life: 0, maxLife: isUlt ? 0.95 : 0.48 });
          if (isUlt) {
            ringsRef.current.push({ x: bx, y: by, maxRadius: 220, color: '#eab338', life: -0.15, maxLife: 0.72 });
          }
          spawnBursts(bx, by - 24, isUlt ? 64 : 20, ['#9b0628', '#d40a37', '#f02950', '#eab338'], isUlt ? 340 : 210, 65);
        } else if (v.kind === 'loiphap') {
          applyShake(8, 0.18, '#bfe6ff');
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 115, color: '#8ce2ff', life: 0, maxLife: 0.42 });
          spawnBursts(v.x, v.y - 16, 20, ['#ffffff', '#8ce2ff', '#b876ff'], 240, 220);
        } else if (v.kind === 'vankiem') {
          applyShake(6.5, 0.12, '#8ce2ff');
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 165, color: '#52c8ff', life: 0, maxLife: 0.52 });
          spawnBursts(v.x, v.y - 24, 24, ['#c9f3ff', '#52c8ff', '#f5c451'], 260, 140);
        } else if (v.kind === 'kiemkhi') {
          applyShake(3.2, 0);
          const bx = v.tx ?? v.x;
          const by = v.ty ?? v.y;
          ringsRef.current.push({ x: bx, y: by, maxRadius: 56, color: '#72ffe0', life: 0, maxLife: 0.28 });
          spawnBursts(bx, by - 20, 10, ['#ffffff', '#72ffe0', '#f5c451'], 180, 120);
        } else if (v.kind === 'dotpha') {
          applyShake(11, 0.24, '#ffe88a');
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 185, color: '#f5c451', life: 0, maxLife: 0.7 });
          spawnBursts(v.x, v.y - 20, 32, ['#fff4b8', '#f5c451', '#72ffe0'], 280, -60);
        } else if (v.kind === 'hothe') {
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 90, color: '#3ec79a', life: 0, maxLife: 0.45 });
          spawnBursts(v.x, v.y - 20, 14, ['#96ffe0', '#3ec79a', '#f5c451'], 140, -90);
        } else if (v.kind === 'danhoi') {
          spawnBursts(v.x, v.y - 16, 16, ['#8cf5cf', '#ff9eb5', '#ffffff'], 120, -110);
        } else if (v.kind === 'dao_cleave' || v.kind === 'dao_whirl') {
          applyShake(v.kind === 'dao_whirl' ? 9 : 4.5, v.kind === 'dao_whirl' ? 0.12 : 0, '#ff7854');
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: v.kind === 'dao_whirl' ? 240 : 140, color: '#ff6b4a', life: 0, maxLife: 0.42 });
          spawnBursts(v.x, v.y - 18, v.kind === 'dao_whirl' ? 28 : 14, ['#ff6b4a', '#ffe6b3', '#ff2e4c'], 250, 120);
        } else if (v.kind === 'thuong_thrust' || v.kind === 'thuong_barrage') {
          applyShake(4.5, 0);
          const bx = v.tx ?? v.x;
          const by = v.ty ?? v.y;
          ringsRef.current.push({ x: bx, y: by, maxRadius: 90, color: '#ffd147', life: 0, maxLife: 0.35 });
          spawnBursts(bx, by - 16, 18, ['#ffd147', '#ffffff', '#ff9640'], 240, 90);
        } else if (v.kind === 'phap_orb' || v.kind === 'phap_meteor') {
          const bx = v.x;
          const by = v.y;
          const px = v.kind === 'phap_orb' ? (v.tx ?? v.x) : bx;
          const py = v.kind === 'phap_orb' ? (v.ty ?? v.y) : by;
          applyShake(v.kind === 'phap_meteor' ? 10 : 4.5, v.kind === 'phap_meteor' ? 0.2 : 0.06, '#e2a8ff');
          ringsRef.current.push({ x: px, y: py, maxRadius: v.radius || 120, color: '#c37dff', life: 0, maxLife: 0.5 });
          spawnBursts(px, py - 18, v.kind === 'phap_meteor' ? 32 : 16, ['#ff70c8', '#c37dff', '#ffe875'], 260, 100);
        } else if (v.kind === 'hoa_splash' || v.kind === 'hoa_dragon') {
          const px = v.tx ?? v.x;
          const py = v.ty ?? v.y;
          ringsRef.current.push({ x: px, y: py, maxRadius: 95, color: v.color || '#4de8c2', life: 0, maxLife: 0.45 });
          spawnBursts(px, py - 18, 18, ['#182038', v.color || '#4de8c2', '#ffe28a', '#ff9ec4'], 210, 60);
        } else if (v.kind === 'cung_arrow' || v.kind === 'cung_rain') {
          const px = v.kind === 'cung_rain' ? v.x : (v.tx ?? v.x);
          const py = v.kind === 'cung_rain' ? v.y : (v.ty ?? v.y);
          ringsRef.current.push({ x: px, y: py, maxRadius: v.kind === 'cung_rain' ? 210 : 52, color: '#6eff87', life: 0, maxLife: 0.4 });
          spawnBursts(px, py - 20, v.kind === 'cung_rain' ? 26 : 10, ['#6eff87', '#ffe86b', '#ffffff'], 220, 140);
        } else if (v.kind === 'quat_wind' || v.kind === 'quat_tornado') {
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: v.kind === 'quat_tornado' ? 180 : 80, color: '#63f2ff', life: 0, maxLife: 0.48 });
          spawnBursts(v.x, v.y - 20, 18, ['#63f2ff', '#a8f9ff', '#9effd8'], 200, -50);
        } else if (v.kind === 'thien_kiep') {
          const isMajor = (v.radius || 180) >= 240;
          applyShake(isMajor ? 15 : 11, isMajor ? 0.3 : 0.2, isMajor ? '#d8a6ff' : '#fff0a8');
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: isMajor ? 240 : 175, color: v.color || '#ffd56b', life: 0, maxLife: 0.95 });
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: isMajor ? 160 : 120, color: '#ffffff', life: 0, maxLife: 0.65 });
          spawnBursts(v.x, v.y - 36, isMajor ? 42 : 26, ['#ffffff', '#ffe875', '#b876ff', '#8ce2ff'], 340, 160);
        }
      }
    }
  }, [incomingVfx]);

  useEffect(() => {
    const now = performance.now();
    const curSelf = stateRef.current.self;
    const lp = localPosRef.current;
    if (incomingTexts.length > 0) {
      for (const t of incomingTexts) {
        if (t.worldId && curSelf && t.worldId !== curSelf.worldId) continue;
        if (Math.hypot(t.x - lp.x, t.y - lp.y) > 1050) continue;
        textListRef.current.push({ ...t, startedAt: now });
        if (t.kind === 'crit' && Math.hypot(t.x - lp.x, t.y - lp.y) <= 460) {
          shakeRef.current.zoomPunch = Math.max(shakeRef.current.zoomPunch, 0.015);
          shakeRef.current.amp = Math.max(shakeRef.current.amp, 2.8);
        }
      }
    }
  }, [incomingTexts]);

  useEffect(() => {
    if (autoTarget) {
      clickTargetRef.current = { x: autoTarget.x, y: autoTarget.y };
    }
  }, [autoTarget]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keysRef.current.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const manifests = new Map<string, MapManifest>();
    const imgCache = new Map<string, HTMLImageElement>();
    let cultMeta: CultivatorMeta | null = null;
    let entMeta: EntitiesMeta | null = null;
    let vfxMeta: VfxMeta | null = null;

    const loadImage = (src: string, highPriority = false) =>
      preloadMapImage(src, highPriority).then((img) => {
        if (img) imgCache.set(src, img);
        return img;
      });

    (async () => {
      try {
        // Warm all 13 tiny inline Sea Map previews synchronously in RAM (0 network cost, 0ms instant fallback!)
        warmAllSeaPreviews();

        // STAGE 0 (HIGHEST PRIORITY): If player spawns inside a Sea Map, fetch its Full HD WebP IMMEDIATELY!
        const initSea = getSeaMapDef(stateRef.current.self.worldId);
        if (initSea) {
          void loadImage(initSea.imageUrl, true);
        }

        // STAGE 1: Load core manifests + active world first so map renders instantaneously!
        const [mSect, cRes, eRes, vRes] = await Promise.all([
          fetch('/assets/map/manifest.json').then((r) => r.json()),
          fetch('/assets/sprites/cultivator_sheet.json?v=7').then((r) => r.json()),
          fetch('/assets/sprites/entities_sheet.json').then((r) => r.json()),
          fetch('/assets/sprites/vfx_sheet.json').then((r) => r.json()),
        ]);
        if (cancelled) return;
        manifests.set('sect', mSect);
        cultMeta = cRes;
        entMeta = eRes;
        vfxMeta = vRes;

        const coreSprites = [
          '/assets/sprites/cultivator_sheet.png?v=7',
          '/assets/sprites/entities_sheet.png',
          '/assets/sprites/npc_remake_sheet.png?v=3',
          '/assets/sprites/vfx_sheet.png',
        ];
        const sectUrls = [
          mSect.skyBackdrop,
          ...mSect.islands.map((i: { file: string }) => i.file),
          ...(mSect.occluders || []).map((o: { file: string }) => o.file),
          ...mSect.clouds.map((c: { file: string }) => c.file),
        ];

        // Load current map + core sprites first with high priority
        if (initSea) {
          await Promise.all([loadImage(initSea.imageUrl, true), ...coreSprites.map((u) => loadImage(u, true))]);
          if (cancelled) return;
          void Promise.all(sectUrls.map((u) => loadImage(u, false)));
        } else {
          await Promise.all([...sectUrls.map((u) => loadImage(u, true)), ...coreSprites.map((u) => loadImage(u, true))]);
        }
        if (cancelled) return;

        // STAGE 2: Load secondary worlds & special VFX sheets in background
        const [mPvp, mTrial, mGlitch, mSs2] = await Promise.all([
          fetch('/assets/pvp/manifest.json').then((r) => r.json()).catch(() => null),
          fetch('/assets/trial/manifest.json?v=2').then((r) => r.json()).catch(() => null),
          fetch('/assets/glitch/manifest.json?v=2').then((r) => r.json()).catch(() => null),
          fetch('/assets/ss2/manifest.json?v=1').then((r) => r.json()).catch(() => null),
        ]);
        if (cancelled) return;
        if (mPvp) manifests.set('pvp', mPvp);
        if (mTrial) manifests.set('trial', mTrial);
        if (mGlitch) manifests.set('glitch', mGlitch);
        if (mSs2) manifests.set('ss2', mSs2);

        const secondaryUrls = [
          '/assets/sprites/boss_sheet.png?v=4',
          '/assets/sprites/yui_vfx_sheet.png?v=4',
          '/assets/sprites/thanhhuyen_vfx_sheet.png?v=4',
          '/assets/sprites/ultraman_vfx_sheet.png?v=4',
          '/assets/sprites/mio_vfx_sheet.png?v=4',
          '/assets/sprites/huyetnhan_vfx_sheet.png?v=1',
          '/assets/sprites/vuonglam_vfx_sheet.webp?v=2',
          '/assets/sprites/ult_huyetnhan_dragon.webp?v=1',
          '/assets/sprites/ult_thanhhuyen_dragon.webp?v=1',
          '/assets/sprites/ult_ultraman_spacium.webp?v=1',
          '/assets/sprites/ult_yui_encore.webp?v=1',
          '/assets/sprites/ult_mio_bass.webp?v=1',
          '/assets/sprites/unknown_boss_sheet.png?v=3',
          '/assets/sprites/unknown_vfx_sheet.png?v=2',
          '/assets/sprites/tam_nguyet_sheet.png?v=2',
          '/assets/sprites/tam_nguyet_vfx_sheet.png?v=1',
          HOLLOW_SPRITE_URL,
          ...(mPvp ? [mPvp.skyBackdrop, ...mPvp.islands.map((i: { file: string }) => i.file), ...(mPvp.occluders || []).map((o: { file: string }) => o.file)] : []),
          ...(mTrial ? [mTrial.skyBackdrop, ...mTrial.islands.map((i: { file: string }) => i.file)] : []),
          ...(mGlitch ? [mGlitch.skyBackdrop, ...mGlitch.islands.map((i: { file: string }) => i.file)] : []),
          ...(mSs2 ? [mSs2.skyBackdrop, ...mSs2.islands.map((i: { file: string }) => i.file)] : []),
        ];
        await preloadMapImagesBatch(secondaryUrls, 4, false);
        for (const u of secondaryUrls) {
          const ci = getCachedMapImage(u);
          if (ci) imgCache.set(u, ci);
        }
        if (cancelled) return;

        // STAGE 3: Warm only the World Map overview image (do NOT flood all 13 huge Sea Maps in background!)
        void preloadMapImage('/assets/sea/world_map_thien_quyet.webp', false);
      } catch (err) {
        console.error('Asset load error:', err);
      }
    })();

    const motes: Motes[] = Array.from({ length: 95 }, () => ({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      vy: -14 - Math.random() * 20,
      size: Math.random() > 0.65 ? 4 : 3,
      alpha: 0.35 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.35 ? '#72ffe0' : '#ffd875',
    }));

    const cloudInstances = [
      { id: 'cloud-1', x: 100, y: 120, speed: 12, parallax: 0.35, fg: false, alpha: 0.72 },
      { id: 'cloud-2', x: 2400, y: 60, speed: 9, parallax: 0.3, fg: false, alpha: 0.7 },
      { id: 'cloud-5', x: 1200, y: 420, speed: 15, parallax: 0.45, fg: false, alpha: 0.6 },
      { id: 'cloud-3', x: 400, y: 1750, speed: 20, parallax: 1.22, fg: true, alpha: 0.38 },
      { id: 'cloud-4', x: 2700, y: 1620, speed: 18, parallax: 1.24, fg: true, alpha: 0.36 },
    ];

    const waterfallSpots = [
      { x: 642, y: 270, w: 68, h: 210 },
      { x: 1170, y: 810, w: 58, h: 230 },
      { x: 2565, y: 375, w: 62, h: 260 },
      { x: 1130, y: 1845, w: 72, h: 270 },
    ];

    const resize = () => {
      const host = canvas.parentElement;
      const cssW = Math.max(
        1,
        Math.round(canvas.clientWidth || host?.clientWidth || window.visualViewport?.width || window.innerWidth)
      );
      const cssH = Math.max(
        1,
        Math.round(canvas.clientHeight || host?.clientHeight || window.visualViewport?.height || window.innerHeight)
      );
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.max(1, Math.floor(cssW * dpr));
      const nextH = Math.max(1, Math.floor(cssH * dpr));
      if (canvas.width !== nextW) canvas.width = nextW;
      if (canvas.height !== nextH) canvas.height = nextH;
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    window.visualViewport?.addEventListener('resize', resize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => resize())
        : null;
    if (resizeObs && canvas.parentElement) {
      resizeObs.observe(canvas.parentElement);
    }

    let lastTime = performance.now();
    let lastNetSync = 0;
    let lastSentMoving = false;
    let lastSentX = localPosRef.current.x;
    let lastSentY = localPosRef.current.y;
    let lastSentVx = 0;
    let lastSentVy = 0;
    let lastSentFacing: FacingDir = localPosRef.current.facing;
    let lastWorldId = stateRef.current.self.worldId;
    let rafId = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now / 1000;

      const {
        self: curSelf,
        players: allPlayers,
        entities: allEntities,
        joystickVector: joy,
        pixelateMap: pxMap,
        showOtherPlayers: showOthers,
      } = stateRef.current;

      const seaDef = getSeaMapDef(curSelf.worldId);
      const manifest = seaDef ? null : (manifests.get(curSelf.worldId) || manifests.get('sect') || null);
      const lp = localPosRef.current;
      const fs = forceSyncRef.current;
      if (fs && fs.nonce !== lastForceSyncNonceRef.current) {
        lastForceSyncNonceRef.current = fs.nonce;
        lastWorldId = fs.worldId;
        lp.x = fs.x;
        lp.y = fs.y;
        lastSentX = fs.x;
        lastSentY = fs.y;
        lastSentMoving = false;
        moveSeqRef.current = Math.max(moveSeqRef.current, curSelf.moveSeq || 0) + 1;
        cameraRef.current.x = fs.x;
        cameraRef.current.y = fs.y;
        clickTargetRef.current = null;
        remoteSmoothRef.current.clear();
      } else if (curSelf.worldId !== lastWorldId) {
        lastWorldId = curSelf.worldId;
        lp.x = curSelf.x;
        lp.y = curSelf.y;
        lastSentX = curSelf.x;
        lastSentY = curSelf.y;
        lastSentMoving = false;
        moveSeqRef.current = Math.max(moveSeqRef.current, curSelf.moveSeq || 0) + 1;
        cameraRef.current.x = curSelf.x;
        cameraRef.current.y = curSelf.y;
        clickTargetRef.current = null;
        remoteSmoothRef.current.clear();
      }

      const keys = keysRef.current;
      let dx = joy.dx;
      let dy = joy.dy;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;

      if (Math.hypot(dx, dy) > 0.05) {
        clickTargetRef.current = null;
        if (stateRef.current.autoTarget) callbacksRef.current.onClearAutoTarget();
      } else if (clickTargetRef.current) {
        const tx = clickTargetRef.current.x - lp.x;
        const ty = clickTargetRef.current.y - lp.y;
        const dist = Math.hypot(tx, ty);
        const arrivalDist = clickTargetRef.current.entityId ? 105 : 18;
        if (dist < arrivalDist) {
          if (clickTargetRef.current.entityId) {
            const ent = allEntities.find((e) => e.id === clickTargetRef.current?.entityId);
            if (ent) callbacksRef.current.onInteractEntity(ent);
          }
          clickTargetRef.current = null;
          if (stateRef.current.autoTarget) callbacksRef.current.onClearAutoTarget();
          dx = 0;
          dy = 0;
        } else {
          dx = tx / dist;
          dy = ty / dist;
        }
      }

      const isStunned = (curSelf.stunnedUntil || 0) > Date.now();
      const brDrop = brDropRef.current;
      let brDropLockMove = false;
      if (brDrop.active) {
        if (brDrop.startedAt < 0) brDrop.startedAt = now;
        const el = now - brDrop.startedAt;
        if (el < 550) {
          brDrop.stage = 'sinking';
          brDropLockMove = true;
        } else if (el < 1350) {
          brDrop.stage = 'blackout';
          brDropLockMove = true;
          if (!brDrop.enteredSent && el >= 950) {
            brDrop.enteredSent = true;
            callbacksRef.current.onBackroomsEnterReady?.();
          }
        } else if (el < 2150) {
          brDrop.stage = 'glitch';
          brDropLockMove = true;
          if (!brDrop.enteredSent) {
            brDrop.enteredSent = true;
            callbacksRef.current.onBackroomsEnterReady?.();
          }
        } else if (el < 2950) {
          brDrop.stage = 'falling';
          brDropLockMove = el < 2520;
          if (!brDrop.splashPlayed && el >= 2520) {
            brDrop.splashPlayed = true;
            sfx.backroomsNoclip('land');
            shakeRef.current.amp = Math.max(shakeRef.current.amp, 8);
            // Damp mustard-yellow carpet splash droplets on landing!
            for (let i = 0; i < 16; i++) {
              const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
              const spd = 45 + Math.random() * 75;
              burstsRef.current.push({
                x: lp.x,
                y: lp.y + 4,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd * 0.55 - 42,
                size: 4,
                color: i % 2 === 0 ? '#746626' : '#c9b75f',
                life: 0,
                maxLife: 0.48,
                gravity: 170,
              });
            }
          }
        } else {
          brDrop.active = false;
          brDrop.stage = 'done';
        }
      }

      const hLockMove =
        curSelf.worldId === 'backrooms_l0' &&
        Boolean(
          hollowRef.current &&
            (hollowRef.current.phase === 'transforming' ||
              hollowRef.current.phase === 'dialogue' ||
              hollowRef.current.playerDeathActive)
        );
      if (isStunned || brDropLockMove || hLockMove) {
        dx = 0;
        dy = 0;
      } else if ((curSelf.controlsInvertedUntil || 0) > Date.now()) {
        dx = -dx;
        dy = -dy;
      }
      const hSlowMult =
        curSelf.worldId === 'backrooms_l0' && hollowRef.current && now < hollowRef.current.playerSlowUntil ? 0.65 : 1;
      const speed =
        (curSelf.flying && curSelf.worldId !== 'backrooms_l0' ? 410 : 230) *
        Math.max(0.75, 1 + (curSelf.talentSpeedPct || 0) / 100) *
        hSlowMult;
      let vx = 0;
      let vy = 0;
      if (Math.hypot(dx, dy) > 0.05) {
        const len = Math.max(1, Math.hypot(dx, dy));
        vx = (dx / len) * speed;
        vy = (dy / len) * speed;
        if (Math.abs(vy) > Math.abs(vx) * 1.15) {
          lp.facing = vy < 0 ? 'up' : 'down';
        } else if (Math.abs(vx) > 2) {
          lp.facing = vx < 0 ? 'left' : 'right';
        }

        if (curSelf.worldId === 'backrooms_l0') {
          const resolved = resolveBackroomsMove(lp.x, lp.y, lp.x + vx * dt, lp.y + vy * dt);
          lp.x = resolved.x;
          lp.y = resolved.y;
          sfx.backroomsStep();
        } else {
          const onWoodenCorridorBand = curSelf.worldId === 'sect' && lp.y >= 485 && lp.y <= 628 && lp.x >= 3520;
          const maxWorldX = onWoodenCorridorBand ? 7650 : WORLD_WIDTH - 50;
          let nx = Math.max(50, Math.min(maxWorldX, lp.x + vx * dt));
          let ny = Math.max(50, Math.min(WORLD_HEIGHT - 50, lp.y + vy * dt));
          if (!curSelf.flying && !isPointWalkable(nx, ny, curSelf.worldId)) {
            if (isPointWalkable(nx, lp.y, curSelf.worldId)) {
              ny = lp.y;
            } else if (isPointWalkable(lp.x, ny, curSelf.worldId)) {
              nx = lp.x;
            } else {
              const clamped = clampToNearestWalkable(nx, ny, curSelf.worldId);
              nx = clamped.x;
              ny = clamped.y;
            }
          }
          lp.x = nx;
          lp.y = ny;
        }
      }

      // Backrooms Level 0 Sanity Drift, Independent Predator AI (Hắc Nịch Thể), Hallucinations & Nearby Interactables
      if (curSelf.worldId === 'backrooms_l0') {
        if (!hollowRef.current) {
          hollowRef.current = createInitialHollowState(now, curSelf.combatPower || 50_000);
          brLocalHpRef.current = curSelf.maxHp || 1000;
          callbacksRef.current.onBackroomsLocalHpChange?.(brLocalHpRef.current);
        }
        const hState = hollowRef.current;
        if (stateRef.current.hollowDialogueOpen && hState.phase === 'luring') {
          hState.phase = 'dialogue';
        } else if (!stateRef.current.hollowDialogueOpen && hState.phase === 'dialogue') {
          hState.phase = 'luring';
        }
        const playerDashing = (curSelf.cooldowns?.['dash'] || 0) - Date.now() > 2100;
        const hOut = stepHollowEngine(
          hState,
          dt,
          now,
          lp.x,
          lp.y,
          lp.facing,
          Boolean(curSelf.godMode),
          playerDashing
        );
        if (hOut.sfxCue) sfx.backroomsHollow(hOut.sfxCue);
        if (hOut.cameraShake) shakeRef.current.amp = Math.max(shakeRef.current.amp, hOut.cameraShake);
        if (hOut.chatBroadcast) callbacksRef.current.onBackroomsMimicChat?.(hOut.chatBroadcast);
        if (hOut.floatingText) {
          textListRef.current.push({
            id: `br_ft_${now}_${Math.random()}`,
            x: hOut.floatingText.x,
            y: hOut.floatingText.y,
            text: hOut.floatingText.text,
            color: hOut.floatingText.color,
            kind: 'damage',
            startedAt: now,
          });
        }
        if (hOut.playerDamagePct && !curSelf.godMode && !hState.playerDeathActive) {
          const maxHp = Math.max(100, curSelf.maxHp || 1000);
          const dmgVal = Math.max(1, Math.round(maxHp * hOut.playerDamagePct));
          brLocalHpRef.current = Math.max(0, brLocalHpRef.current - dmgVal);
          callbacksRef.current.onBackroomsLocalHpChange?.(brLocalHpRef.current);
          shakeRef.current.flashAlpha = 0.42;
          shakeRef.current.flashColor = '#b91c1c';
          textListRef.current.push({
            id: `br_pdmg_${now}_${Math.random()}`,
            x: lp.x,
            y: lp.y - 36,
            text: `-${dmgVal.toLocaleString('en-US')}`,
            color: '#ff2a55',
            kind: 'crit',
            startedAt: now,
          });
          if (brLocalHpRef.current <= 0) {
            triggerPlayerShredDeath(hState, lp.x, lp.y, now);
            sfx.backroomsHollow('shred_death');
            shakeRef.current.amp = 22;
          }
        }
        if (hOut.openDeathModal) {
          callbacksRef.current.onBackroomsPlayerShredDead?.();
        }

        const distChunks = Math.hypot(lp.x - BR_SPAWN.x, lp.y - BR_SPAWN.y) / BR_CHUNK_PX;
        brSanityRef.current = Math.max(18, brSanityRef.current - dt * (0.32 + Math.min(0.4, distChunks * 0.04)));

        // Hallucination lifecycle: distant silent silhouette watching down a corridor, vanishes on approach!
        const hal = brHallucinationRef.current;
        if (hal) {
          const dHal = Math.hypot(hal.x - lp.x, hal.y - lp.y);
          if (hal.vanishingAt === 0 && (dHal < 215 || now >= hal.expiresAt)) {
            hal.vanishingAt = now;
            if (dHal < 215) sfx.glitchDialogueChar();
          } else if (hal.vanishingAt > 0 && now - hal.vanishingAt > 240) {
            brHallucinationRef.current = null;
          }
        } else if (now >= brNextHallucAtRef.current && (brSanityRef.current < 86 || distChunks >= 2)) {
          brNextHallucAtRef.current = now + 17000 + Math.random() * 14000;
          const baseAng =
            lp.facing === 'right' ? 0 : lp.facing === 'left' ? Math.PI : lp.facing === 'up' ? -Math.PI / 2 : Math.PI / 2;
          for (let tries = 0; tries < 8; tries++) {
            const ang = baseAng + (Math.random() - 0.5) * 1.1;
            const dist = 310 + Math.random() * 130;
            const hx = lp.x + Math.cos(ang) * dist;
            const hy = lp.y + Math.sin(ang) * dist;
            if (isBackroomsWalkable(hx, hy, 18)) {
              brHallucinationRef.current = {
                x: hx,
                y: hy,
                bornAt: now,
                expiresAt: now + 5200,
                vanishingAt: 0,
              };
              break;
            }
          }
        }

        const collectedSet = new Set(stateRef.current.collectedAlmonds || []);
        const nearHollowNpc =
          hState.phase === 'luring' && Math.hypot(lp.x - hState.x, lp.y - hState.y) <= 95;
        const nearExit = !nearHollowNpc ? findBackroomsExitNear(lp.x, lp.y, 88) : null;
        const nearAlmond = !nearHollowNpc && !nearExit ? findBackroomsAlmondNear(lp.x, lp.y, 68) : null;
        const validAlmond = nearAlmond && !collectedSet.has(nearAlmond.id) ? nearAlmond : null;
        const nextBrKey = nearHollowNpc
          ? 'hollow_npc:lam_thanh'
          : nearExit
            ? `exit:${nearExit.id}`
            : validAlmond
              ? `almond:${validAlmond.id}`
              : null;
        if (nextBrKey !== lastBrNearbyKeyRef.current) {
          lastBrNearbyKeyRef.current = nextBrKey;
          if (nearHollowNpc) {
            callbacksRef.current.onBackroomsNearbyChange?.({
              kind: 'hollow_npc',
              id: 'lam_thanh',
              label: 'Nói chuyện: Lâm Thanh',
            });
          } else if (nearExit) {
            callbacksRef.current.onBackroomsNearbyChange?.({
              kind: 'exit',
              id: nearExit.id,
              label: nearExit.kind === 'white_door' ? 'Bước qua Cửa Thoát Thực Tại' : 'Noclip ngược về Sơn Môn',
            });
          } else if (validAlmond) {
            callbacksRef.current.onBackroomsNearbyChange?.({
              kind: 'almond',
              id: validAlmond.id,
              label: 'Nhặt Hạnh Nhân Thủy',
            });
          } else {
            callbacksRef.current.onBackroomsNearbyChange?.(null);
          }
        }
      } else {
        hollowRef.current = null;
        if (lastBrNearbyKeyRef.current !== null) {
          lastBrNearbyKeyRef.current = null;
          callbacksRef.current.onBackroomsNearbyChange?.(null);
        }
        brHallucinationRef.current = null;
      }

      // Easter Egg Long Wooden Torch Corridor State Machine (Strictly OUTSIDE top-right map edge: bridge starts at x=3842 → 7662!)
      const corr = corridorRef.current;
      if (curSelf.worldId === 'sect') {
        const onWoodenCorridor = lp.x >= 3770 && lp.y >= 475 && lp.y <= 640;
        if (onWoodenCorridor) {
          // Surrounding sky smoothly darkens as you walk further outside the map!
          const targetDark = Math.max(0, Math.min(0.96, (lp.x - 3830) / 2350));
          corr.darkness += (targetDark - corr.darkness) * Math.min(1, dt * 3.5);
          // Reached the silent ancient dead-end wall at the far end (no hints!)
          if (lp.x >= 7580) {
            lp.x = Math.min(lp.x, 7630);
            if (!corr.wallHit) {
              corr.wallHit = true;
              corr.wallHitX = lp.x;
              shakeRef.current.amp = Math.max(shakeRef.current.amp, 5);
            }
          }
          // After hitting the end wall, turning around and walking ~115px back triggers REAL framebuffer crash glitch!
          if (corr.wallHit && !corr.triggered && lp.x <= corr.wallHitX - 115) {
            corr.triggered = true;
            clickTargetRef.current = null;
            callbacksRef.current.onCorridorGlitchTrigger?.();
          }
        } else {
          corr.darkness = Math.max(0, corr.darkness - dt * 2.5);
          if (lp.x < 3500 || lp.y > 680 || lp.y < 430) {
            corr.wallHit = false;
            corr.wallHitX = 0;
            corr.triggered = false;
          }
        }
      } else {
        corr.darkness = 0;
        corr.wallHit = false;
        corr.wallHitX = 0;
        corr.triggered = false;
      }

      const hiddenNow = typeof document !== 'undefined' && document.hidden;
      const isMovingNow = !hiddenNow && Math.hypot(vx, vy) > 2;
      const dirChanged =
        lp.facing !== lastSentFacing ||
        Math.hypot(vx - lastSentVx, vy - lastSentVy) > 55;
      // Responsive move sync: pause while tab is hidden, fast turns (110ms), 220ms heartbeat while actively moving, 0 packets when idle!
      const syncDue = hiddenNow
        ? lastSentMoving
        : isMovingNow
          ? (dirChanged && now - lastNetSync >= 110) || now - lastNetSync >= 220
          : isMovingNow !== lastSentMoving || (now - lastNetSync >= 200 && Math.hypot(lp.x - lastSentX, lp.y - lastSentY) > 2);
      if (syncDue && (isMovingNow || lastSentMoving || (!hiddenNow && Math.hypot(lp.x - lastSentX, lp.y - lastSentY) > 2))) {
        const sendVx = hiddenNow ? 0 : vx;
        const sendVy = hiddenNow ? 0 : vy;
        lastNetSync = now;
        lastSentMoving = isMovingNow;
        lastSentX = lp.x;
        lastSentY = lp.y;
        lastSentVx = sendVx;
        lastSentVy = sendVy;
        lastSentFacing = lp.facing;
        moveSeqRef.current += 1;
        callbacksRef.current.onMoveSync(lp.x, lp.y, sendVx, sendVy, lp.facing, moveSeqRef.current);
      }

      // 1b. Live 60fps NPC / SS2 Key proximity check using actual local player position (zero lag & zero stale server pos!)
      const vanishedSet = stateRef.current.ss2RitualVanished || [];
      if (callbacksRef.current.onNearbyNpcChange) {
        const curWorld = curSelf.worldId || 'sect';
        let bestNpc: WorldEntityState | null = null;
        let bestDist = Infinity;
        for (const ent of allEntities) {
          if (ent.respawnAt > now) continue;
          if (ent.kind !== 'elder' && ent.kind !== 'alchemist' && ent.kind !== 'merchant' && ent.kind !== 'ss2_key_drop') continue;
          if ((ent.worldId || 'sect') !== curWorld) continue;
          if (curWorld === 'sect' && (ent.kind === 'elder' || ent.kind === 'alchemist' || ent.kind === 'merchant') && vanishedSet.includes(ent.kind)) {
            continue;
          }
          const isKey = ent.kind === 'ss2_key_drop';
          const isAlreadyActive = lastNearbyNpcIdRef.current === ent.id;
          const maxR = isKey ? (isAlreadyActive ? 140 : 125) : (isAlreadyActive ? 125 : 110);
          const dNpc = Math.hypot(ent.x - lp.x, ent.y - lp.y);
          if (dNpc <= maxR && dNpc < bestDist) {
            bestDist = dNpc;
            bestNpc = ent;
          }
        }
        const nextId = bestNpc ? bestNpc.id : null;
        if (nextId !== lastNearbyNpcIdRef.current) {
          lastNearbyNpcIdRef.current = nextId;
          callbacksRef.current.onNearbyNpcChange(bestNpc);
        }
      }

      // 1c. Secret 3-NPC Ritual Rift walk-in trigger at Đại Điện (1920, 960)
      if ((curSelf.worldId || 'sect') === 'sect' && vanishedSet.length >= 3) {
        const dRift = Math.hypot(lp.x - 1920, lp.y - 960);
        if (dRift <= 74 && !ss2RiftTriggeredRef.current) {
          ss2RiftTriggeredRef.current = true;
          callbacksRef.current.onEnterSs2Rift?.();
        } else if (dRift > 145) {
          ss2RiftTriggeredRef.current = false;
        }
      }

      // 2. Smooth Camera + Decay Screen Shake
      const cam = cameraRef.current;
      cam.x += (lp.x - cam.x) * Math.min(1, dt * 8);
      cam.y += (lp.y - cam.y) * Math.min(1, dt * 8);

      const shk = shakeRef.current;
      const shakeX = shk.amp > 0.2 ? (Math.random() * 2 - 1) * shk.amp : 0;
      const shakeY = shk.amp > 0.2 ? (Math.random() * 2 - 1) * shk.amp : 0;
      shk.amp *= Math.pow(0.015, dt);
      shk.flashAlpha = Math.max(0, shk.flashAlpha - dt * 2.2);
      shk.zoomPunch *= Math.pow(0.004, dt);

      // Flying sword trail particles while Ngự Kiếm + Special Skin footsteps (Yui / Thanh Huyền / Huyết Nhãn / Vương Lâm Đỏ Máu)
      const isYuiSelf = curSelf.skinId === 'admin_yui';
      const isThSelf = curSelf.skinId === 'special_thanhhuyen';
      const isHnSelf = curSelf.skinId === 'special_huyetnhan';
      const isVlSelf = curSelf.skinId === 'special_vuonglam';
      if ((curSelf.flying && Math.random() < 0.55) || ((isYuiSelf || isThSelf || isHnSelf || isVlSelf) && (Math.abs(vx) > 8 || Math.abs(vy) > 8) && Math.random() < 0.38)) {
        burstsRef.current.push({
          x: lp.x + (lp.facing === 'right' ? -14 : 14) + (Math.random() * 14 - 7),
          y: lp.y - 4 + (Math.random() * 8 - 4),
          vx: -vx * 0.15 + (isYuiSelf || isThSelf || isHnSelf || isVlSelf ? (Math.random() * 24 - 12) : 0),
          vy: -vy * 0.15,
          size: isYuiSelf || isThSelf || isHnSelf || isVlSelf ? 5 : 4,
          color: isYuiSelf
            ? (Math.random() > 0.35 ? '#ffb8e6' : '#ffe27a')
            : isThSelf
            ? (Math.random() > 0.35 ? '#a9eedf' : '#c3b6d0')
            : isVlSelf
            ? (Math.random() > 0.3 ? '#b80012' : '#ff2a2a')
            : isHnSelf
            ? (Math.random() > 0.35 ? '#ff245b' : '#ffd466')
            : (Math.random() > 0.4 ? '#8ce2ff' : '#72ffe0'),
          life: 0,
          maxLife: isYuiSelf || isThSelf || isHnSelf || isVlSelf ? 0.55 : 0.35,
          gravity: isYuiSelf ? 16 : -20,
        });
      }

      // Keep backing buffer synced to actual CSS box (prevents Chrome iOS corner shift when address bar animates)
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cssW = canvas.clientWidth || canvas.parentElement?.clientWidth || 0;
      const cssH = canvas.clientHeight || canvas.parentElement?.clientHeight || 0;
      if (cssW > 0 && cssH > 0) {
        const wantW = Math.max(1, Math.floor(cssW * dpr));
        const wantH = Math.max(1, Math.floor(cssH * dpr));
        if (Math.abs(canvas.width - wantW) > 1 || Math.abs(canvas.height - wantH) > 1) {
          canvas.width = wantW;
          canvas.height = wantH;
        }
      }
      const cw = canvas.width;
      const ch = canvas.height;
      const superAnim = pvpSuperRef.current;
      if (superAnim && superAnim.startedAt < 0) {
        superAnim.startedAt = now;
      }
      const superCam = getPvpSuperCameraMod(superAnim, now);
      if (superAnim && !superCam) {
        pvpSuperRef.current = null;
      }
      const superShakeX = superCam && superCam.shakeAmp > 0 ? (Math.random() - 0.5) * 2 * superCam.shakeAmp : 0;
      const superShakeY = superCam && superCam.shakeAmp > 0 ? (Math.random() - 0.5) * 2 * superCam.shakeAmp : 0;
      const hTransformCamZoom =
        curSelf.worldId === 'backrooms_l0' && hollowRef.current && hollowRef.current.phase === 'transforming'
          ? 1.28
          : curSelf.worldId === 'backrooms_l0' && hollowRef.current && hollowRef.current.playerDeathActive
            ? 1.34
            : 1;
      const zoom = cam.zoom * (1 + shk.zoomPunch) * (superCam ? superCam.zoomMult : 1) * hTransformCamZoom * dpr;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0d1424';
      ctx.fillRect(0, 0, cw, ch);

      const halfViewW = cw / (2 * zoom);
      const halfViewH = ch / (2 * zoom);
      const isBackrooms = curSelf.worldId === 'backrooms_l0';
      // Smoothly allow camera to follow player OUTSIDE the top-right edge along the secret wooden corridor, or infinitely in Backrooms!
      const camMaxRight =
        curSelf.worldId === 'sect' && (lp.x > 3560 || cam.x > WORLD_WIDTH - halfViewW) && lp.y < 820
          ? 7810
          : WORLD_WIDTH;
      const targetCamX = superCam
        ? cam.x + (superCam.focusX - cam.x) * superCam.focusBlend
        : cam.x;
      const targetCamY = superCam
        ? cam.y + (superCam.focusY - cam.y) * superCam.focusBlend
        : cam.y;
      const viewX = (isBackrooms ? targetCamX : Math.max(halfViewW, Math.min(camMaxRight - halfViewW, targetCamX))) + shakeX + superShakeX;
      const viewY = (isBackrooms ? targetCamY : Math.max(halfViewH, Math.min(WORLD_HEIGHT - halfViewH, targetCamY))) + shakeY + superShakeY;

      // LAYER 0: Sky & Distant Mountains (skipped inside Backrooms Level 0!)
      ctx.imageSmoothingEnabled = !pxMap;
      if (!isBackrooms && manifest) {
        const sky = imgCache.get(manifest.skyBackdrop);
        if (sky && sky.complete) {
          const pxOffsetX = ((viewX - WORLD_WIDTH / 2) * 0.16) % WORLD_WIDTH;
          const pxOffsetY = (viewY - WORLD_HEIGHT / 2) * 0.16;
          ctx.save();
          ctx.translate(cw / 2, ch / 2);
          if (superCam && superCam.tiltRad !== 0) ctx.rotate(superCam.tiltRad);
          ctx.scale(zoom * 1.12, zoom * 1.12);
          ctx.drawImage(sky, -WORLD_WIDTH / 2 - pxOffsetX, -WORLD_HEIGHT / 2 - pxOffsetY, WORLD_WIDTH, WORLD_HEIGHT);
          if (viewX > WORLD_WIDTH - halfViewW - 200) {
            ctx.drawImage(sky, WORLD_WIDTH / 2 - pxOffsetX, -WORLD_HEIGHT / 2 - pxOffsetY, WORLD_WIDTH, WORLD_HEIGHT);
          }
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(cw / 2, ch / 2);
      if (superCam && superCam.tiltRad !== 0) ctx.rotate(superCam.tiltRad);
      ctx.scale(zoom, zoom);
      ctx.translate(-viewX, -viewY);

      let brFrameMeta = { flickerStrength: 0, inBlackout: false, currentSector: 'lobby' };
      const islandBob = new Map<string, number>();

      if (isBackrooms) {
        brFrameMeta = drawBackroomsWorld(
          ctx,
          viewX,
          viewY,
          halfViewW,
          halfViewH,
          tSec,
          new Set(stateRef.current.collectedAlmonds || []),
          brHallucinationRef.current
        );
      } else {
      // LAYER 1: Back Drifting Clouds
      for (const cl of cloudInstances) {
        if (cl.fg) continue;
        const img = imgCache.get(`/assets/map/${cl.id}.webp`);
        if (img && img.complete) {
          const cx = ((cl.x + tSec * cl.speed) % (WORLD_WIDTH + 600)) - 300;
          const parallaxDx = (viewX - WORLD_WIDTH / 2) * (1 - cl.parallax);
          ctx.save();
          ctx.globalAlpha = cl.alpha;
          ctx.drawImage(img, cx + parallaxDx * 0.35, cl.y);
          ctx.restore();
        }
      }

      // Compute per-island bobbing offsets so occluders move in sync with parent island!
      if (seaDef) {
        const seaImg = getCachedMapImage(seaDef.imageUrl) || imgCache.get(seaDef.imageUrl);
        if (seaImg && seaImg.complete && seaImg.naturalWidth > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(seaImg, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
          ctx.restore();
        } else {
          // Immediately fetch Full HD WebP while rendering the 0ms inline preview — NEVER blank or stuck!
          void loadImage(seaDef.imageUrl, true);
          const previewImg = getSeaPreviewImage(seaDef.imageUrl);
          if (previewImg && previewImg.complete && previewImg.naturalWidth > 0) {
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(previewImg, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
            ctx.restore();
          } else {
            ctx.fillStyle = '#0c1526';
            ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
          }
        }
      } else if (manifest) {
        for (const isl of manifest.islands) {
          const bob = Math.sin(tSec * isl.bobSpeed + isl.z) * isl.bobAmp;
          islandBob.set(isl.id, bob);
          const img = imgCache.get(isl.file);
          if (img && img.complete) {
            ctx.drawImage(img, isl.x, isl.y + bob, isl.w, isl.h);
          }
        }
      }

      // LAYER 2.5: Animated Taiji Formations, Waterfalls, Teleport Portals & Qi Motes
      if (seaDef) {
        const ms = seaDef.meditationSpot;
        ctx.save();
        ctx.translate(ms.x, ms.y);
        ctx.rotate(tSec * 0.42);
        ctx.strokeStyle = seaDef.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, ms.radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, ms.radius * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        const activeZones = curSelf.worldId === 'pvp' ? PVP_ZONES : curSelf.worldId === 'trial' ? TRIAL_ZONES : ZONES;
        for (const z of activeZones) {
          if (!z.meditationSpot) continue;
          const ms = z.meditationSpot;
          ctx.save();
          ctx.translate(ms.x, ms.y);
          ctx.rotate(tSec * 0.35);
          ctx.strokeStyle = 'rgba(92, 245, 224, 0.38)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ms.radius * 0.65, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, ms.radius * 0.85, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw Teleport Portal (Sect <-> PvP, Sea Exit Portal, or Trial Exit Portal; NO walk-over trap portal in Glitch or SS2!)
      if (curSelf.worldId !== 'glitch' && curSelf.worldId !== 'ss2') {
        const portal = seaDef
          ? seaDef.exitPortal
          : curSelf.worldId === 'trial'
          ? TRIAL_EXIT_PORTAL
          : curSelf.worldId === 'pvp'
          ? PVP_TO_SECT_PORTAL
          : SECT_TO_PVP_PORTAL;
        const pCol = seaDef
          ? seaDef.color
          : curSelf.worldId === 'trial'
          ? '#c48bff'
          : curSelf.worldId === 'pvp'
          ? '#52e8b8'
          : '#ff5c7a';
        ctx.save();
        ctx.translate(portal.x, portal.y);
        ctx.rotate(tSec * 1.4);
        ctx.strokeStyle = pCol;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 48, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(-tSec * 2.5);
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = '#f5c451';
        ctx.beginPath();
        ctx.ellipse(0, 0, 34, 15, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.font = '13px "Galmuri11", "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        const pLabel = seaDef
          ? 'VỀ CỔNG SƠN MÔN'
          : curSelf.worldId === 'trial'
          ? 'RÚT LUI VỀ ĐẠI ĐIỆN'
          : curSelf.worldId === 'pvp'
          ? 'VỀ CỔNG SƠN MÔN'
          : 'ĐẤU TRƯỜNG PVP';
        const lw = ctx.measureText(pLabel).width + 14;
        ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
        ctx.fillRect(Math.round(portal.x - lw / 2), Math.round(portal.y - 46), Math.round(lw), 19);
        ctx.strokeStyle = pCol;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(portal.x - lw / 2), Math.round(portal.y - 46), Math.round(lw), 19);
        ctx.fillStyle = '#ffe896';
        ctx.fillText(pLabel, Math.round(portal.x), Math.round(portal.y - 32));
        ctx.restore();
      }

      // LAYER 2.15: Secret 3-NPC Disappearance Ritual — Purple Ichor Trails & Vết Nứt Tam Nguyệt Rift at Đại Điện
      if (curSelf.worldId === 'sect' && vanishedSet.length > 0) {
        ctx.save();
        if (vanishedSet.length >= 3) {
          // 3 dripping purple-crimson ichor trails converging to Đại Điện (1920, 960)
          const origins: [number, number][] = [
            [1920, 580],
            [640, 1210],
            [3040, 1790],
          ];
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(134, 25, 143, 0.55)';
          ctx.setLineDash([18, 12]);
          ctx.lineDashOffset = -tSec * 42;
          for (const [ox, oy] of origins) {
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.quadraticCurveTo((ox + 1920) * 0.5, (oy + 960) * 0.5 - 40, 1920, 960);
            ctx.stroke();
          }
          ctx.setLineDash([]);

          // Vết Nứt Tam Nguyệt Portal at (1920, 960)
          const rx = 1920;
          const ry = 960;
          ctx.save();
          ctx.translate(rx, ry);
          const pulse = 1 + Math.sin(tSec * 5) * 0.1;
          ctx.fillStyle = 'rgba(12, 1, 20, 0.88)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 74 * pulse, 36 * pulse, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ff245b';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 78 * pulse, 38 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#d946ef';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.ellipse(0, 0, 54 * pulse, 24 * pulse, tSec * 1.1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          // Vertical glowing rift tear
          ctx.fillStyle = '#ff245b';
          ctx.beginPath();
          ctx.ellipse(0, -32, 14 + Math.sin(tSec * 9) * 3, 52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#07010d';
          ctx.beginPath();
          ctx.ellipse(0, -32, 7, 42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.font = '14px "Galmuri11", "Chakra Petch", monospace';
          ctx.textAlign = 'center';
          const rLabel = 'VẾT NỨT TAM NGUYỆT · BƯỚC VÀO SS2';
          const rw = ctx.measureText(rLabel).width + 20;
          ctx.fillStyle = 'rgba(14, 2, 22, 0.94)';
          ctx.fillRect(rx - rw / 2, ry - 106, rw, 24);
          ctx.strokeStyle = '#ff245b';
          ctx.lineWidth = 2;
          ctx.strokeRect(rx - rw / 2, ry - 106, rw, 24);
          ctx.fillStyle = '#ff9dc4';
          ctx.fillText(rLabel, rx, ry - 89);
        }
        ctx.restore();
      }

      // LAYER 2.2: Live Animated Glitch Map Reality-Corruption Tiles (Flickering / Swapping / Color-Shifting Black-Magenta Blocks!)
      if (curSelf.worldId === 'glitch') {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const gStep = Math.floor(tSec * 6);
        const fastStep = Math.floor(tSec * 14);
        const palettePairs: [string, string][] = [
          ['#06020d', '#f028ff'],
          ['#090212', '#ff2e88'],
          ['#040610', '#a855f7'],
          ['#050a14', '#22d3ee'],
          ['#12021a', '#e879f9'],
        ];

        // 16 drifting & position-swapping black-magenta missing-texture checker clusters around the arena
        const tileAnchors = [
          { x: 1120, y: 690, w: 128, h: 96 },
          { x: 2560, y: 670, w: 128, h: 96 },
          { x: 1040, y: 1240, w: 144, h: 96 },
          { x: 2610, y: 1210, w: 144, h: 96 },
          { x: 1450, y: 575, w: 96, h: 64 },
          { x: 2290, y: 585, w: 96, h: 64 },
          { x: 1320, y: 1495, w: 112, h: 64 },
          { x: 2380, y: 1480, w: 112, h: 64 },
          { x: 1710, y: 820, w: 64, h: 64 },
          { x: 2065, y: 1185, w: 64, h: 64 },
          { x: 1525, y: 1030, w: 80, h: 48 },
          { x: 2255, y: 970, w: 80, h: 48 },
        ];

        for (let i = 0; i < tileAnchors.length; i++) {
          const base = tileAnchors[i];
          // Periodically swap two patches' positions & flicker visibility!
          const swapIdx = (i + Math.floor((gStep + i * 3) / 11)) % tileAnchors.length;
          const useSwap = ((gStep + i * 7) % 13) < 4;
          const anchor = useSwap ? tileAnchors[swapIdx] : base;
          const flickerOn = ((fastStep + i * 5) % 9) !== 0;
          if (!flickerOn) continue;

          const pair = palettePairs[(Math.floor(gStep / 3) + i) % palettePairs.length];
          const jx = ((fastStep * (i + 3)) % 11 === 0 ? (((fastStep * 13 + i) % 15) - 7) : 0);
          const jy = ((fastStep * (i + 5)) % 13 === 0 ? (((fastStep * 7 + i) % 11) - 5) : 0);
          const ox = Math.round(anchor.x + jx);
          const oy = Math.round(anchor.y + jy);
          const cell = 16;
          const cols = Math.floor(anchor.w / cell);
          const rows = Math.floor(anchor.h / cell);
          const invertChecker = ((gStep + i) % 2) === 0;

          ctx.globalAlpha = useSwap ? 0.62 : 0.48;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const isDark = ((r + c + (invertChecker ? 1 : 0)) % 2) === 0;
              ctx.fillStyle = isDark ? pair[0] : pair[1];
              ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
            }
          }
          // Thin neon glitch rim
          ctx.strokeStyle = pair[1];
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.65;
          ctx.strokeRect(ox, oy, cols * cell, rows * cell);
        }

        // Pulsing Yin-Yang arena corruption rings + floating hex memory shards
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + 0.16 * Math.sin(tSec * 4.5);
        ctx.strokeStyle = gStep % 4 === 0 ? '#22d3ee' : '#e85cff';
        ctx.lineWidth = 4;
        ctx.setLineDash([18, 12]);
        ctx.beginPath();
        ctx.ellipse(1920, 1050, 520 + Math.sin(tSec * 2) * 14, 270 + Math.cos(tSec * 2) * 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Floating corrupted pixel shards drifting upward across the void
        ctx.globalCompositeOperation = 'source-over';
        for (let s = 0; s < 22; s++) {
          const sx = 1040 + ((s * 173 + Math.floor(tSec * 36 * (s % 2 === 0 ? 1 : -1))) % 1760 + 1760) % 1760;
          const sy = 560 + (((s * 97 - Math.floor(tSec * 42)) % 980) + 980) % 980;
          ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(tSec * 7 + s));
          ctx.fillStyle = s % 3 === 0 ? '#ff2e88' : s % 3 === 1 ? '#c084fc' : '#22d3ee';
          ctx.fillRect(Math.round(sx), Math.round(sy), s % 2 === 0 ? 10 : 6, s % 3 === 0 ? 4 : 8);
        }
        ctx.restore();
      }

      if (curSelf.worldId === 'sect') {
        // Hidden Long Wooden Torch Corridor STRICTLY OUTSIDE the eastern edge of the map (x=3842 → 7662)!
        // NEVER overlaps Linh Thú Viên — only fades in AFTER stepping out past the map edge (x > 3760)!
        const pathReveal = lp.x <= 3755 ? 0 : Math.min(1, (lp.x - 3755) / 105);

        // Progressively darken the surrounding sky & distant map as you walk deeper outside the map!
        if (corridorRef.current.darkness > 0.015) {
          ctx.save();
          ctx.fillStyle = `rgba(4, 6, 14, ${corridorRef.current.darkness.toFixed(3)})`;
          ctx.fillRect(viewX - halfViewW - 120, viewY - halfViewH - 120, halfViewW * 2 + 240, halfViewH * 2 + 240);
          ctx.restore();
        }

        if (pathReveal > 0.02) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, pathReveal);
          ctx.imageSmoothingEnabled = false;

          const startX = 3842;
          const endX = 7662;
          const topY = 500;
          const deckH = 110;
          const visLeft = Math.max(startX, Math.floor((viewX - halfViewW - 220) / 24) * 24);
          const visRight = Math.min(endX, Math.ceil((viewX + halfViewW + 220) / 24) * 24);

          if (visRight > visLeft) {
            // 1) Heavy dark-oak under-deck support structure & timber pilings
            ctx.fillStyle = '#251409';
            ctx.fillRect(visLeft, topY + deckH, visRight - visLeft, 24);
            ctx.fillStyle = '#3b2110';
            ctx.fillRect(visLeft, topY + deckH, visRight - visLeft, 10);
            for (let bx = Math.floor(visLeft / 180) * 180; bx <= visRight; bx += 180) {
              if (bx < startX) continue;
              ctx.fillStyle = '#1d0f07';
              ctx.fillRect(bx, topY + deckH + 10, 16, 48);
              ctx.fillStyle = '#3a2010';
              ctx.fillRect(bx + 2, topY + deckH + 10, 6, 44);
            }

            // 2) Warm Handcrafted Cedar/Oak Wooden Floorboards (detailed planks + grain + iron studs!)
            ctx.fillStyle = '#2a160a';
            ctx.fillRect(visLeft, topY, visRight - visLeft, deckH);
            for (let px = visLeft; px < visRight; px += 24) {
              const plankIdx = Math.floor(px / 24);
              const tone = plankIdx % 3 === 0 ? '#7e4d26' : plankIdx % 3 === 1 ? '#6e421f' : '#8a562c';
              ctx.fillStyle = tone;
              ctx.fillRect(px + 1, topY + 3, 22, deckH - 6);
              // Wood grain highlights & weathered crevices
              ctx.fillStyle = '#9e6738';
              ctx.fillRect(px + 4, topY + 6 + (plankIdx % 4) * 18, 12, 3);
              ctx.fillStyle = '#4e2d14';
              ctx.fillRect(px + 7, topY + 26 + ((plankIdx * 3) % 5) * 14, 10, 2);
              // Dark iron nail studs at top & bottom of every plank
              ctx.fillStyle = '#261810';
              ctx.fillRect(px + 5, topY + 7, 3, 3);
              ctx.fillRect(px + 16, topY + 7, 3, 3);
              ctx.fillRect(px + 5, topY + deckH - 10, 3, 3);
              ctx.fillRect(px + 16, topY + deckH - 10, 3, 3);
            }

            // 3) Carved Wooden Railings along North & South edges (warm wood tones!)
            // North rail (behind player)
            ctx.fillStyle = '#3d2210';
            ctx.fillRect(visLeft, topY - 14, visRight - visLeft, 6);
            ctx.fillStyle = '#9a6335';
            ctx.fillRect(visLeft, topY - 16, visRight - visLeft, 3);
            ctx.fillStyle = '#4e2c15';
            ctx.fillRect(visLeft, topY - 5, visRight - visLeft, 4);
            // South rail
            ctx.fillStyle = '#3d2210';
            ctx.fillRect(visLeft, topY + deckH - 2, visRight - visLeft, 7);
            ctx.fillStyle = '#9a6335';
            ctx.fillRect(visLeft, topY + deckH - 4, visRight - visLeft, 3);

            // Wooden Railing Posts + Flickering Wall Torches (Đèn Đuốc) every 220px!
            const firstPost = Math.max(startX + 40, Math.floor(visLeft / 110) * 110);
            for (let rx = firstPost; rx <= visRight; rx += 110) {
              // North & South wooden balusters
              ctx.fillStyle = '#2c170b';
              ctx.fillRect(rx - 5, topY - 22, 10, 24);
              ctx.fillStyle = '#7b4b25';
              ctx.fillRect(rx - 3, topY - 20, 6, 20);
              ctx.fillStyle = '#b47b47';
              ctx.fillRect(rx - 4, topY - 22, 8, 3);

              ctx.fillStyle = '#2c170b';
              ctx.fillRect(rx - 5, topY + deckH - 12, 10, 22);
              ctx.fillStyle = '#7b4b25';
              ctx.fillRect(rx - 3, topY + deckH - 10, 6, 18);
              ctx.fillStyle = '#b47b47';
              ctx.fillRect(rx - 4, topY + deckH - 12, 8, 3);

              // Every 2nd post (220px) holds a warm Flickering Torch (Đèn Đuốc)!
              if (Math.round(rx / 110) % 2 === 0) {
                // Deep near the end (x > 6300), occasional torches flicker dimly for atmosphere!
                const dimSeed = Math.sin(tSec * 9.5 + rx * 0.03);
                const torchLit = rx < 6400 || dimSeed > -0.45;
                const flk = 0.85 + 0.15 * Math.sin(tSec * 14 + rx * 0.17);

                for (const ty of [topY - 30, topY + deckH - 18]) {
                  // Torch wooden staff + iron brazier cup
                  ctx.fillStyle = '#23140c';
                  ctx.fillRect(rx - 3, ty, 6, 16);
                  ctx.fillStyle = '#473d3a';
                  ctx.fillRect(rx - 6, ty - 3, 12, 5);
                  if (torchLit) {
                    // Warm radial amber firelight pool illuminating the wooden corridor!
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    const rad = Math.round((88 + Math.sin(tSec * 11 + rx) * 8) * flk);
                    const grad = ctx.createRadialGradient(rx, ty - 6, 4, rx, ty - 6, rad);
                    grad.addColorStop(0, `rgba(255, 195, 92, ${(0.34 * flk).toFixed(3)})`);
                    grad.addColorStop(0.5, `rgba(255, 118, 34, ${(0.14 * flk).toFixed(3)})`);
                    grad.addColorStop(1, 'rgba(255, 80, 10, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(rx, ty - 6, rad, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();

                    // Dancing 3-layer pixel flame + floating ember spark
                    const sway = Math.round(Math.sin(tSec * 15 + rx) * 2);
                    const fh = 10 + Math.round(Math.sin(tSec * 19 + rx * 0.5) * 3);
                    ctx.fillStyle = '#ff4818';
                    ctx.fillRect(rx - 5 + sway, ty - 4 - fh, 10, fh + 2);
                    ctx.fillStyle = '#ffa228';
                    ctx.fillRect(rx - 3 + sway, ty - 2 - Math.round(fh * 0.8), 6, Math.round(fh * 0.8));
                    ctx.fillStyle = '#fff39c';
                    ctx.fillRect(rx - 2, ty - 6, 4, 5);
                    // Rising ember spark
                    const emY = ty - 14 - ((Math.floor(tSec * 28 + rx) % 24));
                    ctx.fillStyle = '#ffd166';
                    ctx.fillRect(rx + Math.round(Math.sin(tSec * 6 + rx) * 4), emY, 2, 2);
                  }
                }
              }
            }

            // 4) Sealed Ancient Timber-and-Stone Dead-End Wall at the very end (x = 7605)!
            if (visRight >= endX - 60) {
              const wx = endX - 8;
              ctx.fillStyle = '#1b110a';
              ctx.fillRect(wx, topY - 68, 64, deckH + 108);
              ctx.fillStyle = '#472c18';
              ctx.fillRect(wx + 4, topY - 62, 54, deckH + 96);
              // Horizontal heavy oak planks + dark iron cross-bands
              for (let wy = topY - 56; wy < topY + deckH + 28; wy += 18) {
                ctx.fillStyle = '#5f3b21';
                ctx.fillRect(wx + 6, wy, 50, 14);
                ctx.fillStyle = '#2d1a0d';
                ctx.fillRect(wx + 6, wy + 14, 50, 3);
              }
              ctx.fillStyle = '#22242c';
              ctx.fillRect(wx + 4, topY - 22, 54, 10);
              ctx.fillRect(wx + 4, topY + deckH - 22, 54, 10);
              ctx.strokeStyle = '#120a05';
              ctx.lineWidth = 3;
              ctx.strokeRect(wx, topY - 68, 64, deckH + 108);
            }
          }
          ctx.restore();
        }
      }

      if (curSelf.worldId === 'sect') {
        drawSectNoclipCornerFx(ctx, lp.x, lp.y, stateRef.current.backroomsNoclipCharge || 0, tSec);
        for (const wf of waterfallSpots) {
          ctx.save();
          for (let i = 0; i < 6; i++) {
            const prog = (tSec * 1.4 + i * 0.18) % 1;
            const wx = wf.x + ((i * 11) % wf.w);
            const wy = wf.y + prog * wf.h;
            ctx.fillStyle = `rgba(210, 248, 255, ${0.45 * (1 - prog)})`;
            ctx.fillRect(Math.round(wx), Math.round(wy), 4, 16);
          }
          ctx.restore();
        }
      }

      for (const m of motes) {
        const my = ((m.y + tSec * m.vy) % WORLD_HEIGHT + WORLD_HEIGHT) % WORLD_HEIGHT;
        const mx = m.x + Math.sin(tSec * 1.5 + m.phase) * 14;
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(tSec * 3 + m.phase));
        ctx.fillStyle = m.color;
        ctx.fillRect(Math.round(mx), Math.round(my), m.size, m.size);
      }
      ctx.globalAlpha = 1;
      } // end !isBackrooms

      if (clickTargetRef.current) {
        const ct = clickTargetRef.current;
        const lift = getBridgeElevationAt(ct.x, ct.y, curSelf.flying, curSelf.worldId);
        const pulse = 10 + Math.sin(tSec * 8) * 3;
        ctx.strokeStyle = '#f5c451';
        ctx.lineWidth = 3;
        ctx.strokeRect(Math.round(ct.x - pulse), Math.round(ct.y + lift - pulse * 0.5), Math.round(pulse * 2), Math.round(pulse));
      }

      // LAYER 2.6: Pixel Battle Scars & Ground Skill Decals (drawn beneath shadows, entities & players!)
      if (decalsRef.current.length > 0) {
        decalsRef.current = renderPixelGroundDecals(
          ctx,
          decalsRef.current,
          performance.now(),
          viewX - halfViewW,
          viewY - halfViewH,
          viewX + halfViewW,
          viewY + halfViewH
        );
      }

      // LAYER 3: Y-Sorted Entities, Players & Gate/Bridge Occluders!
      type Renderable =
        | { kind: 'entity'; y: number; ent: WorldEntityState }
        | { kind: 'player'; y: number; p: PlayerPublicState; isSelf: boolean }
        | {
            kind: 'occluder';
            y: number;
            occ: NonNullable<MapManifest['occluders']>[number];
          };

      const renderables: Renderable[] = [];
      const seenEntIds = new Set<string>();
      for (const ent of allEntities) {
        if (ent.respawnAt > Date.now()) continue;
        seenEntIds.add(ent.id);
        const isMobileEnt =
          ent.kind === 'demon_beast' ||
          ent.kind === 'trial_boss' ||
          ent.kind === 'tower_boss' ||
          ent.kind === 'world_boss' ||
          ent.kind === 'unknown_boss' ||
          ent.kind === 'tam_nguyet_boss';
        if (isMobileEnt) {
          let ev = entityVisRef.current.get(ent.id);
          if (!ev) {
            ev = {
              rx: ent.x,
              ry: ent.y,
              vx: ent.vx || 0,
              vy: ent.vy || 0,
              srvX: ent.x,
              srvY: ent.y,
              srvAt: now,
              facing: ent.facing || ent.unknownFacing || 'left',
              walkPhase: Math.random() * 6,
              speed: 0,
            };
            entityVisRef.current.set(ent.id, ev);
          }
          if (Math.abs(ent.x - ev.srvX) > 0.25 || Math.abs(ent.y - ev.srvY) > 0.25) {
            ev.srvX = ent.x;
            ev.srvY = ent.y;
            ev.srvAt = now;
          }
          const prevX = ev.rx;
          const prevY = ev.ry;
          const targetVx = ent.vx || 0;
          const targetVy = ent.vy || 0;
          // Smooth human-like acceleration/steering velocity blend (no abrupt start-stop jerks!)
          const velBlend = Math.min(1, dt * (ent.kind === 'unknown_boss' ? 8.5 : 7.0));
          ev.vx += (targetVx - ev.vx) * velBlend;
          ev.vy += (targetVy - ev.vy) * velBlend;

          // Continuous 60fps dead-reckoning extrapolation between server ticks (moves fluidly like a real player!)
          const elapsedSec = Math.min(0.45, Math.max(0, (now - ev.srvAt) / 1000));
          let predX = ev.srvX + targetVx * elapsedSec;
          let predY = ev.srvY + targetVy * elapsedSec;
          if (ent.kind === 'unknown_boss') {
            const edx = (predX - 1920) / 860;
            const edy = (predY - 1050) / 460;
            const ed = Math.hypot(edx, edy);
            if (ed > 1) {
              predX = 1920 + (edx / ed) * 860;
              predY = 1050 + (edy / ed) * 460;
            }
          }
          const errDist = Math.hypot(predX - ev.rx, predY - ev.ry);
          if (errDist > 420) {
            ev.rx = predX;
            ev.ry = predY;
          } else {
            // Advance continuously by smoothed velocity + gentle spring correction toward extrapolated server path
            ev.rx += ev.vx * dt;
            ev.ry += ev.vy * dt;
            const corr = Math.min(1, dt * (ent.kind === 'unknown_boss' ? 6.5 : 5.8));
            ev.rx += (predX - ev.rx) * corr;
            ev.ry += (predY - ev.ry) * corr;
          }
          const mvDx = ev.rx - prevX;
          const mvDy = ev.ry - prevY;
          const instSpd = Math.hypot(mvDx, mvDy) / Math.max(0.008, dt);
          ev.speed += (instSpd - ev.speed) * Math.min(1, dt * 10);
          if (Math.abs(mvDx) > 0.35) {
            ev.facing = mvDx < 0 ? 'left' : 'right';
          } else if (ent.facing || ent.unknownFacing) {
            ev.facing = ent.facing || ent.unknownFacing || ev.facing;
          }
          ev.walkPhase += dt * (ev.speed > 14 ? Math.min(15, 6.5 + ev.speed * 0.025) : 2.2);
          renderables.push({
            kind: 'entity',
            y: ev.ry,
            ent: { ...ent, x: ev.rx, y: ev.ry, vx: ev.vx, vy: ev.vy, facing: ev.facing, unknownFacing: ev.facing },
          });
        } else {
          renderables.push({ kind: 'entity', y: ent.y, ent });
        }
      }
      for (const eid of Array.from(entityVisRef.current.keys())) {
        if (!seenEntIds.has(eid)) entityVisRef.current.delete(eid);
      }

      if (manifest?.occluders) {
        for (const occ of manifest.occluders) {
          renderables.push({ kind: 'occluder', y: occ.sortY, occ });
        }
      }

      const seenRemoteIds = new Set<string>();
      for (const p of allPlayers) {
        const isSelf = p.id === curSelf.id;
        if (!isSelf && !showOthers) continue;
        if (isSelf) {
          renderables.push({
            kind: 'player',
            y: lp.y,
            p: {
              ...curSelf,
              x: lp.x,
              y: lp.y,
              facing: lp.facing,
              anim:
                Math.hypot(vx, vy) > 5
                  ? curSelf.flying
                    ? 'ngukiem'
                    : 'walk'
                  : curSelf.anim,
            },
            isSelf: true,
          });
        } else {
          seenRemoteIds.add(p.id);
          const liveNet = remoteMovesRef.current.get(p.id);
          const useNet = liveNet && liveNet.worldId === curSelf.worldId && liveNet.seq >= (p.moveSeq || 0);
          const netX = useNet ? liveNet.x : p.x;
          const netY = useNet ? liveNet.y : p.y;
          const netVx = useNet ? liveNet.vx : p.vx;
          const netVy = useNet ? liveNet.vy : p.vy;
          const netFacing = useNet ? liveNet.facing : p.facing;
          const netAnim = useNet ? liveNet.anim : p.anim;
          const netFlying = useNet ? liveNet.flying : p.flying;
          const netSeq = useNet ? liveNet.seq : (p.moveSeq || 0);

          let rs = remoteSmoothRef.current.get(p.id);
          if (!rs) {
            rs = {
              rx: netX,
              ry: netY,
              tx: netX,
              ty: netY,
              vx: netVx,
              vy: netVy,
              facing: netFacing,
              anim: netAnim,
              flying: netFlying,
              lastSeq: netSeq,
              lastPacketAt: now,
            };
            remoteSmoothRef.current.set(p.id, rs);
          } else {
            if (netSeq > rs.lastSeq || Math.hypot(netX - rs.tx, netY - rs.ty) > 3 || netVx !== rs.vx || netVy !== rs.vy) {
              rs.tx = netX;
              rs.ty = netY;
              rs.vx = netVx;
              rs.vy = netVy;
              rs.facing = netFacing;
              rs.anim = netAnim;
              rs.flying = netFlying;
              rs.lastSeq = netSeq;
              rs.lastPacketAt = now;
            }
            const lead = Math.min(0.82, Math.max(0, (now - rs.lastPacketAt) / 1000));
            const predX = rs.tx + rs.vx * lead;
            const predY = rs.ty + rs.vy * lead;
            if (Math.hypot(predX - rs.rx, predY - rs.ry) > 300) {
              rs.rx = predX;
              rs.ry = predY;
            } else {
              const damp = 1 - Math.exp(-15 * dt);
              rs.rx += (predX - rs.rx) * damp;
              rs.ry += (predY - rs.ry) * damp;
            }
          }
          renderables.push({
            kind: 'player',
            y: rs.ry,
            p: { ...p, x: rs.rx, y: rs.ry, vx: rs.vx, vy: rs.vy, facing: rs.facing, anim: rs.anim, flying: rs.flying },
            isSelf: false,
          });
        }
      }
      for (const id of remoteSmoothRef.current.keys()) {
        if (!seenRemoteIds.has(id)) remoteSmoothRef.current.delete(id);
      }

      renderables.sort((a, b) => a.y - b.y);

      // ARPG Target Lock-On Reticle around nearest in-range enemy/boss!
      {
        const wRange = (WEAPON_MAP[curSelf.weaponId || 'kiem']?.basicAttack.range || 240) + 25;
        let lockEnt: WorldEntityState | null = null;
        let lockBest = wRange * wRange;
        for (const item of renderables) {
          if (item.kind !== 'entity') continue;
          const e = item.ent;
          if (e.respawnAt > now || e.hp <= 0) continue;
          if (e.kind !== 'demon_beast' && e.kind !== 'dummy' && e.kind !== 'trial_boss' && e.kind !== 'tower_boss' && e.kind !== 'world_boss' && e.kind !== 'unknown_boss' && e.kind !== 'tam_nguyet_boss') continue;
          const d2 = (e.x - lp.x) ** 2 + (e.y - lp.y) ** 2;
          if (d2 < lockBest) {
            lockBest = d2;
            lockEnt = e;
          }
        }
        if (lockEnt) {
          const rx = lockEnt.x;
          const ry = lockEnt.y;
          const rad = lockEnt.kind === 'tam_nguyet_boss' ? 88 : lockEnt.kind === 'trial_boss' || lockEnt.kind === 'tower_boss' || lockEnt.kind === 'world_boss' ? 60 : 34;
          const br = Math.round(rad + Math.sin(tSec * 7) * 3);
          ctx.save();
          ctx.strokeStyle = lockEnt.aggro ? '#ff2a2a' : '#ffe27a';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(rx, ry + 4, br, Math.round(br * 0.44), 0, 0, Math.PI * 2);
          ctx.stroke();
          // 4 crisp corner brackets around target silhouette
          const bOff = br * 0.72;
          const cLen = 10;
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const cx = Math.round(rx + sx * bOff);
            const cy = Math.round(ry - 26 + sy * bOff * 0.6);
            ctx.beginPath();
            ctx.moveTo(cx, cy - sy * cLen);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx - sx * cLen, cy);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Draw ground-layer boss/monster telegraph warning circles underneath entities & players!
      const teleNow = performance.now();
      for (const v of vfxListRef.current) {
        if (v.kind !== 'boss_telegraph') continue;
        renderUniqueSkillVfx(ctx, v, (teleNow - v.startedAt) / 1000);
      }

      const cultImg = imgCache.get('/assets/sprites/cultivator_sheet.png?v=7');
      const entImg = imgCache.get('/assets/sprites/entities_sheet.png');
      const npcRemakeImg = imgCache.get('/assets/sprites/npc_remake_sheet.png?v=3');
      const bossImg = imgCache.get('/assets/sprites/boss_sheet.png?v=4');
      const unknownBossImg = imgCache.get('/assets/sprites/unknown_boss_sheet.png?v=3');
      const unknownVfxImg = imgCache.get('/assets/sprites/unknown_vfx_sheet.png?v=2');
      const tamNguyetImg = imgCache.get('/assets/sprites/tam_nguyet_sheet.png?v=2');
      const tamNguyetVfxImg = imgCache.get('/assets/sprites/tam_nguyet_vfx_sheet.png?v=1');
      const vfxImg = imgCache.get('/assets/sprites/vfx_sheet.png');
      const yuiVfxImg = imgCache.get('/assets/sprites/yui_vfx_sheet.png?v=4');
      const thVfxImg = imgCache.get('/assets/sprites/thanhhuyen_vfx_sheet.png?v=4');
      const ultraVfxImg = imgCache.get('/assets/sprites/ultraman_vfx_sheet.png?v=4');
      const mioVfxImg = imgCache.get('/assets/sprites/mio_vfx_sheet.png?v=4');
      const huyetNhanVfxImg = imgCache.get('/assets/sprites/huyetnhan_vfx_sheet.png?v=1');
      const vuongLamVfxImg = getCachedMapImage('/assets/sprites/vuonglam_vfx_sheet.webp?v=2') || imgCache.get('/assets/sprites/vuonglam_vfx_sheet.webp?v=2') || undefined;
      const ultHuyetNhanImg = getCachedMapImage('/assets/sprites/ult_huyetnhan_dragon.webp?v=1') || imgCache.get('/assets/sprites/ult_huyetnhan_dragon.webp?v=1') || undefined;
      const ultThanhHuyenImg = getCachedMapImage('/assets/sprites/ult_thanhhuyen_dragon.webp?v=1') || imgCache.get('/assets/sprites/ult_thanhhuyen_dragon.webp?v=1') || undefined;
      const ultUltramanImg = getCachedMapImage('/assets/sprites/ult_ultraman_spacium.webp?v=1') || imgCache.get('/assets/sprites/ult_ultraman_spacium.webp?v=1') || undefined;
      const ultYuiImg = getCachedMapImage('/assets/sprites/ult_yui_encore.webp?v=1') || imgCache.get('/assets/sprites/ult_yui_encore.webp?v=1') || undefined;
      const ultMioImg = getCachedMapImage('/assets/sprites/ult_mio_bass.webp?v=1') || imgCache.get('/assets/sprites/ult_mio_bass.webp?v=1') || undefined;

      for (const item of renderables) {
        if (item.kind === 'occluder') {
          const occ = item.occ;
          const img = imgCache.get(occ.file);
          if (img && img.complete) {
            ctx.imageSmoothingEnabled = !pxMap;
            const bob = islandBob.get(occ.islandId) || 0;
            ctx.drawImage(img, occ.x, occ.y + bob, occ.w, occ.h);
          }
          continue;
        }

        ctx.imageSmoothingEnabled = false;
        if (item.kind === 'entity') {
          const ent = item.ent;
          if (ent.kind === 'pvp_stele') {
            // Draw interactive floating badge over Bảng Phong Thần on pvpmap
            ctx.font = '14px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const txt = 'BẢNG PHONG THẦN';
            const bw = ctx.measureText(txt).width + 14;
            ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
            ctx.fillRect(Math.round(ent.x - bw / 2), Math.round(ent.y - 34), Math.round(bw), 20);
            ctx.strokeStyle = '#f5c451';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(Math.round(ent.x - bw / 2), Math.round(ent.y - 34), Math.round(bw), 20);
            ctx.fillStyle = '#f5c451';
            ctx.fillText(txt, Math.round(ent.x), Math.round(ent.y - 19));
            continue;
          }
          if (ent.kind === 'treasure') {
            const bobY = Math.sin(tSec * 4) * 3;
            const cx = Math.round(ent.x);
            const cy = Math.round(ent.y + bobY);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath();
            ctx.ellipse(cx, ent.y + 6, 20, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            // Pixel Treasure Chest
            ctx.fillStyle = '#2d1609';
            ctx.fillRect(cx - 18, cy - 26, 36, 26);
            ctx.fillStyle = '#9c5218';
            ctx.fillRect(cx - 16, cy - 24, 32, 22);
            ctx.fillStyle = '#f5c451';
            ctx.fillRect(cx - 16, cy - 17, 32, 4);
            ctx.fillRect(cx - 4, cy - 19, 8, 8);
            ctx.fillStyle = '#ffe994';
            ctx.fillRect(cx - 2, cy - 17, 4, 4);
            ctx.font = '13px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const tw = ctx.measureText(ent.name).width + 12;
            ctx.fillStyle = 'rgba(20, 14, 6, 0.88)';
            ctx.fillRect(Math.round(cx - tw / 2), Math.round(cy - 48), Math.round(tw), 18);
            ctx.strokeStyle = '#f5c451';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(Math.round(cx - tw / 2), Math.round(cy - 48), Math.round(tw), 18);
            ctx.fillStyle = '#ffe28a';
            ctx.fillText(ent.name, cx, Math.round(cy - 34));
            continue;
          }
          if (ent.kind === 'ss2_key_drop') {
            const bobY = Math.sin(tSec * 5.2) * 7;
            const cx = Math.round(ent.x);
            const cy = Math.round(ent.y - 18 + bobY);
            // Pulsing Golden-Violet Reality Beacon under dropped Chìa Khóa SS2!
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const beaconR = 46 + Math.sin(tSec * 6) * 8;
            const grad = ctx.createRadialGradient(cx, ent.y, 4, cx, ent.y, beaconR);
            grad.addColorStop(0, 'rgba(255, 224, 112, 0.72)');
            grad.addColorStop(0.55, 'rgba(217, 70, 239, 0.36)');
            grad.addColorStop(1, 'rgba(217, 70, 239, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, ent.y, beaconR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f5c451';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(cx, ent.y + 4, 34 + Math.sin(tSec * 5) * 4, 13, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // Pixel Golden-Glitch Key Sprite
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.sin(tSec * 3.2) * 0.14);
            ctx.fillStyle = '#240a33';
            ctx.fillRect(-20, -10, 42, 20);
            // Key bow (ring)
            ctx.fillStyle = '#f5c451';
            ctx.fillRect(-18, -8, 16, 16);
            ctx.fillStyle = '#180524';
            ctx.fillRect(-14, -4, 8, 8);
            ctx.fillStyle = '#e879f9';
            ctx.fillRect(-12, -2, 4, 4);
            // Key shaft & teeth
            ctx.fillStyle = '#ffe896';
            ctx.fillRect(-2, -3, 22, 6);
            ctx.fillStyle = '#f5c451';
            ctx.fillRect(10, 3, 4, 6);
            ctx.fillRect(16, 3, 4, 8);
            ctx.restore();

            ctx.font = '14px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const kTxt = 'NHẶT: CHÌA KHÓA SS2';
            const kw = ctx.measureText(kTxt).width + 18;
            ctx.fillStyle = 'rgba(22, 6, 32, 0.94)';
            ctx.fillRect(Math.round(cx - kw / 2), Math.round(cy - 38), Math.round(kw), 22);
            ctx.strokeStyle = Math.floor(tSec * 8) % 2 === 0 ? '#f5c451' : '#e879f9';
            ctx.lineWidth = 2;
            ctx.strokeRect(Math.round(cx - kw / 2), Math.round(cy - 38), Math.round(kw), 22);
            ctx.fillStyle = '#ffe896';
            ctx.fillText(kTxt, cx, Math.round(cy - 22));
            continue;
          }
          if (ent.kind === 'trial_boss' || ent.kind === 'tower_boss' || ent.kind === 'world_boss') {
            const ev = entityVisRef.current.get(ent.id);
            const moving = (ev?.speed || 0) > 14;
            const wPhase = ev?.walkPhase || tSec * 3;
            const walkBob = moving ? -Math.abs(Math.sin(wPhase)) * 8 : Math.sin(tSec * 3.2) * 2.5;
            const walkTilt = moving ? Math.sin(wPhase) * 0.065 : 0;
            const squashY = moving ? 1 + Math.cos(wPhase * 2) * 0.045 : 1;
            const squashX = moving ? 1 - Math.cos(wPhase * 2) * 0.04 : 1;
            const bRow = Math.max(0, Math.min(23, (ent.bossRealmId ?? 0) % 24));
            const bFrame = Math.floor(tSec * (moving ? 9 : 5)) % 4;
            const dw = ent.kind === 'world_boss' ? 196 : 154;
            const dh = ent.kind === 'world_boss' ? 196 : 154;
            const pulse = 0.65 + 0.3 * Math.sin(tSec * 5);

            // Animated stride dust puffs when boss is walking/charging
            if (moving && Math.random() < 0.25) {
              burstsRef.current.push({
                x: ent.x + (Math.random() - 0.5) * 32,
                y: ent.y + 6,
                vx: (Math.random() - 0.5) * 32,
                vy: -14 - Math.random() * 18,
                size: 5,
                color: ent.enraged ? '#ff7b8a' : '#d8c4ff',
                life: 0,
                maxLife: 0.42,
                gravity: -10,
              });
            }

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle =
              ent.kind === 'world_boss'
                ? `rgba(255, 190, 72, ${pulse})`
                : ent.enraged
                  ? `rgba(255, 68, 92, ${pulse})`
                  : ent.kind === 'tower_boss'
                    ? `rgba(82, 232, 184, ${pulse})`
                    : `rgba(196, 139, 255, ${pulse})`;
            ctx.lineWidth = ent.kind === 'world_boss' ? 7 : ent.enraged ? 6 : 4;
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 8, ent.kind === 'world_boss' ? 78 : ent.enraged ? 64 : 54, ent.kind === 'world_boss' ? 30 : ent.enraged ? 26 : 22, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 10, (ent.kind === 'world_boss' ? 58 : 44) * (moving ? 0.92 : 1), 15, 0, 0, Math.PI * 2);
            ctx.fill();

            if (bossImg && bossImg.complete) {
              ctx.save();
              ctx.imageSmoothingEnabled = false;
              ctx.translate(Math.round(ent.x), Math.round(ent.y + 14 + walkBob));
              ctx.rotate(walkTilt);
              ctx.scale((ent.facing === 'left' ? -1 : 1) * squashX, squashY);
              if (ent.hitFlashUntil > Date.now()) ctx.filter = 'brightness(2.3)';
              ctx.drawImage(bossImg, bFrame * 64, bRow * 64, 64, 64, -dw / 2, -dh, dw, dh);
              ctx.filter = 'none';
              ctx.restore();
            }

            ctx.font = '15px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const labelY = ent.y - dh + 12;
            const titleTxt =
              ent.kind === 'world_boss'
                ? isSeaWorld(curSelf.worldId)
                  ? `[BOSS LINH VỰC] ${ent.name}`
                  : `[BOSS THẾ GIỚI] ${ent.name}`
                : ent.kind === 'tower_boss'
                  ? `[THÁP TRẤN MA] ${ent.name}`
                  : ent.enraged
                    ? `[CUỒNG NỘ] ${ent.name}`
                    : `[BOSS ĐỘ KIẾP] ${ent.name}`;
            const tw = ctx.measureText(titleTxt).width + 16;
            ctx.fillStyle = 'rgba(26, 8, 20, 0.92)';
            ctx.fillRect(Math.round(ent.x - tw / 2), Math.round(labelY - 18), Math.round(tw), 22);
            ctx.strokeStyle = '#ff5268';
            ctx.lineWidth = 2;
            ctx.strokeRect(Math.round(ent.x - tw / 2), Math.round(labelY - 18), Math.round(tw), 22);
            ctx.fillStyle = '#ffe27a';
            ctx.fillText(titleTxt, Math.round(ent.x), Math.round(labelY - 2));

            const bw = 112;
            const prevTrail = hpTrailRef.current.get(ent.id) ?? ent.hp;
            const nextTrail = ent.hp >= prevTrail ? ent.hp : Math.max(ent.hp, prevTrail - ent.maxHp * dt * 0.55);
            hpTrailRef.current.set(ent.id, nextTrail);
            ctx.fillStyle = '#090d18';
            ctx.fillRect(Math.round(ent.x - bw / 2), Math.round(labelY + 8), bw, 9);
            ctx.fillStyle = '#ffe8a3';
            ctx.fillRect(Math.round(ent.x - bw / 2 + 1), Math.round(labelY + 9), Math.round((bw - 2) * (nextTrail / Math.max(1, ent.maxHp))), 7);
            ctx.fillStyle = '#ff4260';
            ctx.fillRect(Math.round(ent.x - bw / 2 + 1), Math.round(labelY + 9), Math.round((bw - 2) * (ent.hp / Math.max(1, ent.maxHp))), 7);
            continue;
          }
          if (ent.kind === 'unknown_boss') {
            const ev = entityVisRef.current.get(ent.id);
            const isMovingVis = (ev?.speed || 0) > 12 || ent.unknownAnim === 'move';
            const wPhase = ev?.walkPhase || tSec * 4;
            const uRow =
              ent.unknownAnim === 'unstable'
                ? 3
                : ent.unknownAnim === 'attack'
                  ? 2
                  : isMovingVis
                    ? 1
                    : 0;
            const uFrame = Math.floor(tSec * (uRow === 3 ? 9 : uRow === 1 ? 8 : 6)) % 4;
            const dw = 156;
            const dh = 156;
            const phase = ent.unknownPhase || 1;
            const strideBob = isMovingVis ? -Math.abs(Math.sin(wPhase)) * 7 : Math.sin(tSec * 3.5) * 3;
            const strideTilt = isMovingVis ? Math.sin(wPhase) * 0.06 : 0;
            const jitX = ent.unknownAnim === 'unstable' && Math.sin(tSec * 29) > 0.78 ? Math.round(Math.cos(tSec * 53) * (2 + phase)) : 0;
            const jitY = ent.unknownAnim === 'unstable' && Math.sin(tSec * 23) > 0.82 ? Math.round(Math.sin(tSec * 41) * 2) : 0;

            if (isMovingVis && Math.random() < 0.35) {
              burstsRef.current.push({
                x: ent.x + (Math.random() - 0.5) * 28,
                y: ent.y + 4,
                vx: -(ent.vx || 0) * 0.14 + (Math.random() - 0.5) * 22,
                vy: -(ent.vy || 0) * 0.14 - 12,
                size: 5,
                color: Math.random() < 0.5 ? '#d946ef' : '#22d3ee',
                life: 0,
                maxLife: 0.45,
                gravity: -8,
              });
            }

            // Eerie glitch void halo beneath Unknown (intensifies into Crimson-Violet Mock Overdrive Aura at Mock Tier 2/3!)
            const mTier = ent.mockTier || 0;
            const isAdapted = (ent.adaptedUntil || 0) > Date.now();
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle =
              mTier >= 2 || phase === 3
                ? 'rgba(255, 46, 136, 0.92)'
                : 'rgba(196, 124, 255, 0.72)';
            ctx.lineWidth = mTier >= 3 ? 7 : mTier >= 2 || phase === 3 ? 6 : 4;
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 10, (mTier >= 2 ? 70 : 62) + Math.sin(tSec * 8) * 5, mTier >= 2 ? 28 : 24, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = isAdapted ? 'rgba(255, 72, 176, 0.95)' : 'rgba(56, 232, 255, 0.55)';
            ctx.lineWidth = isAdapted ? 3.5 : 2;
            ctx.setLineDash([10, 8]);
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 10, isAdapted ? 88 : 76, isAdapted ? 36 : 30, 0, 0, Math.PI * 2);
            ctx.stroke();
            if (isAdapted) {
              // Adaptive Armor Barrier Ring around Unknown body
              ctx.setLineDash([6, 4]);
              ctx.strokeStyle = 'rgba(255, 46, 136, 0.85)';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(ent.x, ent.y - 54, 68 + Math.sin(tSec * 14) * 3, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();

            ctx.fillStyle = 'rgba(6, 2, 14, 0.65)';
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 12, 46, 15, 0, 0, Math.PI * 2);
            ctx.fill();

            const isCloneSplit = ent.kickCast?.cmdKind === 'clone_split';
            const splitProg =
              isCloneSplit && ent.kickCast
                ? Math.max(0, Math.min(1, (Date.now() - ent.kickCast.startedAt) / Math.max(1, ent.kickCast.executeAt - ent.kickCast.startedAt)))
                : 0;

            if (unknownBossImg && unknownBossImg.complete) {
              if (isCloneSplit) {
                // Visual Clone Split Animation: Unknown tears into TWO glowing clones pulling apart with glitch lightning!
                const sep = Math.round(16 + splitProg * 78);
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = Math.floor(tSec * 16) % 2 === 0 ? '#22d3ee' : '#ff2e88';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(Math.round(ent.x - sep), Math.round(ent.y - 54));
                ctx.lineTo(Math.round(ent.x), Math.round(ent.y - 54 + Math.sin(tSec * 40) * 16));
                ctx.lineTo(Math.round(ent.x + sep), Math.round(ent.y - 54));
                ctx.stroke();
                ctx.restore();

                for (const side of [-1, 1] as const) {
                  ctx.save();
                  ctx.imageSmoothingEnabled = false;
                  ctx.translate(
                    Math.round(ent.x + side * sep + jitX),
                    Math.round(ent.y - dh / 2 + 16 + Math.sin(tSec * 18 + side) * 4)
                  );
                  if (side === -1) ctx.scale(-1, 1);
                  ctx.globalAlpha = side === 1 ? 0.95 : 0.78 + splitProg * 0.22;
                  ctx.filter = side === -1 ? 'hue-rotate(115deg) brightness(1.25)' : 'contrast(1.3)';
                  ctx.drawImage(unknownBossImg, uFrame * 64, 3 * 64, 64, 64, -dw / 2, -dh / 2, dw, dh);
                  ctx.restore();
                }
              } else {
                ctx.save();
                ctx.imageSmoothingEnabled = false;
                ctx.translate(Math.round(ent.x + jitX), Math.round(ent.y - dh / 2 + 16 + strideBob + jitY));
                ctx.rotate(strideTilt);
                if (ent.unknownFacing === 'left') ctx.scale(-1, 1);
                // Velocity-trailing chromatic ghost afterimage
                const trailOff = isMovingVis ? 8 : 4;
                ctx.globalAlpha = 0.34;
                ctx.filter = 'hue-rotate(90deg)';
                ctx.drawImage(unknownBossImg, uFrame * 64, uRow * 64, 64, 64, -dw / 2 - trailOff, -dh / 2, dw, dh);
                ctx.globalAlpha = 1;
                ctx.filter = ent.hitFlashUntil > Date.now() ? 'brightness(2.5) contrast(1.4)' : 'none';
                ctx.drawImage(unknownBossImg, uFrame * 64, uRow * 64, 64, 64, -dw / 2, -dh / 2, dw, dh);
                ctx.restore();
              }
            }

            // Jumping Zalgo Name Tag + HP: NaN / NaN bar!
            const labelY = ent.y - dh + 10;
            const gSeed = Math.floor(tSec * 9);
            const rawTag = gSeed % 7 === 0 ? 'ERR_0x404' : gSeed % 5 === 0 ? 'UNKNOWN' : 'Entity: Unknown';
            const glitchName = zalgoify(rawTag, 1);
            ctx.font = '15px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const tw = Math.max(146, ctx.measureText(rawTag).width + 32);
            ctx.fillStyle = 'rgba(10, 4, 20, 0.92)';
            ctx.fillRect(Math.round(ent.x - tw / 2), Math.round(labelY - 18), Math.round(tw), 22);
            ctx.strokeStyle = gSeed % 2 === 0 ? '#e85cff' : '#38e8ff';
            ctx.lineWidth = 2;
            ctx.strokeRect(Math.round(ent.x - tw / 2), Math.round(labelY - 18), Math.round(tw), 22);
            ctx.fillStyle = '#f5d0fe';
            ctx.fillText(glitchName, Math.round(ent.x), Math.round(labelY - 2));

            // Glitching NaN Health Bar
            const bw = 128;
            ctx.fillStyle = '#07040e';
            ctx.fillRect(Math.round(ent.x - bw / 2), Math.round(labelY + 7), bw, 13);
            ctx.strokeStyle = '#a855f7';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(Math.round(ent.x - bw / 2), Math.round(labelY + 7), bw, 13);
            // Static flicker bar segments instead of revealing exact HP
            for (let sx = 0; sx < bw - 4; sx += 8) {
              const on = ((sx + gSeed * 13) % 24) < (phase === 3 ? 12 : phase === 2 ? 16 : 20);
              if (on) {
                ctx.fillStyle = (sx + gSeed) % 3 === 0 ? '#ff2e88' : '#b876ff';
                ctx.fillRect(Math.round(ent.x - bw / 2 + 2 + sx), Math.round(labelY + 9), 6, 9);
              }
            }
            ctx.font = '10px "DepartureMonoViet", "Galmuri11", monospace';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('HP: NaN / NaN', Math.round(ent.x), Math.round(labelY + 17));

            // Signature Co-op `/kick` Black Terminal Box Floating Above Unknown's Head!
            if (ent.kickCast) {
              const kc = ent.kickCast;
              const prog = Math.max(0, Math.min(1, (Date.now() - kc.startedAt) / Math.max(1, kc.executeAt - kc.startedAt)));
              const charsShown = Math.max(1, Math.floor(kc.commandText.length * Math.min(1, prog * 1.15)));
              const typed = `> ${kc.commandText.slice(0, charsShown)}${Math.floor(tSec * 10) % 2 === 0 ? '█' : ''}`;
              const boxW = Math.max(190, ctx.measureText(kc.commandText).width + 70);
              const boxH = 44;
              const bx = Math.round(ent.x - boxW / 2);
              const by = Math.round(labelY - 70);

              ctx.fillStyle = '#04050a';
              ctx.fillRect(bx, by, boxW, boxH);
              ctx.strokeStyle = '#ff2e88';
              ctx.lineWidth = 2;
              ctx.strokeRect(bx, by, boxW, boxH);
              ctx.fillStyle = '#1b0a24';
              ctx.fillRect(bx + 2, by + 2, boxW - 4, 12);
              ctx.font = 'bold 9px monospace';
              ctx.textAlign = 'left';
              ctx.fillStyle = '#ff70c8';
              ctx.fillText('TERMINAL // ROOT', bx + 6, by + 11);
              ctx.font = 'bold 12px monospace';
              ctx.fillStyle = '#67ffcb';
              ctx.fillText(typed, bx + 8, by + 29);
              // Execution countdown bar
              ctx.fillStyle = '#2a1230';
              ctx.fillRect(bx + 6, by + 35, boxW - 12, 5);
              ctx.fillStyle = '#ff2e88';
              ctx.fillRect(bx + 6, by + 35, Math.round((boxW - 12) * prog), 5);
            }
            continue;
          }
          if (ent.kind === 'tam_nguyet_boss') {
            const phase = ent.tamNguyetPhase || 1;
            const isLastBreath = Boolean(ent.tamNguyetLastBreath);
            const freed = ent.freedNpcs || [];
            const animMap: Record<string, number> = {
              phase1_idle: 0,
              phase1_move: 1,
              phase2_torn: 2,
              phase2_devour: 3,
              phase3_eye: 4,
              phase3_overdrive: 5,
            };
            const row = animMap[ent.tamNguyetAnim || (phase === 3 ? 'phase3_eye' : phase === 2 ? 'phase2_torn' : 'phase1_idle')] ?? 0;
            const frame = Math.floor(tSec * (row === 3 || row === 5 ? 9 : 6)) % 4;
            // Colossal 18m boss presence!
            const dw = isLastBreath ? 570 : phase === 3 ? 550 : 520;
            const dh = isLastBreath ? 570 : phase === 3 ? 550 : 520;
            const breathY = Math.sin(tSec * 3.4) * 7;
            const jitX = (row === 5 || row === 3 || isLastBreath) && Math.sin(tSec * 33) > 0.72 ? Math.round(Math.cos(tSec * 49) * 6) : 0;

            // 1) Ngục Lò Tam Vị: Golden Sanctuary Safe Zone + Outer Blood-Alchemy Burn
            if (ent.tamNguyetSafeZone && ent.tamNguyetSafeZone.expiresAt > now) {
              const sz = ent.tamNguyetSafeZone;
              ctx.save();
              ctx.fillStyle = 'rgba(130, 8, 36, 0.22)';
              ctx.fillRect(720, 330, 2400, 1500);
              ctx.globalCompositeOperation = 'lighter';
              const pulseR = sz.radius + Math.sin(tSec * 8) * 6;
              ctx.fillStyle = 'rgba(245, 196, 81, 0.16)';
              ctx.beginPath();
              ctx.arc(sz.x, sz.y, pulseR, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#ffe27a';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(sz.x, sz.y, pulseR, 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = '#58e396';
              ctx.lineWidth = 2;
              ctx.setLineDash([14, 10]);
              ctx.beginPath();
              ctx.arc(sz.x, sz.y, Math.max(20, sz.radius - 22), tSec * 1.8, tSec * 1.8 + Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
              ctx.font = '14px "Galmuri11", "Chakra Petch", monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#ffe27a';
              ctx.fillText('VÙNG AN TOÀN · NGỤC LÒ TAM VỊ ', Math.round(sz.x), Math.round(sz.y - sz.radius - 10));
            }

            // 2) Lọ Dược Giả Chợ Đen (Cursed Fake Healing Potions)
            if (ent.tamNguyetFakePotions && ent.tamNguyetFakePotions.length > 0) {
              for (const fp of ent.tamNguyetFakePotions) {
                if (fp.expiresAt <= now) continue;
                const bob = Math.sin(tSec * 6 + fp.x) * 4;
                ctx.save();
                ctx.fillStyle = 'rgba(192, 38, 211, 0.24)';
                ctx.beginPath();
                ctx.arc(fp.x, fp.y, 34 + Math.sin(tSec * 10) * 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = Math.floor(tSec * 12) % 2 === 0 ? '#58e396' : '#ff245b';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(fp.x, fp.y, 26, 0, Math.PI * 2);
                ctx.stroke();
                // Pixel potion bottle silhouette
                ctx.fillStyle = '#58e396';
                ctx.fillRect(Math.round(fp.x - 10), Math.round(fp.y - 10 + bob), 20, 22);
                ctx.fillStyle = '#a855f7';
                ctx.fillRect(Math.round(fp.x - 6), Math.round(fp.y - 18 + bob), 12, 8);
                ctx.font = 'bold 11px monospace';
                ctx.textAlign = 'center';
                ctx.fillStyle = Math.floor(tSec * 8) % 2 === 0 ? '#9effd8' : '#ff5286';
                ctx.fillText('HP +9999?', Math.round(fp.x), Math.round(fp.y - 26 + bob));
                ctx.restore();
              }
            }

            // 3) Huyết Nguyệt Phán Quyết: 3 Rotating 360° Execution Lasers
            if (ent.tamNguyetLaser && ent.tamNguyetLaser.activeUntil > now) {
              const lsr = ent.tamNguyetLaser;
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              for (let bi = 0; bi < 3; bi++) {
                const ang = lsr.angle + (bi * Math.PI * 2) / 3;
                const ex = ent.x + Math.cos(ang) * 1180;
                const ey = ent.y - 90 + Math.sin(ang) * 1180;
                ctx.strokeStyle = lsr.reversed ? 'rgba(217, 70, 239, 0.58)' : 'rgba(255, 20, 84, 0.58)';
                ctx.lineWidth = 34 + Math.sin(tSec * 24) * 5;
                ctx.beginPath();
                ctx.moveTo(ent.x, ent.y - 90);
                ctx.lineTo(ex, ey);
                ctx.stroke();
                ctx.strokeStyle = '#ff6ea8';
                ctx.lineWidth = 14;
                ctx.beginPath();
                ctx.moveTo(ent.x, ent.y - 90);
                ctx.lineTo(ex, ey);
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(ent.x, ent.y - 90);
                ctx.lineTo(ex, ey);
                ctx.stroke();
              }
              ctx.restore();
            }

            // Dripping violet-crimson ichor particles (capped <= 80 to prevent browser lag!)
            if (burstsRef.current.length < 80 && Math.random() < 0.25) {
              burstsRef.current.push({
                x: ent.x + (Math.random() - 0.5) * 210,
                y: ent.y - 40 + (Math.random() - 0.5) * 110,
                vx: (Math.random() - 0.5) * 32,
                vy: 16 + Math.random() * 26,
                size: 6,
                color: Math.random() < 0.5 ? '#ff245b' : '#c026d3',
                life: 0,
                maxLife: 0.6,
                gravity: 22,
              });
            }

            // 4) SANS LAST BREATH: 2 Giant Shadow Hands of The Architect + 6 Crimson Puppet Strings!
            if (isLastBreath) {
              ctx.save();
              const handFloat = Math.sin(tSec * 2.6) * 18;
              const leftHx = ent.x - 265;
              const rightHx = ent.x + 265;
              const handY = ent.y - dh * 0.88 + handFloat;
              // 6 glowing puppet strings from Architect fingers to Tam Nguyet
              ctx.strokeStyle = Math.floor(tSec * 14) % 2 === 0 ? 'rgba(255, 20, 84, 0.85)' : 'rgba(217, 70, 239, 0.85)';
              ctx.lineWidth = 2.5;
              for (let s = 0; s < 3; s++) {
                ctx.beginPath();
                ctx.moveTo(leftHx + (s - 1) * 26, handY + 46);
                ctx.lineTo(ent.x - 95 + s * 32, ent.y - dh * 0.48 + s * 22);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(rightHx + (s - 1) * 26, handY + 46);
                ctx.lineTo(ent.x + 95 - s * 32, ent.y - dh * 0.48 + s * 22);
                ctx.stroke();
              }
              // Draw 2 giant shadowy clawed hands + glowing crimson eye in each palm
              for (const side of [-1, 1]) {
                const hx = side === -1 ? leftHx : rightHx;
                ctx.fillStyle = 'rgba(10, 2, 16, 0.92)';
                ctx.strokeStyle = '#ff1454';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(hx, handY, 54, 42, side * 0.25, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // 5 spectral claws hanging downward
                for (let f = -2; f <= 2; f++) {
                  const fx = hx + f * 20;
                  const flen = 54 + (2 - Math.abs(f)) * 14;
                  ctx.beginPath();
                  ctx.moveTo(fx - 5, handY + 20);
                  ctx.lineTo(fx, handY + 20 + flen);
                  ctx.lineTo(fx + 5, handY + 20);
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();
                }
                // Glowing Architect eye inside palm
                ctx.fillStyle = '#ff1454';
                ctx.beginPath();
                ctx.ellipse(hx, handY, 20, 10, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(hx, handY, 5, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }

            // Giant Glowing Triple-Moon Blood Halo behind Tam Nguyet
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const haloY = ent.y - dh * 0.7 + breathY;
            const haloR = isLastBreath ? 185 : phase === 3 ? 172 : 154;
            ctx.strokeStyle = isLastBreath ? 'rgba(255, 20, 84, 0.95)' : phase === 3 ? 'rgba(255, 36, 91, 0.88)' : 'rgba(216, 148, 255, 0.75)';
            ctx.lineWidth = phase === 3 ? 6 : 4;
            ctx.beginPath();
            ctx.arc(ent.x, haloY, haloR + Math.sin(tSec * 6) * 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 36, 91, 0.56)';
            ctx.lineWidth = 3;
            ctx.setLineDash([16, 10]);
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 18, 198 + Math.sin(tSec * 5) * 8, 66, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = 'rgba(10, 1, 14, 0.80)';
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 20, 168, 48, 0, 0, Math.PI * 2);
            ctx.fill();

            if (tamNguyetImg && tamNguyetImg.complete) {
              ctx.save();
              ctx.imageSmoothingEnabled = false;
              ctx.translate(Math.round(ent.x + jitX), Math.round(ent.y - dh / 2 + 28 + breathY));
              ctx.drawImage(tamNguyetImg, frame * 256, row * 256, 256, 256, -dw / 2, -dh / 2, dw, dh);
              // Lightweight additive hit-flash (replaces laggy ctx.filter!)
              if (ent.hitFlashUntil > now) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 0.45;
                ctx.drawImage(tamNguyetImg, frame * 256, row * 256, 256, 256, -dw / 2, -dh / 2, dw, dh);
              }
              ctx.restore();
            }

            const labelY = ent.y - dh - 10 + breathY;
            const gSeed = Math.floor(tSec * 6);
            const tName =
              isLastBreath
                ? (gSeed % 3 === 0 ? 'DỊ HỢP THỂ · T4M NGUY3T [L4ST BR3ATH] ' : 'DỊ HỢP THỂ · TAM NGUYỆT [LAST BREATH · ARCHITECT] ')
                : phase === 3
                  ? (gSeed % 4 === 0 ? 'DỊ HỢP THỂ · 0x3 [CON MẮT LÕI] ' : 'DỊ HỢP THỂ · TAM NGUYỆT [CON MẮT LÕI] ')
                  : phase === 2
                    ? (gSeed % 4 === 0 ? 'DỊ HỢP THỂ · T4M_NGUY3T [BIẾN DỊ] ' : 'DỊ HỢP THỂ · TAM NGUYỆT [BIẾN DỊ] ')
                    : 'DỊ HỢP THỂ · TAM NGUYỆT [3 NPC HỢP NHẤT] ';
            ctx.font = '16px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const tw = isLastBreath ? 460 : 390;
            ctx.fillStyle = 'rgba(14, 2, 18, 0.94)';
            ctx.fillRect(Math.round(ent.x - tw / 2), Math.round(labelY - 22), tw, 26);
            ctx.strokeStyle = isLastBreath ? '#ff1454' : gSeed % 2 === 0 ? '#ff245b' : '#d946ef';
            ctx.lineWidth = 2;
            ctx.strokeRect(Math.round(ent.x - tw / 2), Math.round(labelY - 22), tw, 26);
            ctx.fillStyle = '#ffe4ef';
            ctx.fillText(tName, Math.round(ent.x), Math.round(labelY - 4));

            // Glitched NaN HP Bar + Last Breath indicator
            const bw = 240;
            ctx.fillStyle = '#08010d';
            ctx.fillRect(Math.round(ent.x - bw / 2), Math.round(labelY + 9), bw, 16);
            ctx.strokeStyle = isLastBreath ? '#ff1454' : '#ff245b';
            ctx.lineWidth = 2;
            ctx.strokeRect(Math.round(ent.x - bw / 2), Math.round(labelY + 9), bw, 16);
            const hpFill = Math.max(0, Math.min(1, ent.hp / Math.max(1, ent.maxHp)));
            ctx.fillStyle = isLastBreath ? '#ff1454' : phase === 3 ? '#e11d48' : '#c026d3';
            ctx.fillRect(Math.round(ent.x - bw / 2 + 2), Math.round(labelY + 11), Math.round((bw - 4) * hpFill), 12);
            ctx.font = 'bold 11px monospace';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(
              isLastBreath ? 'HP: 0.0001 / NaN [LAST BREATH]' : `HP: NaN / NaN  [P${phase}/3]`,
              Math.round(ent.x),
              Math.round(labelY + 21)
            );

            // 3 NPC Soul Trap Indicators right below HP Bar!
            const npcBadges: { id: 'elder' | 'merchant' | 'alchemist'; label: string }[] = [
              { id: 'elder', label: 'Trưởng Lão' },
              { id: 'merchant', label: 'Chưởng Quỹ' },
              { id: 'alchemist', label: 'Thanh Huyền' },
            ];
            ctx.font = '11px "Galmuri11", "Chakra Petch", monospace';
            const badgeStr = npcBadges
              .map((nb) => (freed.includes(nb.id) ? `${nb.label}` : `${nb.label}`))
              .join('  ·  ');
            ctx.fillStyle = '#f5d0fe';
            ctx.fillText(badgeStr, Math.round(ent.x), Math.round(labelY + 40));

            // Deep Root Kernel Terminal Box above Tam Nguyet
            if (ent.kernelCmd) {
              const kc = ent.kernelCmd;
              const prog = Math.max(0, Math.min(1, (now - kc.startedAt) / Math.max(1, kc.executeAt - kc.startedAt)));
              const charsShown = Math.max(1, Math.floor(kc.commandText.length * Math.min(1, prog * 1.15)));
              const typed = `# ${kc.commandText.slice(0, charsShown)}${Math.floor(tSec * 12) % 2 === 0 ? '█' : ''}`;
              const boxW = Math.max(270, ctx.measureText(kc.commandText).width + 96);
              const boxH = 48;
              const bx = Math.round(ent.x - boxW / 2);
              const by = Math.round(labelY - 82);
              ctx.fillStyle = '#07010b';
              ctx.fillRect(bx, by, boxW, boxH);
              ctx.strokeStyle = '#ff245b';
              ctx.lineWidth = 2;
              ctx.strokeRect(bx, by, boxW, boxH);
              ctx.fillStyle = '#2d061c';
              ctx.fillRect(bx + 2, by + 2, boxW - 4, 14);
              ctx.font = 'bold 9px monospace';
              ctx.textAlign = 'left';
              ctx.fillStyle = '#ff6ea8';
              ctx.fillText('ROOT@TAM_NGUYET_KERNEL // UID=0', bx + 6, by + 12);
              ctx.font = 'bold 11px monospace';
              ctx.fillStyle = '#67ffcb';
              ctx.fillText(typed, bx + 8, by + 30);
              ctx.fillStyle = '#380a22';
              ctx.fillRect(bx + 6, by + 38, boxW - 12, 5);
              ctx.fillStyle = '#ff245b';
              ctx.fillRect(bx + 6, by + 38, Math.round((boxW - 12) * prog), 5);
            }
            continue;
          }
          // Remade Chibi Pixel NPCs (Trưởng Lão, Đan Sư Thanh Huyền, Chưởng Quỹ Chợ Đen)
          if ((ent.kind === 'elder' || ent.kind === 'alchemist' || ent.kind === 'merchant') && npcRemakeImg && npcRemakeImg.complete) {
            if (curSelf.worldId === 'sect' && vanishedSet.includes(ent.kind)) {
              // Secret SS2 Ritual: NPC vanished leaving dark purple ichor puddle + dropped relic!
              ctx.save();
              ctx.fillStyle = 'rgba(88, 28, 135, 0.82)';
              ctx.beginPath();
              ctx.ellipse(ent.x, ent.y + 4, 34 + Math.sin(tSec * 4) * 3, 13, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#ff245b';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(ent.x, ent.y + 4, 24, 8, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.font = 'bold 11px monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#f0abfc';
              ctx.fillText(`${ent.name} đã biến mất...`, Math.round(ent.x), Math.round(ent.y - 16));
              ctx.restore();
              continue;
            }
            const npcRow = ent.kind === 'elder' ? 0 : ent.kind === 'alchemist' ? 1 : 2;
            const nFrame = Math.floor(tSec * 4) % 4;
            const dw = 82;
            const dh = 82;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
            ctx.beginPath();
            ctx.ellipse(ent.x, ent.y + 6, 22, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(npcRemakeImg, nFrame * 64, npcRow * 64, 64, 64, Math.round(ent.x - dw / 2), Math.round(ent.y - dh + 12), dw, dh);
            ctx.font = '13px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const tag = `${ent.name}`;
            const tw = ctx.measureText(tag).width + 14;
            ctx.fillStyle = 'rgba(12, 16, 30, 0.9)';
            ctx.fillRect(Math.round(ent.x - tw / 2), Math.round(ent.y - dh - 8), Math.round(tw), 20);
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(Math.round(ent.x - tw / 2), Math.round(ent.y - dh - 8), Math.round(tw), 20);
            ctx.fillStyle = '#bae6fd';
            ctx.fillText(tag, Math.round(ent.x), Math.round(ent.y - dh + 6));
            continue;
          }
          if (!entImg || !entMeta) continue;
          const info = entMeta.entities[ent.kind];
          if (!info) continue;
          const evBeast = ent.kind === 'demon_beast' ? entityVisRef.current.get(ent.id) : undefined;
          const beastMoving = (evBeast?.speed || 0) > 12;
          const beastBob = beastMoving ? -Math.abs(Math.sin(evBeast?.walkPhase || 0)) * 5 : 0;
          const frameIdx = Math.floor(tSec * (beastMoving ? 8 : 4)) % info.frames;
          const drawScale = ent.kind === 'herb' ? 1.55 : 2.1;
          const dw = 48 * drawScale;
          const dh = 48 * drawScale;

          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.beginPath();
          ctx.ellipse(ent.x, ent.y + 4, 18, 7, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          const hitActive = ent.hitFlashUntil > Date.now();
          const hitJitterX = hitActive ? Math.round((Math.sin(tSec * 90 + ent.x) || 1) * 3) : 0;
          const hitJitterY = hitActive ? -2 : 0;
          ctx.translate(Math.round(ent.x + hitJitterX), Math.round(ent.y + 10 + beastBob + hitJitterY));
          if (ent.kind === 'demon_beast' && ent.facing === 'left') ctx.scale(-1, 1);
          if (hitActive) {
            ctx.filter = 'brightness(2.2)';
          }
          ctx.drawImage(
            entImg,
            frameIdx * 48,
            info.row * 48,
            48,
            48,
            Math.round(-dw / 2),
            Math.round(-dh),
            dw,
            dh
          );
          ctx.filter = 'none';
          ctx.restore();

          ctx.font = '13px "Galmuri11", "Chakra Petch", monospace';
          ctx.textAlign = 'center';
          const labelY = ent.y - dh + 6;
          ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
          const tw = ctx.measureText(ent.name).width + 10;
          ctx.fillRect(Math.round(ent.x - tw / 2), Math.round(labelY - 14), Math.round(tw), 17);
          ctx.fillStyle =
            ent.kind === 'herb' ? '#58e396' : ent.kind === 'demon_beast' ? (ent.aggro ? '#ff425e' : '#ff7d88') : ent.kind === 'dummy' ? '#ffbe55' : '#8ce2ff';
          ctx.fillText(ent.aggro && ent.kind === 'demon_beast' ? `${ent.name}` : ent.name, Math.round(ent.x), Math.round(labelY - 1));

          if ((ent.kind === 'dummy' || ent.kind === 'demon_beast') && ent.hp < ent.maxHp) {
            const bw = 54;
            const prevTrail = hpTrailRef.current.get(ent.id) ?? ent.hp;
            const nextTrail = ent.hp >= prevTrail ? ent.hp : Math.max(ent.hp, prevTrail - ent.maxHp * dt * 0.65);
            hpTrailRef.current.set(ent.id, nextTrail);
            ctx.fillStyle = '#0a0e18';
            ctx.fillRect(Math.round(ent.x - bw / 2), Math.round(labelY + 5), bw, 7);
            ctx.fillStyle = '#ffe8a3';
            ctx.fillRect(Math.round(ent.x - bw / 2 + 1), Math.round(labelY + 6), Math.round((bw - 2) * (nextTrail / ent.maxHp)), 5);
            ctx.fillStyle = '#de4c5e';
            ctx.fillRect(Math.round(ent.x - bw / 2 + 1), Math.round(labelY + 6), Math.round((bw - 2) * (ent.hp / ent.maxHp)), 5);
          }
        } else {
          const p = item.p;
          if (item.isSelf && curSelf.worldId === 'backrooms_l0' && hollowRef.current?.playerDeathActive) {
            continue;
          }
          const realm = REALMS[Math.min(REALMS.length - 1, p.realmId)];
          const bridgeLift = getBridgeElevationAt(p.x, p.y, p.flying, curSelf.worldId);
          let noclipYOffset = 0;
          if (item.isSelf && brDropRef.current.active) {
            const el = now - brDropRef.current.startedAt;
            if (el < 550) {
              // Sinking through the bottom-left floor seam into the void
              noclipYOffset = (el / 550) * 44;
            } else if (el >= 2150 && el < 2520) {
              // Dropping from ceiling onto the damp Backrooms Level 0 carpet!
              const fp = Math.min(1, (el - 2150) / 370);
              const easeIn = fp * fp;
              noclipYOffset = -340 * (1 - easeIn);
            }
          }
          const visualY = p.y + bridgeLift + noclipYOffset;

          // Companion Pet follows behind the character's facing direction!
          if (p.petId && entImg && entMeta) {
            const petInfo = entMeta.entities[p.petId];
            if (petInfo) {
              const petFrame = Math.floor(tSec * 5) % petInfo.frames;
              const petOffX = p.facing === 'right' ? -46 : p.facing === 'left' ? 46 : -38;
              const petOffY = p.facing === 'up' ? 14 : -10;
              const petX = p.x + petOffX;
              const petY = visualY + petOffY + Math.sin(tSec * 4) * 5;
              ctx.drawImage(entImg, petFrame * 48, petInfo.row * 48, 48, 48, Math.round(petX - 36), Math.round(petY - 62), 72, 72);
            }
          }

          if (p.anim === 'meditate') {
            ctx.save();
            ctx.strokeStyle = 'rgba(62, 199, 154, 0.78)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(p.x, visualY + 4, 34, 14, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(62, 199, 154, 0.16)';
            ctx.fill();
            ctx.restore();
          }

          // Shadow tracks bridge surface!
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.beginPath();
          ctx.ellipse(p.x, visualY + 6, p.flying ? 16 : 20, 7, 0, 0, Math.PI * 2);
          ctx.fill();

          if (cultImg && cultMeta) {
            const dirSuffix = p.facing === 'left' || p.facing === 'right' ? 'side' : p.facing;
            let animKey: string = p.anim;
            if (p.anim === 'idle' || p.anim === 'walk' || p.anim === 'ngukiem') {
              animKey = `${p.anim}_${dirSuffix}`;
            }
            const animInfo = cultMeta.animations[animKey] || cultMeta.animations.idle_down;
            const skinIdx = Math.max(0, SKINS.findIndex((s) => s.id === p.skinId));
            const fw = cultMeta.frameWidth || 56;
            const fh = cultMeta.frameHeight || 56;
            const frameIdx = Math.floor(tSec * animInfo.fps) % animInfo.frames;
            const col = animInfo.startCol + frameIdx;
            const dw = 104;
            const dh = 104;
            const hoverY = p.flying ? -14 + Math.sin(tSec * 5) * 4 : 0;

            // Spawn ghostly afterimages when actively dashing or surging in Overdrive
            if (((p.dashIframeUntil || 0) > Date.now() || ((p.overdriveUntil || 0) > Date.now() && Math.hypot(p.vx, p.vy) > 90)) && Math.random() < 0.72) {
              afterimagesRef.current.push({
                x: p.x,
                y: visualY + hoverY,
                facing: p.facing,
                skinIdx,
                col,
                color: p.skinId === 'special_vuonglam' ? '#b80012' : p.skinId === 'special_huyetnhan' ? '#ff1c4b' : '#72ffe0',
                life: 0,
                maxLife: 0.28,
              });
            }

            // Overdrive Aura Ring & Orbiting Pixel Runes ("Thiên Nhân Hợp Nhất")
            if ((p.overdriveUntil || 0) > Date.now()) {
              ctx.save();
              const odCol = p.skinId === 'special_vuonglam' ? '#d40814' : p.skinId === 'special_huyetnhan' ? '#e01644' : p.skinId === 'special_thanhhuyen' ? '#3ec79a' : '#f5c451';
              const odPulse = 0.65 + 0.35 * Math.sin(tSec * 14);
              ctx.strokeStyle = 'rgba(12, 6, 18, 0.5)';
              ctx.lineWidth = 5.5;
              ctx.beginPath();
              ctx.ellipse(p.x, visualY + 4, 41, 18, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = odCol;
              ctx.globalAlpha = 0.85 * odPulse;
              ctx.lineWidth = 3;
              ctx.stroke();
              for (let r = 0; r < 4; r++) {
                const ra = tSec * 4.5 + (r * Math.PI) / 2;
                const rx = Math.round(p.x + Math.cos(ra) * 34);
                const ry = Math.round(visualY - 22 + Math.sin(ra) * 14);
                ctx.fillStyle = odCol;
                ctx.fillRect(rx - 2, ry - 2, 5, 5);
              }
              ctx.restore();
            }

            ctx.save();
            ctx.translate(Math.round(p.x), Math.round(visualY + hoverY));
            if (p.facing === 'left') ctx.scale(-1, 1);
            ctx.drawImage(cultImg, col * fw, skinIdx * fh, fw, fh, -dw / 2, -dh + 12, dw, dh);
            ctx.restore();

            if (p.skinId === 'admin_yui') {
              const petX = p.x + Math.sin(tSec * 2.4 + p.x * 0.02) * 18;
              const petY = visualY - 30 + hoverY + Math.cos(tSec * 3.1) * 8;
              ctx.fillStyle = '#ffb8e6';
              ctx.fillRect(Math.round(petX), Math.round(petY), 4, 3);
              ctx.fillStyle = '#ffe27a';
              ctx.fillRect(Math.round(p.x - 16 - Math.sin(tSec * 2.1) * 8), Math.round(visualY - 18 + hoverY), 3, 3);
            } else if (p.skinId === 'special_thanhhuyen') {
              const jadeX = p.x + Math.cos(tSec * 2.6 + p.x * 0.02) * 20;
              const jadeY = visualY - 34 + hoverY + Math.sin(tSec * 3.2) * 9;
              ctx.fillStyle = '#a9eedf';
              ctx.fillRect(Math.round(jadeX), Math.round(jadeY), 4, 4);
              ctx.fillStyle = '#d8ccf0';
              ctx.fillRect(Math.round(p.x - 18 + Math.sin(tSec * 2.2) * 7), Math.round(visualY - 22 + hoverY), 3, 4);
            } else if (p.skinId === 'special_huyetnhan') {
              const orbX = p.x + Math.cos(tSec * 3.1 + p.x * 0.02) * 22;
              const orbY = visualY - 34 + hoverY + Math.sin(tSec * 3.6) * 8;
              ctx.fillStyle = '#fff0ea';
              ctx.fillRect(Math.round(orbX - 3), Math.round(orbY - 4), 6, 8);
              ctx.fillStyle = '#ff1c4b';
              ctx.fillRect(Math.round(orbX - 1), Math.round(orbY - 2), 2, 4);
              ctx.fillStyle = '#ffd466';
              ctx.fillRect(Math.round(p.x - 18 + Math.sin(tSec * 2.6) * 7), Math.round(visualY - 20 + hoverY), 3, 3);
            } else if (p.skinId === 'special_vuonglam') {
              const sealX = p.x + Math.cos(tSec * 2.8 + p.x * 0.02) * 23;
              const sealY = visualY - 36 + hoverY + Math.sin(tSec * 3.4) * 8;
              ctx.fillStyle = '#7a0009';
              ctx.fillRect(Math.round(sealX - 4), Math.round(sealY - 4), 8, 8);
              ctx.fillStyle = '#ff2a2a';
              ctx.fillRect(Math.round(sealX - 2), Math.round(sealY - 2), 4, 4);
              ctx.fillStyle = '#dc142c';
              ctx.fillRect(Math.round(p.x - 19 + Math.sin(tSec * 2.5) * 8), Math.round(visualY - 22 + hoverY), 3, 4);
            }
            if (
              p.skinId !== 'admin_yui' &&
              p.skinId !== 'special_ultraman' &&
              p.skinId !== 'special_mio' &&
              p.skinId !== 'special_huyetnhan' &&
              p.skinId !== 'special_vuonglam' &&
              (p.skinId !== 'special_thanhhuyen' || p.weaponId === 'ngoclong')
            ) {
              drawHeldWeapon(ctx, p.weaponId || 'kiem', p.x, visualY + hoverY, p.facing, p.anim === 'cast', tSec, p.weaponLevel || 0);
            }

            if ((p.deviationUntil || 0) > Date.now() && (p.deviationKind === 'tau_hoa' || p.deviationKind === 'bao_the')) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const pulse = 0.5 + 0.4 * Math.sin(tSec * 12);
              ctx.strokeStyle = p.deviationKind === 'bao_the' ? `rgba(255, 56, 92, ${pulse})` : `rgba(218, 66, 255, ${pulse})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(p.x, visualY + 4, 34, 14, 0, 0, Math.PI * 2);
              ctx.stroke();
              for (let fl = 0; fl < 3; fl++) {
                const fx = p.x + Math.sin(tSec * 7 + fl * 2.1) * 18;
                const fy = visualY - 10 - ((tSec * 45 + fl * 18) % 44);
                ctx.fillStyle = fl % 2 === 0 ? '#ff385c' : '#c37dff';
                ctx.fillRect(Math.round(fx - 3), Math.round(fy), 6, 8);
              }
              ctx.restore();
            }

            if ((p.stunnedUntil || 0) > Date.now()) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = 'rgba(130, 232, 255, 0.92)';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(p.x, visualY - 12, 26, 26, tSec * 3, 0, Math.PI * 1.65);
              ctx.stroke();
              ctx.restore();
            }

            if (p.shieldUntil > Date.now()) {
              ctx.save();
              ctx.strokeStyle =
                p.skinId === 'admin_yui'
                  ? 'rgba(255, 130, 204, 0.9)'
                  : p.skinId === 'special_thanhhuyen'
                  ? 'rgba(169, 238, 223, 0.92)'
                  : p.skinId === 'special_vuonglam'
                  ? 'rgba(220, 20, 44, 0.92)'
                  : p.skinId === 'special_huyetnhan'
                  ? 'rgba(255, 28, 75, 0.9)'
                  : 'rgba(96, 255, 208, 0.85)';
              ctx.fillStyle =
                p.skinId === 'admin_yui'
                  ? 'rgba(255, 130, 204, 0.14)'
                  : p.skinId === 'special_thanhhuyen'
                  ? 'rgba(97, 175, 177, 0.16)'
                  : p.skinId === 'special_vuonglam'
                  ? 'rgba(184, 0, 18, 0.18)'
                  : p.skinId === 'special_huyetnhan'
                  ? 'rgba(255, 28, 75, 0.15)'
                  : 'rgba(62, 199, 154, 0.14)';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(p.x, visualY - 38 + hoverY, 44, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }

            const tagY = visualY - dh + 10 + hoverY;
            const wBase = WEAPON_MAP[p.weaponId || 'kiem']?.name || 'Kiếm';
            const wBadge = (p.weaponLevel || 0) > 0 ? `${wBase}+${p.weaponLevel}` : wBase;
            const tDef = TITLE_MAP[p.titleId || 'tan_tu'];
            const isGlitchTitle = Boolean(tDef?.glitch);
            const tPrefix = tDef && tDef.id !== 'tan_tu' && !isGlitchTitle && p.role !== 'admin' ? `[${tDef.name}] ` : '';
            const plate = p.role === 'admin' ? `[ADMIN] ${p.name}` : `${tPrefix}${p.name} [${wBadge} · ${realm.shortTag} ${realm.roman}]`;
            ctx.font = '14px "Galmuri11", "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            const pw = ctx.measureText(plate).width + 14;
            ctx.fillStyle = p.role === 'admin' ? 'rgba(42, 10, 24, 0.88)' : 'rgba(10, 14, 24, 0.82)';
            ctx.fillRect(Math.round(p.x - pw / 2), Math.round(tagY - 17), Math.round(pw), 20);
            ctx.strokeStyle = p.role === 'admin' ? '#ff5c7a' : item.isSelf ? '#f5c451' : '#3ec79a';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(Math.round(p.x - pw / 2), Math.round(tagY - 17), Math.round(pw), 20);

            ctx.fillStyle = p.role === 'admin' ? '#ffd56b' : item.isSelf ? '#eef3ff' : '#96ffe0';
            ctx.fillText(plate, Math.round(p.x), Math.round(tagY - 2));

            const hasPvpBar = curSelf.worldId === 'pvp' && !item.isSelf;
            // PvP HP bar above other players in PvP arena
            if (hasPvpBar) {
              const bw = 54;
              ctx.fillStyle = '#090c16';
              ctx.fillRect(Math.round(p.x - bw / 2), Math.round(tagY - 25), bw, 6);
              ctx.fillStyle = '#ff5268';
              ctx.fillRect(Math.round(p.x - bw / 2 + 1), Math.round(tagY - 24), Math.round((bw - 2) * (p.hp / Math.max(1, p.maxHp))), 4);
            }
            // Conflicting framebuffer glitch title floating directly ABOVE the player's name
            if (isGlitchTitle && tDef) {
              if (!titleGlitchBufRef.current) {
                titleGlitchBufRef.current = document.createElement('canvas');
              }
              drawConflictGlitchTitle(
                ctx,
                titleGlitchBufRef.current,
                Math.round(p.x),
                Math.round(tagY - (hasPvpBar ? 27 : 20)),
                tDef.name,
                now,
                p.id,
                tDef.glitchStyle || 'paradox'
              );
            }
          }
        }
      }

      // Pixel Chat Speech Bubbles (always rendered above players & occluders!)
      const bubbleNow = Date.now();
      for (const item of renderables) {
        if (item.kind !== 'player') continue;
        const p = item.p;
        const b = chatBubblesRef.current.get(p.id);
        if (!b) continue;
        if (b.expiresAt <= bubbleNow) {
          chatBubblesRef.current.delete(p.id);
          continue;
        }
        const bridgeLift = getBridgeElevationAt(p.x, p.y, p.flying, curSelf.worldId);
        const visualY = p.y + bridgeLift;
        const hoverY = p.flying ? -14 + Math.sin(tSec * 5) * 4 : 0;
        const tagY = visualY - 104 + 10 + hoverY;
        const extraPvpBar = curSelf.worldId === 'pvp' && !item.isSelf ? 10 : 0;
        const extraGlitchTitle = TITLE_MAP[p.titleId || '']?.glitch ? 24 : 0;
        drawPixelChatBubble(ctx, p.x, tagY - 22 - extraPvpBar - extraGlitchTitle, b, bubbleNow);
      }

      // Shockwave Rings (ground impact)
      ringsRef.current = ringsRef.current.filter((rg) => {
        rg.life += dt;
        if (rg.life < 0) return true;
        if (rg.life >= rg.maxLife) return false;
        const p = rg.life / rg.maxLife;
        const rad = Math.max(4, 14 + p * rg.maxRadius);
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.88;
        ctx.strokeStyle = 'rgba(14, 8, 22, 0.42)';
        ctx.lineWidth = 6 * (1 - p) + 2;
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y + 4, rad, rad * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 4 * (1 - p) + 1.5;
        ctx.stroke();
        ctx.restore();
        return true;
      });

      // Ink Brush Freehand Drawings (Hoạ Sect — visible to all players in same world!)
      const nowEpoch = Date.now();
      const renderInkStroke = (pts: { x: number; y: number }[], color: string, width: number, alpha: number, label?: string) => {
        if (pts.length < 2) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Outer luminous gold aura
        ctx.strokeStyle = 'rgba(255, 226, 138, 0.55)';
        ctx.lineWidth = width + 5;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
        // Main calligraphic ink stroke
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
        if (label) {
          const last = pts[pts.length - 1];
          ctx.font = '11px "Galmuri11", "Chakra Petch", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffe28a';
          ctx.fillText(`${label}`, Math.round(last.x), Math.round(last.y - 10));
        }
        ctx.restore();
      };

      for (const st of stateRef.current.inkStrokes) {
        if (st.worldId !== curSelf.worldId || st.expiresAt <= nowEpoch) continue;
        const leftMs = st.expiresAt - nowEpoch;
        const alpha = leftMs < 2500 ? Math.max(0.08, leftMs / 2500) : 0.92;
        renderInkStroke(st.points, st.color, st.width, alpha, st.playerName);
      }
      if (activeStrokeRef.current && activeStrokeRef.current.length >= 2) {
        renderInkStroke(activeStrokeRef.current, stateRef.current.inkColor, 7, 1);
      }
      if (stateRef.current.brushDrawActive && curSelf.weaponId === 'hoa') {
        ctx.save();
        ctx.strokeStyle = 'rgba(77, 232, 194, 0.32)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, MAX_INK_REACH_PX, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Active Unique Multi-Layered Cultivation + Yui Concert Pixel VFX
      ctx.imageSmoothingEnabled = false;
      const pNow = performance.now();
      vfxListRef.current = vfxListRef.current.filter((v) => {
        const elapsed = (pNow - v.startedAt) / 1000;
        if (v.kind === 'boss_telegraph') {
          return (pNow - v.startedAt) / 1000 < ((v.durationMs || 1350) / 1000);
        }
        // Custom SS2 Boss [Dị Hợp Thể · Tam Nguyệt] Traced VFX
        if (v.kind.startsWith('tam_nguyet_')) {
          const isCharge = v.kind === 'tam_nguyet_charge';
          const dur = isCharge ? 2.1 : v.kind === 'tam_nguyet_nova' ? 0.95 : 0.65;
          if (elapsed >= dur) return false;
          const p = elapsed / dur;
          const fMap: Record<string, number> = {
            tam_nguyet_trinity: 0,
            tam_nguyet_maw: 1,
            tam_nguyet_clone: 2,
            tam_nguyet_sutra: 3,
            tam_nguyet_furnace: 5,
            tam_nguyet_charge: 5,
            tam_nguyet_nova: 4,
          };
          const fIdx = fMap[v.kind] ?? 0;
          ctx.save();
          if (isCharge) {
            const rad = v.radius || 460;
            ctx.strokeStyle = `rgba(255, 36, 91, ${0.4 + p * 0.55})`;
            ctx.lineWidth = 4 + p * 4;
            ctx.setLineDash([14, 8]);
            ctx.beginPath();
            ctx.arc(v.x, v.y, rad, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = `rgba(255, 36, 91, ${0.08 + p * 0.16})`;
            ctx.beginPath();
            ctx.arc(v.x, v.y, rad * p, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.globalAlpha = Math.max(0, 1 - p * 0.82);
            if (v.tx !== undefined && v.ty !== undefined) {
              ctx.strokeStyle = v.color || '#ff245b';
              ctx.lineWidth = Math.max(3, (1 - p) * 20);
              ctx.beginPath();
              ctx.moveTo(v.x, v.y - 40);
              ctx.lineTo(v.tx, v.ty - 20);
              ctx.stroke();
            }
            if (tamNguyetVfxImg && tamNguyetVfxImg.complete) {
              const sz = Math.round((v.radius || 140) * (1.2 + p * 0.6));
              const cx = v.tx !== undefined && v.kind !== 'tam_nguyet_maw' ? v.tx : v.x;
              const cy = v.ty !== undefined && v.kind !== 'tam_nguyet_maw' ? v.ty : v.y;
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(tamNguyetVfxImg, fIdx * 64, 0, 64, 64, Math.round(cx - sz / 2), Math.round(cy - sz * 0.62), sz, sz);
            }
          }
          ctx.restore();
          return true;
        }
        // Custom Unknown Boss Glitch VFX using traced unknown_vfx_sheet.png
        if (
          v.kind === 'unknown_slash' ||
          v.kind === 'unknown_beam' ||
          v.kind === 'unknown_pillar' ||
          v.kind === 'unknown_halo' ||
          v.kind === 'unknown_vortex'
        ) {
          const dur = v.kind === 'unknown_vortex' || v.kind === 'unknown_pillar' ? 0.72 : 0.48;
          if (elapsed >= dur) return false;
          const p = elapsed / dur;
          const frameIdx =
            v.kind === 'unknown_pillar'
              ? p < 0.35 ? 0 : p < 0.7 ? 2 : 1
              : v.kind === 'unknown_halo'
                ? 3
                : v.kind === 'unknown_vortex'
                  ? 5
                  : 4;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
          if (v.kind === 'unknown_beam' && v.tx !== undefined && v.ty !== undefined) {
            ctx.strokeStyle = v.color || '#d48aff';
            ctx.lineWidth = Math.max(4, (1 - p) * 26);
            ctx.beginPath();
            ctx.moveTo(v.x, v.y - 32);
            ctx.lineTo(v.tx, v.ty - 20);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(2, (1 - p) * 10);
            ctx.beginPath();
            ctx.moveTo(v.x, v.y - 32);
            ctx.lineTo(v.tx, v.ty - 20);
            ctx.stroke();
          }
          if (unknownVfxImg && unknownVfxImg.complete) {
            const sz = Math.round((v.radius || 110) * (1.35 + p * 0.45));
            const cx = v.tx !== undefined && (v.kind === 'unknown_beam' || v.kind === 'unknown_slash') ? v.tx : v.x;
            const cy = v.ty !== undefined && (v.kind === 'unknown_beam' || v.kind === 'unknown_slash') ? v.ty : v.y;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(unknownVfxImg, frameIdx * 64, 0, 64, 64, Math.round(cx - sz / 2), Math.round(cy - sz * 0.65), sz, sz);
          }
          ctx.restore();
          return true;
        }
        const alive = renderUniqueSkillVfx(ctx, v, elapsed, {
          yui: yuiVfxImg,
          thanhHuyen: thVfxImg,
          ultraman: ultraVfxImg,
          mio: mioVfxImg,
          huyetNhan: huyetNhanVfxImg,
          vuongLam: vuongLamVfxImg,
          ultHuyetNhan: ultHuyetNhanImg,
          ultThanhHuyen: ultThanhHuyenImg,
          ultUltraman: ultUltramanImg,
          ultYui: ultYuiImg,
          ultMio: ultMioImg,
        });
        if (!alive) return false;
        // Layer crisp 128x128 sheet accents for shared classic bursts when applicable
        if (
          vfxImg &&
          vfxMeta &&
          v.casterSkinId !== 'admin_yui' &&
          v.casterSkinId !== 'special_thanhhuyen' &&
          v.casterSkinId !== 'special_ultraman' &&
          v.casterSkinId !== 'special_mio' &&
          v.casterSkinId !== 'special_huyetnhan' &&
          v.casterSkinId !== 'special_vuonglam'
        ) {
          const info = vfxMeta.effects?.[v.kind];
          if (info && (v.kind === 'vankiem' || v.kind === 'dotpha')) {
            const fw = vfxMeta.frameWidth || 128;
            const fh = vfxMeta.frameHeight || 128;
            const f = Math.floor(elapsed * info.fps);
            if (f < info.frames) {
              const size = 240;
              ctx.save();
              ctx.globalAlpha = 0.85;
              ctx.drawImage(vfxImg, f * fw, info.row * fh, fw, fh, Math.round(v.x - size / 2), Math.round(v.y - size * 0.72), size, size);
              ctx.restore();
            }
          }
        }
        return true;
      });

      // Dash Ghost Afterimages (drawn before bursts)
      afterimagesRef.current = afterimagesRef.current.filter((ag) => {
        ag.life += dt;
        if (ag.life >= ag.maxLife) return false;
        if (!cultImg || !cultMeta) return false;
        const a = (1 - ag.life / ag.maxLife) * 0.48;
        const fw = cultMeta.frameWidth || 56;
        const fh = cultMeta.frameHeight || 56;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a;
        ctx.translate(Math.round(ag.x), Math.round(ag.y));
        if (ag.facing === 'left') ctx.scale(-1, 1);
        ctx.drawImage(cultImg, ag.col * fw, ag.skinIdx * fh, fw, fh, -52, -92, 104, 104);
        ctx.restore();
        return true;
      });

      // Backrooms Level 0 Independent Predator Entity (Hắc Nịch Thể: Disguised NPC -> Rupture -> Towering Hunched Horror -> Shred-Death!)
      if (isBackrooms && hollowRef.current) {
        drawHollowWorldLayer(ctx, hollowRef.current, now, tSec, lp.x, lp.y, imgCache.get(HOLLOW_SPRITE_URL));
      }

      // Procedural Pixel Spark Bursts
      burstsRef.current = burstsRef.current.filter((bp) => {
        bp.life += dt;
        if (bp.life >= bp.maxLife) return false;
        bp.vy += bp.gravity * dt;
        bp.x += bp.vx * dt;
        bp.y += bp.vy * dt;
        const alpha = 1 - bp.life / bp.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = bp.color;
        ctx.fillRect(Math.round(bp.x), Math.round(bp.y), bp.size, bp.size);
        ctx.restore();
        return true;
      });

      textListRef.current = textListRef.current.filter((ft) => {
        const elapsed = (pNow - ft.startedAt) / 1000;
        if (elapsed > 1.35) return false;
        const yOff = elapsed * 46;
        const popScale = elapsed < 0.14 ? 1.32 - (elapsed / 0.14) * 0.32 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - elapsed / 1.35);
        ctx.translate(Math.round(ft.x), Math.round(ft.y - yOff));
        ctx.scale(popScale, popScale);
        ctx.font = ft.kind === 'crit' || ft.kind === 'system' ? '19px "Galmuri11", "Chakra Petch", monospace' : '16px "Galmuri11", "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#090c14';
        ctx.strokeText(ft.text, 0, 0);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        ctx.restore();
        return true;
      });

      // LAYER 4: Foreground Mist + Ambient Per-World Pixel Weather Particles
      if (!isBackrooms) {
      ctx.imageSmoothingEnabled = !pxMap;
      for (const cl of cloudInstances) {
        if (!cl.fg) continue;
        const img = imgCache.get(`/assets/map/${cl.id}.webp`);
        if (img && img.complete) {
          const cx = ((cl.x + tSec * cl.speed) % (WORLD_WIDTH + 600)) - 300;
          const parallaxDx = (viewX - WORLD_WIDTH / 2) * (1 - cl.parallax);
          ctx.save();
          ctx.globalAlpha = cl.alpha;
          ctx.drawImage(img, cx + parallaxDx * 0.45, cl.y);
          ctx.restore();
        }
      }
      }

      // Real-Time 60fps PvP Ultimate Super-Move World Choreography (Dragons, 28 Swords, Plasma Beam, Blood Eye, Stage)
      if (superAnim && superCam) {
        drawPvpSuperWorldLayer(ctx, superAnim, now, viewX, viewY, halfViewW * 2, halfViewH * 2);
      }

      ctx.restore();

      // Backrooms Level 0 Claustrophobic Fluorescent Vignette & VHS Scanlines + Hollow Directional Arrow / Blackout / Shred Death
      if (isBackrooms) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawBackroomsAtmosphereOverlay(ctx, cw, ch, tSec, brSanityRef.current, brFrameMeta.inBlackout, brFrameMeta.flickerStrength);
        if (hollowRef.current) {
          drawHollowScreenOverlay(ctx, hollowRef.current, now, tSec, cw, ch, lp.x, lp.y);
        }
      }

      // Ambient Screen-Space Pixel Weather (zero GC allocations, responsive to mobile & sea zones)
      if (!isBackrooms) {
        const wid = curSelf.worldId || 'sect';
        const isSnow = wid === 'sea_bang_phong';
        const isEmber = wid === 'sea_hoa_linh' || wid === 'sea_xich_huyet' || wid === 'ss2';
        const isStorm = wid === 'sea_loi_kiep' || wid === 'sea_hu_vo';
        const isPetals = wid === 'sect' || wid === 'sea_lac_diep' || wid === 'sea_tien_linh';
        if (isSnow || isEmber || isStorm || isPetals) {
          const count = cw < 700 ? 16 : 26;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.save();
          for (let i = 0; i < count; i++) {
            const seed = i * 73.13;
            const speedY = isStorm ? 420 : isEmber ? -68 : isSnow ? 52 : 34;
            const speedX = isStorm ? -90 : isEmber ? 18 : 26;
            const px = (((seed * 19 + tSec * speedX + Math.sin(tSec * 1.4 + i) * 22) % cw) + cw) % cw;
            const py = (((seed * 31 + tSec * speedY) % ch) + ch) % ch;
            if (isStorm) {
              ctx.fillStyle = 'rgba(130, 224, 255, 0.36)';
              ctx.fillRect(Math.round(px), Math.round(py), 2, 12);
            } else if (isEmber) {
              ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 92, 38, 0.65)' : 'rgba(255, 200, 82, 0.55)';
              ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
            } else if (isSnow) {
              ctx.fillStyle = 'rgba(220, 245, 255, 0.62)';
              ctx.fillRect(Math.round(px), Math.round(py), i % 3 === 0 ? 4 : 3, i % 3 === 0 ? 4 : 3);
            } else {
              ctx.fillStyle = wid === 'sect' ? (i % 3 === 0 ? 'rgba(255, 190, 220, 0.58)' : 'rgba(255, 232, 148, 0.42)') : 'rgba(110, 232, 180, 0.52)';
              ctx.fillRect(Math.round(px), Math.round(py), 4, 3);
            }
          }
          ctx.restore();
        }
      }

      // Screen impact flash overlay (Lôi Pháp / Đột Phá / Vạn Kiếm)
      if (shakeRef.current.flashAlpha > 0.01) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = shakeRef.current.flashColor;
        ctx.globalAlpha = shakeRef.current.flashAlpha;
        ctx.fillRect(0, 0, cw, ch);
        ctx.globalAlpha = 1;
      }

      // Low-HP Danger Crimson Edge Vignette (HP < 32%)
      if (curSelf.maxHp > 0 && curSelf.hp / curSelf.maxHp < 0.32 && curSelf.hp > 0) {
        const lowAlpha = (0.14 + 0.12 * Math.abs(Math.sin(tSec * 6))) * (1 - curSelf.hp / (curSelf.maxHp * 0.32));
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const vg = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.28, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
        vg.addColorStop(0, 'rgba(180, 0, 16, 0)');
        vg.addColorStop(1, `rgba(180, 0, 16, ${Math.min(0.45, lowAlpha).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, cw, ch);
      }

      // Screen-space Blood Moon Eclipse tint on Sect when all 3 NPCs vanished in SS2 Ritual
      if (curSelf.worldId === 'sect' && vanishedSet.length >= 3) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = 'rgba(42, 4, 34, 0.34)';
        ctx.fillRect(0, 0, cw, ch);
      }

      // Zero-Stall GPU-Native Glitch Overlay (Never stalls GPU pipeline with canvas-to-canvas readbacks during combat!)
      const gInt = stateRef.current.glitchIntensity || 0;
      if (gInt > 0.01) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const hardFreeze = Boolean(stateRef.current.freezeFrame);
        if (hardFreeze || gInt >= 0.88) {
          if (!glitchBufRef.current) {
            glitchBufRef.current = document.createElement('canvas');
          }
          const gBuf = glitchBufRef.current;
          const gScale = 0.25;
          const gw = Math.max(1, Math.floor(cw * gScale));
          const gh = Math.max(1, Math.floor(ch * gScale));
          if (gBuf.width !== gw || gBuf.height !== gh) {
            gBuf.width = gw;
            gBuf.height = gh;
          }
          const gCtx = gBuf.getContext('2d');
          const needCapture = now - lastGlitchCaptureAtRef.current >= 160;
          if (hardFreeze && glitchFreezeUntilRef.current !== -1 && gCtx) {
            gCtx.drawImage(canvas, 0, 0, gw, gh);
            glitchFreezeUntilRef.current = -1;
            lastGlitchCaptureAtRef.current = now;
          } else if (!hardFreeze && needCapture && gCtx) {
            glitchFreezeUntilRef.current = 0;
            gCtx.drawImage(canvas, 0, 0, gw, gh);
            lastGlitchCaptureAtRef.current = now;
          }
          if (hardFreeze) {
            ctx.drawImage(gBuf, 0, 0, gw, gh, 0, 0, cw, ch);
          }
          const slices = Math.min(5, Math.floor(3 + gInt * 2));
          for (let s = 0; s < slices; s++) {
            const sy = Math.floor(Math.random() * gh);
            const sh = Math.max(2, Math.floor(2 + Math.random() * 14));
            const dx = Math.round((Math.random() * 2 - 1) * 70 * gInt);
            ctx.drawImage(gBuf, 0, sy, gw, sh, dx, Math.round(sy / gScale), cw, Math.round(sh / gScale));
          }
        } else {
          if (glitchFreezeUntilRef.current === -1) glitchFreezeUntilRef.current = 0;
          // Pure zero-readback GPU-fast scanline & tear strips (<0.05ms per frame)
          if (Math.random() < 0.35 * gInt) {
            const bars = Math.min(4, Math.max(1, Math.floor(gInt * 5)));
            for (let b = 0; b < bars; b++) {
              const by = Math.floor(Math.random() * ch);
              const bh = 2 + Math.floor(Math.random() * 10);
              const bx = Math.floor(Math.random() * cw * 0.4);
              const bw = Math.floor(cw * (0.35 + Math.random() * 0.65));
              ctx.fillStyle =
                b % 3 === 0
                  ? 'rgba(255, 36, 91, 0.18)'
                  : b % 3 === 1
                    ? 'rgba(34, 211, 238, 0.16)'
                    : 'rgba(16, 2, 24, 0.38)';
              ctx.fillRect(bx, by, bw, bh);
            }
          }
        }
      }
      // Stepped-FPS Pure Pixel-Art Super-Move Choreography + Pixel Portrait Cut-In Banner
      if (superAnim && superCam) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const sId = superAnim.casterSkinId || curSelf.skinId;
        const sIdx = Math.max(0, SKINS.findIndex((s) => s.id === sId));
        const sDef = SKINS[sIdx];
        const pUrl = sDef?.portraitUrl;
        let pImg = pUrl ? (getCachedMapImage(pUrl) || imgCache.get(pUrl)) : undefined;
        if (pUrl && !pImg) {
          void loadImage(pUrl, true);
        }
        drawPvpSuperScreenOverlay(ctx, superAnim, now, cw, ch, {
          viewX,
          viewY,
          zoom,
          portraitImg: pImg,
          cultImg,
          cultRow: sIdx,
        });
      }
      // Backrooms Noclip -> Blackout -> Code-Conflict Glitch -> Falling Transition Overlay
      if (brDropRef.current.active) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (!glitchBufRef.current) {
          glitchBufRef.current = document.createElement('canvas');
        }
        drawBackroomsNoclipOverlay(ctx, canvas, glitchBufRef.current, cw, ch, brDropRef.current, now);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      resizeObs?.disconnect();
      clearBackroomsBakedCache();
    };
  }, []);

  const screenToWorld = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const cam = cameraRef.current;
    const zoom = cam.zoom * dpr;

    const halfViewW = canvas.width / (2 * zoom);
    const halfViewH = canvas.height / (2 * zoom);
    const lp = localPosRef.current;
    const isBr = stateRef.current.self.worldId === 'backrooms_l0';
    const camMaxRight =
      stateRef.current.self.worldId === 'sect' && (lp.x > 3560 || cam.x > WORLD_WIDTH - halfViewW) && lp.y < 820
        ? 7810
        : WORLD_WIDTH;
    const viewX = isBr ? cam.x : Math.max(halfViewW, Math.min(camMaxRight - halfViewW, cam.x));
    const viewY = isBr ? cam.y : Math.max(halfViewH, Math.min(WORLD_HEIGHT - halfViewH, cam.y));

    const scaleX = rect.width > 0 ? canvas.width / rect.width : dpr;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : dpr;
    const sx = (clientX - rect.left) * scaleX;
    const sy = (clientY - rect.top) * scaleY;
    return {
      x: (sx - canvas.width / 2) / zoom + viewX,
      y: (sy - canvas.height / 2) / zoom + viewY,
    };
  };

  const clampToInkReach = (pt: { x: number; y: number }): { x: number; y: number } => {
    const lp = localPosRef.current;
    const dx = pt.x - lp.x;
    const dy = pt.y - lp.y;
    const d = Math.hypot(dx, dy);
    if (d <= MAX_INK_REACH_PX) return pt;
    const k = MAX_INK_REACH_PX / d;
    return { x: lp.x + dx * k, y: lp.y + dy * k };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.brushDrawActive || stateRef.current.self.weaponId !== 'hoa') return;
    // Ignore secondary touches so multi-touch never ping-pongs strokes across the screen!
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;
    const rawPt = screenToWorld(e.clientX, e.clientY);
    if (!rawPt) return;
    const pt = clampToInkReach(rawPt);
    activePointerIdRef.current = e.pointerId;
    activeStrokeLenRef.current = 0;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointer without capture
    }
    activeStrokeRef.current = [pt];
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current || activePointerIdRef.current !== e.pointerId) return;
    if (!stateRef.current.brushDrawActive || stateRef.current.self.weaponId !== 'hoa') {
      activeStrokeRef.current = null;
      activePointerIdRef.current = null;
      return;
    }
    const rawPt = screenToWorld(e.clientX, e.clientY);
    if (!rawPt) return;
    const pt = clampToInkReach(rawPt);
    const last = activeStrokeRef.current[activeStrokeRef.current.length - 1];
    const seg = last ? Math.hypot(pt.x - last.x, pt.y - last.y) : 0;
    if (!last || (seg >= 10 && seg <= 130)) {
      if (activeStrokeLenRef.current + seg > MAX_INK_TOTAL_LEN_PX) return;
      if (activeStrokeRef.current.length >= 56) return;
      activeStrokeLenRef.current += seg;
      activeStrokeRef.current.push(pt);
    }
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    try {
      if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (!activeStrokeRef.current) return;
    const pts = activeStrokeRef.current;
    activeStrokeRef.current = null;
    activeStrokeLenRef.current = 0;
    if (pts.length >= 3) {
      callbacksRef.current.onCommitInkStroke(pts, stateRef.current.inkColor);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (stateRef.current.brushDrawActive && stateRef.current.self.weaponId === 'hoa') return;
    const worldPt = screenToWorld(e.clientX, e.clientY);
    if (!worldPt) return;
    const { x: wx, y: wy } = worldPt;

    const now = Date.now();
    // Click directly on Disguised NPC, Almond Water or Exit Anomaly inside Backrooms Level 0!
    if (stateRef.current.self.worldId === 'backrooms_l0') {
      const hSt = hollowRef.current;
      if (hSt && hSt.phase === 'luring' && Math.hypot(wx - hSt.x, wy - hSt.y) <= 72) {
        if (Math.hypot(localPosRef.current.x - hSt.x, localPosRef.current.y - hSt.y) <= 115) {
          callbacksRef.current.onBackroomsOpenHollowNpc?.();
          return;
        }
        clickTargetRef.current = { x: hSt.x, y: hSt.y };
        return;
      }
      const clickedExit = findBackroomsExitNear(wx, wy, 72);
      if (clickedExit) {
        if (Math.hypot(localPosRef.current.x - clickedExit.x, localPosRef.current.y - clickedExit.y) <= 95) {
          callbacksRef.current.onBackroomsExit?.(clickedExit.id);
          return;
        }
        clickTargetRef.current = { x: clickedExit.x, y: clickedExit.y };
        return;
      }
      const collectedSet = new Set(stateRef.current.collectedAlmonds || []);
      const clickedAlmond = findBackroomsAlmondNear(wx, wy, 48);
      if (clickedAlmond && !collectedSet.has(clickedAlmond.id)) {
        if (Math.hypot(localPosRef.current.x - clickedAlmond.x, localPosRef.current.y - clickedAlmond.y) <= 78) {
          callbacksRef.current.onBackroomsPickup?.(clickedAlmond.id);
          return;
        }
        clickTargetRef.current = { x: clickedAlmond.x, y: clickedAlmond.y };
        return;
      }
    }

    // Click on Secret Vết Nứt Tam Nguyệt rift when all 3 NPCs vanished
    if (
      stateRef.current.self.worldId === 'sect' &&
      (stateRef.current.ss2RitualVanished || []).length >= 3 &&
      Math.hypot(wx - 1920, wy - 960) <= 95
    ) {
      if (Math.hypot(localPosRef.current.x - 1920, localPosRef.current.y - 960) <= 165) {
        callbacksRef.current.onEnterSs2Rift?.();
        return;
      }
      clickTargetRef.current = { x: 1920, y: 960 };
      return;
    }

    const clickedEnt = stateRef.current.entities.find((ent) => {
      if (ent.respawnAt > now) return false;
      if (
        stateRef.current.self.worldId === 'sect' &&
        (ent.kind === 'elder' || ent.kind === 'alchemist' || ent.kind === 'merchant') &&
        (stateRef.current.ss2RitualVanished || []).includes(ent.kind)
      ) {
        return false;
      }
      const isNpcOrKey = ent.kind === 'elder' || ent.kind === 'alchemist' || ent.kind === 'merchant' || ent.kind === 'ss2_key_drop';
      const hitRadius = isNpcOrKey ? 86 : 60;
      const centerY = isNpcOrKey ? ent.y - 36 : ent.y - 25;
      return Math.hypot(ent.x - wx, centerY - wy) < hitRadius;
    });

    if (clickedEnt) {
      const isNpcOrKey = clickedEnt.kind === 'elder' || clickedEnt.kind === 'alchemist' || clickedEnt.kind === 'merchant' || clickedEnt.kind === 'ss2_key_drop';
      const dist = Math.hypot(clickedEnt.x - localPosRef.current.x, clickedEnt.y - localPosRef.current.y);
      if (dist <= (isNpcOrKey ? 135 : 155)) {
        callbacksRef.current.onInteractEntity(clickedEnt);
        return;
      }
      clickTargetRef.current = { x: clickedEnt.x, y: clickedEnt.y + 30, entityId: clickedEnt.id };
      return;
    }

    // Click another online player to open their Hồ Sơ Đạo Hữu (Profile / Gift / Admin tools)
    const clickedPlayer = stateRef.current.players.find((pl) => {
      if (pl.id === stateRef.current.self.id) return false;
      const rs = remoteSmoothRef.current.get(pl.id);
      const px = rs ? rs.rx : pl.x;
      const py = rs ? rs.ry : pl.y;
      return Math.hypot(px - wx, py - 32 - wy) < 42;
    });
    if (clickedPlayer) {
      callbacksRef.current.onSelectPlayer(clickedPlayer);
      return;
    }

    const target = stateRef.current.self.flying
      ? { x: wx, y: wy }
      : clampToNearestWalkable(wx, wy, stateRef.current.self.worldId);
    clickTargetRef.current = target;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    cameraRef.current.zoom = Math.max(0.55, Math.min(1.55, cameraRef.current.zoom + delta));
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      onLostPointerCapture={finishStroke}
      onClick={handleCanvasClick}
      onWheel={handleWheel}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        cursor: brushDrawActive && self.weaponId === 'hoa' ? 'cell' : 'crosshair',
        touchAction: 'none',
      }}
    />
  );
};
