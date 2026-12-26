/**
 * Dedicated Independent AI, 3-NPC Fusion Combat & Deep Kernel Terminal Engine for SS2 Boss:
 *   BOSS: Dị Hợp Thể · Tam Nguyệt (Thanh Huyền + Chưởng Quỹ Chợ Đen + Trưởng Lão Tàng Kinh)
 *
 * Combines:
 *   - 3 distinct Phases where beating each threshold triggers a 17+ Psychological Horror Rescue Dialogue
 *     to liberate 1 NPC (Phase 1 -> Trưởng Lão, Phase 2 -> Chưởng Quỹ, Phase 3 -> Thanh Huyền).
 *   - Fused NPC combat kits (Tàng Kinh Cấm Chú, Khế Ước Chợ Đen + Độc Dược Giả, Lò Đan Luyện Nhân)
 *     plus the 5 signature Tam Nguyệt skills (Tam Ý Đồng Hình, Nuốt Chửng, Phân Liệt Ký Ức,
 *     Ý Chí Tranh Đoạt, Bùng Phát Hợp Thể).
 *   - Deep Kernel Terminal intrusion (skill tendril lock, MP blood tax, brief input inversion,
 *     HUD memory spoofing, OS panic cascades) — NEVER kicks player back to Sect!
 */

import { zalgoify } from './unknownEngine';
import type { VfxKind } from './gameData';

export const SS2_ARENA_CENTER = { x: 1920, y: 1080 };
export const SS2_SPAWN = { x: 1920, y: 1585 };
export const SS2_BOSS_SPAWN = { x: 1920, y: 920 };
export const SS2_BASE_HP = 1_850_000;
export const SS2_CLEAR_STONES = 10_000_000;
export const SS2_CLEAR_JADE = 100_000; // Equiv. 1,000,000 Đá Quý total value

export type TamNguyetNpcId = 'elder' | 'merchant' | 'alchemist';

export type TamNguyetAnimState =
  | 'phase1_idle'
  | 'phase1_move'
  | 'phase2_torn'
  | 'phase2_devour'
  | 'phase3_eye'
  | 'phase3_overdrive';

export type KernelCmdKind =
  | 'skill_tendril_lock'
  | 'market_blood_tax'
  | 'invert_controls'
  | 'hud_mem_spoof'
  | 'furnace_boil'
  | 'sutra_gravity';

export interface TamNguyetPhaseDialogueDef {
  npc: TamNguyetNpcId;
  phaseLabel: string;
  npcName: string;
  npcPortrait: string;
  bossPortrait: string;
  ambientLog: string;
  pleaLines: string[];
  correctChoiceId: string;
  correctLabel: string;
  trapChoiceId: string;
  trapLabel: string;
  rescueSuccessText: string;
  trapFailText: string;
}

export const SS2_INTRO_DIALOGUE: string[] = [
  'Bạn cầm Chìa Khóa SS2 trở về Sơn Môn... nhưng tiếng chuông tụng kinh đã tắt từ bao giờ.',
  'Trên mặt đất trước Đan Viện, Phường Thị và Tàng Kinh Các chỉ còn ba vũng dịch tím đặc quánh — kéo lê thành ba đường máu nối thẳng tới vết nứt dưới Tam Nguyệt.',
  'Từ bóng tối vang lên BA giọng nói quen thuộc — nhưng lại phát ra từ CÙNG MỘT CỔ HỌNG bị rách toác:',
  '"Đệ tử... khách quý... đạo hữu ơi... ĐỪNG LẠI GẦN... nó đã khâu da thịt bọn ta lại thành một rồi!!"',
  '[ROOT@KERNEL]: mount /dev/tam_nguyet :: 3_CONSCIOUSNESS_FUSED :: WELCOME_TO_SS2',
];

