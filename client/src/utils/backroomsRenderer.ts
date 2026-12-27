// Detailed 2.5D Top-Down Pixel Art Renderer & LRU Chunk Canvas Baker for The Backrooms — Level 0
// Optimized for 60 FPS on mobile & desktop: bakes each 1024x1024 chunk once into an Offscreen Canvas (LRU max 16).

import {
  BR_CHUNK_PX,
  BR_CHUNK_TILES,
  BR_NOCLIP_SPOT,
  BR_TILE,
  getBackroomsChunk,
  isBackroomsTileWall,
  type BackroomsChunkData,
} from '../../../shared/backroomsGen';

export interface BackroomsBakedChunk {
  data: BackroomsChunkData;
  canvas: HTMLCanvasElement;
}

export interface BackroomsHallucination {
  x: number;
  y: number;
  bornAt: number;
  expiresAt: number;
  vanishingAt: number;
}

export interface BackroomsDropAnim {
  active: boolean;
  startedAt: number;
  stage: 'sinking' | 'blackout' | 'glitch' | 'falling' | 'done';
  enteredSent: boolean;
  splashPlayed: boolean;
}

const MAX_BAKED_CHUNKS = 16;
const bakedCache = new Map<string, BackroomsBakedChunk>();

// Deterministic tiny tile hash for pixel texture grain
function pxHash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function drawCarpetTile(ctx: CanvasRenderingContext2D, ox: number, oy: number, gx: number, gy: number, variant: number, dampSector: boolean) {
  // Base mono-yellow damp office carpet
  const baseTone = dampSector ? '#a89643' : '#baaa54';
  ctx.fillStyle = baseTone;
  ctx.fillRect(ox, oy, BR_TILE, BR_TILE);

  // Fine commercial carpet pixel weave (2x2 & 4x2 micro-fibers)
  const hBase = pxHash(gx, gy, 17);
  for (let py = 0; py < BR_TILE; py += 4) {
    for (let px = 0; px < BR_TILE; px += 4) {
      const h = pxHash(gx * 16 + px, gy * 16 + py, 31);
      const m = h & 15;
      if (m < 3) {
        ctx.fillStyle = dampSector ? '#9d8b3c' : '#b09e4a';
        ctx.fillRect(ox + px, oy + py, 4, 2);
      } else if (m === 4 || m === 5) {
        ctx.fillStyle = dampSector ? '#b5a34e' : '#c5b45f';
        ctx.fillRect(ox + px, oy + py + 2, 2, 2);
      } else if (m === 6) {
        ctx.fillStyle = '#978538';
        ctx.fillRect(ox + px + 2, oy + py, 2, 2);
      }
    }
  }

  // Subtle carpet tile seam every 2 tiles
  if ((gx & 1) === 0) {
    ctx.fillStyle = 'rgba(72, 61, 20, 0.14)';
    ctx.fillRect(ox, oy, 2, BR_TILE);
  }
  if ((gy & 1) === 0) {
    ctx.fillStyle = 'rgba(72, 61, 20, 0.14)';
    ctx.fillRect(ox, oy, BR_TILE, 2);
  }

  // Floor variants
  if (variant === 1) {
    // Worn footpath patch
    ctx.fillStyle = 'rgba(130, 114, 46, 0.28)';
    ctx.fillRect(ox + 8, oy + 12, 46, 36);
    ctx.fillStyle = 'rgba(110, 96, 36, 0.22)';
    ctx.fillRect(ox + 16, oy + 18, 28, 22);
  } else if (variant === 2) {
    // Organic dark damp moisture stain
    const sx = 10 + (hBase % 16);
    const sy = 10 + ((hBase >>> 4) % 16);
    ctx.fillStyle = 'rgba(104, 89, 32, 0.42)';
    ctx.fillRect(ox + sx, oy + sy, 32, 26);
    ctx.fillRect(ox + sx + 4, oy + sy - 4, 22, 34);
    ctx.fillStyle = 'rgba(84, 72, 24, 0.45)';
    ctx.fillRect(ox + sx + 6, oy + sy + 4, 18, 16);
  } else if (variant === 3) {
    // Uncanny indentation where heavy office furniture used to stand
    ctx.fillStyle = 'rgba(92, 80, 30, 0.30)';
    ctx.fillRect(ox + 10, oy + 10, 44, 44);
    ctx.fillStyle = 'rgba(198, 182, 94, 0.24)';
    ctx.fillRect(ox + 14, oy + 14, 36, 36);
    // 4 heavy leg pressure dimples
    ctx.fillStyle = '#6c5d22';
    ctx.fillRect(ox + 14, oy + 14, 4, 4);
    ctx.fillRect(ox + 46, oy + 14, 4, 4);
    ctx.fillRect(ox + 14, oy + 46, 4, 4);
    ctx.fillRect(ox + 46, oy + 46, 4, 4);
  } else if (variant === 4) {
    // Mold & mildew speckles
    ctx.fillStyle = 'rgba(66, 67, 26, 0.48)';
    ctx.fillRect(ox + 6, oy + 8, 22, 18);
    ctx.fillStyle = 'rgba(50, 52, 20, 0.56)';
    for (let i = 0; i < 8; i++) {
      const mx = 4 + ((hBase >>> (i * 3)) % 36);
      const my = 4 + ((hBase >>> (i * 2 + 1)) % 36);
      ctx.fillRect(ox + mx, oy + my, 4, 4);
    }
  } else if (variant === 5) {
    // Stagnant damp puddle with faint overhead fluorescent glint
    ctx.fillStyle = 'rgba(78, 68, 24, 0.55)';
    ctx.fillRect(ox + 12, oy + 16, 40, 28);
    ctx.fillRect(ox + 18, oy + 12, 28, 36);
    ctx.fillStyle = 'rgba(60, 52, 18, 0.62)';
    ctx.fillRect(ox + 18, oy + 18, 26, 20);
    ctx.fillStyle = 'rgba(232, 226, 152, 0.26)';
    ctx.fillRect(ox + 22, oy + 22, 12, 2);
    ctx.fillRect(ox + 26, oy + 26, 6, 2);
  }
}

