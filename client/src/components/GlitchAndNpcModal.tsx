import React, { useEffect, useMemo, useState } from 'react';
import {
  CORRIDOR_GLITCH_DIALOGUE,
  NPC_DIALOGUES,
  UNKNOWN_INTRO_DIALOGUE,
  zalgoify,
  type NpcDialogueChoice,
} from '../../../shared/unknownEngine';

interface GlitchDialogueOverlayProps {
  phase: 'corridor_dialogue' | 'blackout' | 'boss_intro' | 'kicked_flash';
  kickedCommand?: string;
  onFinishCorridor: () => void;
  onFinishBossIntro: () => void;
}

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
  }, [phase]);

  // Rapidly mutate Zalgo characters & glitch bars every 85ms!
  useEffect(() => {
    if (phase === 'blackout') return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % 10000), 85);
    return () => window.clearInterval(id);
  }, [phase]);

  const currentRaw = lines[Math.min(lines.length - 1, lineIdx)] || 'wanna play smth?';
  const glitchedLine = useMemo(() => zalgoify(currentRaw, lineIdx === 0 ? 3 : 2), [currentRaw, lineIdx, tick]);
  const glitchedName = useMemo(
    () => zalgoify(tick % 7 === 0 ? 'E R R O R _ 4 0 4' : tick % 5 === 0 ? 'U N K N O W N' : 'Entity: Unknown', 2),
    [tick]
  );

  if (phase === 'blackout') {
    return (
      <div
        className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-black select-none"
        style={{ animation: 'fadeIn 0.25s ease-out' }}
      >
        <div
          className="text-xs tracking-[0.35em] uppercase text-purple-300/70"
          style={{ fontFamily: 'Silkscreen, monospace' }}
        >
          {zalgoify('LOADING NULL_SECTOR...', 1)}
        </div>
      </div>
    );
  }

  if (phase === 'kicked_flash') {
    return (
      <div className="fixed inset-0 z-[120] pointer-events-none flex flex-col items-center justify-center bg-black/85">
        <div
          className="px-6 py-4 border-2 border-fuchsia-500 bg-black text-center shadow-[0_0_40px_rgba(232,68,255,0.65)]"
          style={{
            transform: `translate(${((tick * 13) % 7) - 3}px, ${((tick * 7) % 5) - 2}px)`,
            fontFamily: 'Silkscreen, monospace',
          }}
        >
          <div className="text-fuchsia-400 text-xs mb-1">SYSTEM TERMINAL · OVERRIDE</div>
          <div className="text-white text-base font-bold">{kickedCommand || '/kick @player'}</div>
          <div className="text-rose-400 text-xs mt-1">{zalgoify('CONNECTION TERMINATED', 2)}</div>
        </div>
      </div>
    );
  }

  const handleAdvance = () => {
    if (lineIdx + 1 < lines.length) {
      setLineIdx((i) => i + 1);
    } else if (phase === 'corridor_dialogue') {
      onFinishCorridor();
    } else {
      onFinishBossIntro();
    }
  };

  // Random glitch slice overlays across the whole screen
  const tearBars = [0, 1, 2, 3, 4].map((i) => {
    const top = ((tick * 37 + i * 21) % 92) + 2;
    const h = 4 + ((tick + i * 3) % 14);
    const shift = (((tick * 19 + i * 11) % 26) - 13) * (phase === 'corridor_dialogue' ? 1.4 : 0.7);
    const bg = i % 2 === 0 ? 'rgba(220, 44, 168, 0.22)' : 'rgba(66, 232, 255, 0.2)';
    return (
      <div
        key={i}
        className="pointer-events-none absolute left-0 right-0"
        style={{ top: `${top}%`, height: `${h}px`, background: bg, transform: `translateX(${shift}px)` }}
      />
    );
  });

  return (
    <div
      onClick={handleAdvance}
      className="fixed inset-0 z-[115] flex flex-col justify-end items-center p-3 sm:p-6 cursor-pointer select-none"
      style={{
        background:
          phase === 'corridor_dialogue'
            ? 'radial-gradient(circle at center, rgba(22,8,38,0.68) 0%, rgba(3,1,8,0.94) 100%)'
            : 'linear-gradient(180deg, rgba(16,4,30,0.18) 0%, rgba(6,2,14,0.72) 100%)',
      }}
    >
      {/* Full-screen CRT scanline & RGB glitch tears */}
      <div
        className="pointer-events-none fixed inset-0 opacity-35"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 3px)',
        }}
      />
      {tearBars}

      {/* Center glitch warning watermark during corridor meltdown */}
      {phase === 'corridor_dialogue' && (
        <div
          className="pointer-events-none absolute top-[18%] text-center px-4"
          style={{
            transform: `translate(${((tick * 11) % 9) - 4}px, ${((tick * 5) % 7) - 3}px)`,
            textShadow: '-3px 0 #ff2e88, 3px 0 #38e8ff',
          }}
        >
          <div className="text-2xl sm:text-4xl font-bold text-purple-200 tracking-widest">
            {zalgoify('ERR // 0xDEAD_VOID', 2)}
          </div>
        </div>
      )}

      {/* New Pixel-Glitch Dialogue Box */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          handleAdvance();
        }}
        className="relative w-full max-w-2xl border-2 border-purple-400 bg-[#090512]/95 p-3 sm:p-4 shadow-[0_0_32px_rgba(192,84,255,0.45)]"
        style={{
          boxShadow: `${((tick % 3) - 1) * 2}px 0 0 rgba(255,46,136,0.7), ${((tick % 3) - 1) * -2}px 0 0 rgba(56,232,255,0.7), 0 0 28px rgba(168,85,247,0.5)`,
        }}
      >
        <div className="flex items-start gap-3">
          {/* Unknown Glitch Portrait */}
          <div className="relative shrink-0 w-16 h-16 sm:w-20 sm:h-20 border-2 border-fuchsia-400/80 bg-[#140a24] overflow-hidden">
            <img
              src="/assets/sprites/unknown_portrait.png"
              alt="Unknown"
              className="w-full h-full object-contain"
              style={{
                imageRendering: 'pixelated',
                transform: `translate(${tick % 4 === 0 ? 2 : tick % 4 === 2 ? -2 : 0}px, 0)`,
                filter: tick % 6 === 0 ? 'hue-rotate(35deg) contrast(1.4)' : 'none',
              }}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span
                className="text-xs sm:text-sm font-bold text-fuchsia-300 truncate"
                style={{ textShadow: '1px 0 #ff2e88, -1px 0 #38e8ff' }}
              >
                {glitchedName}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 border border-purple-500/60 text-purple-300 bg-purple-950/60">
                HP: NaN
              </span>
            </div>

            {/* Jumping Zalgo Main Text */}
            <div
              className="min-h-[54px] sm:min-h-[64px] text-base sm:text-lg leading-relaxed text-purple-100 break-words py-1"
              style={{
                textShadow: '1px 0 rgba(255,46,136,0.85), -1px 0 rgba(56,232,255,0.85)',
              }}
            >
              {glitchedLine}
            </div>

            <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-purple-500/30">
              <span className="text-[10px] text-purple-400/80">
                [{lineIdx + 1}/{lines.length}] · Nhấn để tiếp tục
              </span>
              <div className="flex items-center gap-2">
                {phase === 'boss_intro' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFinishBossIntro();
                    }}
                    className="px-2.5 py-1 text-[11px] border border-purple-400/50 bg-purple-950/70 text-purple-200 hover:bg-purple-800/70"
                  >
                    Chiến ngay
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAdvance();
                  }}
                  className="px-3 py-1 text-xs font-bold border border-fuchsia-400 bg-fuchsia-900/60 text-white hover:bg-fuchsia-700/70"
                >
                  {lineIdx + 1 < lines.length ? 'Tiếp ▶' : phase === 'corridor_dialogue' ? 'BƯỚC VÀO...' : 'ĐỐI ĐẦU!'}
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
  onClose: () => void;
  onOpenModal: (modal: 'congphap' | 'luyendan' | 'market') => void;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({ npcId, onClose, onOpenModal }) => {
  const tree = NPC_DIALOGUES[npcId];
  const [nodeId, setNodeId] = useState<string>(() => {
    if (!tree) return 'root';
    return Math.random() < tree.randomFearChance ? tree.fearStartNode : tree.startNode;
  });
  const [shownChars, setShownChars] = useState(0);
  const [glitchTick, setGlitchTick] = useState(0);

  const node = tree?.nodes[nodeId] || tree?.nodes.root;
  const fullText = node?.text || '';

  useEffect(() => {
    setShownChars(0);
  }, [nodeId, npcId]);

  useEffect(() => {
    if (shownChars >= fullText.length) return;
    const t = window.setTimeout(() => setShownChars((c) => Math.min(fullText.length, c + 3)), 18);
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
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/55 p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xl border-2 bg-[#11162a]/95 p-3 sm:p-4 shadow-2xl ${
          isTerrified
            ? 'border-purple-400 shadow-[0_0_28px_rgba(192,84,255,0.45)]'
            : isNervous
              ? 'border-amber-400/90'
              : 'border-[#5c78b8]'
        }`}
      >
        {/* Header with remade NPC Portrait */}
        <div className="flex items-start gap-3">
          <div
            className={`shrink-0 w-16 h-16 sm:w-20 sm:h-20 border-2 overflow-hidden bg-[#1a223d] ${
              isTerrified ? 'border-fuchsia-400' : 'border-amber-300/80'
            }`}
            style={{
              transform: isTerrified ? `translate(${(glitchTick % 3) - 1}px, 0)` : undefined,
            }}
          >
            <img
              src={tree.portrait}
              alt={tree.npcName}
              className="w-full h-full object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm sm:text-base font-bold text-amber-300 flex items-center gap-1.5">
                  <span>{tree.npcName}</span>
                  {isTerrified && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-purple-950 border border-fuchsia-400/80 text-fuchsia-300 animate-pulse">
                      RUN SỢ
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">{tree.title}</div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-2 py-0.5 text-xs border border-slate-600 bg-slate-800/80 text-slate-300 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Dialogue Text */}
            <div
              onClick={() => setShownChars(fullText.length)}
              className="mt-2 min-h-[64px] text-xs sm:text-sm leading-relaxed text-slate-100 bg-[#0a0e1d]/80 border border-slate-700/70 p-2.5 cursor-pointer"
            >
              {fullText.slice(0, shownChars)}
              {shownChars < fullText.length && <span className="animate-pulse text-amber-300">▌</span>}
              {shownChars >= fullText.length && node.glitchWord && (
                <div
                  className="mt-1.5 text-xs text-fuchsia-300 font-mono"
                  style={{ textShadow: '1px 0 #ff2e88, -1px 0 #38e8ff' }}
                >
                  » {glitchTick % 2 === 0 ? node.glitchWord : zalgoify(node.glitchWord.replace(/[\u0300-\u036f]/g, ''), 2)}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Choices */}
        <div className="mt-3 grid grid-cols-1 gap-1.5">
          {node.choices.map((ch, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleChoice(ch)}
              className={`w-full text-left px-3 py-2 text-xs sm:text-sm border transition-colors ${
                ch.action === 'open_gongfa' || ch.action === 'open_alchemy' || ch.action === 'open_market'
                  ? 'border-amber-400/80 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 font-bold'
                  : ch.creepyHint
                    ? 'border-purple-400/70 bg-purple-950/50 text-purple-200 hover:bg-purple-900/60'
                    : 'border-slate-600/80 bg-slate-800/60 text-slate-200 hover:bg-slate-700/70'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
