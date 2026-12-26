import React, { useEffect, useMemo, useState } from 'react';
import {
  CORRIDOR_GLITCH_DIALOGUE,
  NPC_DIALOGUES,
  UNKNOWN_INTRO_DIALOGUE,
  zalgoify,
  type NpcDialogueChoice,
} from '../../../shared/unknownEngine';
import { sfx } from '../utils/sfx';

interface GlitchDialogueOverlayProps {
  phase: 'corridor_dialogue' | 'blackout' | 'boss_intro' | 'kicked_flash' | 'key_pickup_freeze' | 'clone_split_flash';
  kickedCommand?: string;
  onFinishCorridor: () => void;
  onFinishBossIntro: () => void;
}

const CRASH_LOGS = [
  'Uncaught RangeError: worldX=7582.14 exceeds WORLD_WIDTH(3840)',
  '    at GameCanvas.renderFrame (GameCanvas.tsx:1204:19)',
  '    at GameWorldDO.resolveEntity (worker.js:4096:12)',
  'FATAL: heap_ptr 0x00007FF9A4E0 corrupted [entity.hp = NaN]',
  'WARN: DOM.hudBuffer.melt() — UI integrity 0x00%',
  'ERR_CONFLICT_OVERRIDE: unknown process hijacked render loop',
];

const CORRUPT_BTN_NEXT = ['T13P_0x7F ▶', 'N3XT_ERR >>', '??_C0NT_??', '0x01▶▶NaN'];
const CORRUPT_BTN_ENTER = ['NUL_ENT3R_▓', 'BƯ0C_V4O_0xFF', '??_VOID_??', '>>_0xDEAD_<<'];
const CORRUPT_BTN_FIGHT = ['F1GHT_NaN!!', 'D0I_D4U_0x00', 'ERR_ST4RT_▓', '??_RUN_??'];