export const TAM_NGUYET_RESCUE_DIALOGUES: Record<TamNguyetNpcId, TamNguyetPhaseDialogueDef> = {
  elder: {
    npc: 'elder',
    phaseLabel: 'PHASE 1 · TAM Ý BỊ KHÂU LẠI (66% HP)',
    npcName: 'Trưởng Lão Tàng Kinh (Đang Bị Nuốt)',
    npcPortrait: '/assets/sprites/npc_elder_portrait.png',
    bossPortrait: '/assets/sprites/tam_nguyet_portrait.png',
    ambientLog: 'KERNEL_WARN: /npc/elder_soul.mem — 68% digested. Voice channel hijacked.',
    pleaLines: [
      'Một nửa gương mặt Trưởng Lão nhô ra từ vai phải khối thịt, đôi mắt đục ngầu rỉ máu tím...',
      '"Đệ tử... hơi thở ta sắp đứt rồi... ĐỪNG nghe giọng nói êm dịu phát ra từ ngực nó — chặt đứt kinh mạch cổ tay trái của ta đi! Giết phần thịt đang giữ ta lại!!"',
      'Nhưng từ giữa khối thịt, một giọng Trưởng Lão khác lại thì thầm dịu dàng: "Bình tĩnh... bỏ vũ khí xuống, vi sư sẽ truyền hết cấm thư Tàng Kinh cho ngươi..."',
    ],
    correctChoiceId: 'sever_elder_tendon',
    correctLabel: '⚔ Chém đứt dây thịt cổ tay trái — Giải thoát Trưởng Lão!',
    trapChoiceId: 'trust_calm_elder',
    trapLabel: '📜 Nghe lời giọng nói dịu dàng — Đứng yên nhận truyền công',
    rescueSuccessText:
      'XẸT!! Dây thịt tím đứt phựt! Linh hồn Trưởng Lão Tàng Kinh thoát khỏi vai phải khối thịt: "Đa tạ... hãy cứu Chưởng Quỹ và Thanh Huyền... nó sắp biến dị rồi!" (+25% HP & Hộ Tâm)',
    trapFailText:
      'ĐÓ LÀ GIỌNG GIẢ CỦA DỊ HỢP THỂ!! Hàm thịt lập tức ngoạm lấy linh lực của ngươi! Khối thịt điên cuồng chuyển sang Phase 2!',
  },
  merchant: {
    npc: 'merchant',
    phaseLabel: 'PHASE 2 · KHẨU VỊ CHỢ ĐEN (33% HP)',
    npcName: 'Chưởng Quỹ Chợ Đen (Đang Bị Tiêu Hóa)',
    npcPortrait: '/assets/sprites/npc_merchant_portrait.png',
    bossPortrait: '/assets/sprites/tam_nguyet_maw_portrait.png',
    ambientLog: 'KERNEL_PANIC: /npc/merchant_hat.bin — 47_EYES_DETECTED inside skull.',
    pleaLines: [
      'Chiếc nón rơm rách nát rung bần bật trên vai trái quái vật. Hàm răng khổng lồ giữa bụng nó đang nhai nghiến từng đồng linh thạch vỡ vụn...',
      '"Khách quý... hắc hắc... ngươi muốn mua mạng mình giá bao nhiêu?! KHÔNG — TỈNH LẠI ĐI!! XÉ RÁCH CÁI NÓN RƠM TRÊN ĐẦU TA NGAY! BÊN DƯỚI TOÀN LÀ CON NGƯƠI ĐANG NHÌN TA!!"',
      'Giọng giả từ hàm răng cười vang: "Ta giảm giá 99% Tiên Đan... chỉ cần đưa tay vào miệng ta lấy..."',
    ],
    correctChoiceId: 'rip_merchant_hat',
    correctLabel: '🔥 Xé toạc chiếc nón rơm đầy mắt — Kéo Chưởng Quỹ ra ngoài!',
    trapChoiceId: 'reach_for_discount',
    trapLabel: '💰 Đưa tay vào khoang miệng lấy Tiên Đan miễn phí',
    rescueSuccessText:
      'RẮC!! Chiếc nón rơm cháy rụi thành tro tím! Chưởng Quỹ Chợ Đen bật văng khỏi mảng thịt xanh: "Sống rồi... chạy đi... Thanh Huyền bị kéo sâu vào CON MẮT ở lõi rồi!!" (+30% HP/MP)',
    trapFailText:
      'HÀM RĂNG KHÉP SẬP!! Một cái bẫy giao dịch bằng máu! Lõi Tam Nguyệt gầm rú thức tỉnh hoàn toàn sang Phase 3!',
  },
  alchemist: {
    npc: 'alchemist',
    phaseLabel: 'PHASE 3 · CON MẮT Ở LÕI & ĐAN SƯ THANH HUYỀN (0% HP)',
    npcName: 'Đan Sư Thanh Huyền (Hạch Tâm Cuối)',
    npcPortrait: '/assets/sprites/npc_alchemist_portrait.png',
    bossPortrait: '/assets/sprites/tam_nguyet_eye_portrait.png',
    ambientLog: 'KERNEL_EOF: /dev/tam_nguyet/core_eye — CRITICAL_SHATTER (0x00000000)',
    pleaLines: [
      'Con Mắt Tam Nguyệt khổng lồ nứt toác làm đôi. Bên trong mạch máu tím vỡ vụn, Thanh Huyền ngã quỵ, mái tóc trắng bết đầy dịch huyết ánh trăng...',
      '"Đạo hữu... đan phương trường sinh ngay từ đầu vốn là lời nói dối của Unknown. Ta đã dùng chính thân thể ba người bọn ta làm lò đan để giam nó lại... nhưng ta thua rồi."',
      '"Cảm ơn ngươi đã phá vỡ xiềng xích Tam Nguyệt. Cầm lấy Mảnh Ký Ức này... và đừng bao giờ để Sảnh Chính biết chuyện gì đã xảy ra dưới ba vầng trăng tối nay..."',
    ],
    correctChoiceId: 'shatter_core_free_all',
    correctLabel: '🌕 Đập nát Hạch Tâm Tam Nguyệt — Giải thoát Thanh Huyền & Nhận Thưởng SS2',
    trapChoiceId: 'absorb_core_silently',
    trapLabel: '👁 Thu giữ mảnh lõi vào lòng bàn tay — Mang ký ức Tam Nguyệt trở về',
    rescueSuccessText:
      'HẠCH TÂM TAM NGUYỆT TAN RÃ! Ba vầng trăng tím vỡ thành tro bụi. Cả 3 NPC đã được giải thoát — Danh hiệu [Kẻ Phá Xiềng Tam Nguyệt] & Kho Báu SS2 thuộc về bạn!',
    trapFailText:
      'Mảnh lõi lạnh ngắt thấm vào máu bạn, để lại tiếng thì thầm mờ nhạt... Nhưng Dị Hợp Thể đã hoàn toàn bị xóa sổ! Cả 3 NPC được giải thoát — Bạn nhận toàn bộ Kho Báu SS2!',
  },
};

