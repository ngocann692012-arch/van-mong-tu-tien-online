// Deterministic Infinite Procedural Chunk Generator for The Backrooms — Level 0 ("The Lobby")
// Shared between Client & Cloudflare Worker: 0 bytes stored in DO/SQLite, O(1) collision lookup.

export const BR_TILE = 64;
export const BR_CHUNK_TILES = 16;
export const BR_CHUNK_PX = BR_TILE * BR_CHUNK_TILES; // 1024 px per chunk
export const BR_WORLD_SEED = 0x4b00_1e00;

// Safe drop center in Chunk (0, 0)
export const BR_SPAWN = { x: BR_TILE * 8, y: BR_TILE * 8 }; // (512, 512)

// Hidden Noclip corner at bottom-left of Sect map (covers BOTH Lower Herb Garden corner & flying edge!)
export const BR_NOCLIP_SPOT = {
  x: 274,
  y: 2006,
  minX: 0,
  maxX: 540,
  minY: 1720,
  maxY: 2160,
  requiredCasts: 4,
  windowMs: 12000,
} as const;

export type BackroomsSector = 'lobby' | 'normal' | 'corridors' | 'pillars' | 'blackout' | 'damp_ruin';

export interface BackroomsLightFixture {
  tx: number;
  ty: number;
  state: 'steady' | 'flicker' | 'dead' | 'red';
  phase: number;
}

export interface BackroomsProp {
  tx: number;
  ty: number;
  kind: 'cardboard_box' | 'drip' | 'graffiti' | 'arrow_sign' | 'outlet' | 'handprint';
  text?: string;
  dir?: number; // 0: right, 1: down, 2: left, 3: up
}

export interface BackroomsAlmondSpawn {
  id: string;
  x: number;
  y: number;
}

export interface BackroomsExitSpawn {
  id: string;
  x: number;
  y: number;
  kind: 'white_door' | 'noclip_rift';
}

export interface BackroomsChunkData {
  cx: number;
  cy: number;
  key: string;
  sector: BackroomsSector;
  /** 16x16 grid: 0 = damp carpet floor, 1 = solid mono-yellow wall */
  walls: Uint8Array;
  /** Floor visual variation per tile: 0 clean, 1 worn, 2 water stain, 3 furniture indent, 4 mold corner, 5 wet puddle */
  floorVar: Uint8Array;
  /** Wall visual variation per tile: 0 classic wallpaper, 1 damp bottom stain, 2 peeling plaster, 3 outlet/switch, 4 subtle smudge */
  wallVar: Uint8Array;
  lights: BackroomsLightFixture[];
  props: BackroomsProp[];
  almondWaters: BackroomsAlmondSpawn[];
  exitAnomaly: BackroomsExitSpawn | null;
}

const GRAFFITI_LINES = [
  "DON'T MOVE",
  'EXIT ->',
  'TURN BACK',
  'NOT REAL',
  'LEVEL 0',
  'IT HEARS',
  'NO WAY OUT',
  'KEEP WALKING',
  'STAY CALM',
  'FALSE DOOR',
  'VÔ TẬN',
  'ĐỪNG QUAY LẠI',
];

