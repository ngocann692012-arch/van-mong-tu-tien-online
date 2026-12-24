import React, { useEffect, useRef, useState } from 'react';
import {
  ITEMS,
  REALMS,
  type BreakthroughChoice,
  computeBreakthroughChance,
  getZoneAtPoint,
} from '../../../shared/gameData';
import type { ClientMessage, PlayerPrivateState, WorldEntityState } from '../../../shared/protocol';
import { sfx } from '../utils/sfx';

interface Props {
  self: PlayerPrivateState;
  entities: WorldEntityState[];
  onSend: (msg: ClientMessage) => void;
  onClose: () => void;
}

export const BreakthroughTrialModal: React.FC<Props> = ({ self, entities, onSend, onClose }) => {
  const realm = REALMS[Math.min(REALMS.length - 1, self.realmId)];
  const nextRealm = REALMS[Math.min(REALMS.length - 1, self.realmId + 1)];
  const isMajor = Boolean(realm.isMajorBreakthrough);
  const totalRounds = isMajor ? 3 : 2;
  const tuViReady = self.tuVi >= realm.maxTuVi || self.role === 'admin';
  const reqId = realm.breakthroughItemId;
  const reqQty = realm.breakthroughItemQty || 1;
  const reqItem = reqId ? ITEMS[reqId] : null;
  const ownedCatalyst = reqId ? (self.inventory[reqId] || 0) : 0;
  const hasCatalyst = !reqId || ownedCatalyst >= reqQty || self.role === 'admin';
  const hasHoKiep = (self.tribulationBuffUntil || 0) > Date.now();
  const hoKiepCount = self.inventory['ho_kiep_dan'] || 0;

  // Dynamic dramatic context detection!
  const nearbyBeast = entities.some(
    (e) =>
      e.worldId === self.worldId &&
      e.kind === 'demon_beast' &&
      e.respawnAt === 0 &&
      Math.hypot(e.x - self.x, e.y - self.y) <= 380
  );
  const inPvp = self.worldId === 'pvp';
  const inDanger = inPvp || nearbyBeast;
  const lowStones = self.spiritStones < 300;
  const curZone = getZoneAtPoint(self.x, self.y, self.worldId);

  const [step, setStep] = useState<'choice' | 'qte'>('choice');
  const [choice, setChoice] = useState<BreakthroughChoice>('dao_tam');
  const [needle, setNeedle] = useState(50);
  const [hits, setHits] = useState<number[]>([]);
  const [lastFeedback, setLastFeedback] = useState<{ text: string; color: string } | null>(null);

  const rafRef = useRef<number>(0);
  const needleRef = useRef<number>(50);
  const dirRef = useRef<number>(1);

  // QTE oscillating needle speed scales slightly with major realm & danger!
  useEffect(() => {
    if (step !== 'qte') return;
    let lastT = performance.now();
    const speed = isMajor ? (inDanger ? 148 : 132) : inDanger ? 115 : 98;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      let next = needleRef.current + dirRef.current * speed * dt;
      if (next >= 98) {
        next = 98;
        dirRef.current = -1;
      } else if (next <= 2) {
        next = 2;
        dirRef.current = 1;
      }
      needleRef.current = next;
      setNeedle(next);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [step, isMajor, inDanger]);

  const avgQteScore = hits.length > 0 ? Math.round(hits.reduce((a, b) => a + b, 0) / hits.length) : 60;
  const previewRate = Math.round(
    computeBreakthroughChance({
      baseRate: realm.breakthroughRate,
      hasHoKiepBuff: hasHoKiep,
      choice,
      qteScore: hits.length > 0 ? avgQteScore : 75,
      dangerContext: inDanger,
    }) * 100
  );

  const triggerQteHit = () => {
    const pos = needleRef.current;
    const dist = Math.abs(pos - 50);
    let score = 15;
    let fb = { text: 'ĐỨT KHÍ! (15đ)', color: '#ff5268' };
    if (dist <= 9) {
      score = 100;
      fb = { text: '✦ KIM QUANG HOÀN MỸ! (100đ)', color: '#ffe875' };
      sfx.pickup();
    } else if (dist <= 21) {
      score = 72;
      fb = { text: '◆ LỤC NGỌC ỔN ĐỊNH (72đ)', color: '#58e396' };
      sfx.click();
    } else {
      sfx.error();
    }
    setLastFeedback(fb);
    const nextHits = [...hits, score];
    setHits(nextHits);

    if (nextHits.length >= totalRounds) {
      const finalQte = Math.round(nextHits.reduce((a, b) => a + b, 0) / nextHits.length);
      sfx.breakthrough();
      window.setTimeout(() => {
        onSend({
          type: 'breakthrough',
          choice,
          qteScore: finalQte,
          dangerContext: inDanger,
        });
        onClose();
      }, 260);
    }
  };

  useEffect(() => {
    if (step !== 'qte') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        triggerQteHit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (self.realmId >= REALMS.length - 1) {
    return (
      <div className="px-box px-box-gold" style={{ padding: 14, textAlign: 'center' }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#f5c451' }}>Đã Đạt Đỉnh Cảnh Giới Hiện Tại!</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Dramatic Context Banner */}
      <div
        className="px-box"
        style={{
          padding: 10,
          borderColor: inDanger ? '#ff5268' : isMajor ? '#b876ff' : '#f5c451',
          background: inDanger
            ? 'rgba(84, 16, 30, 0.72)'
            : isMajor
            ? 'rgba(54, 22, 86, 0.72)'
            : 'rgba(18, 28, 52, 0.85)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
          <strong style={{ fontSize: 14, color: isMajor ? '#e5b8ff' : '#ffe28a' }}>
            {isMajor ? '⚡ ĐẠI CẢNH GIỚI · THIÊN KIẾP ĐỘ PHÁ' : '✦ TIỂU CẢNH GIỚI · XUNG QUAN'} → {nextRealm.name}
          </strong>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#58e396' }}>Dự kiến: ~{previewRate}%</span>
        </div>
        <div style={{ fontSize: 11, color: '#dbe6ff', lineHeight: 1.45 }}>
          {inDanger ? (
            <span style={{ color: '#ff8da1' }}>
              🔥 <strong>Cảnh Báo Hiểm Địa ({curZone.name}):</strong> Ngươi đang độ kiếp giữa sát khí bủa vây! Đạt Kim Quang QTE sẽ cộng thêm <strong>+5%</strong> đột phá, nhưng thất bại dễ dính <strong>Tẩu Hỏa</strong>!
            </span>
          ) : lowStones ? (
            <span style={{ color: '#ffd166' }}>
              ⚠ <strong>Linh Thạch Cạn Kiệt ({self.spiritStones}):</strong> Không đủ Linh Thạch lập trận phụ trợ — chỉ có thể dựa vào Đạo Tâm & QTE Xung Quan!
            </span>
          ) : (
            <span>
              ☯ <strong>Địa Thế ({curZone.name}):</strong> Linh khí ổn định. Vượt qua <strong>Vấn Đạo Tâm</strong> &amp; <strong>{totalRounds} nhịp QTE Đan Điền</strong> để dẫn Thiên Kiếp đột phá!
            </span>
          )}
        </div>
        {reqItem && (
          <div style={{ fontSize: 11, marginTop: 6, color: hasCatalyst ? '#58e396' : '#ff7b89' }}>
            Vật phẩm phá chướng bắt buộc: <strong>{reqItem.name} ({ownedCatalyst}/{reqQty})</strong>
          </div>
        )}
        {hoKiepCount > 0 && !hasHoKiep && (
          <button
            className="px-btn"
            style={{ marginTop: 6, padding: '3px 8px', fontSize: 11, borderColor: '#b876ff', color: '#dfb0ff' }}
            onClick={() => {
              sfx.danhoi();
              onSend({ type: 'use_item', itemId: 'ho_kiep_dan' });
            }}
          >
            Dùng Hộ Kiếp Đan (+20% · còn {hoKiepCount})
          </button>
        )}
      </div>

      {/* 3 Failure Tiers Reference */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, fontSize: 10 }}>
        <div style={{ background: 'rgba(255,140,90,0.12)', border: '1px solid #ff8c5a', padding: '5px 6px' }}>
          <div style={{ color: '#ffb38a', fontWeight: 700 }}>1. Thất Bại Nhẹ</div>
          <div style={{ color: '#c7d3f0' }}>Tổn thương kinh mạch (-20% tụ khí 25s, hao 15% Tu Vi).</div>
        </div>
        <div style={{ background: 'rgba(255,66,112,0.14)', border: '1px solid #ff4270', padding: '5px 6px' }}>
          <div style={{ color: '#ff8aa6', fontWeight: 700 }}>2. Tẩu Hỏa Nhập Ma</div>
          <div style={{ color: '#c7d3f0' }}>Biến dị công pháp 45s: <strong>+35% Công</strong> nhưng đốt máu!</div>
        </div>
        <div style={{ background: 'rgba(184,72,255,0.16)', border: '1px solid #b848ff', padding: '5px 6px' }}>
          <div style={{ color: '#e2a8ff', fontWeight: 700 }}>3. Bạo Thể / Tâm Ma</div>
          <div style={{ color: '#c7d3f0' }}>Triệu hồi <strong>Boss Tâm Ma</strong> ngay bên cạnh &amp; phản phệ nặng!</div>
        </div>
      </div>

      {/* STEP 1: DAO TAM DILEMMA */}
      {step === 'choice' && (
        <div className="px-box px-box-indigo" style={{ padding: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 8 }}>
            Chặng 1/2 · Vấn Đạo Tâm: Ngươi Chọn Cách Nào Đối Mặt Thiên Kiếp?
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(
              [
                {
                  id: 'dao_tam' as const,
                  title: '☯ Giữ Vững Đạo Tâm (Chính Đạo)',
                  desc: '+10% tỷ lệ · Giảm mạnh nguy cơ Tẩu Hỏa / Bạo Thể.',
                  accent: '#58e396',
                  disabled: false,
                },
                {
                  id: 'pha_chuong' as const,
                  title: '💎 Tiêu 250 Linh Thạch Phá Chướng',
                  desc: '+18% tỷ lệ · Ổn định kinh mạch (hiện có ' + self.spiritStones.toLocaleString('en-US') + ' Đá).',
                  accent: '#52c8ff',
                  disabled: self.spiritStones < 250 && self.role !== 'admin',
                },
                {
                  id: 'ma_khi' as const,
                  title: '🔥 Mượn Ma Khí Ép Cảnh (Cực Hiểm)',
                  desc: '+22% tỷ lệ · Nếu thất bại gần như chắc chắn Tẩu Hỏa hoặc gọi Tâm Ma!',
                  accent: '#ff5277',
                  disabled: false,
                },
              ]
            ).map((opt) => {
              const active = choice === opt.id;
              return (
                <button
                  key={opt.id}
                  disabled={opt.disabled}
                  className={`px-btn ${active ? 'px-btn-gold' : ''}`}
                  style={{
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderColor: active ? '#ffe28a' : opt.accent,
                    opacity: opt.disabled ? 0.5 : 1,
                  }}
                  onClick={() => {
                    sfx.click();
                    setChoice(opt.id);
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{opt.title}</div>
                    <div style={{ fontSize: 10, opacity: 0.9 }}>{opt.desc}</div>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700 }}>{active ? '✓ CHỌN' : ''}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
            <button className="px-btn" onClick={onClose}>
              Huỷ
            </button>
            <button
              className="px-btn px-btn-gold"
              disabled={!tuViReady || !hasCatalyst}
              onClick={() => {
                sfx.ngukiem();
                setHits([]);
                setLastFeedback(null);
                setStep('qte');
              }}
            >
              {!tuViReady
                ? 'Tu Vi Chưa Đủ 100%'
                : !hasCatalyst
                ? `Thiếu ${reqItem?.name}`
                : `Vào Chặng 2 · QTE Xung Quan (${totalRounds} Nhịp) →`}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: QTE MERIDIAN TIMING BAR */}
      {step === 'qte' && (
        <div className="px-box px-box-gold" style={{ padding: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#ffe28a', marginBottom: 4 }}>
            Chặng 2/2 · Tụ Khí Xung Quan ({hits.length}/{totalRounds})
          </div>
          <div style={{ fontSize: 11, color: '#c7d3f0', marginBottom: 10 }}>
            Bấm <strong>XUNG QUAN!</strong> (hoặc phím <strong>SPACE</strong>) ngay khi mũi tên chạm vùng <strong>Kim Quang</strong> giữa thanh!
          </div>

          {/* Pixel QTE Track */}
          <div
            style={{
              position: 'relative',
              height: 30,
              background: '#0d1324',
              border: '2px solid #f5c451',
              marginBottom: 10,
              overflow: 'hidden',
            }}
          >
            {/* Outer Lục Ngọc zone (29%..71%) */}
            <div
              style={{
                position: 'absolute',
                left: '29%',
                width: '42%',
                top: 0,
                bottom: 0,
                background: 'rgba(62, 199, 154, 0.35)',
                borderLeft: '2px solid #3ec79a',
                borderRight: '2px solid #3ec79a',
              }}
            />
            {/* Center Kim Quang zone (41%..59%) */}
            <div
              style={{
                position: 'absolute',
                left: '41%',
                width: '18%',
                top: 0,
                bottom: 0,
                background: 'rgba(255, 224, 102, 0.55)',
                borderLeft: '2px solid #ffe875',
                borderRight: '2px solid #ffe875',
              }}
            />
            {/* Moving Qi Needle */}
            <div
              style={{
                position: 'absolute',
                left: `calc(${needle}% - 4px)`,
                top: 0,
                bottom: 0,
                width: 8,
                background: '#ffffff',
                boxShadow: '0 0 8px #72ffe0',
              }}
            />
          </div>

          {lastFeedback && (
            <div style={{ fontSize: 13, fontWeight: 700, color: lastFeedback.color, marginBottom: 8 }}>
              {lastFeedback.text}
            </div>
          )}

          <button
            className="px-btn px-btn-gold"
            style={{ width: '100%', padding: '12px 16px', fontSize: 16, fontWeight: 700 }}
            disabled={hits.length >= totalRounds}
            onClick={triggerQteHit}
          >
            ⚡ XUNG QUAN! ({hits.length + 1}/{totalRounds})
          </button>
        </div>
      )}
    </div>
  );
};