export interface TamNguyetPlayerInput {
  id: string;
  name: string;
  username?: string;
  combatPower: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  godMode: boolean;
}

export interface TamNguyetBrain {
  phase: 1 | 2 | 3;
  freedNpcs: TamNguyetNpcId[];
  pendingDialogueNpc: TamNguyetNpcId | null;
  dialogueOpenedAt: number;
  resolvedDialogues: TamNguyetNpcId[];
  lastAttackAt: number;
  lastNpcSkillAt: number;
  lastSignatureAt: number;
  lastKernelAt: number;
  lastSpeechAt: number;
  devourUntil: number;
  devourChompAt: number;
  devourChomped: boolean;
  novaChargeUntil: number;
  novaExplodeAt: number;
  novaOriginX: number;
  novaOriginY: number;
  strafeSign: 1 | -1;
  lastStrafeFlipAt: number;
  animState: TamNguyetAnimState;
  animUntil: number;
  aimErrorAngle: number;
  lastAimJitterAt: number;
  powerTier: number;
  activeKernelCmd: {
    commandText: string;
    kind: KernelCmdKind;
    startedAt: number;
    executeAt: number;
    targetId: string;
  } | null;
}

export type TamNguyetAction =
  | {
      type: 'damage_player';
      targetId: string;
      damage: number;
      tag: string;
      vfxKind: VfxKind;
      color: string;
      x: number;
      y: number;
      tx?: number;
      ty?: number;
      radius?: number;
      pullStrength?: number;
    }
  | {
      type: 'vfx_only';
      vfxKind: VfxKind;
      x: number;
      y: number;
      tx?: number;
      ty?: number;
      radius?: number;
      color: string;
      label?: string;
    }
  | {
      type: 'kernel_cmd_execute';
      targetId: string;
      kind: KernelCmdKind;
      commandText: string;
      terminalLines: string[];
      durationMs: number;
      drainMpPct?: number;
    }
  | {
      type: 'whisper_text';
      text: string;
      x: number;
      y: number;
      color: string;
    };

export function clampToSs2Arena(x: number, y: number): { x: number; y: number } {
  const dx = x - SS2_ARENA_CENTER.x;
  const dy = y - SS2_ARENA_CENTER.y;
  const rx = 1090;
  const ry = 665;
  const norm = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
  if (norm <= 1) return { x, y };
  const s = 1 / Math.sqrt(norm);
  return {
    x: Math.round(SS2_ARENA_CENTER.x + dx * s),
    y: Math.round(SS2_ARENA_CENTER.y + dy * s),
  };
}

export function computeTamNguyetMaxHp(playerCombatPower: number): number {
  const cp = Math.max(20_000, playerCombatPower || 20_000);
  // Scales aggressively so SS2 stays genuinely terrifying & tough even for top players!
  const scale = Math.min(28, 1 + Math.pow(cp / 450_000, 0.85) * 1.45);
  return Math.round(SS2_BASE_HP * scale);
}