function drawWallFrontFace(ctx: CanvasRenderingContext2D, ox: number, oy: number, gx: number, gy: number, variant: number, dampSector: boolean) {
  // 2.5D top-down wall with front-facing Level 0 iconic 70s wallpaper!
  // 1) Top acoustic ceiling cutaway cap (y: 0..18)
  ctx.fillStyle = '#15130a';
  ctx.fillRect(ox, oy, BR_TILE, 18);
  // Subtle top lip drywall trim
  ctx.fillStyle = '#5e5328';
  ctx.fillRect(ox, oy + 16, BR_TILE, 2);
  ctx.fillStyle = '#8b7b3e';
  ctx.fillRect(ox, oy + 18, BR_TILE, 2);

  // 2) Mono-yellow 1970s patterned wallpaper body (y: 20..56)
  const wpBase = dampSector ? '#c2b05a' : '#d6c46a';
  const wpStripe = dampSector ? '#b3a04b' : '#c7b359';
  const wpMotif = dampSector ? '#9d8b3e' : '#b29e47';
  const wpDot = '#e4d582';

  ctx.fillStyle = wpBase;
  ctx.fillRect(ox, oy + 20, BR_TILE, 36);

  // Classic Level 0 vertical wallpaper stripes + repeating arrow/diamond dots every 16px
  for (let sx = 0; sx < BR_TILE; sx += 16) {
    // Soft vertical stripe band
    ctx.fillStyle = wpStripe;
    ctx.fillRect(ox + sx + 2, oy + 20, 4, 36);
    // Tiny diamond/chevron motif along alternate columns
    ctx.fillStyle = wpMotif;
    for (let sy = 24; sy <= 48; sy += 12) {
      ctx.fillRect(ox + sx + 10, oy + sy, 2, 2);
      ctx.fillRect(ox + sx + 8, oy + sy + 2, 6, 2);
      ctx.fillRect(ox + sx + 10, oy + sy + 4, 2, 2);
    }
    // Faint highlight ticks
    ctx.fillStyle = wpDot;
    ctx.fillRect(ox + sx + 10, oy + 28, 2, 2);
    ctx.fillRect(ox + sx + 10, oy + 40, 2, 2);
  }

  // Slight upper ceiling shadow cast onto top of wallpaper
  ctx.fillStyle = 'rgba(34, 28, 8, 0.25)';
  ctx.fillRect(ox, oy + 20, BR_TILE, 4);

  // Wall aging / damage variants
  if (variant === 1) {
    // Rising damp water stain along lower wallpaper
    ctx.fillStyle = 'rgba(116, 98, 36, 0.48)';
    ctx.fillRect(ox + 4, oy + 42, 56, 14);
    ctx.fillRect(ox + 12, oy + 36, 36, 6);
    ctx.fillStyle = 'rgba(84, 70, 24, 0.42)';
    ctx.fillRect(ox + 10, oy + 48, 42, 8);
  } else if (variant === 2) {
    // Peeling wallpaper exposing raw grey drywall plaster
    ctx.fillStyle = '#737066';
    ctx.fillRect(ox + 18, oy + 26, 22, 20);
    ctx.fillStyle = '#58564e';
    ctx.fillRect(ox + 22, oy + 30, 14, 12);
    // Curled peeled yellow paper lip
    ctx.fillStyle = '#e8da88';
    ctx.fillRect(ox + 38, oy + 28, 4, 18);
    ctx.fillStyle = '#8b7934';
    ctx.fillRect(ox + 42, oy + 30, 2, 16);
  } else if (variant === 3) {
    // Vintage yellowed electrical outlet plate near baseboard
    const px = 24 + (pxHash(gx, gy, 5) % 16);
    ctx.fillStyle = '#d4c98c';
    ctx.fillRect(ox + px, oy + 44, 8, 10);
    ctx.fillStyle = '#8e824d';
    ctx.fillRect(ox + px, oy + 44, 8, 2);
    ctx.fillStyle = '#2d2612';
    ctx.fillRect(ox + px + 2, oy + 47, 2, 2);
    ctx.fillRect(ox + px + 5, oy + 47, 2, 2);
    ctx.fillRect(ox + px + 3, oy + 51, 2, 2);
  } else if (variant === 4) {
    // Vertical seam grime & dark streaks
    ctx.fillStyle = 'rgba(72, 60, 22, 0.36)';
    ctx.fillRect(ox + 30, oy + 20, 4, 36);
    ctx.fillStyle = 'rgba(60, 50, 18, 0.28)';
    ctx.fillRect(ox + 10, oy + 24, 8, 24);
  }

  // 3) Dark wood office baseboard / skirting board (y: 56..64)
  ctx.fillStyle = '#6e562e';
  ctx.fillRect(ox, oy + 56, BR_TILE, 2);
  ctx.fillStyle = '#4c3a1d';
  ctx.fillRect(ox, oy + 58, BR_TILE, 4);
  ctx.fillStyle = '#271d0c';
  ctx.fillRect(ox, oy + 62, BR_TILE, 2);
}

