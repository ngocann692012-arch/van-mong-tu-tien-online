import React, { useEffect, useRef, useState } from 'react';
import type { ClientMessage, MinigameStats, PlayerPrivateState } from '../../../shared/protocol';
import { PixelIcon } from './PixelIcons';
import { sfx } from '../utils/sfx';

export interface StoneResultPayload {
  tier: 'pham' | 'linh' | 'hondon';
  outcome: 'empty' | 'stones' | 'material' | 'jackpot';
  label: string;
  spiritStones: number;
  immortalJade: number;
  itemId?: string;
  itemQty?: number;
}

interface Props {
  self: PlayerPrivateState;
  onSend: (msg: ClientMessage) => void;
  onClose: () => void;
  lastStoneResult: StoneResultPayload | null;
  onClearStoneResult: () => void;
}

type TabId = 'fish' | 'alchemy' | 'trigram' | 'stone' | 'codex';

interface FishSpecies {
  id: string;
  name: string;
  rarity: string;
  color: string;
  speed: number;
  stones: number;
  jade: number;
  weight: number;
}

const FISH_SPECIES: FishSpecies[] = [
  { id: 'chep_linh', name: 'Cá Chép Linh Khí', rarity: 'Phàm', color: '#cbd5e1', speed: 1.0, stones: 320, jade: 2, weight: 30 },
  { id: 'thanh_lien', name: 'Thanh Liên Ngư', rarity: 'Linh', color: '#58e396', speed: 1.35, stones: 620, jade: 5, weight: 24 },
  { id: 'van_hai', name: 'Vân Hải Ngân Ngư', rarity: 'Huyền', color: '#52c8ff', speed: 1.65, stones: 1100, jade: 9, weight: 18 },
  { id: 'tu_quang', name: 'Tử Quang Cẩm Lý', rarity: 'Địa', color: '#c084fc', speed: 2.0, stones: 1850, jade: 16, weight: 12 },
  { id: 'kim_long', name: 'Kim Long Ngư', rarity: 'Thiên', color: '#f5c451', speed: 2.35, stones: 3400, jade: 28, weight: 8 },
  { id: 'huyen_bang', name: 'Huyền Băng Long Ngư', rarity: 'Thiên', color: '#72ffe0', speed: 2.55, stones: 4600, jade: 38, weight: 4 },
  { id: 'huyet_anh', name: 'Huyết Ảnh Cổ Ngư', rarity: 'Tiên', color: '#ff385c', speed: 2.85, stones: 7200, jade: 60, weight: 2.5 },
  { id: 'ruong_co', name: 'Rương Cổ Trôi Dạt', rarity: 'Bí Bảo', color: '#ffe27a', speed: 1.9, stones: 5500, jade: 55, weight: 1.5 },
];

const TRIGRAMS = [
  { id: 0, name: 'CÀN', symbol: '☰', color: '#f5c451' },
  { id: 1, name: 'ĐOÀI', symbol: '☱', color: '#72ffe0' },
  { id: 2, name: 'LY', symbol: '☲', color: '#ff5c7a' },
  { id: 3, name: 'CHẤN', symbol: '☳', color: '#58e396' },
  { id: 4, name: 'TỐN', symbol: '☴', color: '#52c8ff' },
  { id: 5, name: 'KHẢM', symbol: '☵', color: '#38bdf8' },
  { id: 6, name: 'CẤN', symbol: '☶', color: '#e08b4f' },
  { id: 7, name: 'KHÔN', symbol: '☷', color: '#b876ff' },
];

