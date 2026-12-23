import React, { useEffect, useRef } from 'react';
import {
  PVP_TO_SECT_PORTAL,
  PVP_ZONES,
  REALMS,
  SECT_TO_PVP_PORTAL,
  SKINS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZONES,
  clampToNearestWalkable,
  getBridgeElevationAt,
  isPointWalkable,
} from '../../../shared/gameData';
import type {
  FacingDir,
  FloatingTextEvent,
  PlayerPrivateState,
  PlayerPublicState,
  VfxEvent,
  WorldEntityState,
} from '../../../shared/protocol';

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

interface ActiveVfx {
  id: string;
  kind: 'hothe' | 'loiphap' | 'danhoi' | 'vankiem' | 'dotpha' | 'kiemkhi';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  startedAt: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface ShockRing {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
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
  incomingVfx: VfxEvent[];
  incomingTexts: FloatingTextEvent[];
  autoTarget: { x: number; y: number } | null;
  joystickVector: { dx: number; dy: number };
  pixelateMap: boolean;
  showOtherPlayers: boolean;
  onClearAutoTarget: () => void;
  onMoveSync: (x: number, y: number, vx: number, vy: number, facing: FacingDir) => void;
  onInteractEntity: (entity: WorldEntityState) => void;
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
  incomingVfx,
  incomingTexts,
  autoTarget,
  joystickVector,
  pixelateMap,
  showOtherPlayers,
  onClearAutoTarget,
  onMoveSync,
  onInteractEntity,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef({
    self,
    players,
    entities,
    autoTarget,
    joystickVector,
    pixelateMap,
    showOtherPlayers,
  });
  stateRef.current = { self, players, entities, autoTarget, joystickVector, pixelateMap, showOtherPlayers };

  const callbacksRef = useRef({ onClearAutoTarget, onMoveSync, onInteractEntity });
  callbacksRef.current = { onClearAutoTarget, onMoveSync, onInteractEntity };

  const localPosRef = useRef({ x: self.x, y: self.y, facing: self.facing, init: false });
  if (!localPosRef.current.init) {
    localPosRef.current = { x: self.x, y: self.y, facing: self.facing, init: true };
  }

  const remoteSmoothRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const keysRef = useRef<Set<string>>(new Set());
  const clickTargetRef = useRef<{ x: number; y: number; entityId?: string } | null>(null);
  const cameraRef = useRef({
    x: self.x,
    y: self.y,
    zoom: typeof window !== 'undefined' && window.innerWidth < 768 ? 0.68 : 0.92,
  });

  const vfxListRef = useRef<ActiveVfx[]>([]);
  const textListRef = useRef<ActiveFloatingText[]>([]);
  const burstsRef = useRef<BurstParticle[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const shakeRef = useRef({ amp: 0, flashAlpha: 0, flashColor: '#b8e8ff' });

  useEffect(() => {
    const now = performance.now();
    if (incomingVfx.length > 0) {
      for (const v of incomingVfx) {
        vfxListRef.current.push({ ...v, startedAt: now });
        // Spawn procedural particle bursts, shockwaves & micro screen shake!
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

        if (v.kind === 'loiphap') {
          shakeRef.current = { amp: 9, flashAlpha: 0.22, flashColor: '#bfe6ff' };
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 115, color: '#8ce2ff', life: 0, maxLife: 0.42 });
          spawnBursts(v.x, v.y - 16, 20, ['#ffffff', '#8ce2ff', '#b876ff'], 240, 220);
        } else if (v.kind === 'vankiem') {
          shakeRef.current = { amp: 7, flashAlpha: 0.14, flashColor: '#8ce2ff' };
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 165, color: '#52c8ff', life: 0, maxLife: 0.52 });
          spawnBursts(v.x, v.y - 24, 24, ['#c9f3ff', '#52c8ff', '#f5c451'], 260, 140);
        } else if (v.kind === 'kiemkhi') {
          shakeRef.current.amp = Math.max(shakeRef.current.amp, 3.5);
          const bx = v.tx ?? v.x;
          const by = v.ty ?? v.y;
          ringsRef.current.push({ x: bx, y: by, maxRadius: 56, color: '#72ffe0', life: 0, maxLife: 0.28 });
          spawnBursts(bx, by - 20, 10, ['#ffffff', '#72ffe0', '#f5c451'], 180, 120);
        } else if (v.kind === 'dotpha') {
          shakeRef.current = { amp: 12, flashAlpha: 0.28, flashColor: '#ffe88a' };
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 185, color: '#f5c451', life: 0, maxLife: 0.7 });
          spawnBursts(v.x, v.y - 20, 32, ['#fff4b8', '#f5c451', '#72ffe0'], 280, -60);
        } else if (v.kind === 'hothe') {
          ringsRef.current.push({ x: v.x, y: v.y, maxRadius: 90, color: '#3ec79a', life: 0, maxLife: 0.45 });
          spawnBursts(v.x, v.y - 20, 14, ['#96ffe0', '#3ec79a', '#f5c451'], 140, -90);
        } else if (v.kind === 'danhoi') {
          spawnBursts(v.x, v.y - 16, 16, ['#8cf5cf', '#ff9eb5', '#ffffff'], 120, -110);
        }
      }
    }
  }, [incomingVfx]);

  useEffect(() => {
    const now = performance.now();
    if (incomingTexts.length > 0) {
      for (const t of incomingTexts) textListRef.current.push({ ...t, startedAt: now });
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

    const loadImage = (src: string) =>
      new Promise<HTMLImageElement>((resolve) => {
        if (imgCache.has(src)) {
          resolve(imgCache.get(src)!);
          return;
        }
        const img = new Image();
        img.onload = () => {
          imgCache.set(src, img);
          resolve(img);
        };
        img.onerror = () => resolve(img);
        img.src = src;
      });

    (async () => {
      try {
        const [mSect, mPvp, cRes, eRes, vRes] = await Promise.all([
          fetch('/assets/map/manifest.json').then((r) => r.json()),
          fetch('/assets/pvp/manifest.json').then((r) => r.json()),
          fetch('/assets/sprites/cultivator_sheet.json').then((r) => r.json()),
          fetch('/assets/sprites/entities_sheet.json').then((r) => r.json()),
          fetch('/assets/sprites/vfx_sheet.json').then((r) => r.json()),
        ]);
        if (cancelled) return;
        manifests.set('sect', mSect);
        manifests.set('pvp', mPvp);
        cultMeta = cRes;
        entMeta = eRes;
        vfxMeta = vRes;

        const urls = [
          mSect.skyBackdrop,
          ...mSect.clouds.map((c: { file: string }) => c.file),
          ...mSect.islands.map((i: { file: string }) => i.file),
          ...(mSect.occluders || []).map((o: { file: string }) => o.file),
          mPvp.skyBackdrop,
          ...mPvp.islands.map((i: { file: string }) => i.file),
          ...(mPvp.occluders || []).map((o: { file: string }) => o.file),
          '/assets/sprites/cultivator_sheet.png',
          '/assets/sprites/entities_sheet.png',
          '/assets/sprites/vfx_sheet.png',
        ];
        await Promise.all(urls.map(loadImage));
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    let lastTime = performance.now();
    let lastNetSync = 0;
    let lastSentMoving = false;
    let lastSentX = localPosRef.current.x;
    let lastSentY = localPosRef.current.y;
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

      const manifest = manifests.get(curSelf.worldId) || manifests.get('sect') || null;
      const lp = localPosRef.current;
      if (curSelf.worldId !== lastWorldId) {
        lastWorldId = curSelf.worldId;
        lp.x = curSelf.x;
        lp.y = curSelf.y;
        cameraRef.current.x = curSelf.x;
        cameraRef.current.y = curSelf.y;
        clickTargetRef.current = null;
        remoteSmoothRef.current.clear();
      }
      if (Math.hypot(curSelf.x - lp.x, curSelf.y - lp.y) > 260 && !clickTargetRef.current) {
        lp.x = curSelf.x;
        lp.y = curSelf.y;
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
        if (dist < 18) {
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

      const speed = curSelf.flying ? 410 : 230;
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

        let nx = Math.max(50, Math.min(WORLD_WIDTH - 50, lp.x + vx * dt));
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

      const isMovingNow = Math.hypot(vx, vy) > 2;
      if (now - lastNetSync >= 110 && (isMovingNow || lastSentMoving || Math.hypot(lp.x - lastSentX, lp.y - lastSentY) > 2)) {
        lastNetSync = now;
        lastSentMoving = isMovingNow;
        lastSentX = lp.x;
        lastSentY = lp.y;
        callbacksRef.current.onMoveSync(lp.x, lp.y, vx, vy, lp.facing);
      }

      // 2. Smooth Camera + Decay Screen Shake
      const cam = cameraRef.current;
      cam.x += (lp.x - cam.x) * Math.min(1, dt * 8);
      cam.y += (lp.y - cam.y) * Math.min(1, dt * 8);

      const shk = shakeRef.current;
      const shakeX = shk.amp > 0.2 ? (Math.random() * 2 - 1) * shk.amp : 0;
      const shakeY = shk.amp > 0.2 ? (Math.random() * 2 - 1) * shk.amp : 0;
      shk.amp *= Math.pow(0.015, dt);
      shk.flashAlpha = Math.max(0, shk.flashAlpha - dt * 1.4);

      // Flying sword trail particles while Ngự Kiếm
      if (curSelf.flying && Math.random() < 0.55) {
        burstsRef.current.push({
          x: lp.x + (lp.facing === 'right' ? -18 : 18) + (Math.random() * 12 - 6),
          y: lp.y - 6 + (Math.random() * 8 - 4),
          vx: -vx * 0.15,
          vy: -vy * 0.15,
          size: 4,
          color: Math.random() > 0.4 ? '#8ce2ff' : '#72ffe0',
          life: 0,
          maxLife: 0.35,
          gravity: -20,
        });
      }

      const cw = canvas.width;
      const ch = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const zoom = cam.zoom * dpr;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0d1424';
      ctx.fillRect(0, 0, cw, ch);

      const halfViewW = cw / (2 * zoom);
      const halfViewH = ch / (2 * zoom);
      const viewX = Math.max(halfViewW, Math.min(WORLD_WIDTH - halfViewW, cam.x)) + shakeX;
      const viewY = Math.max(halfViewH, Math.min(WORLD_HEIGHT - halfViewH, cam.y)) + shakeY;

      // LAYER 0: Sky & Distant Mountains (0.16x Parallax)
      ctx.imageSmoothingEnabled = !pxMap;
      if (manifest) {
        const sky = imgCache.get(manifest.skyBackdrop);
        if (sky && sky.complete) {
          const pxOffsetX = (viewX - WORLD_WIDTH / 2) * 0.16;
          const pxOffsetY = (viewY - WORLD_HEIGHT / 2) * 0.16;
          ctx.save();
          ctx.translate(cw / 2, ch / 2);
          ctx.scale(zoom * 1.12, zoom * 1.12);
          ctx.drawImage(sky, -WORLD_WIDTH / 2 - pxOffsetX, -WORLD_HEIGHT / 2 - pxOffsetY, WORLD_WIDTH, WORLD_HEIGHT);
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(cw / 2, ch / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-viewX, -viewY);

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
      const islandBob = new Map<string, number>();
      if (manifest) {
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
      const activeZones = curSelf.worldId === 'pvp' ? PVP_ZONES : ZONES;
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

      // Draw Stairs Teleport Portal (Sect <-> Đấu Trường PvP)
      {
        const portal = curSelf.worldId === 'pvp' ? PVP_TO_SECT_PORTAL : SECT_TO_PVP_PORTAL;
        const pCol = curSelf.worldId === 'pvp' ? '#52e8b8' : '#ff5c7a';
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
        ctx.font = 'bold 13px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        const pLabel = curSelf.worldId === 'pvp' ? '⛩ VỀ CỔNG SƠN MÔN' : '⚔ ĐẤU TRƯỜNG PVP';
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

      if (curSelf.worldId === 'sect') {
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

      if (clickTargetRef.current) {
        const ct = clickTargetRef.current;
        const lift = getBridgeElevationAt(ct.x, ct.y, curSelf.flying, curSelf.worldId);
        const pulse = 10 + Math.sin(tSec * 8) * 3;
        ctx.strokeStyle = '#f5c451';
        ctx.lineWidth = 3;
        ctx.strokeRect(Math.round(ct.x - pulse), Math.round(ct.y + lift - pulse * 0.5), Math.round(pulse * 2), Math.round(pulse));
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
      for (const ent of allEntities) {
        if (ent.respawnAt > Date.now()) continue;
        renderables.push({ kind: 'entity', y: ent.y, ent });
      }

      if (manifest?.occluders) {
        for (const occ of manifest.occluders) {
          renderables.push({ kind: 'occluder', y: occ.sortY, occ });
        }
      }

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
          let rs = remoteSmoothRef.current.get(p.id);
          if (!rs) {
            rs = { x: p.x, y: p.y };
            remoteSmoothRef.current.set(p.id, rs);
          } else {
            rs.x += (p.x - rs.x) * Math.min(1, dt * 10);
            rs.y += (p.y - rs.y) * Math.min(1, dt * 10);
          }
          renderables.push({ kind: 'player', y: rs.y, p: { ...p, x: rs.x, y: rs.y }, isSelf: false });
        }
      }

      renderables.sort((a, b) => a.y - b.y);

      const cultImg = imgCache.get('/assets/sprites/cultivator_sheet.png');
      const entImg = imgCache.get('/assets/sprites/entities_sheet.png');
      const vfxImg = imgCache.get('/assets/sprites/vfx_sheet.png');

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
            ctx.font = 'bold 14px "Pixelify Sans", monospace';
            ctx.textAlign = 'center';
            const txt = '🏆 BẢNG PHONG THẦN';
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
          if (!entImg || !entMeta) continue;
          const info = entMeta.entities[ent.kind];
          if (!info) continue;
          const frameIdx = Math.floor(tSec * 4) % info.frames;
          const drawScale = ent.kind === 'herb' ? 1.55 : 2.1;
          const dw = 48 * drawScale;
          const dh = 48 * drawScale;

          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.beginPath();
          ctx.ellipse(ent.x, ent.y + 4, 18, 7, 0, 0, Math.PI * 2);
          ctx.fill();

          if (ent.hitFlashUntil > Date.now()) {
            ctx.filter = 'brightness(2.2)';
          }
          ctx.drawImage(
            entImg,
            frameIdx * 48,
            info.row * 48,
            48,
            48,
            Math.round(ent.x - dw / 2),
            Math.round(ent.y - dh + 10),
            dw,
            dh
          );
          ctx.filter = 'none';

          ctx.font = 'bold 13px "Pixelify Sans", monospace';
          ctx.textAlign = 'center';
          const labelY = ent.y - dh + 6;
          ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
          const tw = ctx.measureText(ent.name).width + 10;
          ctx.fillRect(Math.round(ent.x - tw / 2), Math.round(labelY - 14), Math.round(tw), 17);
          ctx.fillStyle =
            ent.kind === 'herb' ? '#58e396' : ent.kind === 'demon_beast' ? '#ff7d88' : ent.kind === 'dummy' ? '#ffbe55' : '#8ce2ff';
          ctx.fillText(ent.name, Math.round(ent.x), Math.round(labelY - 1));

          if ((ent.kind === 'dummy' || ent.kind === 'demon_beast') && ent.hp < ent.maxHp) {
            const bw = 54;
            ctx.fillStyle = '#0a0e18';
            ctx.fillRect(Math.round(ent.x - bw / 2), Math.round(labelY + 5), bw, 7);
            ctx.fillStyle = '#de4c5e';
            ctx.fillRect(Math.round(ent.x - bw / 2 + 1), Math.round(labelY + 6), Math.round((bw - 2) * (ent.hp / ent.maxHp)), 5);
          }
        } else {
          const p = item.p;
          const realm = REALMS[Math.min(REALMS.length - 1, p.realmId)];
          const bridgeLift = getBridgeElevationAt(p.x, p.y, p.flying, curSelf.worldId);
          const visualY = p.y + bridgeLift;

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

            ctx.save();
            ctx.translate(Math.round(p.x), Math.round(visualY + hoverY));
            if (p.facing === 'left') ctx.scale(-1, 1);
            ctx.drawImage(cultImg, col * fw, skinIdx * fh, fw, fh, -dw / 2, -dh + 12, dw, dh);
            ctx.restore();

            if (p.shieldUntil > Date.now()) {
              ctx.save();
              ctx.strokeStyle = 'rgba(96, 255, 208, 0.85)';
              ctx.fillStyle = 'rgba(62, 199, 154, 0.14)';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(p.x, visualY - 38 + hoverY, 44, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }

            const tagY = visualY - dh + 10 + hoverY;
            const plate = p.role === 'admin' ? `👑 [ADMIN] ${p.name}` : `${p.name} (${realm.name})`;
            ctx.font = 'bold 14px "Pixelify Sans", monospace';
            ctx.textAlign = 'center';
            const pw = ctx.measureText(plate).width + 14;
            ctx.fillStyle = p.role === 'admin' ? 'rgba(42, 10, 24, 0.88)' : 'rgba(10, 14, 24, 0.82)';
            ctx.fillRect(Math.round(p.x - pw / 2), Math.round(tagY - 17), Math.round(pw), 20);
            ctx.strokeStyle = p.role === 'admin' ? '#ff5c7a' : item.isSelf ? '#f5c451' : '#3ec79a';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(Math.round(p.x - pw / 2), Math.round(tagY - 17), Math.round(pw), 20);

            ctx.fillStyle = p.role === 'admin' ? '#ffd56b' : item.isSelf ? '#eef3ff' : '#96ffe0';
            ctx.fillText(plate, Math.round(p.x), Math.round(tagY - 2));

            // PvP HP bar above other players in PvP arena
            if (curSelf.worldId === 'pvp' && !item.isSelf) {
              const bw = 54;
              ctx.fillStyle = '#090c16';
              ctx.fillRect(Math.round(p.x - bw / 2), Math.round(tagY - 25), bw, 6);
              ctx.fillStyle = '#ff5268';
              ctx.fillRect(Math.round(p.x - bw / 2 + 1), Math.round(tagY - 24), Math.round((bw - 2) * (p.hp / Math.max(1, p.maxHp))), 4);
            }
          }
        }
      }

      // Shockwave Rings (ground impact)
      ringsRef.current = ringsRef.current.filter((rg) => {
        rg.life += dt;
        if (rg.life >= rg.maxLife) return false;
        const p = rg.life / rg.maxLife;
        const rad = 14 + p * rg.maxRadius;
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 4 * (1 - p) + 1;
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y + 4, rad, rad * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

      // Active 128x128 Pixel VFX Sprites
      ctx.imageSmoothingEnabled = false;
      const pNow = performance.now();
      vfxListRef.current = vfxListRef.current.filter((v) => {
        if (!vfxImg || !vfxMeta) return false;
        const info = vfxMeta.effects[v.kind];
        if (!info) return false;
        const fw = vfxMeta.frameWidth || 128;
        const fh = vfxMeta.frameHeight || 128;
        const elapsed = (pNow - v.startedAt) / 1000;
        const f = Math.floor(elapsed * info.fps);
        if (f >= info.frames) return false;

        if (v.kind === 'kiemkhi' && v.tx !== undefined && v.ty !== undefined) {
          const prog = Math.min(1, elapsed * (info.fps / info.frames));
          const sx = v.x + (v.tx - v.x) * prog;
          const sy = v.y + (v.ty - v.y) * prog;
          const ang = Math.atan2(v.ty - v.y, v.tx - v.x);
          const size = 148;
          ctx.save();
          ctx.translate(Math.round(sx), Math.round(sy - 26));
          ctx.rotate(ang);
          ctx.drawImage(vfxImg, f * fw, info.row * fh, fw, fh, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else {
          const size = v.kind === 'vankiem' || v.kind === 'dotpha' ? 256 : 210;
          ctx.drawImage(vfxImg, f * fw, info.row * fh, fw, fh, Math.round(v.x - size / 2), Math.round(v.y - size * 0.72), size, size);
        }
        return true;
      });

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
        const yOff = elapsed * 42;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - elapsed / 1.35);
        ctx.font = ft.kind === 'crit' || ft.kind === 'system' ? 'bold 20px "Pixelify Sans", monospace' : 'bold 17px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090c14';
        ctx.fillText(ft.text, Math.round(ft.x + 2), Math.round(ft.y - yOff + 2));
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y - yOff));
        ctx.restore();
        return true;
      });

      // LAYER 4: Foreground Mist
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

      ctx.restore();

      // Screen impact flash overlay (Lôi Pháp / Đột Phá / Vạn Kiếm)
      if (shakeRef.current.flashAlpha > 0.01) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = shakeRef.current.flashColor;
        ctx.globalAlpha = shakeRef.current.flashAlpha;
        ctx.fillRect(0, 0, cw, ch);
        ctx.globalAlpha = 1;
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cam = cameraRef.current;
    const zoom = cam.zoom * dpr;

    const halfViewW = canvas.width / (2 * zoom);
    const halfViewH = canvas.height / (2 * zoom);
    const viewX = Math.max(halfViewW, Math.min(WORLD_WIDTH - halfViewW, cam.x));
    const viewY = Math.max(halfViewH, Math.min(WORLD_HEIGHT - halfViewH, cam.y));

    const sx = (e.clientX - rect.left) * dpr;
    const sy = (e.clientY - rect.top) * dpr;
    const wx = (sx - canvas.width / 2) / zoom + viewX;
    const wy = (sy - canvas.height / 2) / zoom + viewY;

    const now = Date.now();
    const clickedEnt = stateRef.current.entities.find(
      (ent) => ent.respawnAt <= now && Math.hypot(ent.x - wx, ent.y - 25 - wy) < 58
    );

    if (clickedEnt) {
      const dist = Math.hypot(clickedEnt.x - localPosRef.current.x, clickedEnt.y - localPosRef.current.y);
      if (dist <= 165) {
        callbacksRef.current.onInteractEntity(clickedEnt);
        return;
      }
      clickTargetRef.current = { x: clickedEnt.x, y: clickedEnt.y + 30, entityId: clickedEnt.id };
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
      onClick={handleCanvasClick}
      onWheel={handleWheel}
      style={{ display: 'block', width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'none' }}
    />
  );
};
