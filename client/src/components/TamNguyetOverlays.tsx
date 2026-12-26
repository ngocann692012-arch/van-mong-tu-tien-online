import React, { useEffect, useMemo, useState } from 'react';
import {
  SS2_INTRO_DIALOGUE,
  TAM_NGUYET_RESCUE_DIALOGUES,
  type TamNguyetNpcId,
} from '../../../shared/tamNguyetEngine';
import { zalgoify } from '../../../shared/unknownEngine';
import { sfx } from '../utils/sfx';

interface Ss2IntroOverlayProps {
  onEnter: () => void;
  onCancel: () => void;
}

export const Ss2IntroOverlay: React.FC<Ss2IntroOverlayProps> = ({ onEnter, onCancel }) => {
  const [idx, setIdx] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    sfx.tamNguyetPhase();
    let alive = true;
    let timer = 0;
    const step = () => {
      if (!alive) return;
      setTick((t) => (t + 1) % 9999);
      timer = window.setTimeout(step, Math.random() < 0.25 ? 70 : 145);
    };
    timer = window.setTimeout(step, 90);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  const raw = SS2_INTRO_DIALOGUE[Math.min(SS2_INTRO_DIALOGUE.length - 1, idx)];
  const display = useMemo(() => (idx >= 3 ? zalgoify(raw, idx === 4 ? 2 : 1) : raw), [raw, idx, tick]);
  const isLast = idx >= SS2_INTRO_DIALOGUE.length - 1;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 148,
        background: tick % 11 === 0 ? 'rgba(42, 4, 22, 0.94)' : 'rgba(5, 1, 10, 0.93)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      <div
        className="px-box"
        style={{
          maxWidth: 660,
          width: '100%',
          background: 'linear-gradient(180deg, #16031c 0%, #09010e 100%)',
          borderColor: tick % 4 === 0 ? '#ff245b' : '#c026d3',
          boxShadow: '0 0 38px rgba(255, 36, 91, 0.42), inset 0 0 28px rgba(138, 30, 128, 0.35)',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img
            src="/assets/sprites/tam_nguyet_portrait.png"
            alt="Tam Nguyệt"
            style={{
              width: 86,
              height: 86,
              imageRendering: 'pixelated',
              border: '2px solid #ff245b',
              background: '#08010d',
              transform: tick % 6 === 0 ? 'translate(-2px, 1px)' : 'none',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 10, fontFamily: 'monospace', color: '#ff5286', letterSpacing: 1 }}>
              ⚠ WARNING 17+ · SS2 PSYCHOLOGICAL HORROR SECTOR
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#fae8ff', textShadow: '2px 0 #ff245b, -2px 0 #22d3ee' }}>
              {zalgoify('DỊ HỢP THỂ · TAM NGUYỆT', 1)}
            </div>
            <div style={{ fontSize: 11, color: '#f0abfc', marginTop: 2 }}>
              Thanh Huyền × Chưởng Quỹ Chợ Đen × Trưởng Lão Tàng Kinh
            </div>
          </div>
        </div>

        <div
          style={{
            minHeight: 88,
            background: '#07010b',
            border: '2px solid #5a1848',
            padding: '12px 14px',
            fontSize: 14,
            lineHeight: 1.55,
            color: idx >= 3 ? '#ff85b3' : '#f5d0fe',
            fontFamily: idx === 4 ? 'monospace' : 'inherit',
          }}
        >
          {display}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="px-btn"
            style={{ fontSize: 11, opacity: 0.78 }}
            onClick={() => {
              sfx.click();
              onCancel();
            }}
          >
            Rút lui khỏi vết nứt
          </button>
          <button
            className="px-btn glitch-btn-shattered"
            style={{ fontSize: 13, padding: '8px 16px' }}
            onClick={() => {
              if (!isLast) {
                sfx.glitchDialogueChar();
                setIdx((v) => v + 1);
              } else {
                sfx.tamNguyetRoar();
                onEnter();
              }
            }}
          >
            {isLast ? '🌑 BƯỚC VÀO HUYẾT NGUYỆT CHI GIỚI (SS2)' : 'Tiếp tục lắng nghe ▶'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface TamNguyetPhaseDialogueModalProps {
  npc: TamNguyetNpcId;
  onChoose: (npc: TamNguyetNpcId, choiceId: string) => void;
}

export const TamNguyetPhaseDialogueModal: React.FC<TamNguyetPhaseDialogueModalProps> = ({ npc, onChoose }) => {
  const def = TAM_NGUYET_RESCUE_DIALOGUES[npc];
  const [tick, setTick] = useState(0);
  const [chosen, setChosen] = useState(false);

  useEffect(() => {
    setChosen(false);
    sfx.tamNguyetPhase();
    let alive = true;
    let timer = 0;
    const step = () => {
      if (!alive) return;
      setTick((t) => (t + 1) % 9999);
      timer = window.setTimeout(step, Math.random() < 0.28 ? 60 : 140);
    };
    timer = window.setTimeout(step, 70);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [npc]);

  const jitterX = tick % 5 === 0 ? ((tick % 3) - 1) * 3 : 0;
  const swapOrder = useMemo(() => npc === 'merchant', [npc]);

  const choices = [
    { id: def.correctChoiceId, label: def.correctLabel, isTrap: false },
    { id: def.trapChoiceId, label: def.trapLabel, isTrap: true },
  ];
  if (swapOrder) choices.reverse();

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 152,
        background: tick % 9 === 0 ? 'rgba(54, 4, 24, 0.88)' : 'rgba(8, 1, 14, 0.86)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        className="px-box"
        style={{
          maxWidth: 680,
          width: '100%',
          background: 'linear-gradient(180deg, #1a0420 0%, #07010c 100%)',
          borderColor: tick % 3 === 0 ? '#ff245b' : '#d946ef',
          boxShadow: '0 0 42px rgba(255, 36, 91, 0.52), -3px 0 0 #22d3ee, 3px 0 0 #ff245b',
          padding: 14,
          transform: `translateX(${jitterX}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#ff5286', fontFamily: 'monospace' }}>
            🩸 {def.phaseLabel}
          </span>
          <span style={{ fontSize: 10, color: '#67ffcb', fontFamily: 'monospace' }}>
            {def.ambientLog}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative', width: 76, height: 76, flexShrink: 0, border: '2px solid #f0abfc', background: '#0c0314', overflow: 'hidden' }}>
            <img
              src={def.npcPortrait}
              alt={def.npcName}
              style={{
                width: '100%',
                height: '100%',
                imageRendering: 'pixelated',
                filter: tick % 4 === 0 ? 'contrast(1.5) saturate(1.8) hue-rotate(-25deg)' : 'contrast(1.15)',
              }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#ffe4f6' }}>{def.npcName}</div>
            <div style={{ fontSize: 11, color: '#e879f9' }}>
              Hãy đọc kỹ lời cầu cứu thật và tránh cái bẫy giọng nói của Dị Hợp Thể!
            </div>
          </div>
          <img
            src={def.bossPortrait}
            alt="Tam Nguyệt"
            style={{
              width: 84,
              height: 68,
              objectFit: 'cover',
              imageRendering: 'pixelated',
              border: '2px solid #ff245b',
              background: '#05010a',
              flexShrink: 0,
            }}
          />
        </div>

        <div
          style={{
            background: '#06010a',
            border: '2px solid #5e1545',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            fontSize: 13,
            lineHeight: 1.5,
            color: '#f5d0fe',
          }}
        >
          {def.pleaLines.map((line, i) => (
            <div key={i} style={{ color: i === 1 ? '#ffe28a' : i === 2 ? '#ff6ea8' : '#d8b4fe' }}>
              {i === 2 && tick % 5 === 0 ? zalgoify(line, 1) : line}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {choices.map((c) => (
            <button
              key={c.id}
              disabled={chosen}
              className="px-btn"
              style={{
                justifyContent: 'flex-start',
                textAlign: 'left',
                padding: '10px 12px',
                fontSize: 13,
                background: '#1c0626',
                borderColor: '#ff3ea5',
                color: '#fff1fa',
              }}
              onClick={() => {
                if (chosen) return;
                setChosen(true);
                sfx.tamNguyetRoar();
                onChoose(npc, c.id);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface KernelLogEntry {
  id: string;
  commandText: string;
  lines: string[];
  kind: string;
  expiresAt: number;
}

interface TamNguyetKernelTerminalOverlayProps {
  logs: KernelLogEntry[];
  controlsInverted: boolean;
}

export const TamNguyetKernelTerminalOverlay: React.FC<TamNguyetKernelTerminalOverlayProps> = ({
  logs,
  controlsInverted,
}) => {
  if (logs.length === 0 && !controlsInverted) return null;
  return (
    <div
      style={{
        position: 'fixed',
        top: 64,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 132,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        width: 'min(92vw, 520px)',
      }}
    >
      {controlsInverted && (
        <div
          className="glitch-btn-shattered"
          style={{
            padding: '5px 14px',
            fontSize: 12,
            fontWeight: 700,
            color: '#ff5286',
            letterSpacing: 1,
          }}
        >
          ⚠ KERNEL_HIJACK: ĐẢO NGƯỢC ĐIỀU KHIỂN (INPUT INVERTED)!
        </div>
      )}
      {logs.slice(-2).map((entry) => (
        <div
          key={entry.id}
          style={{
            width: '100%',
            background: 'rgba(5, 2, 10, 0.90)',
            border: '2px solid #ff245b',
            boxShadow: '-2px 0 0 #22d3ee, 2px 0 0 #ff245b',
            padding: '6px 10px',
            fontFamily: 'monospace',
            fontSize: 11,
            lineHeight: 1.38,
            color: '#67ffcb',
          }}
        >
          <div style={{ color: '#ff5286', fontWeight: 700, fontSize: 10, marginBottom: 2 }}>
            [ROOT@TAM_NGUYET_KERNEL // ACCESS_LEVEL=0]
          </div>
          {entry.lines.map((ln, idx) => (
            <div key={idx} style={{ color: idx === 0 ? '#67ffcb' : idx === 1 ? '#f5d0fe' : '#ff6ea8', wordBreak: 'break-word' }}>
              {ln}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

export type ErasableHudId =
  | 'top_right'
  | 'chat'
  | 'side_docks'
  | 'zone_banner'
  | 'admin_bar'
  | 'bottom_pill'
  | 'player_card'
  | 'boss_banner';

export type EraseAnimMode = 'stretch' | 'warp';
export type EraseNodeState = 'alive' | 'erasing' | 'deleted';

const SS2_ERASE_SEQUENCE: { id: ErasableHudId; minPhase: 2 | 3; delayMs: number; mode: EraseAnimMode; path: string }[] = [
  { id: 'top_right', minPhase: 2, delayMs: 2200, mode: 'stretch', path: '/ui/hud/minimap_currencies.tsx' },
  { id: 'chat', minPhase: 2, delayMs: 6200, mode: 'warp', path: '/ui/hud/chat_dock.tsx' },
  { id: 'side_docks', minPhase: 2, delayMs: 10200, mode: 'stretch', path: '/ui/hud/menu_docks.tsx' },
  { id: 'zone_banner', minPhase: 2, delayMs: 14000, mode: 'warp', path: '/ui/hud/zone_quest_banner.tsx' },
  { id: 'admin_bar', minPhase: 2, delayMs: 17500, mode: 'stretch', path: '/ui/hud/admin_bar.tsx' },
  { id: 'bottom_pill', minPhase: 2, delayMs: 20500, mode: 'warp', path: '/ui/hud/cultivate_pill.tsx' },
  { id: 'player_card', minPhase: 3, delayMs: 2800, mode: 'stretch', path: '/ui/hud/avatar_status_card.tsx' },
  { id: 'boss_banner', minPhase: 3, delayMs: 7600, mode: 'warp', path: '/ui/hud/boss_hp_header.tsx' },
];

/**
 * Progressive UI Erasure Engine driven by code-conflict DOM mutation races.
 * Starting at Phase 2, Tam Nguyet deletes HUD panels one by one using violent stretch or warp
 * conflict glitches until ONLY movement, attack, skills, and quick-heal remain!
 */
export function useSs2UiErasure(
  active: boolean,
  phase: number,
  onKernelEraseLog?: (cmd: string, lines: string[]) => void
) {
  const [states, setStates] = useState<Record<ErasableHudId, EraseNodeState>>({
    top_right: 'alive',
    chat: 'alive',
    side_docks: 'alive',
    zone_banner: 'alive',
    admin_bar: 'alive',
    bottom_pill: 'alive',
    player_card: 'alive',
    boss_banner: 'alive',
  });
  const [conflictTick, setConflictTick] = useState(0);
  const [erasingModes, setErasingModes] = useState<Partial<Record<ErasableHudId, EraseAnimMode>>>({});
  const logRef = React.useRef(onKernelEraseLog);
  logRef.current = onKernelEraseLog;

  // Reset cleanly whenever leaving SS2 or before Phase 2
  useEffect(() => {
    if (!active || phase < 2) {
      setStates({
        top_right: 'alive',
        chat: 'alive',
        side_docks: 'alive',
        zone_banner: 'alive',
        admin_bar: 'alive',
        bottom_pill: 'alive',
        player_card: 'alive',
        boss_banner: 'alive',
      });
      setErasingModes({});
    }
  }, [active, phase < 2]);

  // Schedule progressive deletions for Phase 2 & Phase 3 items
  useEffect(() => {
    if (!active || phase < 2) return;
    const timers: number[] = [];
    for (const item of SS2_ERASE_SEQUENCE) {
      if (phase < item.minPhase) continue;
      const startTimer = window.setTimeout(() => {
        setStates((prev) => {
          if (prev[item.id] !== 'alive') return prev;
          sfx.tamNguyetTerminal();
          const cmd = `sudo rm -rf ${item.path} --mode=${item.mode.toUpperCase()}_CONFLICT`;
          logRef.current?.(cmd, [
            `root@tam_nguyet_kernel:~# ${cmd}`,
            `[CONFLICT] DOM_PTR_COLLISION -> ${item.mode === 'stretch' ? 'AXIS_STRETCH_OVERFLOW' : 'VERTEX_WARP_SHATTER'}`,
            `[GONE] Node ${item.id} erased from viewport.`,
          ]);
          setErasingModes((m) => ({ ...m, [item.id]: item.mode }));
          const finishTimer = window.setTimeout(() => {
            setStates((cur) => ({ ...cur, [item.id]: 'deleted' }));
          }, 1150);
          timers.push(finishTimer);
          return { ...prev, [item.id]: 'erasing' };
        });
      }, item.delayMs);
      timers.push(startTimer);
    }
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [active, phase]);

  // Rapid irregular conflict-race clock ONLY while any panel is actively 'erasing'
  const anyErasing = Object.values(states).some((s) => s === 'erasing');
  useEffect(() => {
    if (!anyErasing) return;
    let alive = true;
    let timer = 0;
    const step = () => {
      if (!alive) return;
      setConflictTick((v) => (v + 1) % 999);
      timer = window.setTimeout(step, 34 + Math.floor(Math.random() * 42));
    };
    timer = window.setTimeout(step, 36);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [anyErasing]);

  const getEraseBinding = (id: ErasableHudId): { hidden: boolean; className: string; style: React.CSSProperties } => {
    const st = states[id];
    if (st === 'deleted') {
      return { hidden: true, className: '', style: {} };
    }
    if (st === 'erasing') {
      const mode = erasingModes[id] || 'stretch';
      const jitterX = (((conflictTick * 17 + id.length * 7) % 19) - 9);
      const jitterY = (((conflictTick * 13 + id.length * 5) % 13) - 6);
      const cTop = (conflictTick * 29) % 45;
      const cBot = (conflictTick * 19) % 30;
      return {
        hidden: false,
        className: mode === 'stretch' ? 'ui-conflict-erasing-stretch' : 'ui-conflict-erasing-warp',
        style: {
          pointerEvents: 'none',
          filter:
            conflictTick % 2 === 0
              ? 'contrast(2.6) saturate(2.5) hue-rotate(42deg)'
              : 'invert(0.24) contrast(2.2) hue-rotate(-38deg)',
          boxShadow: `-4px 0 0 #22d3ee, 4px 0 0 #ff245b`,
          clipPath:
            conflictTick % 3 === 0
              ? `polygon(0 ${cTop}%, 100% 0%, 100% ${100 - cBot}%, 0 100%)`
              : undefined,
          marginLeft: jitterX,
          marginTop: jitterY,
        },
      };
    }
    return { hidden: false, className: '', style: {} };
  };

  return { states, getEraseBinding };
}