const CODEX_MILESTONES = [
  { id: 'fish_5', title: 'Ngư Ông Sơ Nhập', desc: 'Câu thành công 5 Linh Ngư', jade: 40, stones: 3000, check: (s: MinigameStats) => s.fishCaught >= 5 },
  { id: 'fish_species_5', title: 'Bách Ngư Đồ Giám', desc: 'Sưu tầm 5 loài Linh Ngư khác nhau', jade: 90, stones: 8000, check: (s: MinigameStats) => s.fishSpecies.length >= 5 },
  { id: 'trigram_5', title: 'Bát Quái Học Sĩ', desc: 'Phá đến Tầng 5 Bát Quái Trận Pháp', jade: 70, stones: 6000, check: (s: MinigameStats) => s.bestTrigramFloor >= 5 },
  { id: 'trigram_9', title: 'Trận Pháp Đại Sư', desc: 'Phá đến Tầng 9 Bát Quái Trận Pháp', jade: 180, stones: 18000, check: (s: MinigameStats) => s.bestTrigramFloor >= 9 },
  { id: 'pill_3', title: 'Hỏa Hầu Đan Sư', desc: 'Luyện thành công 3 lần Đan Cực Phẩm (3/3)', jade: 85, stones: 7500, check: (s: MinigameStats) => s.perfectPills >= 3 },
  { id: 'stone_5', title: 'Thiên Nhãn Đổ Thạch', desc: 'Mổ 5 khối Nguyên Thạch tại Chợ Đen', jade: 75, stones: 6500, check: (s: MinigameStats) => s.totalStonesCut >= 5 },
];

const DEFAULT_MG: MinigameStats = {
  fishCaught: 0,
  fishSpecies: [],
  bestTrigramFloor: 0,
  perfectPills: 0,
  stonesCutToday: 0,
  stonesCutDate: '',
  totalStonesCut: 0,
  jackpots: 0,
  claimedMilestones: [],
};