function hash32(a: number, b: number, c: number): number {
  let h = (a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 2147483647 + BR_WORLD_SEED;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function idx(tx: number, ty: number): number {
  return ty * BR_CHUNK_TILES + tx;
}

/** Shared canonical border openings so neighboring chunks ALWAYS align 100% seamlessly */
function getHorizontalBorderOpenings(cx: number, borderY: number): [number, number] {
  const h = hash32(cx, borderY, 0x1a2b);
  const a = 2 + (h % 4); // [2..5] -> opens [a, a+1]
  const b = 9 + ((h >>> 8) % 4); // [9..12] -> opens [b, b+1]
  return [a, b];
}

function getVerticalBorderOpenings(borderX: number, cy: number): [number, number] {
  const h = hash32(borderX, cy, 0x3c4d);
  const a = 2 + (h % 4); // [2..5] -> opens [a, a+1]
  const b = 9 + ((h >>> 8) % 4); // [9..12] -> opens [b, b+1]
  return [a, b];
}

function carveRect(walls: Uint8Array, x1: number, y1: number, x2: number, y2: number, val = 0) {
  const sx = Math.max(0, Math.min(BR_CHUNK_TILES - 1, Math.min(x1, x2)));
  const ex = Math.max(0, Math.min(BR_CHUNK_TILES - 1, Math.max(x1, x2)));
  const sy = Math.max(0, Math.min(BR_CHUNK_TILES - 1, Math.min(y1, y2)));
  const ey = Math.max(0, Math.min(BR_CHUNK_TILES - 1, Math.max(y1, y2)));
  for (let y = sy; y <= ey; y++) {
    for (let x = sx; x <= ex; x++) {
      walls[idx(x, y)] = val;
    }
  }
}

function carvePathL(walls: Uint8Array, x1: number, y1: number, x2: number, y2: number, horizFirst: boolean) {
  if (horizFirst) {
    carveRect(walls, x1, y1, x2, y1 + 1, 0);
    carveRect(walls, x2, y1, x2 + 1, y2, 0);
  } else {
    carveRect(walls, x1, y1, x1 + 1, y2, 0);
    carveRect(walls, x1, y2, x2, y2 + 1, 0);
  }
}

const chunkCache = new Map<string, BackroomsChunkData>();
const MAX_SHARED_CHUNK_CACHE = 32;

export function getBackroomsChunk(cx: number, cy: number): BackroomsChunkData {
  const key = `${cx},${cy}`;
  const cached = chunkCache.get(key);
  if (cached) {
    // LRU touch
    chunkCache.delete(key);
    chunkCache.set(key, cached);
    return cached;
  }

  const dist = Math.hypot(cx, cy);
  const rng = makeRng(hash32(cx, cy, 0x99f1));

  // Choose sector flavor
  let sector: BackroomsSector = 'normal';
  if (cx === 0 && cy === 0) {
    sector = 'lobby';
  } else {
    const r = rng();
    if (dist >= 2 && r < 0.09) sector = 'blackout';
    else if (dist >= 2 && r < 0.17) sector = 'damp_ruin';
    else if (r < 0.30) sector = 'pillars';
    else if (r < 0.48) sector = 'corridors';
    else sector = 'normal';
  }

  const walls = new Uint8Array(BR_CHUNK_TILES * BR_CHUNK_TILES);
  walls.fill(1);

  // Determine 4 shared border openings (2-tile wide each)
  const [topA, topB] = getHorizontalBorderOpenings(cx, cy);
  const [botA, botB] = getHorizontalBorderOpenings(cx, cy + 1);
  const [leftA, leftB] = getVerticalBorderOpenings(cx, cy);
  const [rightA, rightB] = getVerticalBorderOpenings(cx + 1, cy);

  if (sector === 'lobby') {
    // Classic Level 0 Drop Room: spacious uncanny lobby with asymmetric divider walls & 2 pillars
    carveRect(walls, 2, 2, 13, 13, 0);
    // Offset partition walls (non-symmetric office dividers)
    walls[idx(5, 5)] = 1;
    walls[idx(5, 6)] = 1;
    walls[idx(10, 4)] = 1;
    walls[idx(11, 4)] = 1;
    walls[idx(11, 5)] = 1;
    walls[idx(4, 10)] = 1;
    walls[idx(5, 10)] = 1;
    walls[idx(10, 10)] = 1;
    walls[idx(10, 11)] = 1;
  } else if (sector === 'pillars') {
    // Iconic Pillar Hall: huge open yellow room with spaced mono-yellow columns
    carveRect(walls, 1, 1, 14, 14, 0);
    const step = rng() < 0.5 ? 3 : 4;
    const offX = 2 + Math.floor(rng() * 2);
    const offY = 2 + Math.floor(rng() * 2);
    for (let y = offY; y <= 13; y += step) {
      for (let x = offX; x <= 13; x += step) {
        if (rng() > 0.12) walls[idx(x, y)] = 1;
      }
    }
  } else if (sector === 'corridors') {
    // Tight claustrophobic twisting office hallways with small dead-end alcoves
    const midX = 5 + Math.floor(rng() * 5);
    const midY = 5 + Math.floor(rng() * 5);
    carvePathL(walls, topA, 0, midX, midY, false);
    carvePathL(walls, topB, 0, midX, midY, false);
    carvePathL(walls, botA, 14, midX, midY, false);
    carvePathL(walls, botB, 14, midX, midY, false);
    carvePathL(walls, 0, leftA, midX, midY, true);
    carvePathL(walls, 0, leftB, midX, midY, true);
    carvePathL(walls, 14, rightA, midX, midY, true);
    carvePathL(walls, 14, rightB, midX, midY, true);
    // Add 2–3 odd dead-end side rooms
    const extraRooms = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < extraRooms; i++) {
      const rx = 2 + Math.floor(rng() * 10);
      const ry = 2 + Math.floor(rng() * 10);
      const rw = 2 + Math.floor(rng() * 3);
      const rh = 2 + Math.floor(rng() * 3);
      carveRect(walls, rx, ry, Math.min(13, rx + rw), Math.min(13, ry + rh), 0);
    }
  } else {
    // 'normal', 'blackout', 'damp_ruin': Uncanny segmented office rooms + half-open divider walls
    const roomCount = 3 + Math.floor(rng() * 3);
    const centers: Array<[number, number]> = [];
    for (let i = 0; i < roomCount; i++) {
      const rx = 1 + Math.floor(rng() * 9);
      const ry = 1 + Math.floor(rng() * 9);
      const rw = 3 + Math.floor(rng() * 5);
      const rh = 3 + Math.floor(rng() * 5);
      const ex = Math.min(14, rx + rw);
      const ey = Math.min(14, ry + rh);
      carveRect(walls, rx, ry, ex, ey, 0);
      centers.push([Math.floor((rx + ex) / 2), Math.floor((ry + ey) / 2)]);
      // Random eerie internal half-partition wall inside large rooms
      if (ex - rx >= 4 && ey - ry >= 4 && rng() < 0.65) {
        const px = rx + 2 + Math.floor(rng() * Math.max(1, ex - rx - 3));
        const py = ry + 2 + Math.floor(rng() * Math.max(1, ey - ry - 3));
        if (rng() < 0.5) {
          carveRect(walls, px, py, Math.min(ex - 1, px + 1 + Math.floor(rng() * 2)), py, 1);
        } else {
          carveRect(walls, px, py, px, Math.min(ey - 1, py + 1 + Math.floor(rng() * 2)), 1);
        }
      }
    }
    // Connect rooms to each other
    for (let i = 1; i < centers.length; i++) {
      carvePathL(walls, centers[i - 1][0], centers[i - 1][1], centers[i][0], centers[i][1], rng() < 0.5);
    }
    const hub = centers[0] || [7, 7];
    const hub2 = centers[centers.length - 1] || [8, 8];
    carvePathL(walls, topA, 0, hub[0], hub[1], false);
    carvePathL(walls, topB, 0, hub2[0], hub2[1], false);
    carvePathL(walls, botA, 14, hub2[0], hub2[1], false);
    carvePathL(walls, botB, 14, hub[0], hub[1], false);
    carvePathL(walls, 0, leftA, hub[0], hub[1], true);
    carvePathL(walls, 0, leftB, hub2[0], hub2[1], true);
    carvePathL(walls, 14, rightA, hub2[0], hub2[1], true);
    carvePathL(walls, 14, rightB, hub[0], hub[1], true);
  }

  // Always force exact border portal tiles open (2 tiles wide/tall + 2 tiles deep) for 100% seamless connectivity
  carveRect(walls, topA, 0, topA + 1, 2, 0);
  carveRect(walls, topB, 0, topB + 1, 2, 0);
  carveRect(walls, botA, 13, botA + 1, 15, 0);
  carveRect(walls, botB, 13, botB + 1, 15, 0);
  carveRect(walls, 0, leftA, 2, leftA + 1, 0);
  carveRect(walls, 0, leftB, 2, leftB + 1, 0);
  carveRect(walls, 13, rightA, 15, rightA + 1, 0);
  carveRect(walls, 13, rightB, 15, rightB + 1, 0);

  // Guarantee Chunk (0, 0) spawn room center is completely clear
  if (cx === 0 && cy === 0) {
    carveRect(walls, 6, 6, 9, 9, 0);
  }

  // Generate floor & wall detail variations
  const floorVar = new Uint8Array(BR_CHUNK_TILES * BR_CHUNK_TILES);
  const wallVar = new Uint8Array(BR_CHUNK_TILES * BR_CHUNK_TILES);
  for (let ty = 0; ty < BR_CHUNK_TILES; ty++) {
    for (let tx = 0; tx < BR_CHUNK_TILES; tx++) {
      const k = idx(tx, ty);
      const r = rng();
      if (walls[k] === 0) {
        const dampBias = sector === 'damp_ruin' ? 2.1 : 1.0;
        if (r < 0.06 * dampBias) floorVar[k] = 5; // wet puddle
        else if (r < 0.17 * dampBias) floorVar[k] = 2; // dark damp stain
        else if (r < 0.25) floorVar[k] = 3; // old furniture indent
        else if (r < 0.34 * dampBias) floorVar[k] = 4; // moldy patch
        else if (r < 0.58) floorVar[k] = 1; // worn carpet
        else floorVar[k] = 0; // clean damp carpet
      } else {
        const dampBias = sector === 'damp_ruin' ? 2.0 : 1.0;
        if (r < 0.08 * dampBias) wallVar[k] = 2; // peeling plaster
        else if (r < 0.22 * dampBias) wallVar[k] = 1; // damp bottom stain
        else if (r < 0.29) wallVar[k] = 3; // electrical outlet / switch
        else if (r < 0.38) wallVar[k] = 4; // subtle dark smudge
        else wallVar[k] = 0; // standard classic 70s wallpaper
      }
    }
  }

  // Fluorescent ceiling lights (spaced on an uneven office grid over walkable areas)
  const lights: BackroomsLightFixture[] = [];
  for (let ty = 2; ty <= 13; ty += 4) {
    for (let tx = 2; tx <= 13; tx += 4) {
      const jx = tx + (rng() < 0.35 ? 1 : 0);
      const jy = ty + (rng() < 0.35 ? 1 : 0);
      if (walls[idx(jx, jy)] === 1) continue;
      let state: BackroomsLightFixture['state'] = 'steady';
      const lr = rng();
      if (sector === 'blackout') {
        state = lr < 0.72 ? 'dead' : 'flicker';
      } else if (sector === 'damp_ruin') {
        state = lr < 0.14 ? 'red' : lr < 0.48 ? 'flicker' : lr < 0.65 ? 'dead' : 'steady';
      } else if (sector === 'lobby') {
        state = lr < 0.2 ? 'flicker' : 'steady';
      } else {
        state = lr < 0.24 ? 'flicker' : lr < 0.36 ? 'dead' : 'steady';
      }
      lights.push({ tx: jx, ty: jy, state, phase: rng() * Math.PI * 2 });
    }
  }

  // Sparse environmental props (wall graffiti, damp cardboard boxes, ceiling drips, handprints)
  const props: BackroomsProp[] = [];
  const wallFrontTiles: Array<[number, number]> = [];
  const floorOpenTiles: Array<[number, number]> = [];
  for (let ty = 1; ty < BR_CHUNK_TILES - 1; ty++) {
    for (let tx = 1; tx < BR_CHUNK_TILES - 1; tx++) {
      if (walls[idx(tx, ty)] === 1 && walls[idx(tx, ty + 1)] === 0) {
        wallFrontTiles.push([tx, ty]);
      } else if (walls[idx(tx, ty)] === 0) {
        if (cx === 0 && cy === 0 && tx >= 6 && tx <= 9 && ty >= 6 && ty <= 9) continue;
        floorOpenTiles.push([tx, ty]);
      }
    }
  }

  // Add 1–3 wall details (graffiti / directional arrow / handprint) on exposed front-facing walls
  if (wallFrontTiles.length > 0 && (dist >= 1 || rng() < 0.45)) {
    const count = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      const pick = wallFrontTiles[Math.floor(rng() * wallFrontTiles.length)];
      if (!pick) continue;
      const pr = rng();
      if (pr < 0.45) {
        props.push({
          tx: pick[0],
          ty: pick[1],
          kind: 'graffiti',
          text: GRAFFITI_LINES[Math.floor(rng() * GRAFFITI_LINES.length)],
        });
      } else if (pr < 0.78) {
        props.push({
          tx: pick[0],
          ty: pick[1],
          kind: 'arrow_sign',
          dir: Math.floor(rng() * 4),
        });
      } else {
        props.push({ tx: pick[0], ty: pick[1], kind: 'handprint' });
      }
    }
  }

  // Add sparse floor props (soggy cardboard box / ceiling drip)
  if (floorOpenTiles.length > 0) {
    const fCount = sector === 'damp_ruin' ? 3 : 1 + (rng() < 0.45 ? 1 : 0);
    for (let i = 0; i < fCount; i++) {
      const pick = floorOpenTiles[Math.floor(rng() * floorOpenTiles.length)];
      if (!pick) continue;
      // Only place cardboard box next to a wall so it doesn't clutter open walk paths
      const nearWall =
        walls[idx(pick[0] - 1, pick[1])] === 1 ||
        walls[idx(pick[0] + 1, pick[1])] === 1 ||
        walls[idx(pick[0], pick[1] - 1)] === 1;
      if (nearWall && rng() < 0.55) {
        props.push({ tx: pick[0], ty: pick[1], kind: 'cardboard_box' });
      } else {
        props.push({ tx: pick[0], ty: pick[1], kind: 'drip' });
      }
    }
  }

  // Almond Water collectible spawn (~38% of chunks with dist >= 1)
  const almondWaters: BackroomsAlmondSpawn[] = [];
  if (dist >= 1 && floorOpenTiles.length > 0 && rng() < 0.38) {
    const pick = floorOpenTiles[Math.floor(rng() * floorOpenTiles.length)];
    if (pick) {
      almondWaters.push({
        id: `br_almond_${cx}_${cy}`,
        x: cx * BR_CHUNK_PX + pick[0] * BR_TILE + BR_TILE / 2,
        y: cy * BR_CHUNK_PX + pick[1] * BR_TILE + BR_TILE / 2,
      });
    }
  }

  // Rare Exit Anomaly (White Reality Door or No-Clip Rift) when exploring sufficiently far (dist >= 6 chunks)
  let exitAnomaly: BackroomsExitSpawn | null = null;
  if (dist >= 6 && floorOpenTiles.length > 0) {
    const exitChance = dist >= 12 ? 0.26 : 0.14;
    if (rng() < exitChance) {
      const pick = floorOpenTiles[Math.floor(rng() * floorOpenTiles.length)];
      if (pick) {
        exitAnomaly = {
          id: `br_exit_${cx}_${cy}`,
          x: cx * BR_CHUNK_PX + pick[0] * BR_TILE + BR_TILE / 2,
          y: cy * BR_CHUNK_PX + pick[1] * BR_TILE + BR_TILE / 2,
          kind: rng() < 0.58 ? 'white_door' : 'noclip_rift',
        };
      }
    }
  }

  const data: BackroomsChunkData = {
    cx,
    cy,
    key,
    sector,
    walls,
    floorVar,
    wallVar,
    lights,
    props,
    almondWaters,
    exitAnomaly,
  };

  chunkCache.set(key, data);
  if (chunkCache.size > MAX_SHARED_CHUNK_CACHE) {
    const oldest = chunkCache.keys().next().value;
    if (oldest) chunkCache.delete(oldest);
  }
  return data;
}