export const GlitchDialogueOverlay: React.FC<GlitchDialogueOverlayProps> = ({
  phase,
  kickedCommand,
  onFinishCorridor,
  onFinishBossIntro,
}) => {
  const lines = phase === 'corridor_dialogue' ? CORRIDOR_GLITCH_DIALOGUE : UNKNOWN_INTRO_DIALOGUE;
  const [lineIdx, setLineIdx] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setLineIdx(0);
    if (phase === 'corridor_dialogue' || phase === 'boss_intro') {
      sfx.glitchDialogueOpen();
    } else if (phase === 'kicked_flash' || phase === 'clone_split_flash') {
      sfx.unknownCmd();
    } else if (phase === 'key_pickup_freeze') {
      sfx.unknownFlee();
    }
  }, [phase]);

  // Irregular real-crash stutter clock (alternating quick bursts & micro-freezes) + chaotic databent micro-glitches
  useEffect(() => {
    if (phase === 'blackout') return;
    let alive = true;
    let timer = 0;
    const step = () => {
      if (!alive) return;
      setTick((t) => (t + 1) % 10000);
      if ((phase === 'corridor_dialogue' || phase === 'boss_intro') && Math.random() < 0.085) {
        sfx.glitchDialogueChar();
      }
      const nextMs = Math.random() < 0.24 ? 220 : 48 + Math.floor(Math.random() * 64);
      timer = window.setTimeout(step, nextMs);
    };
    timer = window.setTimeout(step, 55);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [phase]);

  const currentRaw = lines[Math.min(lines.length - 1, lineIdx)] || 'wanna play smth?';
  const glitchedLine = useMemo(() => zalgoify(currentRaw, lineIdx === 0 ? 3 : 2), [currentRaw, lineIdx, tick]);
  const glitchedName = useMemo(
    () => zalgoify(tick % 5 === 0 ? 'ERR_0x0000' : tick % 3 === 0 ? 'U_N_K_N_O_W_N' : 'Entity: Unknown', 2),
    [tick]
  );
  const brokenBtnLabel = useMemo(() => {
    if (lineIdx + 1 < lines.length) {
      return zalgoify(CORRUPT_BTN_NEXT[tick % CORRUPT_BTN_NEXT.length], 2);
    }
    if (phase === 'corridor_dialogue') {
      return zalgoify(CORRUPT_BTN_ENTER[tick % CORRUPT_BTN_ENTER.length], 3);
    }
    return zalgoify(CORRUPT_BTN_FIGHT[tick % CORRUPT_BTN_FIGHT.length], 3);
  }, [lineIdx, lines.length, phase, tick]);

  const brokenSkipLabel = useMemo(
    () => zalgoify(tick % 2 === 0 ? 'SK1P_0x??' : '>>_NaN_<<', 2),
    [tick]
  );

  if (phase === 'blackout') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 140,
          background: '#000000',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
        }}
      >
        <div
          style={{
            fontFamily: 'monospace',
            fontSize: 13,
            letterSpacing: 3,
            color: 'rgba(216, 180, 254, 0.72)',
          }}
        >
          {zalgoify('REMOUNTING SECTOR // NULL_MAP...', 1)}
        </div>
      </div>
    );
  }

  if (phase === 'key_pickup_freeze') {
    const jx = ((tick * 19) % 13) - 6;
    const jy = ((tick * 13) % 11) - 5;
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 145,
          pointerEvents: 'auto',
          background: tick % 4 === 0 ? 'rgba(0,0,0,0.88)' : 'rgba(18, 4, 28, 0.42)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          className="glitch-btn-shattered"
          style={{
            padding: '16px 26px',
            textAlign: 'center',
            transform: `translate(${jx}px, ${jy}px) skewX(${(tick % 5) - 2}deg)`,
          }}
        >
          <div style={{ fontSize: 11, color: '#f5c451', marginBottom: 4 }}>
            {zalgoify('ITEM_INTERCEPT :: SS2_KEY_0x7FFF', 1)}
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#67ffcb' }}>
            {zalgoify('🔑 CHÌA KHÓA SS2 — TELEPORT_ERR!', 2)}
          </div>
          <div style={{ fontSize: 11, color: '#ff52a8', marginTop: 6 }}>
            {zalgoify('FRAME_LOCK 1000ms -> SECT_HALL...', 1)}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'clone_split_flash') {
    const jx = ((tick * 19) % 13) - 6;
    const jy = ((tick * 11) % 9) - 4;
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 142,
          pointerEvents: 'none',
          background: tick % 4 === 0 ? 'rgba(0,0,0,0.92)' : 'rgba(14, 3, 24, 0.62)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          className="glitch-btn-shattered"
          style={{
            padding: '16px 26px',
            textAlign: 'center',
            transform: `translate(${jx}px, ${jy}px) skewX(${(tick % 5) - 2}deg)`,
          }}
        >
          <div style={{ fontSize: 11, color: '#22d3ee', marginBottom: 6 }}>
            ROOT TERMINAL · 2 PLAYERS DETECTED :: CLONE_FORK()
          </div>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#67ffcb' }}>
            {`> ${kickedCommand || '/clone --split @player'}`}
          </div>
          <div style={{ fontSize: 12, color: '#f0abfc', marginTop: 6 }}>
            {zalgoify('PHÂN THÂN THÀNH CÔNG — ĐÃ TÁCH VÀO KHÔNG GIAN RIÊNG!', 2)}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'kicked_flash') {
    const jx = ((tick * 17) % 11) - 5;
    const jy = ((tick * 11) % 9) - 4;
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 140,
          pointerEvents: 'none',
          background: tick % 5 === 0 ? 'rgba(0,0,0,0.95)' : 'rgba(6,2,10,0.68)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          className="glitch-btn-shattered"
          style={{
            padding: '16px 24px',
            textAlign: 'center',
            transform: `translate(${jx}px, ${jy}px)`,
          }}
        >
          <div style={{ fontSize: 11, color: '#ff6ba8', marginBottom: 6 }}>ROOT TERMINAL · SESSION OVERRIDE</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#67ffcb' }}>{`> ${kickedCommand || '/kick @player'}`}</div>
          <div style={{ fontSize: 12, color: '#ff4260', marginTop: 6 }}>{zalgoify('SOCKET_DISCONNECTED (0xNaN)', 2)}</div>
        </div>
      </div>
    );
  }

  const handleAdvance = () => {
    if (lineIdx + 1 < lines.length) {
      sfx.glitchDialogueChar();
      setLineIdx((i) => i + 1);
    } else if (phase === 'corridor_dialogue') {
      sfx.glitchDialogueOpen();
      onFinishCorridor();
    } else {
      sfx.unknownCmd();
      onFinishBossIntro();
    }
  };

  const jitterX = tick % 3 === 0 ? (((tick * 13) % 13) - 6) : 0;
  const jitterY = tick % 4 === 0 ? (((tick * 7) % 9) - 4) : 0;
  const boxSkew = tick % 5 === 0 ? (((tick * 3) % 7) - 3) : -0.6;
  const flickerInvert = tick % 11 === 0;

  return (
    <div
      onClick={handleAdvance}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 135,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '12px 10px 18px',
        cursor: 'pointer',
        userSelect: 'none',
        background:
          phase === 'corridor_dialogue'
            ? tick % 10 === 0
              ? 'rgba(0, 0, 0, 0.88)'
              : 'rgba(4, 2, 8, 0.34)'
            : 'linear-gradient(180deg, rgba(6,2,12,0.14) 0%, rgba(12,2,20,0.72) 100%)',
      }}
    >
      {/* Top Engine Crash Console Dump */}
      <div
        style={{
          alignSelf: 'flex-start',
          maxWidth: 'min(540px, 94vw)',
          background: 'rgba(4, 5, 10, 0.9)',
          border: '1px solid rgba(255, 46, 136, 0.72)',
          padding: '7px 10px',
          fontFamily: 'monospace',
          fontSize: 10,
          lineHeight: 1.42,
          color: '#ff6b86',
          transform: `translate(${-jitterX}px, ${jitterY}px) skewX(${-boxSkew}deg)`,
          pointerEvents: 'none',
        }}
      >
        {CRASH_LOGS.slice(0, Math.min(CRASH_LOGS.length, 3 + (tick % 4))).map((ln, idx) => (
          <div key={idx} style={{ color: idx === 3 ? '#f5d0fe' : idx === 5 ? '#67ffcb' : '#ff6b86' }}>
            {idx % 2 === 1 && tick % 2 === 0 ? zalgoify(ln, 1) : ln}
          </div>
        ))}
      </div>

      {/* Completely Shattered / Melting Dialogue Box (NOTHING intact!) */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          handleAdvance();
        }}
        style={{
          position: 'relative',
          width: 'min(670px, 96vw)',
          background: flickerInvert
            ? 'linear-gradient(180deg, #2b063d 0%, #09020f 100%)'
            : 'linear-gradient(180deg, rgba(16, 4, 26, 0.97) 0%, rgba(5, 2, 10, 0.98) 100%)',
          border: `3px solid ${tick % 3 === 0 ? '#ff2e88' : '#c084fc'}`,
          padding: '12px 14px',
          transform: `translate(${jitterX}px, ${jitterY}px) skewX(${boxSkew}deg)`,
          boxShadow:
            '-4px 0 0 rgba(255,46,136,0.85), 4px 0 0 rgba(56,232,255,0.75), 0 12px 0 rgba(70,8,92,0.82), 0 0 34px rgba(192,84,255,0.55)',
          clipPath:
            tick % 4 === 0
              ? 'polygon(0 2%, 38% 0, 41% 6%, 62% 0, 100% 3%, 99% 68%, 95% 74%, 100% 97%, 68% 95%, 64% 100%, 0 98%, 2% 48%, 0 42%)'
              : 'polygon(1% 0, 100% 2%, 98% 54%, 100% 60%, 99% 100%, 36% 97%, 32% 100%, 0 96%, 0 28%, 3% 22%)',
        }}
      >
        {/* Dripping liquid-glitch melt strip hanging off bottom of dialogue box */}
        <div
          style={{
            position: 'absolute',
            left: 10,
            right: 10,
            bottom: -10,
            height: 10,
            background:
              'repeating-linear-gradient(90deg, #d946ef 0 8px, transparent 8px 18px, #ff2e88 18px 24px, transparent 24px 40px)',
            opacity: 0.9,
            pointerEvents: 'none',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <div
            style={{
              width: 64,
              height: 64,
              flexShrink: 0,
              border: '2px solid #ff2e88',
              background: '#12051f',
              overflow: 'hidden',
              transform: `skewY(${tick % 2 === 0 ? -3 : 3}deg)`,
            }}
          >
            <img
              src="/assets/sprites/unknown_portrait.png"
              alt="Unknown"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                imageRendering: 'pixelated',
                transform: `translate(${tick % 3 === 0 ? 4 : tick % 3 === 1 ? -4 : 0}px, ${tick % 4 === 0 ? 2 : -1}px) scale(${tick % 6 === 0 ? 1.15 : 1})`,
                filter: tick % 5 === 0 ? 'invert(0.9) hue-rotate(90deg)' : 'contrast(1.35)',
              }}
            />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#f5d0fe',
                  textShadow: '2px 0 #ff2e88, -2px 0 #38e8ff',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {glitchedName}
              </span>
              <span
                style={{
                  fontSize: 10,
                  fontFamily: 'monospace',
                  padding: '2px 6px',
                  border: '1px solid #ff2e88',
                  background: '#1a062e',
                  color: '#fda4af',
                  flexShrink: 0,
                  transform: `rotate(${tick % 2 === 0 ? -3 : 3}deg)`,
                }}
              >
                {zalgoify('HP: NaN', 1)}
              </span>
            </div>

            {/* Jumping Zalgo Nonsense + Corrupted Speech */}
            <div
              style={{
                minHeight: 52,
                fontSize: 15,
                lineHeight: 1.5,
                color: '#f3e8ff',
                wordBreak: 'break-word',
                padding: '4px 0',
                textShadow: '2px 0 rgba(255,46,136,0.9), -2px 0 rgba(56,232,255,0.9)',
                transform: `translateX(${tick % 2 === 0 ? 1 : -2}px)`,
              }}
            >
              {glitchedLine}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginTop: 8,
                paddingTop: 8,
                borderTop: '2px dashed rgba(255, 46, 136, 0.55)',
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  fontFamily: 'monospace',
                  color: '#d8b4fe',
                  textShadow: '1px 0 #ff2e88',
                }}
              >
                {zalgoify(`[0x0${lineIdx + 1}/0x0${lines.length}] :: NULL_PTR`, 1)}
              </span>

              {/* SHATTERED / CORRUPTED BUTTONS (No clean intact buttons!) */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {phase === 'boss_intro' && (
                  <button
                    type="button"
                    className="glitch-btn-shattered"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFinishBossIntro();
                    }}
                    style={{
                      padding: '5px 10px',
                      fontSize: 11,
                      cursor: 'pointer',
                      transform: `rotate(${tick % 3 === 0 ? -4 : 2}deg) translateY(${tick % 2 === 0 ? 1 : -1}px)`,
                    }}
                  >
                    {brokenSkipLabel}
                  </button>
                )}
                <button
                  type="button"
                  className="glitch-btn-shattered"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAdvance();
                  }}
                  style={{
                    padding: '6px 14px',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    transform: `rotate(${tick % 2 === 0 ? 3 : -3}deg) skewX(${(tick % 5) - 2}deg)`,
                  }}
                >
                  {brokenBtnLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface NpcDialogueModalProps {
  npcId: 'npc_elder' | 'npc_alchemist' | 'npc_merchant';
  canEnterSs2?: boolean;
  canRitualSs2?: boolean;
  vanishedNpcs?: ('elder' | 'merchant' | 'alchemist')[];
  witnessedArchitect?: boolean;
  onTriggerNpcVanish?: (npc: 'elder' | 'merchant' | 'alchemist') => void;
  onOpenSs2Intro?: () => void;
  onClose: () => void;
  onOpenModal: (modal: 'congphap' | 'luyendan' | 'market') => void;
}

const RITUAL_PROMPTS: Record<'npc_elder' | 'npc_alchemist' | 'npc_merchant', { id: 'elder' | 'alchemist' | 'merchant'; label: string }> = {
  npc_elder: { id: 'elder', label: '🩸 [Nghi Thức Tam Nguyệt] "Vì sao giọng ngài giống hệt Chưởng Quỹ?"' },
  npc_merchant: { id: 'merchant', label: '🩸 [Nghi Thức Tam Nguyệt] "Bên dưới nón rơm... có bao nhiêu con mắt?"' },
  npc_alchemist: { id: 'alchemist', label: '🩸 [Nghi Thức Tam Nguyệt] "Thanh Huyền... trong lò đan đang nấu thứ gì?"' },
};

const ARCHITECT_TRAUMA_LINES: Record<'npc_elder' | 'npc_alchemist' | 'npc_merchant', string> = {
  npc_elder: '⚠️ [Hậu Chấn SS2]: "Đa tạ ngươi đã chặt đứt dây rối... nhưng ta vẫn nghe tiếng gõ phím của [Kẻ Biên Dịch] vang vọng từ Tầng Mã Gốc (SS3)."',
  npc_merchant: '⚠️ [Hậu Chấn SS2]: "Khách quý... từ hôm thoát khỏi khối thịt đó, ta không dám đội nón rơm vào ban đêm nữa. Quầy Đổi Thưởng SS1/SS2 luôn mở sẵn cho ngươi!"',
  npc_alchemist: '⚠️ [Hậu Chấn SS2]: "Đạo hữu... bàn tay khổng lồ sau lưng Tam Nguyệt đã khắc tên ngươi rồi. Hãy giữ kỹ Vật Phẩm Ẩn (?) trước khi SS3 mở cửa."',
};

/**
 * Bottom RPG Visual-Novel Dialogue Bar (matching Entity Unknown's bottom dialogue layout!)
 * - Left/Main: Pixel NPC Portrait + Name/Mood + Typewriter Dialogue Box
 * - Right Side (Right next to dialogue box): Choice buttons stacked cleanly
 * - Responsive & synchronized for both mobile portrait/landscape and desktop!
 */
export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  npcId,
  canEnterSs2 = false,
  canRitualSs2 = false,
  vanishedNpcs = [],
  witnessedArchitect = false,
  onTriggerNpcVanish,
  onOpenSs2Intro,
  onClose,
  onOpenModal,
}) => {
  const tree = NPC_DIALOGUES[npcId];
  const [nodeId, setNodeId] = useState<string>(() => {
    if (!tree) return 'root';
    return Math.random() < tree.randomFearChance ? tree.fearStartNode : tree.startNode;
  });
  const [shownChars, setShownChars] = useState(0);
  const [glitchTick, setGlitchTick] = useState(0);
  const [vpW, setVpW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1024));

  useEffect(() => {
    const onResize = () => setVpW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const node = tree?.nodes[nodeId] || tree?.nodes.root;
  const fullText = node?.text || '';
  const isMobile = vpW <= 860;
  const isCompact = vpW <= 540;

  useEffect(() => {
    setShownChars(0);
  }, [nodeId, npcId]);

  useEffect(() => {
    if (shownChars >= fullText.length) return;
    const t = window.setTimeout(() => setShownChars((c) => Math.min(fullText.length, c + 3)), 15);
    return () => window.clearTimeout(t);
  }, [shownChars, fullText]);

  useEffect(() => {
    if (node?.mood !== 'terrified' && !node?.glitchWord) return;
    const id = window.setInterval(() => setGlitchTick((v) => (v + 1) % 1000), 120);
    return () => window.clearInterval(id);
  }, [node?.mood, node?.glitchWord]);

  if (!tree || !node) return null;

  const isTerrified = node.mood === 'terrified';
  const isNervous = node.mood === 'nervous';

  const handleChoice = (ch: NpcDialogueChoice) => {
    if (ch.action === 'open_gongfa') {
      onClose();
      onOpenModal('congphap');
    } else if (ch.action === 'open_alchemy') {
      onClose();
      onOpenModal('luyendan');
    } else if (ch.action === 'open_market') {
      onClose();
      onOpenModal('market');
    } else if (ch.action === 'next' && ch.nextNode) {
      setNodeId(ch.nextNode);
    } else {
      onClose();
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'linear-gradient(180deg, rgba(4, 7, 16, 0.08) 0%, rgba(4, 7, 16, 0.56) 72%, rgba(4, 7, 16, 0.78) 100%)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        padding: isMobile ? '8px 6px 10px' : '14px 16px 18px',
      }}
    >
      {/* Bottom Dialogue Dock: Dialogue Box on Left + Choice Buttons right NEXT TO IT on Right */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(880px, 98vw)',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: isCompact ? 5 : isMobile ? 7 : 10,
        }}
      >
        {/* LEFT / MAIN: Entity-Unknown-Style Pixel Dialogue Box */}
        <div
          className="px-box"
          onClick={() => {
            if (shownChars < fullText.length) setShownChars(fullText.length);
          }}
          style={{
            flex: 1,
            minWidth: 0,
            background: isTerrified ? 'rgba(18, 8, 30, 0.96)' : 'rgba(13, 19, 36, 0.96)',
            borderColor: isTerrified ? '#e85cff' : isNervous ? '#f5c451' : '#5c78b8',
            borderWidth: 3,
            padding: isCompact ? '8px 9px' : isMobile ? '9px 11px' : '12px 14px',
            boxShadow: isTerrified
              ? '0 0 28px rgba(200, 92, 255, 0.48)'
              : '0 8px 28px rgba(0, 0, 0, 0.75)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: isCompact ? 7 : 11 }}>
            {/* Remade Pixel NPC Portrait */}
            <div
              style={{
                width: isCompact ? 48 : isMobile ? 56 : 72,
                height: isCompact ? 48 : isMobile ? 56 : 72,
                flexShrink: 0,
                border: `2px solid ${isTerrified ? '#e85cff' : '#f5c451'}`,
                background: '#172038',
                overflow: 'hidden',
                transform: isTerrified ? `translate(${(glitchTick % 3) - 1}px, 0)` : undefined,
              }}
            >
              <img
                src={tree.portrait}
                alt={tree.npcName}
                style={{ width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' }}
              />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: isCompact ? 12 : isMobile ? 13 : 15,
                      fontWeight: 700,
                      color: '#f5c451',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {tree.npcName}
                  </span>
                  {isTerrified && (
                    <span
                      style={{
                        fontSize: 9,
                        padding: '1px 5px',
                        background: '#2a0a36',
                        border: '1px solid #e85cff',
                        color: '#f5d0fe',
                        flexShrink: 0,
                      }}
                    >
                      RUN SỢ
                    </span>
                  )}
                </div>
                {!isCompact && (
                  <span style={{ fontSize: 10, color: '#9aa8c7', flexShrink: 0 }}>{tree.title.split('·')[0].trim()}</span>
                )}
              </div>

              <div
                style={{
                  minHeight: isCompact ? 56 : isMobile ? 62 : 70,
                  maxHeight: isMobile ? 105 : 130,
                  overflowY: 'auto',
                  fontSize: isCompact ? 11.5 : isMobile ? 12.5 : 14,
                  lineHeight: 1.5,
                  color: '#eef3ff',
                  background: '#0a0e1b',
                  border: '1px solid #2b385e',
                  padding: isCompact ? '6px 7px' : '8px 10px',
                }}
              >
                {fullText.slice(0, shownChars)}
                {shownChars < fullText.length && <span style={{ color: '#f5c451' }}>▌</span>}
                {witnessedArchitect && shownChars >= fullText.length && (
                  <div style={{ marginTop: 6, fontSize: isCompact ? 10.5 : 11.5, color: '#ff85b3', borderTop: '1px dashed #6b21a8', paddingTop: 5 }}>
                    {ARCHITECT_TRAUMA_LINES[npcId]}
                  </div>
                )}
                {node.glitchWord && shownChars >= fullText.length && (
                  <span
                    style={{
                      display: 'inline-block',
                      marginLeft: 6,
                      fontFamily: 'monospace',
                      fontSize: isCompact ? 11 : 12,
                      color: '#e85cff',
                      textShadow: '1px 0 #ff2e88, -1px 0 #38e8ff',
                    }}
                  >
                    [{glitchTick % 2 === 0 ? node.glitchWord : zalgoify(node.glitchWord.replace(/[^\x20-\x7E]/g, ''), 2)}]
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE: Choice Buttons Stacked Right Next To The Dialogue Box! */}
        <div
          style={{
            width: isCompact ? '38%' : isMobile ? 195 : 250,
            maxWidth: isCompact ? 168 : 260,
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: isCompact ? 4 : 6,
            justifyContent: 'flex-end',
          }}
        >
          {node.choices.map((ch, idx) => {
            const isPrimary = ch.action === 'open_gongfa' || ch.action === 'open_alchemy' || ch.action === 'open_market';
            const isCreepy = Boolean(ch.creepyHint);
            return (
              <button
                key={idx}
                type="button"
                className={`px-btn ${isPrimary ? 'px-btn-gold' : isCreepy ? 'px-btn-purple' : ''}`}
                onClick={() => handleChoice(ch)}
                style={{
                  width: '100%',
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  padding: isCompact ? '6px 7px' : isMobile ? '7px 9px' : '9px 12px',
                  fontSize: isCompact ? 10.5 : isMobile ? 11.5 : 13,
                  lineHeight: 1.25,
                  borderColor: isPrimary ? '#ffe28a' : isCreepy ? '#d946ef' : '#4a5a85',
                  background: isPrimary
                    ? undefined
                    : isCreepy
                      ? 'rgba(42, 12, 62, 0.96)'
                      : 'rgba(14, 20, 38, 0.96)',
                  color: isPrimary ? '#1a1204' : isCreepy ? '#f5d0fe' : '#eef3ff',
                  whiteSpace: 'normal',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.65)',
                }}
              >
                {ch.label}
              </button>
            );
          })}
          {canRitualSs2 && onTriggerNpcVanish && !vanishedNpcs.includes(RITUAL_PROMPTS[npcId].id) && (
            <button
              type="button"
              className="px-btn glitch-btn-shattered"
              onClick={() => {
                sfx.tamNguyetRoar();
                onClose();
                onTriggerNpcVanish(RITUAL_PROMPTS[npcId].id);
              }}
              style={{
                width: '100%',
                justifyContent: 'flex-start',
                textAlign: 'left',
                padding: isCompact ? '6px 7px' : isMobile ? '7px 9px' : '9px 12px',
                fontSize: isCompact ? 10 : isMobile ? 11 : 12.5,
                lineHeight: 1.25,
                whiteSpace: 'normal',
                borderColor: '#ff245b',
              }}
            >
              {RITUAL_PROMPTS[npcId].label}
            </button>
          )}
          {canEnterSs2 && onOpenSs2Intro && (
            <button
              type="button"
              className="px-btn glitch-btn-shattered"
              onClick={() => {
                sfx.tamNguyetPhase();
                onClose();
                onOpenSs2Intro();
              }}
              style={{
                width: '100%',
                justifyContent: 'flex-start',
                textAlign: 'left',
                padding: isCompact ? '6px 7px' : isMobile ? '7px 9px' : '9px 12px',
                fontSize: isCompact ? 10 : isMobile ? 11 : 12.5,
                lineHeight: 1.25,
                whiteSpace: 'normal',
              }}
            >
              🌑 [Admin Quick] Vào thẳng Huyết Nguyệt SS2
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