export const MinigamesModal: React.FC<Props> = ({ self, onSend, onClose, lastStoneResult, onClearStoneResult }) => {
  const [tab, setTab] = useState<TabId>('fish');
  const mg: MinigameStats = { ...DEFAULT_MG, ...(self.minigameStats || {}) };
  const worldEvent = self.worldEvent && self.worldEvent.endsAt > Date.now() ? self.worldEvent : null;

  // ===================== 1. FISHING MINIGAME STATE =====================
  const [fishPhase, setFishPhase] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle');
  const [activeFish, setActiveFish] = useState<FishSpecies>(FISH_SPECIES[0]);
  const [fishUi, setFishUi] = useState({ barY: 50, fishY: 50, progress: 25, perfect: true });
  const fishHoldRef = useRef(false);
  const fishStateRef = useRef({ barY: 50, barV: 0, fishY: 50, fishTarget: 50, fishTimer: 0, progress: 28, perfect: true, active: false });

  const startFishing = () => {
    const totalW = FISH_SPECIES.reduce((s, f) => s + f.weight, 0);
    let roll = Math.random() * totalW;
    let chosen = FISH_SPECIES[0];
    for (const f of FISH_SPECIES) {
      roll -= f.weight;
      if (roll <= 0) {
        chosen = f;
        break;
      }
    }
    setActiveFish(chosen);
    fishHoldRef.current = false;
    fishStateRef.current = { barY: 42, barV: 0, fishY: 46, fishTarget: 65, fishTimer: 0.7, progress: 26, perfect: true, active: true };
    setFishUi({ barY: 42, fishY: 46, progress: 26, perfect: true });
    setFishPhase('playing');
    sfx.click();
  };

  useEffect(() => {
    if (fishPhase !== 'playing') return;
    let raf = 0;
    let last = performance.now();
    const barHalf = 13; // 26% bar height
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = fishStateRef.current;
      if (!st.active) return;

      // Bar physics (hold to rise, release to drop)
      const accel = fishHoldRef.current ? 165 : -148;
      st.barV = Math.max(-92, Math.min(92, st.barV + accel * dt));
      st.barY += st.barV * dt;
      if (st.barY < barHalf) {
        st.barY = barHalf;
        st.barV = Math.abs(st.barV) * 0.25;
      } else if (st.barY > 100 - barHalf) {
        st.barY = 100 - barHalf;
        st.barV = -Math.abs(st.barV) * 0.2;
      }

      // Fish AI darting
      st.fishTimer -= dt;
      if (st.fishTimer <= 0) {
        st.fishTimer = Math.max(0.45, (1.4 - activeFish.speed * 0.26) + Math.random() * 0.65);
        st.fishTarget = 10 + Math.random() * 80;
      }
      const diff = st.fishTarget - st.fishY;
      st.fishY += Math.sign(diff) * Math.min(Math.abs(diff), (26 + activeFish.speed * 18) * dt);

      const inside = Math.abs(st.fishY - st.barY) <= barHalf + 3;
      if (inside) {
        st.progress = Math.min(100, st.progress + 26 * dt);
      } else {
        st.progress = Math.max(0, st.progress - 17 * dt);
        st.perfect = false;
      }

      setFishUi({ barY: st.barY, fishY: st.fishY, progress: Math.round(st.progress), perfect: st.perfect });

      if (st.progress >= 100) {
        st.active = false;
        setFishPhase('won');
        sfx.pickup();
        onSend({ type: 'minigame_fish_claim', speciesId: activeFish.id, perfect: st.perfect });
        return;
      }
      if (st.progress <= 0) {
        st.active = false;
        setFishPhase('lost');
        sfx.error();
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [fishPhase, activeFish, onSend]);

  // ===================== 2. ALCHEMY TIMING MINIGAME =====================
  const [alchPill, setAlchPill] = useState<'hoi_linh_dan' | 'tu_khi_dan' | 'truc_co_dan'>('tu_khi_dan');
  const [alchPhase, setAlchPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [alchRound, setAlchRound] = useState(0);
  const [alchHits, setAlchHits] = useState(0);
  const [alchPos, setAlchPos] = useState(50);
  const [alchZone, setAlchZone] = useState({ start: 38, width: 24 });
  const alchRef = useRef({ pos: 10, dir: 1, speed: 95 });

  const startAlchemy = () => {
    setAlchRound(1);
    setAlchHits(0);
    setAlchZone({ start: 36, width: 26 });
    alchRef.current = { pos: 8, dir: 1, speed: 98 };
    setAlchPos(8);
    setAlchPhase('playing');
    sfx.click();
  };

  useEffect(() => {
    if (alchPhase !== 'playing') return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = alchRef.current;
      r.pos += r.dir * r.speed * dt;
      if (r.pos >= 96) {
        r.pos = 96;
        r.dir = -1;
      } else if (r.pos <= 4) {
        r.pos = 4;
        r.dir = 1;
      }
      setAlchPos(r.pos);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [alchPhase]);

  const strikeAlchemy = () => {
    if (alchPhase !== 'playing') return;
    const cur = alchRef.current.pos;
    const hit = cur >= alchZone.start && cur <= alchZone.start + alchZone.width;
    const nextHits = alchHits + (hit ? 1 : 0);
    setAlchHits(nextHits);
    if (hit) sfx.pickup();
    else sfx.error();

    if (alchRound >= 3) {
      setAlchPhase('done');
      onSend({ type: 'minigame_alchemy_claim', itemId: alchPill, hits: nextHits });
    } else {
      const nextR = alchRound + 1;
      setAlchRound(nextR);
      const nw = nextR === 2 ? 20 : 16;
      const ns = 16 + Math.round(Math.random() * (68 - nw));
      setAlchZone({ start: ns, width: nw });
      alchRef.current.speed = nextR === 2 ? 132 : 168;
    }
  };

  // ===================== 3. BAGUA TRIGRAM MEMORY PUZZLE =====================
  const [triPhase, setTriPhase] = useState<'idle' | 'showing' | 'input' | 'failed'>('idle');
  const [triFloor, setTriFloor] = useState(0);
  const [triSeq, setTriSeq] = useState<number[]>([]);
  const [triInputIdx, setTriInputIdx] = useState(0);
  const [triLit, setTriLit] = useState<number | null>(null);

  const playTrigramSeq = (seq: number[]) => {
    setTriPhase('showing');
    setTriInputIdx(0);
    seq.forEach((nodeId, idx) => {
      window.setTimeout(() => {
        setTriLit(nodeId);
        sfx.click();
      }, 420 + idx * 520);
      window.setTimeout(() => {
        setTriLit((prev) => (prev === nodeId ? null : prev));
      }, 780 + idx * 520);
    });
    window.setTimeout(() => {
      setTriLit(null);
      setTriPhase('input');
    }, 520 + seq.length * 520);
  };

  const startTrigram = () => {
    const first = [Math.floor(Math.random() * 8), Math.floor(Math.random() * 8)];
    setTriFloor(1);
    setTriSeq(first);
    playTrigramSeq(first);
  };

  const tapTrigram = (id: number) => {
    if (triPhase !== 'input') return;
    setTriLit(id);
    window.setTimeout(() => setTriLit((p) => (p === id ? null : p)), 180);
    if (triSeq[triInputIdx] === id) {
      sfx.pickup();
      const nextIdx = triInputIdx + 1;
      if (nextIdx >= triSeq.length) {
        const cleared = triFloor;
        const nextSeq = [...triSeq, Math.floor(Math.random() * 8)];
        setTriFloor(cleared + 1);
        setTriSeq(nextSeq);
        playTrigramSeq(nextSeq);
      } else {
        setTriInputIdx(nextIdx);
      }
    } else {
      sfx.error();
      const clearedFloors = Math.max(0, triFloor - 1);
      setTriPhase('failed');
      if (clearedFloors > 0) {
        onSend({ type: 'minigame_trigram_claim', floor: clearedFloors });
      }
    }
  };

  const cashOutTrigram = () => {
    const clearedFloors = Math.max(0, triFloor - 1);
    setTriPhase('idle');
    if (clearedFloors > 0) {
      sfx.breakthrough();
      onSend({ type: 'minigame_trigram_claim', floor: clearedFloors });
    }
  };

  // ===================== 4. SPIRIT STONE SCRATCH-OFF =====================
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const [scratchPct, setScratchPct] = useState(0);

  useEffect(() => {
    if (!lastStoneResult) return;
    setScratchPct(0);
    const cv = scratchCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#3b4259';
    ctx.fillRect(0, 0, cv.width, cv.height);
    // Stone grain speckles
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#525d7a' : '#252b3d';
      ctx.fillRect(Math.random() * cv.width, Math.random() * cv.height, 4 + Math.random() * 8, 3 + Math.random() * 5);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px "DeterminationMono", "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VUỐT / CÀO LỚP ĐÁ ĐỂ MỞ LÕI', cv.width / 2, cv.height / 2 + 5);
  }, [lastStoneResult]);

  const scratchAt = (clientX: number, clientY: number) => {
    const cv = scratchCanvasRef.current;
    if (!cv || !lastStoneResult) return;
    const rect = cv.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * cv.width;
    const y = ((clientY - rect.top) / rect.height) * cv.height;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    setScratchPct((p) => Math.min(100, p + 4));
  };

  const todayKey = new Date().toISOString().slice(0, 10);
  const cutsUsedToday = mg.stonesCutDate === todayKey ? mg.stonesCutToday : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Live Dynamic World Event Banner */}
      {worldEvent && (
        <div
          className="px-box"
          style={{
            padding: '8px 10px',
            borderColor: '#f5c451',
            background: 'rgba(46, 28, 10, 0.85)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <PixelIcon name={worldEvent.kind === 'meteor_shower' ? 'meteor' : worldEvent.kind === 'qi_tide' ? 'bolt' : 'gift'} size={20} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#ffe27a' }}>THIÊN TƯỢNG: {worldEvent.title}</div>
              <div style={{ fontSize: 11, color: '#e2e8f0' }}>{worldEvent.desc}</div>
            </div>
          </div>
          {worldEvent.kind === 'wandering_merchant' && (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <button className="px-btn px-btn-gold" style={{ fontSize: 10, padding: '4px 8px' }} onClick={() => onSend({ type: 'buy_wandering_offer', offerIdx: 0 })}>
                Gói Đan Dược (1.5K Đá)
              </button>
              <button className="px-btn px-btn-jade" style={{ fontSize: 10, padding: '4px 8px' }} onClick={() => onSend({ type: 'buy_wandering_offer', offerIdx: 1 })}>
                Hải Linh Châu x2 (4K Đá)
              </button>
              <button className="px-btn px-btn-purple" style={{ fontSize: 10, padding: '4px 8px' }} onClick={() => onSend({ type: 'buy_wandering_offer', offerIdx: 2 })}>
                Tiên Ngọc x40 (6K Đá)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {(
          [
            { id: 'fish', label: 'Câu Linh Ngư', icon: 'fish' },
            { id: 'alchemy', label: 'Canh Lửa Đan', icon: 'luyendan' },
            { id: 'trigram', label: 'Bát Quái Trận', icon: 'trigram' },
            { id: 'stone', label: 'Đổ Thạch', icon: 'stone_cut' },
            { id: 'codex', label: 'Sổ Thành Tựu', icon: 'codex' },
          ] as { id: TabId; label: string; icon: string }[]
        ).map((t) => (
          <button
            key={t.id}
            className={`px-btn ${tab === t.id ? 'px-btn-gold' : ''}`}
            style={{ fontSize: 11, padding: '5px 9px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            onClick={() => {
              sfx.click();
              setTab(t.id);
            }}
          >
            <PixelIcon name={t.icon} size={14} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: CÂU LINH NGƯ BIỂN MÂY */}
      {tab === 'fish' && (
        <div className="px-box px-box-indigo" style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#72ffe0', display: 'flex', alignItems: 'center', gap: 6 }}>
              <PixelIcon name="fish" size={16} /> Câu Linh Ngư Biển Mây
            </div>
            <div style={{ fontSize: 11, color: '#cbd5e1', lineHeight: 1.5 }}>
              Giữ chuột / chạm nút bên dưới để nâng khung Ngọc Bích bám sát con Linh Ngư đang vùng vẫy. Giữ đầy thanh tiến độ 100% để kéo cá lên bờ!
            </div>
            <div style={{ fontSize: 11, color: '#ffe27a' }}>
              Đã câu: <strong>{mg.fishCaught}</strong> · Sưu tầm: <strong>{mg.fishSpecies.length}/{FISH_SPECIES.length}</strong> loài
            </div>
            {fishPhase === 'won' && (
              <div style={{ padding: 8, background: 'rgba(20, 62, 46, 0.85)', border: '1px solid #58e396', fontSize: 11.5, color: '#a8ffde' }}>
                Câu thành công <strong style={{ color: activeFish.color }}>{activeFish.name} [{activeFish.rarity}]</strong>
                {fishUi.perfect ? ' (HOÀN HẢO ×1.5 THƯỞNG!)' : ''}!
              </div>
            )}
            {fishPhase === 'lost' && (
              <div style={{ padding: 8, background: 'rgba(62, 18, 28, 0.85)', border: '1px solid #ff5c7a', fontSize: 11.5, color: '#ffb3c1' }}>
                {activeFish.name} đã vuột mất khỏi lưỡi câu! Thử thả cần lại nhé.
              </div>
            )}
            {fishPhase !== 'playing' ? (
              <button className="px-btn px-btn-jade" style={{ padding: '8px 12px', fontSize: 12 }} onClick={startFishing}>
                Thả Cần Câu Linh Ngư
              </button>
            ) : (
              <button
                className="px-btn px-btn-gold"
                style={{ padding: '14px 12px', fontSize: 13, userSelect: 'none', touchAction: 'none' }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  fishHoldRef.current = true;
                }}
                onPointerUp={() => {
                  fishHoldRef.current = false;
                }}
                onPointerLeave={() => {
                  fishHoldRef.current = false;
                }}
              >
                GIỮ CHẶT ĐỂ KÉO CẦN ({fishUi.progress}%)
              </button>
            )}
          </div>

          {/* Interactive Vertical Fishing Gauge */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, alignItems: 'center' }}>
            <div
              style={{
                position: 'relative',
                width: 58,
                height: 230,
                background: 'linear-gradient(180deg, #0c2748 0%, #164872 55%, #0a1f3a 100%)',
                border: '2px solid #52c8ff',
                overflow: 'hidden',
              }}
            >
              {/* Capture Bar */}
              <div
                style={{
                  position: 'absolute',
                  left: 3,
                  right: 3,
                  bottom: `${Math.max(0, fishUi.barY - 13)}%`,
                  height: '26%',
                  background: 'rgba(88, 227, 150, 0.35)',
                  border: '2px solid #58e396',
                }}
              />
              {/* Darting Fish Icon */}
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  bottom: `${fishUi.fishY}%`,
                  transform: 'translate(-50%, 50%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <PixelIcon name="fish" size={24} />
              </div>
            </div>
            {/* Progress Meter */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{ fontSize: 10, color: '#9aa8c7' }}>TIẾN ĐỘ</div>
              <div style={{ width: 18, height: 210, background: '#0b1020', border: '2px solid #354166', position: 'relative', overflow: 'hidden' }}>
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: `${fishUi.progress}%`,
                    background: fishUi.progress > 70 ? '#58e396' : '#f5c451',
                    transition: 'height 60ms linear',
                  }}
                />
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#ffe27a' }}>{fishUi.progress}%</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LÒ LUYỆN ĐAN CANH HỎA HẦU */}
      {tab === 'alchemy' && (
        <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', display: 'flex', alignItems: 'center', gap: 6 }}>
            <PixelIcon name="luyendan" size={16} /> Lò Luyện Đan Canh Hỏa Hầu (3 Đợt Lửa)
          </div>
          <div style={{ fontSize: 11, color: '#cbd5e1' }}>
            Bấm đúng lúc kim Hỏa Hầu đi qua vùng Hoàng Kim 3 lần liên tiếp để luyện ra Đan Cực Phẩm (×2.5 sản lượng + thêm Tu Vi). Mỗi lần luyện tiêu hao 200 Linh Thạch.
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'hoi_linh_dan', label: 'Hồi Linh Đan' },
                { id: 'tu_khi_dan', label: 'Tụ Khí Đan' },
                { id: 'truc_co_dan', label: 'Trúc Cơ Đan' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                disabled={alchPhase === 'playing'}
                className={`px-btn ${alchPill === p.id ? 'px-btn-jade' : ''}`}
                style={{ fontSize: 11, padding: '4px 9px' }}
                onClick={() => setAlchPill(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Oscillating Flame Bar */}
          <div style={{ position: 'relative', height: 34, background: '#110a1a', border: '2px solid #52628a', overflow: 'hidden' }}>
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${alchZone.start}%`,
                width: `${alchZone.width}%`,
                background: 'rgba(245, 196, 81, 0.35)',
                borderLeft: '2px solid #ffe27a',
                borderRight: '2px solid #ffe27a',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 2,
                bottom: 2,
                left: `calc(${alchPos}% - 4px)`,
                width: 8,
                background: '#ff385c',
                boxShadow: '0 0 10px #ff385c',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 11.5, color: '#ffe27a' }}>
              {alchPhase === 'playing'
                ? `Đợt lửa ${alchRound}/3 · Trúng chuẩn: ${alchHits}`
                : alchPhase === 'done'
                ? `Kết quả: ${alchHits}/3 chuẩn (${alchHits === 3 ? 'CỰC PHẨM ×3 ĐAN!' : alchHits === 2 ? 'THƯỢNG PHẨM ×2 ĐAN' : 'PHÀM PHẨM ×1 ĐAN'})`
                : `Tổng số lần Đan Cực Phẩm: ${mg.perfectPills}`}
            </div>
            {alchPhase !== 'playing' ? (
              <button className="px-btn px-btn-gold" style={{ padding: '7px 14px', fontSize: 12 }} onClick={startAlchemy}>
                Khai Lò Luyện Đan (200 Đá)
              </button>
            ) : (
              <button className="px-btn px-btn-crimson" style={{ padding: '10px 18px', fontSize: 13 }} onClick={strikeAlchemy}>
                CHỐT HỎA HẦU!
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BÁT QUÁI TRẬN PHÁP */}
      {tab === 'trigram' && (
        <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#c084fc', display: 'flex', alignItems: 'center', gap: 6 }}>
              <PixelIcon name="trigram" size={16} /> Bát Quái Đấu Trí · Giải Trận Pháp
            </div>
            <div style={{ fontSize: 11, color: '#ffe27a' }}>
              Kỷ lục cao nhất: <strong>Tầng {mg.bestTrigramFloor}</strong>
            </div>
          </div>
          <div style={{ fontSize: 11, color: '#cbd5e1' }}>
            Ghi nhớ thứ tự các cung Bát Quái phát sáng rồi bấm lại chính xác. Phá càng nhiều tầng liên tiếp thưởng Tu Vi & Tiên Ngọc càng lớn!
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {TRIGRAMS.map((tr) => {
              const lit = triLit === tr.id;
              return (
                <button
                  key={tr.id}
                  className="px-btn"
                  disabled={triPhase !== 'input'}
                  onClick={() => tapTrigram(tr.id)}
                  style={{
                    padding: '10px 4px',
                    flexDirection: 'column',
                    gap: 2,
                    borderColor: lit ? '#ffffff' : tr.color,
                    background: lit ? tr.color : 'rgba(15, 22, 42, 0.92)',
                    color: lit ? '#0c1020' : tr.color,
                    boxShadow: lit ? `0 0 16px ${tr.color}` : 'none',
                  }}
                >
                  <span style={{ fontSize: 18, lineHeight: 1 }}>{tr.symbol}</span>
                  <span style={{ fontSize: 10, fontWeight: 700 }}>{tr.name}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ fontSize: 11.5, color: triPhase === 'failed' ? '#ff6b8b' : '#72ffe0' }}>
              {triPhase === 'showing'
                ? `Tầng ${triFloor}: Quan sát chuỗi ${triSeq.length} ấn ký...`
                : triPhase === 'input'
                ? `Tầng ${triFloor}: Nhập ấn ký (${triInputIdx}/${triSeq.length})`
                : triPhase === 'failed'
                ? `Trận đồ phản phệ! Đã nhận thưởng cho ${Math.max(0, triFloor - 1)} tầng vừa phá.`
                : 'Sẵn sàng khiêu chiến Bát Quái Trận.'}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {triPhase === 'input' && triFloor > 1 && (
                <button className="px-btn px-btn-jade" style={{ fontSize: 11, padding: '6px 10px' }} onClick={cashOutTrigram}>
                  Thu Thưởng Tầng {triFloor - 1}
                </button>
              )}
              {(triPhase === 'idle' || triPhase === 'failed') && (
                <button className="px-btn px-btn-purple" style={{ fontSize: 11, padding: '6px 12px' }} onClick={startTrigram}>
                  Bắt Đầu Phá Trận
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ĐỔ THẠCH · CÀO NGUYÊN THẠCH */}
      {tab === 'stone' && (
        <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#58e396', display: 'flex', alignItems: 'center', gap: 6 }}>
              <PixelIcon name="stone_cut" size={16} /> Đổ Thạch Chợ Đen · Cào Nguyên Thạch
            </div>
            <div style={{ fontSize: 11, color: '#ffe27a' }}>
              Lượt hôm nay: <strong>{cutsUsedToday}/10</strong> · Nổ hũ: <strong>{mg.jackpots}</strong>
            </div>
          </div>

          {!lastStoneResult ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              {(
                [
                  { tier: 'pham', name: 'Phàm Thạch', cost: 600, hint: 'Vân đá lục nhạt · Tỷ lệ hoàn vốn cao', color: '#94a3b8' },
                  { tier: 'linh', name: 'Linh Thạch Cổ', cost: 2500, hint: 'Tỏa ánh ngọc · Cơ hội ra Hải Linh Châu', color: '#58e396' },
                  { tier: 'hondon', name: 'Hỗn Độn Thạch', cost: 8000, hint: 'Tử quang ẩn hiện · Cơ hội nổ Tiên Ngọc lớn!', color: '#c084fc' },
                ] as const
              ).map((o) => (
                <div key={o.tier} style={{ background: '#0e1528', border: `2px solid ${o.color}`, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: o.color, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <PixelIcon name="stone_cut" size={15} /> {o.name}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#9aa8c7' }}>{o.hint}</div>
                  <button
                    className="px-btn px-btn-gold"
                    style={{ fontSize: 11, padding: '5px 8px', marginTop: 'auto' }}
                    disabled={cutsUsedToday >= 10 || self.spiritStones < o.cost}
                    onClick={() => {
                      sfx.click();
                      onSend({ type: 'minigame_stone_cut', tier: o.tier });
                    }}
                  >
                    Mua & Mổ ({o.cost.toLocaleString('en-US')} Đá)
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <div style={{ position: 'relative', width: 290, height: 125, border: '2px solid #f5c451', background: '#11182c', overflow: 'hidden' }}>
                {/* Hidden Reward Underneath */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 10,
                    textAlign: 'center',
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color:
                        lastStoneResult.outcome === 'jackpot'
                          ? '#ffe27a'
                          : lastStoneResult.outcome === 'material'
                          ? '#72ffe0'
                          : lastStoneResult.outcome === 'stones'
                          ? '#58e396'
                          : '#94a3b8',
                    }}
                  >
                    {lastStoneResult.label}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#e2e8f0' }}>
                    {lastStoneResult.spiritStones > 0 ? `+${lastStoneResult.spiritStones.toLocaleString('en-US')} Linh Thạch ` : ''}
                    {lastStoneResult.immortalJade > 0 ? `+${lastStoneResult.immortalJade} Tiên Ngọc ` : ''}
                    {lastStoneResult.itemId ? `+${lastStoneResult.itemQty || 1} Vật Phẩm Hiếm` : ''}
                  </div>
                </div>
                {/* Interactive Scratch-Off Layer */}
                {scratchPct < 70 && (
                  <canvas
                    ref={scratchCanvasRef}
                    width={290}
                    height={125}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'none' }}
                    onPointerDown={(e) => {
                      scratchingRef.current = true;
                      scratchAt(e.clientX, e.clientY);
                    }}
                    onPointerMove={(e) => {
                      if (scratchingRef.current) scratchAt(e.clientX, e.clientY);
                    }}
                    onPointerUp={() => {
                      scratchingRef.current = false;
                    }}
                    onPointerLeave={() => {
                      scratchingRef.current = false;
                    }}
                  />
                )}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {scratchPct < 70 && (
                  <button className="px-btn px-btn-gold" style={{ fontSize: 11, padding: '5px 10px' }} onClick={() => setScratchPct(100)}>
                    Mở Nhanh Toàn Bộ
                  </button>
                )}
                <button className="px-btn px-btn-jade" style={{ fontSize: 11, padding: '5px 12px' }} onClick={onClearStoneResult}>
                  Tiếp Tục Chọn Đá
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: SỔ TAY THÀNH TỰU & BỘ SƯU TẬP */}
      {tab === 'codex' && (
        <div className="px-box px-box-indigo" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#ffe27a', display: 'flex', alignItems: 'center', gap: 6 }}>
            <PixelIcon name="codex" size={16} /> Sổ Tay Thành Tựu & Bộ Sưu Tập Du Hí
          </div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {FISH_SPECIES.map((f) => {
              const has = mg.fishSpecies.includes(f.id);
              return (
                <span
                  key={f.id}
                  style={{
                    fontSize: 10.5,
                    padding: '3px 7px',
                    border: `1px solid ${has ? f.color : '#334155'}`,
                    background: has ? 'rgba(18, 32, 54, 0.9)' : 'rgba(10, 14, 24, 0.7)',
                    color: has ? f.color : '#64748b',
                  }}
                >
                  {has ? f.name : '???'}
                </span>
              );
            })}
          </div>

          <div style={{ display: 'grid', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
            {CODEX_MILESTONES.map((m) => {
              const done = m.check(mg);
              const claimed = mg.claimedMilestones.includes(m.id);
              return (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 9px',
                    background: '#0e1426',
                    border: `1px solid ${claimed ? '#3ec79a' : done ? '#f5c451' : '#2d3958'}`,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: claimed ? '#58e396' : '#ffe27a' }}>{m.title}</div>
                    <div style={{ fontSize: 10.5, color: '#9aa8c7' }}>
                      {m.desc} · Thưởng: +{m.jade} Tiên Ngọc, +{m.stones.toLocaleString('en-US')} Đá
                    </div>
                  </div>
                  {claimed ? (
                    <span style={{ fontSize: 10.5, color: '#58e396', fontWeight: 700 }}>ĐÃ NHẬN</span>
                  ) : (
                    <button
                      className={`px-btn ${done ? 'px-btn-gold' : ''}`}
                      disabled={!done}
                      style={{ fontSize: 10.5, padding: '4px 9px' }}
                      onClick={() => {
                        sfx.breakthrough();
                        onSend({ type: 'claim_codex_milestone', milestoneId: m.id });
                      }}
                    >
                      Nhận Quà
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="px-btn" style={{ fontSize: 11, padding: '5px 12px' }} onClick={onClose}>
          Đóng
        </button>
      </div>
    </div>
  );
};