export function createTamNguyetBrain(now: number, playerCombatPower: number): TamNguyetBrain {
  const powerTier = playerCombatPower >= 5_000_000 ? 3 : playerCombatPower >= 1_200_000 ? 2 : 1;
  return {
    phase: 1,
    freedNpcs: [],
    pendingDialogueNpc: null,
    dialogueOpenedAt: 0,
    resolvedDialogues: [],
    lastAttackAt: now + 1800,
    lastNpcSkillAt: now + 3400,
    lastSignatureAt: now + 5200,
    lastKernelAt: now + 4600,
    lastSpeechAt: now + 2600,
    devourUntil: 0,
    devourChompAt: 0,
    devourChomped: false,
    novaChargeUntil: 0,
    novaExplodeAt: 0,
    novaOriginX: SS2_BOSS_SPAWN.x,
    novaOriginY: SS2_BOSS_SPAWN.y,
    strafeSign: 1,
    lastStrafeFlipAt: now,
    animState: 'phase1_idle',
    animUntil: 0,
    aimErrorAngle: 0,
    lastAimJitterAt: now,
    powerTier,
    activeKernelCmd: null,
  };
}

const WHISPERS_BY_PHASE: Record<1 | 2 | 3, string[]> = {
  1: [
    'Trưởng Lão: "...đệ tử... đừng nhìn mắt nó..."',
    'Chưởng Quỹ: "...hắc hắc... thịt ấm quá..."',
    'Thanh Huyền: "...đau quá... ai đó cắt nó ra..."',
    'TAM NGUYỆT: "BA Ý CHÍ · MỘT XÁC THỊT!"',
  ],
  2: [
    'Chưởng Quỹ: "...TRONG NÓN RƠM TOÀN MẮT!!"',
    'Thanh Huyền: "...lò đan... đang nấu chính ta..."',
    'TAM NGUYỆT: "NUỐT CHỬNG · KHẾ ƯỚC MÁU!"',
    'KERNEL: "0xDEAD :: /npc/merchant_soul CORRUPTED"',
  ],
  3: [
    'Thanh Huyền: "...kết thúc ta đi... xin ngươi..."',
    'TAM NGUYỆT: "CON MẮT ĐÃ MỞ · KHÔNG AI ĐƯỢC THOÁT!"',
    'KERNEL: "sudo rm -rf /player/sanity --force"',
    'TAM NGUYỆT: "BÙNG PHÁT HỢP THỂ!!"',
  ],
};

function rollTamNguyetDamage(
  targetMaxHp: number,
  phase: 1 | 2 | 3,
  mult: number,
  powerTier: number
): { damage: number; tag: string } {
  // Brutal but beatable with potions & dodging (14%–32% max HP per hit, never instant 1-shot!)
  const basePct = (0.115 + phase * 0.025 + powerTier * 0.012) * mult;
  const jitter = 0.86 + Math.random() * 0.28;
  const raw = Math.round(targetMaxHp * basePct * jitter);
  const cap = Math.round(targetMaxHp * (phase === 3 ? 0.36 : 0.29));
  const dmg = Math.max(850, Math.min(cap, raw));
  const tag = mult >= 1.5 ? 'DỊ HỢP!!' : phase === 3 ? 'TAM NGUYỆT' : 'HỢP THỂ';
  return { damage: dmg, tag };
}

/**
 * Checks whether HP crossed a Phase Rescue threshold (66% -> elder, 33% -> merchant).
 * Returns the NPC id whose rescue dialogue must open now, or null.
 */
export function checkTamNguyetPhaseThreshold(
  brain: TamNguyetBrain,
  bossHp: number,
  bossMaxHp: number
): TamNguyetNpcId | null {
  if (brain.pendingDialogueNpc) return null;
  const ratio = bossHp / Math.max(1, bossMaxHp);
  if (ratio <= 0.66 && !brain.resolvedDialogues.includes('elder')) {
    return 'elder';
  }
  if (ratio <= 0.33 && !brain.resolvedDialogues.includes('merchant')) {
    return 'merchant';
  }
  return null;
}