interface LastBreathOverlayProps {
  architectName: string;
  quote: string;
  onDone: () => void;
}

export const LastBreathOverlay: React.FC<LastBreathOverlayProps> = ({ architectName, quote, onDone }) => {
  const [tick, setTick] = useState(0);
  const doneRef = React.useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    sfx.tamNguyetRoar();
    const t = window.setTimeout(() => doneRef.current(), 3800);
    const iv = window.setInterval(() => setTick((v) => v + 1), 70);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 149,
        pointerEvents: 'none',
        background:
          tick % 5 === 0
            ? 'radial-gradient(circle at center, rgba(120, 4, 38, 0.56) 0%, rgba(4, 0, 8, 0.90) 80%)'
            : 'radial-gradient(circle at center, rgba(45, 2, 26, 0.35) 0%, rgba(3, 0, 7, 0.84) 82%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        textAlign: 'center',
      }}
    >
      <div
        className="px-box"
        style={{
          maxWidth: 640,
          width: '100%',
          background: 'rgba(8, 1, 14, 0.95)',
          borderColor: tick % 2 === 0 ? '#ff1454' : '#e879f9',
          boxShadow: '0 0 46px rgba(255, 20, 84, 0.65), -4px 0 0 #22d3ee, 4px 0 0 #ff1454',
          padding: '16px 20px',
          transform: `translate(${tick % 3 === 0 ? -2 : 2}px, ${tick % 4 === 0 ? 1 : -1}px)`,
        }}
      >
        <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#ff5286', letterSpacing: 2, marginBottom: 6 }}>
          ⚠ PHASE 3 · SANS LAST BREATH OVERRIDE · HP RESTORED (28%)
        </div>
        <div
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: '#fff1f8',
            textShadow: '-2px 0 #22d3ee, 2px 0 #ff1454',
            marginBottom: 8,
          }}
        >
          {zalgoify(architectName, 1)}
        </div>
        <div style={{ fontSize: 15, color: '#ffd6e7', lineHeight: 1.5, fontStyle: 'italic' }}>
          &ldquo;{quote}&rdquo;
        </div>
      </div>
    </div>
  );
};