export function isBackroomsTileWall(wx: number, wy: number): boolean {
  const gx = Math.floor(wx / BR_TILE);
  const gy = Math.floor(wy / BR_TILE);
  const cx = Math.floor(gx / BR_CHUNK_TILES);
  const cy = Math.floor(gy / BR_CHUNK_TILES);
  const tx = ((gx % BR_CHUNK_TILES) + BR_CHUNK_TILES) % BR_CHUNK_TILES;
  const ty = ((gy % BR_CHUNK_TILES) + BR_CHUNK_TILES) % BR_CHUNK_TILES;
  const chunk = getBackroomsChunk(cx, cy);
  return chunk.walls[idx(tx, ty)] === 1;
}

/** O(1) hitbox collision check for a cultivator walking through Level 0 */
export function isBackroomsWalkable(x: number, y: number, radius = 14): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (Math.abs(x) > 1_000_000 || Math.abs(y) > 1_000_000) return false;
  return (
    !isBackroomsTileWall(x - radius, y - radius) &&
    !isBackroomsTileWall(x + radius, y - radius) &&
    !isBackroomsTileWall(x - radius, y + radius) &&
    !isBackroomsTileWall(x + radius, y + radius)
  );
}

/** Axis-separated smooth wall sliding for buttery movement in narrow corridors */
export function resolveBackroomsMove(ox: number, oy: number, nx: number, ny: number, radius = 14): { x: number; y: number } {
  if (isBackroomsWalkable(nx, ny, radius)) return { x: nx, y: ny };
  if (isBackroomsWalkable(nx, oy, radius)) return { x: nx, y: oy };
  if (isBackroomsWalkable(ox, ny, radius)) return { x: ox, y: ny };
  if (isBackroomsWalkable(ox, oy, radius)) return { x: ox, y: oy };
  return clampToNearestBackroomsFloor(nx, ny);
}