export function stepTamNguyetAI(
  brain: TamNguyetBrain,
  boss: { x: number; y: number; vx: number; vy: number; hp: number; maxHp: number },
  players: TamNguyetPlayerInput[],
  now: number,
  dtSec: number
): TamNguyetAction[] {
  const actions: TamNguyetAction[] = [];
  const alive = players.filter((p) => p.hp > 0);
  if (alive.length === 0) {
    boss.vx = 0;
    boss.vy = 0;
    return actions;
  }

  // Pause combat briefly while player is reading/answering a Phase Rescue Dialogue (timeout safety 22s)
  if (brain.pendingDialogueNpc) {
    if (now - brain.dialogueOpenedAt < 22_000) {
      boss.vx *= 0.8;
      boss.vy *= 0.8;
      brain.animState = brain.phase === 3 ? 'phase3_eye' : brain.phase === 2 ? 'phase2_torn' : 'phase1_idle';
      return actions;
    }
    // Safety auto-continue if player took >22s
    brain.resolvedDialogues.push(brain.pendingDialogueNpc);
    brain.freedNpcs.push(brain.pendingDialogueNpc);
    brain.phase = brain.pendingDialogueNpc === 'elder' ? 2 : 3;
    brain.pendingDialogueNpc = null;
  }

  // Pick nearest target
  let target = alive[0];
  let bestD = Infinity;
  for (const pl of alive) {
    const d = Math.hypot(pl.x - boss.x, pl.y - boss.y);
    if (d < bestD) {
      bestD = d;
      target = pl;
    }
  }

  if (now - brain.lastAimJitterAt > 1100) {
    brain.lastAimJitterAt = now;
    brain.aimErrorAngle = (Math.random() - 0.5) * 0.24;
  }
  if (now - brain.lastStrafeFlipAt > 3600) {
    brain.lastStrafeFlipAt = now;
    brain.strafeSign = brain.strafeSign === 1 ? -1 : 1;
  }

  // 1. Resolve Pending Bùng Phát Hợp Thể Nova (Phase 3 telegraph explosion!)
  if (brain.novaExplodeAt > 0 && now >= brain.novaExplodeAt) {
    brain.novaExplodeAt = 0;
    brain.novaChargeUntil = 0;
    actions.push({
      type: 'vfx_only',
      vfxKind: 'tam_nguyet_nova',
      x: brain.novaOriginX,
      y: brain.novaOriginY,
      radius: 470,
      color: '#ff2e88',
      label: zalgoify('BÙNG PHÁT HỢP THỂ!!', 2),
    });
    for (const pl of alive) {
      const dist = Math.hypot(pl.x - brain.novaOriginX, pl.y - brain.novaOriginY);
      if (dist <= 455) {
        const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, 1.85, brain.powerTier);
        actions.push({
          type: 'damage_player',
          targetId: pl.id,
          damage: hit.damage,
          tag: 'BÙNG PHÁT!!',
          vfxKind: 'tam_nguyet_nova',
          color: '#ff2e88',
          x: pl.x,
          y: pl.y,
          radius: 170,
        });
      }
    }
  }

  // 2. Resolve Active Nuốt Chửng (Devour suction -> giant jaw chomp!)
  if (brain.devourUntil > now) {
    boss.vx *= 0.85;
    boss.vy *= 0.85;
    brain.animState = 'phase2_devour';
    for (const pl of alive) {
      const dist = Math.hypot(pl.x - boss.x, pl.y - boss.y);
      if (dist > 75 && dist < 560) {
        // Pull towards maw gently via action
        actions.push({
          type: 'damage_player',
          targetId: pl.id,
          damage: Math.max(120, Math.round(pl.maxHp * 0.015)),
          tag: 'HÚT NUỐT',
          vfxKind: 'tam_nguyet_maw',
          color: '#d946ef',
          x: boss.x,
          y: boss.y,
          tx: pl.x,
          ty: pl.y,
          radius: 140,
          pullStrength: 68,
        });
      }
    }
    if (!brain.devourChomped && now >= brain.devourChompAt) {
      brain.devourChomped = true;
      actions.push({
        type: 'vfx_only',
        vfxKind: 'tam_nguyet_maw',
        x: boss.x,
        y: boss.y,
        radius: 290,
        color: '#ff2e88',
        label: 'NUỐT CHỬNG!!',
      });
      for (const pl of alive) {
        const dist = Math.hypot(pl.x - boss.x, pl.y - boss.y);
        if (dist <= 275) {
          const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, 1.65, brain.powerTier);
          actions.push({
            type: 'damage_player',
            targetId: pl.id,
            damage: hit.damage,
            tag: 'NUỐT CHỬNG!!',
            vfxKind: 'tam_nguyet_maw',
            color: '#ff2e88',
            x: pl.x,
            y: pl.y,
            radius: 140,
          });
        }
      }
    }
  } else {
    // Organic shambling predator movement (human-like pursuit + strafe + spacing)
    const dx = target.x - boss.x;
    const dy = target.y - boss.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const tx = -uy * brain.strafeSign;
    const ty = ux * brain.strafeSign;

    const desiredRange = brain.phase === 3 ? 260 : brain.phase === 2 ? 210 : 300;
    const maxSpeed = brain.phase === 3 ? 225 : brain.phase === 2 ? 195 : 165;
    let desVx = 0;
    let desVy = 0;

    if (brain.novaChargeUntil > now) {
      desVx = 0;
      desVy = 0;
    } else if (dist > desiredRange + 65) {
      desVx = (ux * 0.84 + tx * 0.44) * maxSpeed;
      desVy = (uy * 0.84 + ty * 0.44) * maxSpeed;
    } else if (dist < desiredRange - 85) {
      desVx = (-ux * 0.45 + tx * 0.82) * maxSpeed * 0.85;
      desVy = (-uy * 0.45 + ty * 0.82) * maxSpeed * 0.85;
    } else {
      desVx = tx * maxSpeed * 0.78;
      desVy = ty * maxSpeed * 0.78;
    }

    const blend = Math.min(1, dtSec * 4.8);
    boss.vx += (desVx - boss.vx) * blend;
    boss.vy += (desVy - boss.vy) * blend;
    const nextPos = clampToSs2Arena(boss.x + boss.vx * dtSec, boss.y + boss.vy * dtSec);
    boss.x = nextPos.x;
    boss.y = nextPos.y;

    if (now > brain.animUntil) {
      if (brain.novaChargeUntil > now) {
        brain.animState = 'phase3_overdrive';
      } else if (brain.phase === 3) {
        brain.animState = 'phase3_eye';
      } else if (brain.phase === 2) {
        brain.animState = 'phase2_torn';
      } else {
        brain.animState = Math.hypot(boss.vx, boss.vy) > 45 ? 'phase1_move' : 'phase1_idle';
      }
    }
  }

  // 3. Eerie 3-NPC Fused Whispers
  if (now - brain.lastSpeechAt >= 5200) {
    brain.lastSpeechAt = now;
    const pool = WHISPERS_BY_PHASE[brain.phase];
    const raw = pool[Math.floor(Math.random() * pool.length)];
    actions.push({
      type: 'whisper_text',
      text: zalgoify(raw, brain.phase === 3 ? 2 : 1),
      x: boss.x,
      y: boss.y - 125,
      color: brain.phase === 3 ? '#ff48b0' : '#e879f9',
    });
  }

  // 4. Deep Game Kernel Terminal Intrusion!
  if (brain.activeKernelCmd) {
    if (now >= brain.activeKernelCmd.executeAt) {
      const cmd = brain.activeKernelCmd;
      brain.activeKernelCmd = null;
      const tPl = alive.find((p) => p.id === cmd.targetId) || target;
      const handle = tPl.username || tPl.name.replace(/\s+/g, '_').toLowerCase();
      const lines = [
        `root@tam_nguyet_kernel:~# ${cmd.commandText}`,
        `[OK] hooked PID=@${handle} CP=${tPl.combatPower.toLocaleString('en-US')} HP=${Math.round(tPl.hp)}/${tPl.maxHp}`,
        `[WARN] 3_NPC_CONSCIOUSNESS_OVERRIDE :: PHASE_${brain.phase} :: RESISTANCE=FUTILE`,
      ];
      actions.push({
        type: 'kernel_cmd_execute',
        targetId: tPl.id,
        kind: cmd.kind,
        commandText: cmd.commandText,
        terminalLines: lines,
        durationMs: cmd.kind === 'invert_controls' ? 3200 : cmd.kind === 'skill_tendril_lock' ? 3600 : 4200,
        drainMpPct: cmd.kind === 'market_blood_tax' ? 0.34 : undefined,
      });
    }
  } else {
    const kernelCd = brain.phase === 3 ? 7200 : brain.phase === 2 ? 9000 : 11200;
    if (now - brain.lastKernelAt >= kernelCd) {
      brain.lastKernelAt = now;
      const handle = target.username || target.name.replace(/\s+/g, '_').toLowerCase();
      const pool: { kind: KernelCmdKind; cmd: string }[] =
        brain.phase === 1
          ? [
              { kind: 'sutra_gravity', cmd: `sutra.seal /player/@${handle}/speed --gravity=2.4x` },
              { kind: 'hud_mem_spoof', cmd: `mem.corrupt /ui/hud --spoof-hp=NaN --npc=elder` },
              { kind: 'skill_tendril_lock', cmd: `sudo chmod 000 /player/@${handle}/skills --lock=2` },
            ]
          : brain.phase === 2
            ? [
                { kind: 'market_blood_tax', cmd: `market.tax --blood-contract --drain-mp=34% @${handle}` },
                { kind: 'skill_tendril_lock', cmd: `sudo chmod 000 /player/@${handle}/skills --tendrils=1` },
                { kind: 'invert_controls', cmd: `sys.invert_input --pid=@${handle} --ttl=3200ms` },
              ]
            : [
                { kind: 'invert_controls', cmd: `kernel.hijack /dev/input/@${handle} --invert=1` },
                { kind: 'furnace_boil', cmd: `alchemy.boil /world/ss2/arena --temp=9999K @${handle}` },
                { kind: 'skill_tendril_lock', cmd: `sudo kill -STOP /player/@${handle}/skills` },
                { kind: 'hud_mem_spoof', cmd: `fs.mount /dev/tam_nguyet/os_panic --fatal` },
              ];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      brain.activeKernelCmd = {
        kind: pick.kind,
        commandText: pick.cmd,
        startedAt: now,
        executeAt: now + 1500,
        targetId: target.id,
      };
      brain.animState = brain.phase === 3 ? 'phase3_overdrive' : brain.animState;
      brain.animUntil = now + 1450;
    }
  }

  // 5. Fused 3-NPC Signature Attacks (Trưởng Lão Kinh Văn / Chưởng Quỹ Độc Dược / Thanh Huyền Lò Đan!)
  const npcSkillCd = brain.phase === 3 ? 3400 : brain.phase === 2 ? 4100 : 4800;
  if (now - brain.lastNpcSkillAt >= npcSkillCd && brain.devourUntil <= now && brain.novaChargeUntil <= now) {
    brain.lastNpcSkillAt = now;
    const baseAngle = Math.atan2(target.y - boss.y, target.x - boss.x) + brain.aimErrorAngle;

    if (!brain.freedNpcs.includes('elder') && Math.random() < 0.55) {
      // TRƯỞNG LÃO TÀNG KINH: Tàng Kinh Cấm Chú (3-way sweeping forbidden scripture seals)
      for (const offset of [-0.36, 0, 0.36]) {
        const ang = baseAngle + offset;
        const fx = boss.x + Math.cos(ang) * 280;
        const fy = boss.y + Math.sin(ang) * 280;
        actions.push({
          type: 'vfx_only',
          vfxKind: 'tam_nguyet_sutra',
          x: boss.x,
          y: boss.y,
          tx: fx,
          ty: fy,
          radius: 135,
          color: '#f5c451',
          label: offset === 0 ? '📜 TÀNG KINH CẤM CHÚ' : undefined,
        });
        for (const pl of alive) {
          if (Math.hypot(pl.x - fx, pl.y - fy) <= 145) {
            const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, 1.05, brain.powerTier);
            actions.push({
              type: 'damage_player',
              targetId: pl.id,
              damage: hit.damage,
              tag: 'CẤM CHÚ',
              vfxKind: 'tam_nguyet_sutra',
              color: '#f5c451',
              x: pl.x,
              y: pl.y,
              radius: 110,
            });
          }
        }
      }
    } else if (!brain.freedNpcs.includes('merchant') && Math.random() < 0.6) {
      // CHƯỞNG QUỸ CHỢ ĐEN: Độc Dược Chợ Đen Giả (exploding cursed vial ring around player!)
      const dropX = target.x + target.vx * 0.28;
      const dropY = target.y + target.vy * 0.28;
      actions.push({
        type: 'vfx_only',
        vfxKind: 'tam_nguyet_clone',
        x: dropX,
        y: dropY,
        radius: 165,
        color: '#38bdf8',
        label: '🧪 ĐỘC DƯỢC CHỢ ĐEN!',
      });
      for (const pl of alive) {
        if (Math.hypot(pl.x - dropX, pl.y - dropY) <= 160) {
          const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, 1.18, brain.powerTier);
          actions.push({
            type: 'damage_player',
            targetId: pl.id,
            damage: hit.damage,
            tag: 'ĐỘC CHỢ ĐEN',
            vfxKind: 'tam_nguyet_clone',
            color: '#38bdf8',
            x: pl.x,
            y: pl.y,
            radius: 120,
          });
        }
      }
    } else {
      // ĐAN SƯ THANH HUYỀN: Lò Đan Luyện Nhân (scorching blood-alchemy crucible blasts!)
      for (let i = 0; i < (brain.phase === 3 ? 4 : 2); i++) {
        const ang = baseAngle + (i - 0.5) * 0.65;
        const distCast = 190 + i * 75;
        const cx = boss.x + Math.cos(ang) * distCast;
        const cy = boss.y + Math.sin(ang) * distCast;
        actions.push({
          type: 'vfx_only',
          vfxKind: 'tam_nguyet_furnace',
          x: cx,
          y: cy,
          radius: 155,
          color: '#ff4298',
          label: i === 0 ? '🔥 LÒ ĐAN LUYỆN NHÂN' : undefined,
        });
        for (const pl of alive) {
          if (Math.hypot(pl.x - cx, pl.y - cy) <= 150) {
            const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, 1.25, brain.powerTier);
            actions.push({
              type: 'damage_player',
              targetId: pl.id,
              damage: hit.damage,
              tag: 'LÒ ĐAN HỎA',
              vfxKind: 'tam_nguyet_furnace',
              color: '#ff4298',
              x: pl.x,
              y: pl.y,
              radius: 120,
            });
          }
        }
      }
    }
  }

  // 6. Signature Tam Nguyệt Sheet Skills (Tam Ý Đồng Hình / Nuốt Chửng / Phân Liệt Ký Ức / Bùng Phát Hợp Thể)
  const sigCd = brain.phase === 3 ? 5400 : brain.phase === 2 ? 6400 : 7400;
  if (now - brain.lastSignatureAt >= sigCd && brain.devourUntil <= now && brain.novaChargeUntil <= now) {
    brain.lastSignatureAt = now;
    const roll = Math.random();
    if (brain.phase === 3 && roll < 0.45) {
      // BÙNG PHÁT HỢP THỂ (Massive telegraphed blood-moon nova!)
      brain.novaChargeUntil = now + 2100;
      brain.novaExplodeAt = now + 2100;
      brain.novaOriginX = boss.x;
      brain.novaOriginY = boss.y;
      brain.animState = 'phase3_overdrive';
      brain.animUntil = now + 2300;
      actions.push({
        type: 'vfx_only',
        vfxKind: 'tam_nguyet_charge',
        x: boss.x,
        y: boss.y,
        radius: 460,
        color: '#ff2e88',
        label: '⚠ BÙNG PHÁT HỢP THỂ — CHẠY RA RÌA SÂN!!',
      });
    } else if (brain.phase >= 2 && roll < 0.8) {
      // NUỐT CHỬNG (Open giant pixel jaw, suck player inward, then CHOMP!)
      brain.devourUntil = now + 1550;
      brain.devourChompAt = now + 1350;
      brain.devourChomped = false;
      brain.animState = 'phase2_devour';
      brain.animUntil = now + 1600;
      actions.push({
        type: 'vfx_only',
        vfxKind: 'tam_nguyet_maw',
        x: boss.x,
        y: boss.y,
        radius: 260,
        color: '#e879f9',
        label: '🩸 NUỐT CHỬNG — LƯỚT RA KHỎI HÀM RĂNG!!',
      });
    } else {
      // TAM Ý ĐỒNG HÌNH / PHÂN LIỆT KÝ Ức (3 converging spirit slashes!)
      brain.animState = brain.phase === 3 ? 'phase3_overdrive' : brain.phase === 2 ? 'phase2_torn' : 'phase1_move';
      brain.animUntil = now + 950;
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3 + (now * 0.001) % 6.28;
        const sx = target.x + Math.cos(ang) * 240;
        const sy = target.y + Math.sin(ang) * 240;
        actions.push({
          type: 'vfx_only',
          vfxKind: 'tam_nguyet_trinity',
          x: sx,
          y: sy,
          tx: target.x,
          ty: target.y,
          radius: 150,
          color: i === 0 ? '#f5c451' : i === 1 ? '#38bdf8' : '#e879f9',
          label: i === 0 ? '👁 TAM Ý ĐỒNG HÌNH!!' : undefined,
        });
      }
      for (const pl of alive) {
        if (Math.hypot(pl.x - target.x, pl.y - target.y) <= 135) {
          const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, 1.32, brain.powerTier);
          actions.push({
            type: 'damage_player',
            targetId: pl.id,
            damage: hit.damage,
            tag: 'TAM Ý',
            vfxKind: 'tam_nguyet_trinity',
            color: '#d946ef',
            x: pl.x,
            y: pl.y,
            radius: 135,
          });
        }
      }
    }
  }

  // 7. Basic Tendril Lash / Blood Beam Attack
  const atkCd = brain.phase === 3 ? 1650 : brain.phase === 2 ? 1950 : 2250;
  if (now - brain.lastAttackAt >= atkCd && brain.devourUntil <= now && brain.novaChargeUntil <= now) {
    brain.lastAttackAt = now;
    const dist = Math.hypot(target.x - boss.x, target.y - boss.y);
    if (dist <= 560) {
      const hit = rollTamNguyetDamage(target.maxHp, brain.phase, 0.85, brain.powerTier);
      actions.push({
        type: 'damage_player',
        targetId: target.id,
        damage: hit.damage,
        tag: hit.tag,
        vfxKind: 'tam_nguyet_trinity',
        color: '#c026d3',
        x: boss.x,
        y: boss.y,
        tx: target.x,
        ty: target.y,
        radius: 115,
      });
    }
  }

  return actions;
}
