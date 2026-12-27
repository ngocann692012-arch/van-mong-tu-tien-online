import React, { useEffect, useState } from 'react';
import { sfx } from '../utils/sfx';

interface LureModalProps {
  playerName: string;
  onTriggerRupture: () => void;
}

const LURE_STEPS = [
  {
    speaker: 'Lâm Thanh · Đệ Tử Lạc Đường',
    text: 'Đạo hữu!! Tạ ơn trời đất... cuối cùng cũng có người thật! Ta lỡ thi triển công pháp ở góc Dược Viên rồi rơi thẳng xuống đây... chân ta tê cứng không đi nổi nữa rồi...',
    choices: [
      { label: 'Bình tĩnh, ta đỡ ngươi đứng dậy rồi cùng tìm lối ra!', tone: 'kind' },
      { label: 'Ngươi rơi xuống đây từ lúc nào? Có bị thương không?', tone: 'careful' },
    ],
    corrupt: 0,
  },
  {
    speaker: 'Lâm Thanh...?',
    text: 'Đưa... ta... ra ngoài...? Cứu tôi với... có ai ở đó không... À không— xin lỗi, giọng ta hơi khàn... Lại gần hơn chút đi đạo hữu, da thịt ngươi trông ấm quá...',
    choices: [
      { label: 'Khoan đã... giọng ngươi sao nghe như băng lặp lại vậy?!', tone: 'shock' },
      { label: 'Đưa tay đây, để ta kiểm tra thương thế cho ngươi.', tone: 'kind' },
    ],
    corrupt: 0.45,
  },
  {
    speaker: 'LÂM̶ ̶T̶H̶A̶N̶H̶ // 0x00',
    text: 'T-ta không kiểm soát được miệng mình nữa— CHẠY ĐI!! CÓ THỨ GÌ ĐÓ ĐEN XÌ ĐANG BÒ TRONG LỒNG NGỰC TA— NÓ ĐANG XÉ—',
    choices: [{ label: '[ LÙI LẠI!! ]', tone: 'danger' }],
    corrupt: 1,
  },
];