function drawWallRoofCap(ctx: CanvasRenderingContext2D, ox: number, oy: number, wx: number, wy: number) {
  // Solid interior wall top cutaway (dark drop-ceiling void with subtle acoustic grid)
  ctx.fillStyle = '#121008';
  ctx.fillRect(ox, oy, BR_TILE, BR_TILE);

  // Very subtle drop-ceiling acoustic grid pattern inside wall mass
  ctx.fillStyle = '#19160c';
  ctx.fillRect(ox + 2, oy + 2, BR_TILE - 4, 2);
  ctx.fillRect(ox + 2, oy + 2, 2, BR_TILE - 4);

  // Crisp edge trim where wall meets open floor to North / West / East
  const floorN = !isBackroomsTileWall(wx, wy - BR_TILE);
  const floorW = !isBackroomsTileWall(wx - BR_TILE, wy);
  const floorE = !isBackroomsTileWall(wx + BR_TILE, wy);

  ctx.fillStyle = '#5f5328';
  if (floorN) ctx.fillRect(ox, oy, BR_TILE, 4);
  if (floorW) ctx.fillRect(ox, oy, 4, BR_TILE);
  if (floorE) ctx.fillRect(ox + BR_TILE - 4, oy, 4, BR_TILE);

  ctx.fillStyle = '#8b7b3e';
  if (floorN) ctx.fillRect(ox, oy + 4, BR_TILE, 2);
  if (floorW) ctx.fillRect(ox + 4, oy, 2, BR_TILE);
  if (floorE) ctx.fillRect(ox + BR_TILE - 6, oy, 2, BR_TILE);
}

function drawStaticProps(ctx: CanvasRenderingContext2D, chunk: BackroomsChunkData) {
  for (const prop of chunk.props) {
    const ox = prop.tx * BR_TILE;
    const oy = prop.ty * BR_TILE;

    if (prop.kind === 'cardboard_box') {
      // Soggy abandoned office cardboard box (3/4 pixel art)
      ctx.fillStyle = 'rgba(24, 18, 6, 0.38)';
      ctx.fillRect(ox + 16, oy + 44, 34, 8);
      // Top flap
      ctx.fillStyle = '#a8834d';
      ctx.fillRect(ox + 16, oy + 20, 30, 12);
      ctx.fillStyle = '#c29b60';
      ctx.fillRect(ox + 18, oy + 22, 26, 8);
      // Center tape strip
      ctx.fillStyle = '#806538';
      ctx.fillRect(ox + 29, oy + 20, 4, 26);
      // Front face (damp darker bottom)
      ctx.fillStyle = '#8b6a3b';
      ctx.fillRect(ox + 16, oy + 32, 30, 16);
      ctx.fillStyle = '#5c4423';
      ctx.fillRect(ox + 16, oy + 42, 30, 6);
      // Outline
      ctx.strokeStyle = '#332411';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 16, oy + 20, 30, 28);
    } else if (prop.kind === 'graffiti' && prop.text) {
      // Scrawled dark marker graffiti right on the front wallpaper
      ctx.save();
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(34, 24, 16, 0.78)';
      ctx.fillText(prop.text.slice(0, 11), ox + BR_TILE / 2, oy + 42);
      ctx.restore();
    } else if (prop.kind === 'arrow_sign') {
      // Jagged black charcoal arrow on wallpaper
      ctx.save();
      ctx.strokeStyle = 'rgba(30, 22, 14, 0.76)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cx = ox + 32;
      const cy = oy + 38;
      if ((prop.dir || 0) % 2 === 0) {
        // Right or left
        const s = prop.dir === 0 ? 1 : -1;
        ctx.moveTo(cx - 14 * s, cy);
        ctx.lineTo(cx + 12 * s, cy);
        ctx.moveTo(cx + 4 * s, cy - 6);
        ctx.lineTo(cx + 12 * s, cy);
        ctx.lineTo(cx + 4 * s, cy + 6);
      } else {
        const s = prop.dir === 1 ? 1 : -1;
        ctx.moveTo(cx, cy - 10 * s);
        ctx.lineTo(cx, cy + 10 * s);
        ctx.moveTo(cx - 6, cy + 3 * s);
        ctx.lineTo(cx, cy + 10 * s);
        ctx.lineTo(cx + 6, cy + 3 * s);
      }
      ctx.stroke();
      ctx.restore();
    } else if (prop.kind === 'handprint') {
      // Unsettling dark smudged handprint on wallpaper
      ctx.fillStyle = 'rgba(42, 32, 18, 0.56)';
      ctx.fillRect(ox + 28, oy + 38, 8, 8);
      ctx.fillRect(ox + 26, oy + 32, 2, 6);
      ctx.fillRect(ox + 29, oy + 30, 2, 8);
      ctx.fillRect(ox + 32, oy + 30, 2, 8);
      ctx.fillRect(ox + 35, oy + 32, 2, 6);
      ctx.fillRect(ox + 36, oy + 39, 4, 2);
    }
  }
}

