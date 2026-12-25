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

const CRASH_LOGS = [
  'Uncaught RangeError: worldX=7491.82 exceeds WORLD_WIDTH(3840)',
  '    at GameCanvas.renderFrame (GameCanvas.tsx:1182:19)',
  '    at GameWorldDO.resolveEntity (worker.js:4096:12)',
  'FATAL: heap_ptr 0x00007FF9A4E0 corrupted [entity.hp = NaN]',
  'WARN: WebGL/2D framebuffer sync lost — retrying...',
  'ERR_CONFLICT_OVERRIDE: unknown process hijacked render loop',
];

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

  // Irregular real-crash stutter clock (alternating quick bursts & micro-freezes)
  useEffect(() => {
    if (phase === 'blackout') return;
    let alive = true;
    let timer = 0;
    const step = () => {
      if (!alive) return;
      setTick((t) => (t + 1) % 10000);
      const nextMs = Math.random() < 0.2 ? 210 : 55 + Math.floor(Math.random() * 65);
      timer = window.setTimeout(step, nextMs);
    };
    timer = window.setTimeout(step, 65);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [phase]);

  const currentRaw = lines[Math.min(lines.length - 1, lineIdx)] || 'wanna play smth?';
  const glitchedLine = useMemo(() => zalgoify(currentRaw, lineIdx === 0 ? 3 : 2), [currentRaw, lineIdx, tick]);
  const glitchedName = useMemo(
    () => zalgoify(tick % 6 === 0 ? 'ERR_0x0000' : tick % 4 === 0 ? 'UNKNOWN' : 'Entity: Unknown', 2),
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
          style={{
            padding: '16px 24px',
            border: '2px solid #ff2e88',
            background: '#040509',
            fontFamily: 'monospace',
            textAlign: 'center',
            transform: `translate(${jx}px, ${jy}px)`,
            boxShadow: '0 0 36px rgba(255,46,136,0.55)',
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
      setLineIdx((i) => i + 1);
    } else if (phase === 'corridor_dialogue') {
      onFinishCorridor();
    } else {
      onFinishBossIntro();
    }
  };

  const jitterX = tick % 5 === 0 ? (((tick * 13) % 9) - 4) : 0;
  const jitterY = tick % 7 === 0 ? (((tick * 7) % 5) - 2) : 0;
  const flickerInvert = phase === 'corridor_dialogue' && tick % 13 === 0;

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
        padding: '14px 12px 20px',
        cursor: 'pointer',
        userSelect: 'none',
        background:
          phase === 'corridor_dialogue'
            ? tick % 11 === 0
              ? 'rgba(0, 0, 0, 0.85)'
              : 'rgba(4, 2, 8, 0.34)'
            : 'linear-gradient(180deg, rgba(6,2,12,0.12) 0%, rgba(6,2,12,0.68) 100%)',
      }}
    >
      {/* Authentic Engine Crash Console Dump at top-left during corridor crash */}
      {phase === 'corridor_dialogue' ? (
        <div
          style={{
            alignSelf: 'flex-start',
            maxWidth: 'min(540px, 94vw)',
            background: 'rgba(4, 5, 10, 0.88)',
            border: '1px solid rgba(255, 66, 96, 0.65)',
            padding: '8px 10px',
            fontFamily: 'monospace',
            fontSize: 11,
            lineHeight: 1.45,
            color: '#ff6b86',
            transform: `translate(${-jitterX}px, ${jitterY}px)`,
            pointerEvents: 'none',
          }}
        >
          {CRASH_LOGS.slice(0, Math.min(CRASH_LOGS.length, 3 + (tick % 4))).map((ln, idx) => (
            <div key={idx} style={{ color: idx === 3 ? '#f5d0fe' : idx === 5 ? '#67ffcb' : '#ff6b86' }}>
              {idx === 3 && tick % 3 === 0 ? zalgoify(ln, 1) : ln}
            </div>
          ))}
        </div>
      ) : (
        <div />
      )}

      {/* Pixel-Glitch Dialogue Box (pure inline styles — works 100% with pixel.css!) */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          handleAdvance();
        }}
        className="px-box"
        style={{
          width: 'min(640px, 95vw)',
          background: flickerInvert ? '#1e0b2b' : 'rgba(7, 4, 14, 0.96)',
          borderColor: tick % 4 === 0 ? '#ff2e88' : '#c084fc',
          borderWidth: 3,
          padding: '12px 14px',
          transform: `translate(${jitterX}px, ${jitterY}px)`,
          boxShadow: '0 0 28px rgba(0, 0, 0, 0.85), 0 0 18px rgba(192, 84, 255, 0.45)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div
            style={{
              width: 68,
              height: 68,
              flexShrink: 0,
              border: '2px solid #e85cff',
              background: '#12081e',
              overflow: 'hidden',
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
                transform: `translate(${tick % 3 === 0 ? 2 : tick % 3 === 1 ? -2 : 0}px, 0)`,
                filter: tick % 6 === 0 ? 'invert(0.85)' : 'none',
              }}
            />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#f5d0fe',
                  textShadow: '1px 0 #ff2e88, -1px 0 #38e8ff',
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
                  border: '1px solid #a855f7',
                  background: '#1a0a2e',
                  color: '#d8b4fe',
                  flexShrink: 0,
                }}
              >
                HP: NaN
              </span>
            </div>

            {/* Jumping Zalgo Text */}
            <div
              style={{
                minHeight: 54,
                fontSize: 16,
                lineHeight: 1.5,
                color: '#f3e8ff',
                wordBreak: 'break-word',
                padding: '4px 0',
                textShadow: '1px 0 rgba(255,46,136,0.85), -1px 0 rgba(56,232,255,0.85)',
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
                borderTop: '1px solid rgba(168, 85, 247, 0.35)',
              }}
            >
              <span style={{ fontSize: 11, color: '#a78bfa' }}>
                [{lineIdx + 1}/{lines.length}] · Chạm để tiếp tục
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                {phase === 'boss_intro' && (
                  <button
                    type="button"
                    className="px-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFinishBossIntro();
                    }}
                    style={{ padding: '4px 10px', fontSize: 11 }}
                  >
                    Chiến Ngay
                  </button>
                )}
                <button
                  type="button"
                  className="px-btn px-btn-crimson"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAdvance();
                  }}
                  style={{ padding: '4px 12px', fontSize: 12 }}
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
    const t = window.setTimeout(() => setShownChars((c) => Math.min(fullText.length, c + 3)), 16);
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
        background: 'rgba(5, 8, 18, 0.62)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-box"
        style={{
          width: 'min(580px, 95vw)',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: isTerrified ? 'rgba(18, 10, 30, 0.97)' : 'rgba(16, 22, 42, 0.97)',
          borderColor: isTerrified ? '#e85cff' : isNervous ? '#f5c451' : '#5c78b8',
          borderWidth: 3,
          padding: 14,
          boxShadow: isTerrified
            ? '0 0 30px rgba(200, 92, 255, 0.45)'
            : '0 10px 36px rgba(0, 0, 0, 0.72)',
        }}
      >
        {/* Header with Remade Pixel NPC Portrait */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div
            style={{
              width: 72,
              height: 72,
              flexShrink: 0,
              border: `2px solid ${isTerrified ? '#e85cff' : '#f5c451'}`,
              background: '#1a223d',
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
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f5c451', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span>{tree.npcName}</span>
                  {isTerrified && (
                    <span
                      style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        background: '#2a0a36',
                        border: '1px solid #e85cff',
                        color: '#f5d0fe',
                      }}
                    >
                      RUN SỢ
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: '#9aa8c7', marginTop: 2 }}>{tree.title}</div>
              </div>
              <button
                type="button"
                className="px-btn"
                onClick={onClose}
                style={{ padding: '2px 8px', fontSize: 12 }}
              >
                ✕
              </button>
            </div>

            <div
              onClick={() => setShownChars(fullText.length)}
              style={{
                marginTop: 8,
                minHeight: 68,
                fontSize: 13,
                lineHeight: 1.55,
                color: '#eef3ff',
                background: 'rgba(8, 12, 24, 0.85)',
                border: '2px solid #2b385e',
                padding: '8px 10px',
                cursor: 'pointer',
              }}
            >
              {fullText.slice(0, shownChars)}
              {shownChars < fullText.length && <span style={{ color: '#f5c451' }}>▌</span>}
              {shownChars >= fullText.length && node.glitchWord && (
                <div
                  style={{
                    marginTop: 6,
                    fontSize: 12,
                    fontFamily: 'monospace',
                    color: '#f5d0fe',
                    textShadow: '1px 0 #ff2e88, -1px 0 #38e8ff',
                  }}
                >
                  » {glitchTick % 2 === 0 ? node.glitchWord : zalgoify(node.glitchWord.replace(/[\u0300-\u036f]/g, ''), 2)}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clickable RPG Dialogue Choices */}
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {node.choices.map((ch, idx) => {
            const isPrimary = ch.action === 'open_gongfa' || ch.action === 'open_alchemy' || ch.action === 'open_market';
            return (
              <button
                key={idx}
                type="button"
                className={`px-btn ${isPrimary ? 'px-btn-gold' : ''}`}
                onClick={() => handleChoice(ch)}
                style={{
                  width: '100%',
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  padding: '8px 12px',
                  fontSize: 13,
                  borderColor: ch.creepyHint ? '#c084fc' : undefined,
                  color: ch.creepyHint ? '#e9d5ff' : undefined,
                  background: ch.creepyHint ? 'rgba(46, 16, 68, 0.85)' : undefined,
                }}
              >
                {ch.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