export const BackroomsNpcLureModal: React.FC<LureModalProps> = ({ playerName, onTriggerRupture }) => {
  const [step, setStep] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const cur = LURE_STEPS[step];
  const fullText = cur.text.replace(/đạo hữu/gi, playerName ? `đạo hữu ${playerName}` : 'đạo hữu');

  useEffect(() => {
    setTypedLen(0);
    const id = window.setInterval(() => {
      setTypedLen((n) => {
        if (n >= fullText.length) {
          window.clearInterval(id);
          return n;
        }
        if (cur.corrupt > 0.3 && n % 5 === 0) sfx.glitchDialogueChar();
        return n + 2;
      });
    }, 22);
    return () => window.clearInterval(id);
  }, [step, fullText, cur.corrupt]);

  const advance = () => {
    if (typedLen < fullText.length) {
      setTypedLen(fullText.length);
      return;
    }
    if (step < LURE_STEPS.length - 1) {
      sfx.click();
      if (step === 1) sfx.backroomsHollow('lure_cry');
      setStep((s) => s + 1);
    } else {
      sfx.backroomsHollow('rip');
      onTriggerRupture();
    }
  };

  const isDanger = cur.corrupt >= 1;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 155,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        padding: '0 12px 24px',
        background: isDanger ? 'rgba(20, 2, 6, 0.52)' : 'rgba(10, 9, 4, 0.36)',
        fontFamily: 'var(--font-pixel), monospace',
      }}
    >
      <div
        className="px-box"
        style={{
          width: 'min(640px, 96vw)',
          background: isDanger ? 'rgba(14, 4, 8, 0.96)' : 'rgba(18, 16, 10, 0.95)',
          borderColor: isDanger ? '#ff1e4d' : cur.corrupt > 0 ? '#d9a441' : '#e8d46b',
          boxShadow: isDanger
            ? '0 0 36px rgba(255, 24, 72, 0.55)'
            : '0 8px 28px rgba(0, 0, 0, 0.72)',
          padding: '14px 16px',
          display: 'flex',
          gap: 14,
          alignItems: 'flex-start',
        }}
      >
        {/* Pixel Portrait of Disguised Cultivator -> Oozing Black Slime */}
        <div
          style={{
            width: 64,
            height: 64,
            flexShrink: 0,
            background: '#16140c',
            border: `2px solid ${isDanger ? '#ff1e4d' : '#c9b458'}`,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <svg viewBox="0 0 32 32" width="64" height="64" style={{ imageRendering: 'pixelated', display: 'block' }}>
            <rect width="32" height="32" fill={isDanger ? '#140407' : '#262213'} />
            {/* Robe shoulders */}
            <rect x="6" y="21" width="20" height="11" fill="#233759" />
            <rect x="10" y="22" width="12" height="10" fill="#3b5e91" />
            {/* Hair & Pale Face */}
            <rect x="8" y="5" width="16" height="14" fill="#141722" />
            <rect x="10" y="9" width="12" height="11" fill={isDanger ? '#d9c5b2' : '#f0cfb2'} />
            {/* Eyes */}
            <rect x="12" y="13" width="2" height="2" fill={cur.corrupt > 0 ? '#000' : '#1b1f2e'} />
            <rect x="18" y="13" width="2" height="2" fill={cur.corrupt > 0 ? '#000' : '#1b1f2e'} />
            {/* Black wet slime leaking as corruption rises! */}
            {cur.corrupt > 0 && (
              <>
                <rect x="12" y="15" width="2" height={isDanger ? 8 : 4} fill="#060608" />
                <rect x="18" y="15" width="2" height={isDanger ? 9 : 4} fill="#060608" />
              </>
            )}
            {isDanger && (
              <>
                <rect x="12" y="17" width="8" height="5" fill="#060608" />
                <rect x="13" y="13" width="1" height="1" fill="#ffffff" />
                <rect x="19" y="13" width="1" height="1" fill="#ffffff" />
                <rect x="14" y="22" width="4" height="10" fill="#7f0a17" />
              </>
            )}
          </svg>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 800,
              color: isDanger ? '#ff476f' : '#f5da7a',
              marginBottom: 6,
              letterSpacing: 0.6,
            }}
          >
            {cur.speaker}
          </div>
          <div
            onClick={advance}
            style={{
              fontSize: 13.5,
              lineHeight: 1.55,
              color: isDanger ? '#ffe1e8' : '#f4f0dc',
              minHeight: 46,
              cursor: 'pointer',
            }}
          >
            {fullText.slice(0, typedLen)}
            {typedLen < fullText.length && <span style={{ color: '#f5c451' }}>▌</span>}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {cur.choices.map((ch, idx) => (
              <button
                key={idx}
                className={`px-btn ${ch.tone === 'danger' ? 'px-btn-crimson' : ch.tone === 'kind' ? 'px-btn-gold' : ''}`}
                style={{
                  fontSize: 12,
                  padding: '6px 12px',
                  fontWeight: 700,
                }}
                onClick={advance}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface DeathModalProps {
  playerName: string;
  onRespawnSect: () => void;
}

const DEATH_MONOLOGUES = [
  [
    'Cảm ơn ngươi... vì đã quay lại cứu ta...',
    'Lòng tốt của con người lúc nào cũng dễ dẫn dụ nhất.',
    'Giọng nói của ngươi nghe trong trẻo lắm... ta sẽ mượn nó để gọi người tiếp theo...',
  ],
  [
    'Cứu... cứu tôi với... có ai ở đó không...?',
    'Nghe giống giọng ngươi chưa, đạo hữu? Ta vừa học xong đấy.',
    'Lần sau rơi xuống những hành lang vàng này... đừng tin bất kỳ tiếng kêu cứu nào nữa.',
  ],
  [
    'Trần nhà ở đây thấp quá... nhưng bên trong lớp vỏ của ngươi thì vừa khít.',
    'Hẹn gặp lại ở góc hành lang tiếp theo...',
  ],
];

export const BackroomsDeathModal: React.FC<DeathModalProps> = ({ playerName, onRespawnSect }) => {
  const [script] = useState(() => DEATH_MONOLOGUES[Math.floor(Math.random() * DEATH_MONOLOGUES.length)]);
  const [lineIdx, setLineIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(0);

  const curLine = script[lineIdx].replace(/đạo hữu/gi, playerName ? `đạo hữu ${playerName}` : 'đạo hữu');

  useEffect(() => {
    setTypedLen(0);
    const id = window.setInterval(() => {
      setTypedLen((n) => {
        if (n >= curLine.length) {
          window.clearInterval(id);
          return n;
        }
        if (n % 6 === 0) sfx.glitchDialogueChar();
        return n + 1;
      });
    }, 34);
    return () => window.clearInterval(id);
  }, [lineIdx, curLine]);

  const handleNext = () => {
    if (typedLen < curLine.length) {
      setTypedLen(curLine.length);
      return;
    }
    if (lineIdx < script.length - 1) {
      sfx.backroomsHollow('lure_cry');
      setLineIdx((i) => i + 1);
    } else {
      sfx.click();
      onRespawnSect();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 185,
        background: '#000000',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        fontFamily: 'var(--font-pixel), monospace',
      }}
    >
      {/* Twisted pitch-black dripping silhouette with twin glowing pinprick eyes */}
      <div
        style={{
          marginBottom: 22,
          padding: 10,
          border: '1px solid rgba(190, 24, 52, 0.45)',
          background: '#040406',
          boxShadow: '0 0 42px rgba(140, 10, 28, 0.35)',
        }}
      >
        <svg viewBox="0 0 64 64" width="96" height="96" style={{ imageRendering: 'pixelated', display: 'block' }}>
          <rect width="64" height="64" fill="#020203" />
          {/* Hunched dripping tar head & shoulders */}
          <ellipse cx="32" cy="48" rx="22" ry="14" fill="#09090d" />
          <ellipse cx="32" cy="28" rx="13" ry="16" fill="#0b0b10" />
          {/* Wet slime sheen */}
          <rect x="24" y="16" width="8" height="2" fill="#2c3342" />
          {/* Dripping black tendrils */}
          <rect x="22" y="38" width="2" height="16" fill="#14141b" />
          <rect x="30" y="42" width="2" height="18" fill="#14141b" />
          <rect x="39" y="39" width="2" height="15" fill="#14141b" />
          {/* Piercing pale pinprick eyes */}
          <rect x="26" y="25" width="3" height="3" fill="#ffffff" />
          <rect x="36" y="25" width="3" height="3" fill="#ffffff" />
        </svg>
      </div>

      {/* Horror Dialogue Box */}
      <div
        className="px-box"
        style={{
          width: 'min(580px, 94vw)',
          background: 'rgba(6, 5, 8, 0.98)',
          borderColor: '#7f1d1d',
          boxShadow: '0 0 36px rgba(153, 27, 27, 0.35)',
          padding: '16px 20px',
          textAlign: 'left',
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: '#f87171',
            letterSpacing: 1.5,
            marginBottom: 8,
            fontFamily: 'monospace',
          }}
        >
          [SIGNAL_LOST // HẮC NỊCH THỂ]
        </div>
        <div
          onClick={handleNext}
          style={{
            fontSize: 15,
            lineHeight: 1.65,
            color: '#f1f5f9',
            minHeight: 54,
            cursor: 'pointer',
          }}
        >
          “{curLine.slice(0, typedLen)}”
          {typedLen < curLine.length && <span style={{ color: '#ef4444' }}>▌</span>}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
          <button
            className={`px-btn ${lineIdx >= script.length - 1 ? 'px-btn-crimson' : ''}`}
            style={{ fontSize: 12.5, padding: '7px 16px', fontWeight: 700 }}
            onClick={handleNext}
          >
            {lineIdx < script.length - 1 ? 'Tiếp tục...' : 'Tỉnh Giấc Tại Sơn Môn'}
          </button>
        </div>
      </div>
    </div>
  );
};

/** Private Backrooms-only Horror Subtitle / Mimicry Cry Banner (never leaks to Sect/PvP!) */
export const BackroomsMimicSubtitle: React.FC<{
  msg: { id: number; sender: string; text: string; distorted: boolean } | null;
}> = ({ msg }) => {
  if (!msg) return null;
  return (
    <div
      key={msg.id}
      style={{
        position: 'fixed',
        bottom: 66,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 42,
        pointerEvents: 'none',
        maxWidth: 'min(540px, 92vw)',
        padding: '7px 14px',
        background: msg.distorted ? 'rgba(14, 3, 7, 0.92)' : 'rgba(18, 16, 8, 0.9)',
        border: `1.5px solid ${msg.distorted ? '#e11d48' : '#d4be63'}`,
        boxShadow: msg.distorted
          ? '0 0 22px rgba(225, 29, 72, 0.45)'
          : '0 4px 16px rgba(0, 0, 0, 0.65)',
        fontFamily: 'monospace',
        fontSize: 12.5,
        color: msg.distorted ? '#ffd4df' : '#f4ebc0',
        textAlign: 'center',
      }}
    >
      <span style={{ color: msg.distorted ? '#ff476f' : '#f5d77f', fontWeight: 800, marginRight: 6 }}>
        [{msg.sender}]:
      </span>
      <span>“{msg.text}”</span>
    </div>
  );
};