export function getBakedBackroomsChunk(cx: number, cy: number): BackroomsBakedChunk {
  const key = `${cx},${cy}`;
  const cached = bakedCache.get(key);
  if (cached) {
    bakedCache.delete(key);
    bakedCache.set(key, cached);
    return cached;
  }

  const data = getBackroomsChunk(cx, cy);
  const canvas = document.createElement('canvas');
  canvas.width = BR_CHUNK_PX;
  canvas.height = BR_CHUNK_PX;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    const dampSector = data.sector === 'damp_ruin' || data.sector === 'blackout';

    for (let ty = 0; ty < BR_CHUNK_TILES; ty++) {
      for (let tx = 0; tx < BR_CHUNK_TILES; tx++) {
        const k = ty * BR_CHUNK_TILES + tx;
        const ox = tx * BR_TILE;
        const oy = ty * BR_TILE;
        const wx = cx * BR_CHUNK_PX + ox + 1;
        const wy = cy * BR_CHUNK_PX + oy + 1;
        const isWall = data.walls[k] === 1;

        if (!isWall) {
          drawCarpetTile(ctx, ox, oy, cx * BR_CHUNK_TILES + tx, cy * BR_CHUNK_TILES + ty, data.floorVar[k], dampSector);
          // Ambient occlusion drop shadows from adjacent walls (seamless across chunk borders!)
          if (isBackroomsTileWall(wx, wy - BR_TILE)) {
            ctx.fillStyle = 'rgba(26, 20, 6, 0.34)';
            ctx.fillRect(ox, oy, BR_TILE, 8);
            ctx.fillStyle = 'rgba(26, 20, 6, 0.14)';
            ctx.fillRect(ox, oy + 8, BR_TILE, 8);
          }
          if (isBackroomsTileWall(wx - BR_TILE, wy)) {
            ctx.fillStyle = 'rgba(26, 20, 6, 0.22)';
            ctx.fillRect(ox, oy, 6, BR_TILE);
          }
          if (isBackroomsTileWall(wx + BR_TILE, wy)) {
            ctx.fillStyle = 'rgba(26, 20, 6, 0.18)';
            ctx.fillRect(ox + BR_TILE - 5, oy, 5, BR_TILE);
          }
        } else {
          const floorBelow = !isBackroomsTileWall(wx, wy + BR_TILE);
          if (floorBelow) {
            drawWallFrontFace(ctx, ox, oy, cx * BR_CHUNK_TILES + tx, cy * BR_CHUNK_TILES + ty, data.wallVar[k], dampSector);
          } else {
            drawWallRoofCap(ctx, ox, oy, wx, wy);
          }
        }
      }
    }

    drawStaticProps(ctx, data);
  }

  const entry: BackroomsBakedChunk = { data, canvas };
  bakedCache.set(key, entry);
  if (bakedCache.size > MAX_BAKED_CHUNKS) {
    const oldest = bakedCache.keys().next().value;
    if (oldest) bakedCache.delete(oldest);
  }
  return entry;
}

export function clearBackroomsBakedCache() {
  bakedCache.clear();
}