export function clampToNearestBackroomsFloor(x: number, y: number): { x: number; y: number } {
  if (isBackroomsWalkable(x, y)) return { x, y };
  const baseGx = Math.floor(x / BR_TILE);
  const baseGy = Math.floor(y / BR_TILE);
  for (let r = 1; r <= 6; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const cx = (baseGx + dx) * BR_TILE + BR_TILE / 2;
        const cy = (baseGy + dy) * BR_TILE + BR_TILE / 2;
        if (isBackroomsWalkable(cx, cy)) return { x: cx, y: cy };
      }
    }
  }
  return { x: BR_SPAWN.x, y: BR_SPAWN.y };
}

export function findBackroomsExitNear(x: number, y: number, maxDist = 72): BackroomsExitSpawn | null {
  const cx = Math.floor(x / BR_CHUNK_PX);
  const cy = Math.floor(y / BR_CHUNK_PX);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ch = getBackroomsChunk(cx + dx, cy + dy);
      if (ch.exitAnomaly && Math.hypot(ch.exitAnomaly.x - x, ch.exitAnomaly.y - y) <= maxDist) {
        return ch.exitAnomaly;
      }
    }
  }
  return null;
}

export function findBackroomsAlmondNear(x: number, y: number, maxDist = 56): BackroomsAlmondSpawn | null {
  const cx = Math.floor(x / BR_CHUNK_PX);
  const cy = Math.floor(y / BR_CHUNK_PX);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ch = getBackroomsChunk(cx + dx, cy + dy);
      for (const a of ch.almondWaters) {
        if (Math.hypot(a.x - x, a.y - y) <= maxDist) return a;
      }
    }
  }
  return null;
}

export function isInBackroomsNoclipCorner(x: number, y: number): boolean {
  return (
    x >= BR_NOCLIP_SPOT.minX &&
    x <= BR_NOCLIP_SPOT.maxX &&
    y >= BR_NOCLIP_SPOT.minY &&
    y <= BR_NOCLIP_SPOT.maxY
  );
}
