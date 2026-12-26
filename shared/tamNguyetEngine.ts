/**
 * Dedicated Independent AI, 3-NPC Fusion Combat, Sans-Last-Breath Hidden Architect Phase
 * & Deep Kernel Terminal Engine for SS2 Boss:
 *   BOSS: Dị Hợp Thể · Tam Nguyệt (Thanh Huyền + Chưởng Quỹ Chợ Đen + Trưởng Lão Tàng Kinh)
 */

import { zalgoify } from './unknownEngine';
import type { VfxKind } from './gameData';

export const SS2_ARENA_CENTER = { x: 1920, y: 1080 };
export const SS2_SPAWN = { x: 1920, y: 1620 };
export const SS2_BOSS_SPAWN = { x: 1920, y: 900 };
export const SS2_BASE_HP = 2_800_000;
export const SS2_CLEAR_STONES = 10_000_000;
export const SS2_CLEAR_JADE = 100_000;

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
  'Bạn bước qua Vết Nứt Tam Nguyệt khi cả ba NPC tại Sảnh Chính đã biến mất không dấu vết...',
  'Ba vệt dịch tím kéo lê trên mặt đất dẫn thẳng tới tế đàn cổ đang sôi sục dưới ba vầng Huyết Nguyệt khổng lồ.',
  'Từ bóng tối vang lên BA giọng nói quen thuộc — nhưng lại phát ra từ CÙNG MỘT CỔ HỌNG bị rách toác:',
  '"Đệ tử... khách quý... đạo hữu ơi... ĐỪNG LẠI GẦN... nó đã khâu da thịt bọn ta lại thành một rồi!!"',
  '[ROOT@KERNEL]: mount /dev/tam_nguyet :: 3_CONSCIOUSNESS_FUSED :: HEIGHT=18M :: NO_ESCAPE',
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
      'Một nửa gương mặt Trưởng Lão nhô ra từ vai phải khối thịt khổng lồ, đôi mắt đục ngầu rỉ máu tím...',
      '"Đệ tử... hơi thở ta sắp đứt rồi... ĐỪNG nghe giọng nói êm dịu phát ra từ ngực nó — chặt đứt kinh mạch cổ tay trái của ta đi! Giết phần thịt đang giữ ta lại!!"',
      'Nhưng từ giữa khối thịt, một giọng Trưởng Lão khác lại thì thầm dịu dàng: "Bình tĩnh... bỏ vũ khí xuống, vi sư sẽ truyền hết cấm thư Tàng Kinh cho ngươi..."',
    ],
    correctChoiceId: 'sever_elder_tendon',
    correctLabel: '⚔ Chém đứt dây thịt cổ tay trái — Giải thoát Trưởng Lão!',
    trapChoiceId: 'trust_calm_elder',
    trapLabel: '📜 Nghe lời giọng nói dịu dàng — Đứng yên nhận truyền công',
    rescueSuccessText:
      'XẸT!! Dây thịt tím đứt phựt! Linh hồn Trưởng Lão Tàng Kinh thoát khỏi vai phải khối thịt: "Đa tạ... coi chừng nó bắt đầu XÓA GIAO DIỆN CỦA NGƯƠI RỒI!!" (+25% HP)',
    trapFailText:
      'ĐÓ LÀ GIỌNG GIẢ CỦA DỊ HỢP THỂ!! Hàm thịt ngoạm lấy linh lực của ngươi! Khối thịt điên cuồng chuyển sang Phase 2!',
  },
  merchant: {
    npc: 'merchant',
    phaseLabel: 'PHASE 2 · KHẨU VỊ CHỢ ĐEN (33% HP)',
    npcName: 'Chưởng Quỹ Chợ Đen (Đang Bị Tiêu Hóa)',
    npcPortrait: '/assets/sprites/npc_merchant_portrait.png',
    bossPortrait: '/assets/sprites/tam_nguyet_maw_portrait.png',
    ambientLog: 'KERNEL_PANIC: /npc/merchant_hat.bin — 47_EYES_DETECTED inside skull.',
    pleaLines: [
      'Chiếc nón rơm rách nát rung bần bật trên vai trái quái vật. Hàm răng khổng lồ giữa bụng nó đang nhai nghiến từng bình thuốc nổ vỡ...',
      '"Khách quý... hắc hắc... ngươi muốn mua mạng mình giá bao nhiêu?! KHÔNG — TỈNH LẠI ĐI!! XÉ RÁCH CÁI NÓN RƠM TRÊN ĐẦU TA NGAY! BÊN DƯỚI TOÀN LÀ CON NGƯƠI ĐANG NHÌN TA!!"',
      'Giọng giả từ hàm răng cười vang: "Ta giảm giá 99% Tiên Đan... chỉ cần đưa tay vào miệng ta lấy..."',
    ],
    correctChoiceId: 'rip_merchant_hat',
    correctLabel: '🔥 Xé toạc chiếc nón rơm đầy mắt — Kéo Chưởng Quỹ ra ngoài!',
    trapChoiceId: 'reach_for_discount',
    trapLabel: '💰 Đưa tay vào khoang miệng lấy Tiên Đan miễn phí',
    rescueSuccessText:
      'RẮC!! Chiếc nón rơm cháy rụi thành tro tím! Chưởng Quỹ Chợ Đen bật văng ra: "Sống rồi... chạy đi... CÓ THỨ GÌ ĐÓ ĐỨNG SAU CON MẮT CỦA THANH HUYỀN!!" (+30% HP/MP)',
    trapFailText:
      'HÀM RĂNG KHÉP SẬP!! Một cái bẫy giao dịch bằng máu! Lõi Tam Nguyệt gầm rú thức tỉnh sang Phase 3!',
  },
  alchemist: {
    npc: 'alchemist',
    phaseLabel: 'HỒI KẾT · CẮT ĐỨT DÂY RỐI & GIẢI THOÁT THANH HUYỀN',
    npcName: 'Đan Sư Thanh Huyền (Đã Cắt Đứt Dây Rối)',
    npcPortrait: '/assets/sprites/npc_alchemist_portrait.png',
    bossPortrait: '/assets/sprites/tam_nguyet_eye_portrait.png',
    ambientLog: 'THE_ARCHITECT :: STRINGS_SEVERED :: RETREATING_TO_SS3_CORE...',
    pleaLines: [
      'Sáu sợi dây rối bóng tối đứt phựt. Hai bàn tay khổng lồ của Thế Lực Ẩn chậm rãi rút ngược vào khe nứt không gian. Thanh Huyền ngã quỵ giữa mảnh vỡ ánh trăng...',
      '"Đạo hữu... đan phương trường sinh vốn là cái bẫy của [Kẻ Biên Dịch]. Hắn đứng sau cả Unknown lẫn Tam Nguyệt — và hắn vừa ghi nhớ tên ngươi rồi..."',
      '"Cảm ơn ngươi đã phá vỡ xiềng xích cho cả ba bọn ta. Cầm lấy Mảnh Ký Ức & Vật Phẩm Ẩn này... và hãy chuẩn bị cho ngày hắn đích thân bước ra ở Tầng Mã Gốc (SS3)."',
    ],
    correctChoiceId: 'shatter_core_free_all',
    correctLabel: '🌕 Đập nát Hạch Tâm Tam Nguyệt — Giải thoát Thanh Huyền & Nhận Thưởng SS2',
    trapChoiceId: 'absorb_core_silently',
    trapLabel: '👁 Thu giữ mảnh lõi vào lòng bàn tay — Mang ký ức Tam Nguyệt trở về',
    rescueSuccessText:
      'HẠCH TÂM TAM NGUYỆT TAN RÃ! Cả 3 NPC được giải thoát — Danh hiệu [Kẻ Phá Xiềng Tam Nguyệt] & Kho Báu SS2 thuộc về bạn!',
    trapFailText:
      'Mảnh lõi lạnh ngắt thấm vào máu bạn... Cả 3 NPC đã được giải thoát — Bạn nhận toàn bộ Kho Báu SS2 & Dấu Ấn Thế Lực Ẩn (SS3)!',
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
  coopScaled?: boolean;
  lastBreath: boolean;
  lastBreathTriggered: boolean;
  phase2EnteredAt: number;
  fakeBrickTriggered: boolean;
  brickPauseUntil: number;
  freedNpcs: TamNguyetNpcId[];
  pendingDialogueNpc: TamNguyetNpcId | null;
  dialogueOpenedAt: number;
  resolvedDialogues: TamNguyetNpcId[];
  lastAttackAt: number;
  lastNpcSkillAt: number;
  lastSignatureAt: number;
  lastSpecialAt: number;
  lastKernelAt: number;
  lastSpeechAt: number;
  lastHitAt: number;
  spamHitCount: number;
  adaptedUntil: number;
  devourUntil: number;
  devourChompAt: number;
  devourChomped: boolean;
  novaChargeUntil: number;
  novaExplodeAt: number;
  novaOriginX: number;
  novaOriginY: number;
  // 360° Triple-Moon Execution Lasers
  laserActiveUntil: number;
  laserAngle: number;
  laserSpeed: number;
  laserReversed: boolean;
  laserReverseAt: number;
  lastLaserTickAt: number;
  // 3-NPC Synchronized Domain (Ngục Lò Tam Vị)
  safeZone: { x: number; y: number; radius: number; expiresAt: number } | null;
  lastSafeBurnAt: number;
  // Black Market Fake Healing Potions
  fakePotions: { id: string; x: number; y: number; expiresAt: number }[];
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
      lockHealMs?: number;
      pierceShield?: boolean;
      lifestealPct?: number;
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
      type: 'trigger_fake_brick';
      targetId: string;
      commandText: string;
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

/**
 * Balanced dynamic Max HP scaling: Tam Nguyệt remains a deadly multi-phase SS2 boss
 * without turning into a tedious HP sponge.
 */
export function computeTamNguyetMaxHp(playerCombatPower: number, playerEffectiveAtk = 20_000): number {
  const cp = Math.max(20_000, playerCombatPower || 20_000);
  const atk = Math.max(8_000, playerEffectiveAtk || 8_000);
  return Math.max(SS2_BASE_HP, Math.round(atk * 52 + cp * 5.2));
}

/**
 * Light anti-oneshot cap & mild adaptive carapace so players still experience all phases
 * and deadly mechanics while seeing crisp, rewarding HP drops on every hit.
 */
export function capTamNguyetIncomingDamage(
  rawAmount: number,
  bossMaxHp: number,
  brain: TamNguyetBrain,
  now: number
): number {
  if (now - brain.lastHitAt < 850) {
    brain.spamHitCount += 1;
    if (brain.spamHitCount >= 6) {
      brain.adaptedUntil = now + 2200;
      brain.spamHitCount = 0;
    }
  } else {
    brain.spamHitCount = 1;
  }
  brain.lastHitAt = now;

  let dmg = rawAmount;
  if (brain.adaptedUntil > now) {
    dmg = Math.round(dmg * 0.8);
  }
  const maxPct = brain.lastBreath ? 0.055 : brain.phase === 3 ? 0.04 : 0.048;
  const cap = Math.max(12000, Math.round(bossMaxHp * maxPct));
  return Math.max(25, Math.min(cap, Math.round(dmg * (brain.phase === 3 ? 0.88 : 0.95))));
}

export function createTamNguyetBrain(now: number, playerCombatPower: number): TamNguyetBrain {
  const powerTier = playerCombatPower >= 5_000_000 ? 3 : playerCombatPower >= 1_200_000 ? 2 : 1;
  return {
    phase: 1,
    lastBreath: false,
    lastBreathTriggered: false,
    phase2EnteredAt: 0,
    fakeBrickTriggered: false,
    brickPauseUntil: 0,
    freedNpcs: [],
    pendingDialogueNpc: null,
    dialogueOpenedAt: 0,
    resolvedDialogues: [],
    lastAttackAt: now + 1500,
    lastNpcSkillAt: now + 2900,
    lastSignatureAt: now + 4500,
    lastSpecialAt: now + 6800,
    lastKernelAt: now + 4200,
    lastSpeechAt: now + 2400,
    lastHitAt: 0,
    spamHitCount: 0,
    adaptedUntil: 0,
    devourUntil: 0,
    devourChompAt: 0,
    devourChomped: false,
    novaChargeUntil: 0,
    novaExplodeAt: 0,
    novaOriginX: SS2_BOSS_SPAWN.x,
    novaOriginY: SS2_BOSS_SPAWN.y,
    laserActiveUntil: 0,
    laserAngle: 0,
    laserSpeed: 0.95,
    laserReversed: false,
    laserReverseAt: 0,
    lastLaserTickAt: 0,
    safeZone: null,
    lastSafeBurnAt: 0,
    fakePotions: [],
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
    'TAM NGUYỆT: "ĐỪNG CHẠM VÀO THUỐC XANH!!"',
    'KERNEL: "0xDEAD :: ERASING_HUD_NODES..."',
  ],
  3: [
    'Thanh Huyền: "...CÓ BÀN TAY SAU LƯNG TA!!"',
    'THE ARCHITECT: "CON RỐI NÀY CHƯA ĐƯỢC PHÉP CHẾT."',
    'KERNEL: "sudo dd if=/dev/zero of=/dev/boot"',
    'TAM NGUYỆT: "HUYẾT NGUYỆT PHÁN QUYẾT 360°!!"',
  ],
};

function rollTamNguyetDamage(
  targetMaxHp: number,
  phase: 1 | 2 | 3,
  lastBreath: boolean,
  mult: number,
  powerTier: number
): { damage: number; tag: string } {
  // Strictly capped at 6M–7M max damage for endgame players (and <=12%–16% max HP for lower-HP players)
  const basePct = (0.045 + phase * 0.009 + (lastBreath ? 0.012 : 0) + powerTier * 0.003) * mult;
  const jitter = 0.9 + Math.random() * 0.2;
  const pctRaw = Math.round(targetMaxHp * basePct * jitter);
  const pctCap = Math.round(targetMaxHp * (lastBreath ? 0.16 : phase === 3 ? 0.14 : 0.12));
  const flatTarget = Math.round((4_900_000 + phase * 420_000 + (lastBreath ? 550_000 : 0)) * Math.min(1.15, 0.85 + mult * 0.18) * jitter);
  const flatCap = lastBreath ? 7_000_000 : phase === 3 ? 6_800_000 : 6_500_000;
  const dmg = Math.max(800, Math.min(flatCap, pctCap, Math.min(pctRaw, flatTarget)));
  const tag = lastBreath ? 'LAST BREATH!!' : mult >= 1.45 ? 'DỊ HỢP!!' : phase === 3 ? 'TAM NGUYỆT' : 'HỢP THỂ';
  return { damage: dmg, tag };
}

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

  // Pause combat fairly while the 1:1 Fake Brick / Boot Screen is playing (6.2s)!
  if (brain.brickPauseUntil > now) {
    boss.vx = 0;
    boss.vy = 0;
    return actions;
  }

  // Pause combat briefly while player is answering a Phase Rescue Dialogue (safety 24s)
  if (brain.pendingDialogueNpc) {
    if (now - brain.dialogueOpenedAt < 24_000) {
      boss.vx *= 0.8;
      boss.vy *= 0.8;
      brain.animState = brain.phase === 3 ? 'phase3_eye' : brain.phase === 2 ? 'phase2_torn' : 'phase1_idle';
      return actions;
    }
    brain.resolvedDialogues.push(brain.pendingDialogueNpc);
    brain.freedNpcs.push(brain.pendingDialogueNpc);
    if (brain.pendingDialogueNpc === 'elder') {
      brain.phase = 2;
      brain.phase2EnteredAt = now;
    } else if (brain.pendingDialogueNpc === 'merchant') {
      brain.phase = 3;
    }
    brain.pendingDialogueNpc = null;
  }

  let target = alive[0];
  let bestD = Infinity;
  for (const pl of alive) {
    const d = Math.hypot(pl.x - boss.x, pl.y - boss.y);
    if (d < bestD) {
      bestD = d;
      target = pl;
    }
  }

  // 0. Trigger 1:1 Fake Device Brick / Boot Logo once in Phase 2/3 (after ~19s in Phase 2 so Fullscreen is active!)
  if (
    !brain.fakeBrickTriggered &&
    brain.phase >= 2 &&
    brain.phase2EnteredAt > 0 &&
    now - brain.phase2EnteredAt >= 18_500 &&
    brain.laserActiveUntil <= now &&
    brain.novaChargeUntil <= now
  ) {
    brain.fakeBrickTriggered = true;
    brain.brickPauseUntil = now + 7300;
    const handle = target.username || target.name.replace(/\s+/g, '_').toLowerCase();
    actions.push({
      type: 'trigger_fake_brick',
      targetId: target.id,
      commandText: `sudo dd if=/dev/zero of=/dev/block/boot --target=@${handle} --force`,
    });
    return actions;
  }

  if (now - brain.lastAimJitterAt > 1050) {
    brain.lastAimJitterAt = now;
    brain.aimErrorAngle = (Math.random() - 0.5) * 0.22;
  }
  if (now - brain.lastStrafeFlipAt > 3200) {
    brain.lastStrafeFlipAt = now;
    brain.strafeSign = brain.strafeSign === 1 ? -1 : 1;
  }

  // Clean expired fake potions & safeZone
  brain.fakePotions = brain.fakePotions.filter((fp) => fp.expiresAt > now);
  if (brain.safeZone && brain.safeZone.expiresAt <= now) {
    brain.safeZone = null;
  }

  // Check if player stepped on a Black Market Fake Healing Potion!
  for (let i = brain.fakePotions.length - 1; i >= 0; i--) {
    const fp = brain.fakePotions[i];
    for (const pl of alive) {
      if (Math.hypot(pl.x - fp.x, pl.y - fp.y) <= 68) {
        brain.fakePotions.splice(i, 1);
        const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, brain.lastBreath, 1.35, brain.powerTier);
        actions.push({
          type: 'damage_player',
          targetId: pl.id,
          damage: hit.damage,
          tag: 'DƯỢC GIẢ · KHÓA HỒI MÁU!',
          vfxKind: 'tam_nguyet_fake_potion',
          color: '#22c55e',
          x: fp.x,
          y: fp.y,
          radius: 150,
          lockHealMs: 4500,
          pierceShield: true,
        });
        break;
      }
    }
  }

  // Check Ngục Lò Tam Vị (3-NPC Synchronized Domain outer-floor blood-alchemy burn!)
  if (brain.safeZone && now - brain.lastSafeBurnAt >= 800) {
    brain.lastSafeBurnAt = now;
    for (const pl of alive) {
      if (Math.hypot(pl.x - brain.safeZone.x, pl.y - brain.safeZone.y) > brain.safeZone.radius) {
        const burnDmg = Math.max(600, Math.min(3_500_000, Math.round(pl.maxHp * 0.045)));
        actions.push({
          type: 'damage_player',
          targetId: pl.id,
          damage: burnDmg,
          tag: 'NGỤC LÒ HỎA!!',
          vfxKind: 'tam_nguyet_furnace',
          color: '#ff245b',
          x: pl.x,
          y: pl.y,
          radius: 100,
          pierceShield: true,
        });
      }
    }
  }

  // Active 360° Triple-Moon Execution Lasers (Huyết Nguyệt Phán Quyết!)
  if (brain.laserActiveUntil > now) {
    if (brain.laserReverseAt > 0 && now >= brain.laserReverseAt && !brain.laserReversed) {
      brain.laserReversed = true;
      brain.laserSpeed = -brain.laserSpeed * 1.18;
      actions.push({
        type: 'whisper_text',
        text: zalgoify('⚠ ĐẢO CHIỀU HUYẾT QUANG!!', 2),
        x: boss.x,
        y: boss.y - 170,
        color: '#ff245b',
      });
    }
    brain.laserAngle += brain.laserSpeed * dtSec;
    brain.animState = brain.phase === 3 || brain.lastBreath ? 'phase3_overdrive' : 'phase2_torn';
    if (now - brain.lastLaserTickAt >= 420) {
      brain.lastLaserTickAt = now;
      for (const pl of alive) {
        const dx = pl.x - boss.x;
        const dy = pl.y - boss.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 60 && dist < 1150) {
          const pAng = Math.atan2(dy, dx);
          let hitBeam = false;
          for (let b = 0; b < 3; b++) {
            const bAng = brain.laserAngle + (b * Math.PI * 2) / 3;
            let diff = Math.abs(((pAng - bAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            const perp = Math.sin(diff) * dist;
            if (diff < Math.PI / 2 && perp <= 46) {
              hitBeam = true;
              break;
            }
          }
          if (hitBeam) {
            const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, brain.lastBreath, 1.38, brain.powerTier);
            actions.push({
              type: 'damage_player',
              targetId: pl.id,
              damage: hit.damage,
              tag: 'HUYẾT QUANG 360°!!',
              vfxKind: 'tam_nguyet_laser',
              color: '#ff245b',
              x: pl.x,
              y: pl.y,
              radius: 130,
              pierceShield: true,
              lifestealPct: brain.phase === 3 || brain.lastBreath ? 0.008 : 0,
            });
          }
        }
      }
    }
  }

  // 1. Resolve Pending Bùng Phát Hợp Thể Nova
  if (brain.novaExplodeAt > 0 && now >= brain.novaExplodeAt) {
    brain.novaExplodeAt = 0;
    brain.novaChargeUntil = 0;
    actions.push({
      type: 'vfx_only',
      vfxKind: 'tam_nguyet_nova',
      x: brain.novaOriginX,
      y: brain.novaOriginY,
      radius: 520,
      color: '#ff2e88',
      label: zalgoify('BÙNG PHÁT HỢP THỂ!!', 2),
    });
    for (const pl of alive) {
      if (Math.hypot(pl.x - brain.novaOriginX, pl.y - brain.novaOriginY) <= 505) {
        const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, brain.lastBreath, 1.95, brain.powerTier);
        actions.push({
          type: 'damage_player',
          targetId: pl.id,
          damage: hit.damage,
          tag: 'BÙNG PHÁT!!',
          vfxKind: 'tam_nguyet_nova',
          color: '#ff2e88',
          x: pl.x,
          y: pl.y,
          radius: 185,
          pierceShield: true,
          lifestealPct: brain.phase === 3 || brain.lastBreath ? 0.012 : 0,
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
      if (dist > 90 && dist < 680) {
        actions.push({
          type: 'damage_player',
          targetId: pl.id,
          damage: Math.max(150, Math.min(900_000, Math.round(pl.maxHp * 0.008))),
          tag: 'HÚT NUỐT',
          vfxKind: 'tam_nguyet_maw',
          color: '#d946ef',
          x: boss.x,
          y: boss.y,
          tx: pl.x,
          ty: pl.y,
          radius: 150,
          pullStrength: 82,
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
        radius: 340,
        color: '#ff2e88',
        label: 'NUỐT CHỬNG!!',
      });
      for (const pl of alive) {
        if (Math.hypot(pl.x - boss.x, pl.y - boss.y) <= 320) {
          const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, brain.lastBreath, 1.75, brain.powerTier);
          actions.push({
            type: 'damage_player',
            targetId: pl.id,
            damage: hit.damage,
            tag: 'NUỐT CHỬNG!!',
            vfxKind: 'tam_nguyet_maw',
            color: '#ff2e88',
            x: pl.x,
            y: pl.y,
            radius: 160,
            pierceShield: true,
            lifestealPct: 0.01,
          });
        }
      }
    }
  } else {
    const dx = target.x - boss.x;
    const dy = target.y - boss.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const tx = -uy * brain.strafeSign;
    const ty = ux * brain.strafeSign;

    const desiredRange = brain.lastBreath ? 250 : brain.phase === 3 ? 280 : 250;
    const maxSpeed = brain.lastBreath ? 265 : brain.phase === 3 ? 235 : brain.phase === 2 ? 205 : 175;
    let desVx = 0;
    let desVy = 0;

    if (brain.novaChargeUntil > now || brain.laserActiveUntil > now) {
      desVx = tx * maxSpeed * 0.25;
      desVy = ty * maxSpeed * 0.25;
    } else if (dist > desiredRange + 75) {
      desVx = (ux * 0.85 + tx * 0.42) * maxSpeed;
      desVy = (uy * 0.85 + ty * 0.42) * maxSpeed;
    } else if (dist < desiredRange - 95) {
      desVx = (-ux * 0.42 + tx * 0.84) * maxSpeed * 0.85;
      desVy = (-uy * 0.42 + ty * 0.84) * maxSpeed * 0.85;
    } else {
      desVx = tx * maxSpeed * 0.8;
      desVy = ty * maxSpeed * 0.8;
    }

    const blend = Math.min(1, dtSec * 4.8);
    boss.vx += (desVx - boss.vx) * blend;
    boss.vy += (desVy - boss.vy) * blend;
    const nextPos = clampToSs2Arena(boss.x + boss.vx * dtSec, boss.y + boss.vy * dtSec);
    boss.x = nextPos.x;
    boss.y = nextPos.y;

    if (now > brain.animUntil) {
      if (brain.novaChargeUntil > now || brain.lastBreath) {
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

  // 3. Eerie Whispers
  if (now - brain.lastSpeechAt >= 4800) {
    brain.lastSpeechAt = now;
    const pool = WHISPERS_BY_PHASE[brain.phase];
    const raw = pool[Math.floor(Math.random() * pool.length)];
    actions.push({
      type: 'whisper_text',
      text: zalgoify(raw, brain.phase === 3 ? 2 : 1),
      x: boss.x,
      y: boss.y - 240,
      color: brain.lastBreath ? '#ff245b' : '#e879f9',
    });
  }

  // 4. Deep Game Kernel Terminal Intrusion!
  if (brain.activeKernelCmd) {
    if (now >= brain.activeKernelCmd.executeAt) {
      const cmd = brain.activeKernelCmd;
      brain.activeKernelCmd = null;
      const tPl = alive.find((p) => p.id === cmd.targetId) || target;
      const handle = tPl.username || tPl.name.replace(/\s+/g, '_').toLowerCase();
      actions.push({
        type: 'kernel_cmd_execute',
        targetId: tPl.id,
        kind: cmd.kind,
        commandText: cmd.commandText,
        terminalLines: [
          `root@tam_nguyet_kernel:~# ${cmd.commandText}`,
          `[OK] hooked PID=@${handle} CP=${tPl.combatPower.toLocaleString('en-US')} HP=${Math.round(tPl.hp)}/${tPl.maxHp}`,
          brain.lastBreath
            ? `[THE_ARCHITECT] OVERRIDE :: LAST_BREATH :: STRINGS_LOCKED`
            : `[WARN] 3_NPC_CONSCIOUSNESS_OVERRIDE :: PHASE_${brain.phase}`,
        ],
        durationMs: cmd.kind === 'invert_controls' ? 3400 : cmd.kind === 'skill_tendril_lock' ? 3800 : 4400,
        drainMpPct: cmd.kind === 'market_blood_tax' ? 0.36 : undefined,
      });
    }
  } else {
    const kernelCd = brain.lastBreath ? 5800 : brain.phase === 3 ? 7200 : brain.phase === 2 ? 8600 : 10800;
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
                { kind: 'market_blood_tax', cmd: `market.tax --blood-contract --drain-mp=36% @${handle}` },
                { kind: 'skill_tendril_lock', cmd: `sudo chmod 000 /player/@${handle}/skills --tendrils=1` },
                { kind: 'invert_controls', cmd: `sys.invert_input --pid=@${handle} --ttl=3400ms` },
              ]
            : [
                { kind: 'invert_controls', cmd: `architect.hijack /dev/input/@${handle} --invert=1` },
                { kind: 'furnace_boil', cmd: `alchemy.boil /world/ss2/arena --temp=9999K @${handle}` },
                { kind: 'skill_tendril_lock', cmd: `sudo kill -STOP /player/@${handle}/skills` },
                { kind: 'hud_mem_spoof', cmd: `fs.mount /dev/tam_nguyet/os_panic --fatal` },
              ];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      brain.activeKernelCmd = {
        kind: pick.kind,
        commandText: pick.cmd,
        startedAt: now,
        executeAt: now + 1400,
        targetId: target.id,
      };
    }
  }

  // 5. ULTRA-SPECIAL MECHANICS: 360° Triple-Moon Lasers / Ngục Lò Tam Vị / Fake Healing Potions!
  const specialCd = brain.lastBreath ? 6800 : brain.phase === 3 ? 8200 : 9800;
  if (now - brain.lastSpecialAt >= specialCd && brain.laserActiveUntil <= now && brain.novaChargeUntil <= now && brain.devourUntil <= now) {
    brain.lastSpecialAt = now;
    const roll = Math.random();
    if (brain.phase === 1 || roll < 0.42) {
      // HUYẾT NGUYỆT PHÁN QUYẾT: 3 Rotating 360° Blood-Moon Lasers!
      brain.laserActiveUntil = now + (brain.lastBreath ? 4200 : 3400);
      brain.laserAngle = Math.atan2(target.y - boss.y, target.x - boss.x) + 0.55;
      brain.laserSpeed = (brain.lastBreath ? 1.38 : brain.phase === 3 ? 1.18 : 0.92) * (Math.random() < 0.5 ? 1 : -1);
      brain.laserReversed = false;
      brain.laserReverseAt = brain.phase === 3 || brain.lastBreath ? now + 1700 : 0;
      brain.lastLaserTickAt = now + 450; // Fair 450ms reaction windup!
      actions.push({
        type: 'whisper_text',
        text: zalgoify('🩸 HUYẾT NGUYỆT PHÁN QUYẾT — CHẠY VÒNG NÉ 3 TIA LASER!!', 2),
        x: boss.x,
        y: boss.y - 210,
        color: '#ff245b',
      });
    } else if (brain.phase >= 2 && roll < 0.72) {
      // LỌ DƯỢC GIẢ CHỢ ĐEN: Spawn 3 cursed green-violet fake potions!
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3 + Math.random() * 0.9;
        const pos = clampToSs2Arena(target.x + Math.cos(ang) * (155 + Math.random() * 110), target.y + Math.sin(ang) * (135 + Math.random() * 90));
        brain.fakePotions.push({ id: `fp_${now}_${i}`, x: pos.x, y: pos.y, expiresAt: now + 9500 });
      }
      actions.push({
        type: 'whisper_text',
        text: '🧪 CHƯỞNG QUỸ NÉM LỌ DƯỢC GIẢ — TUYỆT ĐỐI KHÔNG CHẠM VÀO!!',
        x: target.x,
        y: target.y - 90,
        color: '#4ade80',
      });
    } else {
      // NGỤC LÒ TAM VỊ: Golden Safe Sanctuary + Boiling Outer Arena + Devour Suction!
      const sPos = clampToSs2Arena(
        SS2_ARENA_CENTER.x + (Math.random() - 0.5) * 620,
        SS2_ARENA_CENTER.y + (Math.random() - 0.5) * 380
      );
      brain.safeZone = { x: sPos.x, y: sPos.y, radius: 215, expiresAt: now + 4800 };
      brain.lastSafeBurnAt = now + 1250; // 1.25s fair grace time to dash inside golden ring!
      actions.push({
        type: 'whisper_text',
        text: '🔥 NGỤC LÒ TAM VỊ — CHẠY NGAY VÀO VÒNG SÁNG VÀNG!!',
        x: sPos.x,
        y: sPos.y - 90,
        color: '#f5c451',
      });
    }
  }

  // 6. Fused 3-NPC Signature Attacks (Tàng Kinh / Chợ Đen / Thanh Huyền)
  const npcSkillCd = brain.lastBreath ? 2800 : brain.phase === 3 ? 3300 : 4100;
  if (now - brain.lastNpcSkillAt >= npcSkillCd && brain.devourUntil <= now && brain.novaChargeUntil <= now) {
    brain.lastNpcSkillAt = now;
    const baseAngle = Math.atan2(target.y - boss.y, target.x - boss.x) + brain.aimErrorAngle;
    if (!brain.freedNpcs.includes('elder') && Math.random() < 0.5) {
      for (const offset of [-0.36, 0, 0.36]) {
        const ang = baseAngle + offset;
        const fx = boss.x + Math.cos(ang) * 340;
        const fy = boss.y + Math.sin(ang) * 340;
        actions.push({
          type: 'vfx_only',
          vfxKind: 'tam_nguyet_sutra',
          x: boss.x,
          y: boss.y,
          tx: fx,
          ty: fy,
          radius: 150,
          color: '#f5c451',
          label: offset === 0 ? '📜 TÀNG KINH CẤM CHÚ' : undefined,
        });
        for (const pl of alive) {
          if (Math.hypot(pl.x - fx, pl.y - fy) <= 160) {
            const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, brain.lastBreath, 1.15, brain.powerTier);
            actions.push({
              type: 'damage_player',
              targetId: pl.id,
              damage: hit.damage,
              tag: 'CẤM CHÚ',
              vfxKind: 'tam_nguyet_sutra',
              color: '#f5c451',
              x: pl.x,
              y: pl.y,
              radius: 120,
            });
          }
        }
      }
    } else {
      for (let i = 0; i < (brain.phase === 3 || brain.lastBreath ? 4 : 3); i++) {
        const ang = baseAngle + (i - 1) * 0.58;
        const dc = 210 + i * 85;
        const cx = boss.x + Math.cos(ang) * dc;
        const cy = boss.y + Math.sin(ang) * dc;
        actions.push({
          type: 'vfx_only',
          vfxKind: 'tam_nguyet_furnace',
          x: cx,
          y: cy,
          radius: 165,
          color: '#ff4298',
          label: i === 0 ? '🔥 LÒ ĐAN LUYỆN NHÂN' : undefined,
        });
        for (const pl of alive) {
          if (Math.hypot(pl.x - cx, pl.y - cy) <= 160) {
            const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, brain.lastBreath, 1.25, brain.powerTier);
            actions.push({
              type: 'damage_player',
              targetId: pl.id,
              damage: hit.damage,
              tag: 'LÒ ĐAN HỎA',
              vfxKind: 'tam_nguyet_furnace',
              color: '#ff4298',
              x: pl.x,
              y: pl.y,
              radius: 125,
            });
          }
        }
      }
    }
  }

  // 7. Signature Sheet Skills (Nuốt Chửng / Bùng Phát Hợp Thể / Tam Ý Đồng Hình)
  const sigCd = brain.lastBreath ? 4600 : brain.phase === 3 ? 5400 : 6600;
  if (now - brain.lastSignatureAt >= sigCd && brain.devourUntil <= now && brain.novaChargeUntil <= now && brain.laserActiveUntil <= now) {
    brain.lastSignatureAt = now;
    const roll = Math.random();
    if ((brain.phase === 3 || brain.lastBreath) && roll < 0.45) {
      brain.novaChargeUntil = now + 2150;
      brain.novaExplodeAt = now + 2150;
      brain.novaOriginX = boss.x;
      brain.novaOriginY = boss.y;
      brain.animState = 'phase3_overdrive';
      brain.animUntil = now + 2300;
      actions.push({
        type: 'vfx_only',
        vfxKind: 'tam_nguyet_charge',
        x: boss.x,
        y: boss.y,
        radius: 510,
        color: '#ff2e88',
        label: '⚠ BÙNG PHÁT HỢP THỂ — CHẠY RA RÌA SÂN!!',
      });
    } else if (brain.phase >= 2 && roll < 0.82) {
      brain.devourUntil = now + 1600;
      brain.devourChompAt = now + 1380;
      brain.devourChomped = false;
      brain.animState = 'phase2_devour';
      brain.animUntil = now + 1650;
      actions.push({
        type: 'vfx_only',
        vfxKind: 'tam_nguyet_maw',
        x: boss.x,
        y: boss.y,
        radius: 310,
        color: '#e879f9',
        label: '🩸 NUỐT CHỬNG — LƯỚT RA KHỎI HÀM RĂNG!!',
      });
    } else {
      brain.animState = brain.phase === 3 ? 'phase3_overdrive' : brain.phase === 2 ? 'phase2_torn' : 'phase1_move';
      brain.animUntil = now + 950;
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3 + ((now * 0.001) % 6.28);
        actions.push({
          type: 'vfx_only',
          vfxKind: 'tam_nguyet_trinity',
          x: target.x + Math.cos(ang) * 260,
          y: target.y + Math.sin(ang) * 260,
          tx: target.x,
          ty: target.y,
          radius: 165,
          color: i === 0 ? '#f5c451' : i === 1 ? '#38bdf8' : '#e879f9',
          label: i === 0 ? '👁 TAM Ý ĐỒNG HÌNH!!' : undefined,
        });
      }
      for (const pl of alive) {
        if (Math.hypot(pl.x - target.x, pl.y - target.y) <= 155) {
          const hit = rollTamNguyetDamage(pl.maxHp, brain.phase, brain.lastBreath, 1.38, brain.powerTier);
          actions.push({
            type: 'damage_player',
            targetId: pl.id,
            damage: hit.damage,
            tag: 'TAM Ý',
            vfxKind: 'tam_nguyet_trinity',
            color: '#d946ef',
            x: pl.x,
            y: pl.y,
            radius: 145,
          });
        }
      }
    }
  }

  // 8. Basic Heavy Tendril Lash
  const atkCd = brain.lastBreath ? 1350 : brain.phase === 3 ? 1550 : 1950;
  if (now - brain.lastAttackAt >= atkCd && brain.devourUntil <= now && brain.novaChargeUntil <= now && brain.laserActiveUntil <= now) {
    brain.lastAttackAt = now;
    if (Math.hypot(target.x - boss.x, target.y - boss.y) <= 620) {
      const hit = rollTamNguyetDamage(target.maxHp, brain.phase, brain.lastBreath, 0.92, brain.powerTier);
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
        radius: 130,
      });
    }
  }

  return actions;
}