/** Draw visible Backrooms chunks + ceiling drips + Almond Water + Exit Anomalies */
export function drawBackroomsWorld(
  ctx: CanvasRenderingContext2D,
  viewX: number,
  viewY: number,
  halfViewW: number,
  halfViewH: number,
  tSec: number,
  collectedAlmonds: Set<string>,
  hallucination: BackroomsHallucination | null
): { flickerStrength: number; inBlackout: boolean; currentSector: string } {
  const minCx = Math.floor((viewX - halfViewW - 96) / BR_CHUNK_PX);
  const maxCx = Math.floor((viewX + halfViewW + 96) / BR_CHUNK_PX);
  const minCy = Math.floor((viewY - halfViewH - 96) / BR_CHUNK_PX);
  const maxCy = Math.floor((viewY + halfViewH + 96) / BR_CHUNK_PX);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Fill background void with dark ceiling pitch
  ctx.fillStyle = '#0c0b05';
  ctx.fillRect(viewX - halfViewW - 120, viewY - halfViewH - 120, halfViewW * 2 + 240, halfViewH * 2 + 240);

  const visibleChunks: BackroomsChunkData[] = [];

  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const baked = getBakedBackroomsChunk(cx, cy);
      visibleChunks.push(baked.data);
      ctx.drawImage(baked.canvas, cx * BR_CHUNK_PX, cy * BR_CHUNK_PX);
    }
  }

  // Animated floor props (drips, Almond Water pickups, Exit Anomalies)
  let flickerStrength = 0;
  let inBlackout = false;
  let currentSector = 'lobby';
  const curCx = Math.floor(viewX / BR_CHUNK_PX);
  const curCy = Math.floor(viewY / BR_CHUNK_PX);

  for (const ch of visibleChunks) {
    if (ch.cx === curCx && ch.cy === curCy) {
      inBlackout = ch.sector === 'blackout';
      currentSector = ch.sector;
    }

    const baseX = ch.cx * BR_CHUNK_PX;
    const baseY = ch.cy * BR_CHUNK_PX;

    // 1) Animated ceiling water drips
    for (const prop of ch.props) {
      if (prop.kind !== 'drip') continue;
      const dx = baseX + prop.tx * BR_TILE + 32;
      const dy = baseY + prop.ty * BR_TILE + 34;
      const cycle = (tSec * 0.75 + (prop.tx * 0.37 + prop.ty * 0.61)) % 1;
      if (cycle < 0.25) {
        // Falling drop
        const p = cycle / 0.25;
        ctx.fillStyle = 'rgba(218, 212, 138, 0.7)';
        ctx.fillRect(dx - 1, Math.round(dy - 58 * (1 - p)), 2, 5);
      } else if (cycle < 0.65) {
        // Expanding water ripple on carpet
        const p = (cycle - 0.25) / 0.4;
        ctx.strokeStyle = `rgba(220, 212, 134, ${(0.45 * (1 - p)).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 3 + p * 14, 2 + p * 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2) Collectible Almond Water bottles
    for (const a of ch.almondWaters) {
      if (collectedAlmonds.has(a.id)) continue;
      const bob = Math.sin(tSec * 3.2 + a.x * 0.02) * 2.5;
      const ax = Math.round(a.x);
      const ay = Math.round(a.y + bob);
      // Soft floor glow
      ctx.fillStyle = 'rgba(130, 232, 212, 0.18)';
      ctx.beginPath();
      ctx.ellipse(ax, a.y + 8, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Pixel Almond Water bottle
      ctx.fillStyle = '#182428';
      ctx.fillRect(ax - 7, ay - 14, 14, 22);
      ctx.fillStyle = '#c9f2e6';
      ctx.fillRect(ax - 5, ay - 10, 10, 16);
      ctx.fillStyle = '#73d4bd';
      ctx.fillRect(ax - 5, ay - 2, 10, 8);
      // Bottle cap & cream label
      ctx.fillStyle = '#e8d47b';
      ctx.fillRect(ax - 3, ay - 16, 6, 4);
      ctx.fillStyle = '#fff9de';
      ctx.fillRect(ax - 4, ay - 7, 8, 5);
      ctx.fillStyle = '#2d473f';
      ctx.fillRect(ax - 2, ay - 5, 4, 2);
    }

    // 3) Rare Exit Anomaly (White Steel Door or Reality Tear)
    if (ch.exitAnomaly) {
      const ex = Math.round(ch.exitAnomaly.x);
      const ey = Math.round(ch.exitAnomaly.y);
      const pulse = 0.72 + 0.28 * Math.sin(tSec * 3.6);

      if (ch.exitAnomaly.kind === 'white_door') {
        // Blinding cool-white real-world light beam spilling onto yellow carpet
        const grad = ctx.createRadialGradient(ex, ey + 10, 6, ex, ey + 10, 108);
        grad.addColorStop(0, `rgba(230, 252, 255, ${(0.55 * pulse).toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(170, 236, 255, ${(0.22 * pulse).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(170, 236, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(ex - 110, ey - 100, 220, 220);

        // Stark white steel exit frame + door slightly ajar
        ctx.fillStyle = '#1e2730';
        ctx.fillRect(ex - 20, ey - 46, 40, 56);
        ctx.fillStyle = '#e8f9ff';
        ctx.fillRect(ex - 16, ey - 42, 32, 50);
        // Slightly ajar inner door leaf
        ctx.fillStyle = '#b4c9d6';
        ctx.fillRect(ex - 16, ey - 42, 20, 50);
        ctx.fillStyle = '#334452';
        ctx.fillRect(ex + 1, ey - 18, 3, 5);
        // Glowing green EXIT sign above
        ctx.fillStyle = '#0d261a';
        ctx.fillRect(ex - 18, ey - 60, 36, 12);
        ctx.fillStyle = '#47ff9c';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('EXIT', ex, ey - 51);
      } else {
        // Reality No-Clip Rift leaking Vân Mộng Sơn sky blue/gold pixels
        const grad = ctx.createRadialGradient(ex, ey, 4, ex, ey, 90);
        grad.addColorStop(0, `rgba(126, 230, 255, ${(0.52 * pulse).toFixed(2)})`);
        grad.addColorStop(0.5, `rgba(245, 196, 81, ${(0.22 * pulse).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ex, ey, 90, 0, Math.PI * 2);
        ctx.fill();

        // Jagged pixel rift crack
        ctx.fillStyle = '#070c18';
        ctx.fillRect(ex - 14, ey - 26, 28, 52);
        ctx.fillStyle = '#7ee6ff';
        ctx.fillRect(ex - 8 + Math.round(Math.sin(tSec * 15) * 2), ey - 22, 16, 44);
        ctx.fillStyle = '#fff5d6';
        ctx.fillRect(ex - 3, ey - 16, 6, 32);
      }
    }

    // 4) Fluorescent Ceiling Light Pools (drawn subtly with additive blend)
    for (const fl of ch.lights) {
      const lx = baseX + fl.tx * BR_TILE + BR_TILE / 2;
      const ly = baseY + fl.ty * BR_TILE + BR_TILE / 2;
      const distToCam = Math.hypot(lx - viewX, ly - viewY);
      if (distToCam > halfViewW + 260) continue;

      if (fl.state === 'dead') {
        ctx.fillStyle = 'rgba(10, 9, 3, 0.42)';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 84, 62, 0, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      let intensity = 1.0;
      if (fl.state === 'flicker') {
        // Erratic fluorescent tube ballast flicker
        const s1 = Math.sin(tSec * 19 + fl.phase);
        const s2 = Math.sin(tSec * 47 + fl.phase * 2.3);
        const s3 = Math.sin(tSec * 3.1 + fl.phase);
        if (s3 > 0.45 && (s1 * s2 > 0.15)) {
          intensity = 0.08;
          if (distToCam < 380) flickerStrength = Math.max(flickerStrength, 1 - distToCam / 380);
        } else {
          intensity = 0.72 + 0.28 * Math.abs(s1);
          if (distToCam < 380) flickerStrength = Math.max(flickerStrength, 0.35 * (1 - distToCam / 380));
        }
      } else {
        // Subtle 60Hz hum shimmer
        intensity = 0.94 + 0.06 * Math.sin(tSec * 28 + fl.phase);
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (fl.state === 'red') {
        ctx.fillStyle = `rgba(215, 32, 32, ${(0.18 * intensity).toFixed(3)})`;
        ctx.fillRect(lx - 72, ly - 52, 144, 104);
      } else {
        ctx.fillStyle = `rgba(255, 248, 190, ${(0.15 * intensity).toFixed(3)})`;
        ctx.fillRect(lx - 74, ly - 52, 148, 104);
        ctx.fillStyle = `rgba(255, 252, 224, ${(0.11 * intensity).toFixed(3)})`;
        ctx.fillRect(lx - 34, ly - 16, 68, 32);
      }
      ctx.restore();
    }
  }

  // 5) Psychological Hallucination: distant motionless tall shadow watching down a corridor
  if (hallucination) {
    const nowMs = Date.now();
    const vanishP = hallucination.vanishingAt > 0 ? Math.min(1, (nowMs - hallucination.vanishingAt) / 220) : 0;
    const alpha = Math.max(0, (1 - vanishP) * 0.78);
    if (alpha > 0.02) {
      const hx = Math.round(hallucination.x + (vanishP > 0 ? (Math.random() - 0.5) * 18 : 0));
      const hy = Math.round(hallucination.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      // Tall lanky pitch-black silhouette (no face, pure uncanny valley)
      ctx.fillStyle = '#060503';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 4, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Legs
      ctx.fillRect(hx - 6, hy - 22, 4, 24);
      ctx.fillRect(hx + 2, hy - 22, 4, 24);
      // Elongated torso & dangling arms
      ctx.fillRect(hx - 7, hy - 54, 14, 34);
      ctx.fillRect(hx - 11, hy - 52, 4, 36);
      ctx.fillRect(hx + 7, hy - 52, 4, 36);
      // Slightly tilted dark head
      ctx.fillRect(hx - 5, hy - 68, 10, 12);
      // Faint pixel distortion tearing off silhouette
      if (Math.sin(tSec * 23) > 0.6 || vanishP > 0) {
        ctx.fillStyle = 'rgba(218, 198, 92, 0.35)';
        ctx.fillRect(hx - 14, hy - 44, 28, 3);
        ctx.fillRect(hx - 10, hy - 28, 22, 2);
      }
      ctx.restore();
    }
  }

  ctx.restore();
  return { flickerStrength, inBlackout, currentSector };
}

/** Draw claustrophobic Backrooms screen lighting / sanity vignette / VHS film grain */
export function drawBackroomsAtmosphereOverlay(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  tSec: number,
  sanity: number,
  inBlackout: boolean,
  flickerStrength: number
) {
  ctx.save();
  // Claustrophobic fluorescent-yellow vs dark-corner vignette
  const sanityLoss = Math.max(0, Math.min(1, (100 - sanity) / 100));
  const cx = viewW / 2;
  const cy = viewH / 2;
  const innerR = Math.min(viewW, viewH) * (inBlackout ? 0.14 : 0.28 - sanityLoss * 0.08);
  const outerR = Math.max(viewW, viewH) * (inBlackout ? 0.44 : 0.68 - sanityLoss * 0.14);

  const vig = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.65, inBlackout ? 'rgba(8, 7, 2, 0.72)' : `rgba(18, 15, 4, ${(0.34 + sanityLoss * 0.25).toFixed(2)})`);
  vig.addColorStop(1, inBlackout ? 'rgba(3, 3, 1, 0.96)' : `rgba(6, 5, 2, ${(0.82 + sanityLoss * 0.14).toFixed(2)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);

  // Brief overhead power dip during strong local flicker
  if (flickerStrength > 0.55 && Math.sin(tSec * 41) > 0.35) {
    ctx.fillStyle = `rgba(5, 4, 1, ${(0.35 * flickerStrength).toFixed(2)})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Subtle retro VHS / found-footage scanline & mono-yellow color wash
  ctx.fillStyle = 'rgba(218, 198, 92, 0.045)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.07)';
  for (let y = (Math.floor(tSec * 24) % 4); y < viewH; y += 4) {
    ctx.fillRect(0, y, viewW, 1);
  }

  // Subtle VHS REC timestamp in bottom-left when deep inside Level 0
  if (sanity < 92) {
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = 'rgba(238, 224, 146, 0.52)';
    ctx.textAlign = 'left';
    const blink = Math.floor(tSec * 2) % 2 === 0;
    ctx.fillText(`${blink ? '●' : ' '} CAM_00 · LEVEL 0`, 14, viewH - 54);
  }
  ctx.restore();
}

/** Subtle bottom-left Sect noclip anomaly visual (invisible from afar, destabilizes as player spams skills!) */
export function drawSectNoclipCornerFx(
  ctx: CanvasRenderingContext2D,
  playerX: number,
  playerY: number,
  chargeCount: number,
  tSec: number
) {
  const dist = Math.hypot(playerX - BR_NOCLIP_SPOT.x, playerY - BR_NOCLIP_SPOT.y);
  const inZone =
    playerX >= BR_NOCLIP_SPOT.minX &&
    playerX <= BR_NOCLIP_SPOT.maxX &&
    playerY >= BR_NOCLIP_SPOT.minY &&
    playerY <= BR_NOCLIP_SPOT.maxY;
  if (dist > 340 && !inZone && chargeCount <= 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const nearAlpha = inZone ? 0.8 : Math.max(0, 1 - dist / 340);

  // Reality hairline seam appears right under player's feet when spamming skills in the bottom-left corner
  const seamAlpha = Math.min(0.92, nearAlpha * 0.32 + chargeCount * 0.2);
  const bx = chargeCount > 0 ? Math.round(playerX) : BR_NOCLIP_SPOT.x;
  const by = chargeCount > 0 ? Math.round(playerY + 6) : BR_NOCLIP_SPOT.y;

  // Hairline mono-yellow / pitch-black pixel seam
  ctx.globalAlpha = seamAlpha;
  ctx.fillStyle = '#070602';
  const crackW = 18 + chargeCount * 16;
  const crackH = 7 + chargeCount * 7;
  ctx.fillRect(bx - crackW / 2, by - crackH / 2, crackW, crackH);

  // Sickly mono-yellow light bleeding from beneath reality when charging skills
  if (chargeCount > 0) {
    const jitterX = Math.round((Math.sin(tSec * 53) * 3) * chargeCount);
    ctx.fillStyle = '#e5cf63';
    ctx.fillRect(bx - crackW / 2 + jitterX, by - 2, crackW, 4);
    for (let i = 0; i < Math.ceil(chargeCount * 5); i++) {
      const ang = tSec * 4.5 + i * 1.3;
      const rx = bx + Math.cos(ang) * (12 + i * 4.5);
      const ry = by + Math.sin(ang) * (7 + i * 2.5);
      ctx.fillStyle = i % 2 === 0 ? '#f4e489' : '#120f05';
      ctx.fillRect(Math.round(rx), Math.round(ry), 4, 4);
    }
  }
  ctx.restore();
}

/** Fullscreen Noclip → Blackout → Code-Conflict Glitch → Drop sequence overlay */
export function drawBackroomsNoclipOverlay(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  glitchBuf: HTMLCanvasElement | null,
  viewW: number,
  viewH: number,
  anim: BackroomsDropAnim,
  nowMs: number
) {
  if (!anim.active) return;
  const elapsed = nowMs - anim.startedAt;

  ctx.save();
  if (elapsed < 550) {
    // Stage 1: Reality tears & screen violently darkens as player sinks
    const p = elapsed / 550;
    if (glitchBuf && Math.random() < 0.75) {
      const gctx = glitchBuf.getContext('2d');
      if (gctx) {
        if (glitchBuf.width !== canvas.width || glitchBuf.height !== canvas.height) {
          glitchBuf.width = canvas.width;
          glitchBuf.height = canvas.height;
        }
        gctx.drawImage(canvas, 0, 0);
        const slices = 5 + Math.floor(p * 10);
        for (let i = 0; i < slices; i++) {
          const sy = Math.floor(Math.random() * canvas.height);
          const sh = 6 + Math.floor(Math.random() * 26);
          const dx = Math.floor((Math.random() - 0.5) * 48 * p);
          ctx.drawImage(glitchBuf, 0, sy, canvas.width, sh, dx, sy / (canvas.height / viewH), viewW, sh / (canvas.height / viewH));
        }
      }
    }
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, p * 1.15).toFixed(3)})`;
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (elapsed < 1350) {
    // Stage 2: Pitch black void while falling through the seam between worlds
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, viewW, viewH);
    const p = (elapsed - 550) / 800;
    // Ultra-faint vertical speed streaks rushing upward as you plummet
    ctx.fillStyle = `rgba(210, 192, 96, ${(0.08 + p * 0.14).toFixed(3)})`;
    for (let i = 0; i < 14; i++) {
      const sx = ((i * 197 + Math.floor(elapsed * 0.05)) % viewW);
      const sy = ((viewH - ((elapsed * 1.4 + i * 113) % (viewH + 120))) + viewH) % viewH;
      ctx.fillRect(sx, sy, 2, 34 + (i % 3) * 18);
    }
  } else if (elapsed < 2150) {
    // Stage 3: Harsh code-conflict GLITCH burst (mono-yellow / black / fluorescent white RGB tear!)
    const p = (elapsed - 1350) / 800;
    const isFlashFrame = Math.floor(elapsed / 42) % 3 === 0;
    ctx.fillStyle = isFlashFrame ? '#1a1608' : '#000000';
    ctx.fillRect(0, 0, viewW, viewH);

    // Corrupted memory scan slices (simulating render buffer conflict)
    const bars = 18 + Math.floor(p * 18);
    for (let i = 0; i < bars; i++) {
      const by = Math.floor(Math.random() * viewH);
      const bh = 3 + Math.floor(Math.random() * 28);
      const bx = Math.floor((Math.random() - 0.15) * viewW * 0.4);
      const bw = 60 + Math.floor(Math.random() * viewW * 0.9);
      const pick = (i + Math.floor(elapsed / 31)) % 5;
      ctx.fillStyle =
        pick === 0
          ? 'rgba(222, 202, 98, 0.85)'
          : pick === 1
            ? 'rgba(248, 245, 206, 0.78)'
            : pick === 2
              ? 'rgba(128, 108, 36, 0.72)'
              : pick === 3
                ? 'rgba(255, 42, 84, 0.35)'
                : 'rgba(10, 9, 3, 0.92)';
      ctx.fillRect(bx, by, bw, bh);
    }

    // Glitched raw coordinate corruption text flashing across the tear
    if (Math.floor(elapsed / 55) % 2 === 0) {
      ctx.font = 'bold 14px monospace';
      ctx.fillStyle = 'rgba(246, 236, 162, 0.9)';
      ctx.textAlign = 'center';
      const errLines = [
        'ERR_NOCLIP_BOUNDS :: 0x00000000',
        'COLLISION_OVERFLOW >> LEVEL_0',
        'REALITY_ANCHOR_LOST // 60Hz',
      ];
      ctx.fillText(errLines[Math.floor(elapsed / 190) % errLines.length], viewW / 2 + (Math.random() - 0.5) * 16, viewH / 2 + (Math.random() - 0.5) * 12);
    }
  } else if (elapsed < 2950) {
    // Stage 4: Fluorescent lights flicker on as player lands on the damp yellow carpet
    const p = (elapsed - 2150) / 800;
    let darkAlpha = Math.max(0, 1 - p * 1.45);
    // Double fluorescent ballast startup blink!
    if ((p > 0.22 && p < 0.30) || (p > 0.44 && p < 0.50)) {
      darkAlpha = Math.max(darkAlpha, 0.72);
    }
    if (darkAlpha > 0.01) {
      ctx.fillStyle = `rgba(6, 5, 2, ${darkAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }
  ctx.restore();
}
