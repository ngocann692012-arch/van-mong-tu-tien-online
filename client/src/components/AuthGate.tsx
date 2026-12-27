import React, { useEffect, useState } from 'react';
import { SKINS, WEAPONS, WEAPON_MAP, type SkinId, type WeaponId } from '../../../shared/gameData';
import { PixelIcon } from './PixelIcons';
import { sfx } from '../utils/sfx';
import { enterMobileFullscreenIfNeeded } from '../utils/fullscreen';

interface AuthResult {
  token: string;
  accountId: string;
  displayName: string;
  role?: string;
}

interface Props {
  onAuthenticated: (auth: AuthResult) => void;
}

const DAO_NAMES = [
  'Lâm Phàm',
  'Hàn Lập',
  'Diệp Thu',
  'Mộ Dung Tuyết',
  'Tô Mặc',
  'Sở Phong',
  'Lục Tuyết Kỳ',
  'Bạch Tiểu Thuần',
  'Vân Hi',
  'Thanh Huyền',
];

export const AuthGate: React.FC<Props> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'quick' | 'register' | 'login' | 'forgot'>('quick');
  const [displayName, setDisplayName] = useState('Lâm Phàm');
  const [skinId, setSkinId] = useState<SkinId>('male_thanhvan');
  const [weaponId, setWeaponId] = useState<WeaponId>('kiem');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [forgotHint, setForgotHint] = useState('');
  const [forgotNote, setForgotNote] = useState('');
  const [forgotReqId, setForgotReqId] = useState<string>(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem('vmtt_forgot_req_id') || '' : '';
    } catch {
      return '';
    }
  });
  const [forgotResult, setForgotResult] = useState<{ status: string; resolvedUsername?: string; tempPassword?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [animStep, setAnimStep] = useState(0);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d) => setHasAdmin(Boolean(d.hasAdmin)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => setAnimStep((s) => (s + 1) % 4), 240);
    return () => window.clearInterval(t);
  }, []);

  const selectedWeapon = WEAPON_MAP[weaponId] || WEAPONS[0];
  const selectedSkin = SKINS.find((s) => s.id === skinId && !s.adminOnly) || SKINS[0];
  const visibleSkins = SKINS.filter((s) => !s.adminOnly && (genderFilter === 'all' || s.gender === genderFilter));

  const handleRandomName = () => {
    sfx.click();
    const candidates = DAO_NAMES.filter((n) => n !== displayName);
    setDisplayName(candidates[Math.floor(Math.random() * candidates.length)] || 'Vân Tiêu');
  };

  const handleGuest = async (preset: 'lampham' | 'newbie') => {
    sfx.click();
    void enterMobileFullscreenIfNeeded();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim() || undefined,
          preset,
          skinId,
          weaponId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi kết nối server');
      onAuthenticated(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sfx.click();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hintName: forgotHint, note: forgotNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gửi yêu cầu thất bại');
      setForgotReqId(data.requestId);
      setForgotResult({ status: 'pending' });
      try {
        window.localStorage.setItem('vmtt_forgot_req_id', data.requestId);
      } catch {
        // ignore
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const checkForgotStatus = async (reqId = forgotReqId) => {
    if (!reqId) return;
    sfx.click();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/auth/forgot-status?requestId=${encodeURIComponent(reqId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không kiểm tra được trạng thái');
      setForgotResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sfx.click();
    void enterMobileFullscreenIfNeeded();
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, displayName, skinId, weaponId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Thất bại');
      onAuthenticated(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#080c17',
        overflowY: 'auto',
        padding: '12px 10px',
      }}
    >
      {/* Layered Map Parallax Backdrop */}
      <img
        src="/assets/map/sky-backdrop.webp"
        alt="Vân Mộng Sơn"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 0.34,
          filter: 'blur(2px)',
          pointerEvents: 'none',
        }}
      />
      <img
        src="/assets/map/dai-dien.webp"
        alt="Vân Mộng Đại Điện"
        style={{
          position: 'fixed',
          width: 'min(980px, 78vw)',
          opacity: 0.32,
          pointerEvents: 'none',
        }}
      />

      <div
        className="px-box px-box-gold"
        style={{
          position: 'relative',
          width: mode === 'login' || mode === 'forgot' ? 'min(450px, 95vw)' : 'min(960px, 96vw)',
          maxHeight: '95vh',
          overflowY: 'auto',
          padding: '16px 18px',
          background: 'linear-gradient(180deg, rgba(14, 20, 36, 0.96) 0%, rgba(9, 13, 25, 0.98) 100%)',
        }}
      >
        {/* Header Title & Mode Tabs */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingBottom: 12,
            borderBottom: '2px solid #263254',
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#f5c451', letterSpacing: 1 }}>
              VÂN MỘNG TU TIÊN ONLINE
            </div>
            <div style={{ fontSize: 12, color: '#72ffe0', marginTop: 2 }}>
              Thất Đại Môn Phái · Thần Binh Tu Chân · Chiến Trường PvP
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`px-btn ${mode === 'quick' ? 'px-btn-gold' : ''}`}
              onClick={() => {
                sfx.click();
                setMode('quick');
                setError('');
              }}
            >
              Tạo Nhân Vật
            </button>
            <button
              type="button"
              className={`px-btn ${mode === 'register' ? 'px-btn-gold' : ''}`}
              onClick={() => {
                sfx.click();
                setMode('register');
                setError('');
              }}
            >
              Đăng Ký {!hasAdmin ? '' : ''}
            </button>
            <button
              type="button"
              className={`px-btn ${mode === 'login' ? 'px-btn-gold' : ''}`}
              onClick={() => {
                sfx.click();
                setMode('login');
                setError('');
              }}
            >
              Đăng Nhập
            </button>
          </div>
        </div>

        {!hasAdmin && mode === 'register' && (
          <div
            style={{
              background: 'rgba(245, 196, 81, 0.16)',
              border: '2px solid #f5c451',
              padding: '7px 12px',
              fontSize: 12,
              color: '#ffe28a',
              marginBottom: 12,
            }}
          >
            Server chưa có Admin — Tài khoản đăng ký đầu tiên sẽ tự động nhận chức <strong>ADMIN Tối Cao</strong> (HUD riêng & quyền ban thưởng)!
          </div>
        )}

        {error && (
          <div
            style={{
              background: 'rgba(222, 76, 94, 0.2)',
              border: '2px solid #de4c5e',
              padding: '7px 12px',
              fontSize: 12,
              color: '#ff9ca8',
              marginBottom: 12,
            }}
          >
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleAccountSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 14, color: '#ffe28a', fontWeight: 700 }}>Đăng Nhập Tài Khoản Đạo Hữu</div>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Tên tài khoản"
              required
              style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '10px 12px', fontSize: 14 }}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mật khẩu"
              required
              style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '10px 12px', fontSize: 14 }}
            />
            <button type="submit" disabled={loading} className="px-btn px-btn-gold" style={{ padding: '11px', fontSize: 15 }}>
              Vào Thế Giới Tu Tiên
            </button>
            <button
              type="button"
              className="px-btn"
              style={{ fontSize: 12, color: '#9ed2ff', borderColor: '#3a5485' }}
              onClick={() => {
                sfx.click();
                setError('');
                setMode('forgot');
                if (forgotReqId) void checkForgotStatus(forgotReqId);
              }}
            >
              Quên Tên Tài Khoản / Mật Khẩu? (Hỏi Admin cấp lại)
            </button>
          </form>
        ) : mode === 'forgot' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 14, color: '#ffe28a', fontWeight: 700 }}>
              <PixelIcon name="key" size={13} /> Khôi Phục Tài Khoản &amp; Mật Khẩu (Cần Admin Xác Nhận)
            </div>
            <div style={{ fontSize: 12, color: '#b7c7eb', background: 'rgba(30, 44, 78, 0.55)', border: '1px solid #3b5387', padding: '8px 10px' }}>
              Nếu bạn quên tên đăng nhập hoặc mật khẩu, hãy gửi yêu cầu để <strong>Admin</strong> đối chiếu &amp; cấp lại. Bạn phải hỏi/chờ Admin duyệt mới nhận được tài khoản và mật khẩu mới!
            </div>

            {forgotReqId && (
              <div className="px-box px-box-indigo" style={{ padding: 10, display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 12, color: '#96ffe0', fontWeight: 700 }}>
                  Trạng thái yêu cầu gần nhất:{' '}
                  <span style={{ color: forgotResult?.status === 'approved' ? '#58e396' : forgotResult?.status === 'rejected' ? '#ff6b8b' : '#f5c451' }}>
                    {forgotResult?.status === 'approved'
                      ? 'ĐÃ ĐƯỢC ADMIN DUYỆT!'
                      : forgotResult?.status === 'rejected'
                      ? 'Bị từ chối — hãy liên hệ Admin'
                      : 'Đang chờ Admin xác nhận...'}
                  </span>
                </div>
                {forgotResult?.status === 'approved' && forgotResult.resolvedUsername && (
                  <div style={{ background: '#09141d', border: '2px solid #3ec79a', padding: 8, fontSize: 12, color: '#eef3ff', display: 'grid', gap: 4 }}>
                    <div>
                      Tên tài khoản: <strong style={{ color: '#f5c451' }}>{forgotResult.resolvedUsername}</strong>
                    </div>
                    <div>
                      Mật khẩu mới: <strong style={{ color: '#58e396' }}>{forgotResult.tempPassword}</strong>
                    </div>
                    <button
                      type="button"
                      className="px-btn px-btn-jade"
                      style={{ marginTop: 4 }}
                      onClick={() => {
                        sfx.click();
                        setUsername(forgotResult.resolvedUsername || '');
                        setPassword(forgotResult.tempPassword || '');
                        setMode('login');
                      }}
                    >
                      Điền &amp; Chuyển Sang Đăng Nhập
                    </button>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" disabled={loading} className="px-btn px-btn-gold" style={{ fontSize: 11 }} onClick={() => void checkForgotStatus()}>
                    <PixelIcon name="refresh" size={13} /> Kiểm Tra Admin Đã Duyệt Chưa
                  </button>
                  <button
                    type="button"
                    className="px-btn"
                    style={{ fontSize: 11 }}
                    onClick={() => {
                      setForgotReqId('');
                      setForgotResult(null);
                      try { window.localStorage.removeItem('vmtt_forgot_req_id'); } catch {}
                    }}
                  >
                    Gửi Yêu Cầu Mới
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                type="text"
                value={forgotHint}
                onChange={(e) => setForgotHint(e.target.value)}
                placeholder="Tên nhân vật / Đạo hiệu trong game (để Admin tìm)"
                required
                style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '9px 12px', fontSize: 13 }}
              />
              <input
                type="text"
                value={forgotNote}
                onChange={(e) => setForgotNote(e.target.value)}
                placeholder="Lời nhắn / Chứng minh cho Admin (cảnh giới, tông môn, biệt danh...)"
                style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '9px 12px', fontSize: 13 }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="px-btn"
                  onClick={() => {
                    sfx.click();
                    setError('');
                    setMode('login');
                  }}
                >
                  ← Quay Lại
                </button>
                <button type="submit" disabled={loading} className="px-btn px-btn-gold" style={{ flex: 1, padding: '10px', fontSize: 14 }}>
                  Gửi Yêu Cầu Hỏi Admin
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(295px, 1fr))',
              gap: 16,
              alignItems: 'start',
            }}
          >
            {/* LEFT: CHARACTER & SECT PEDESTAL PREVIEW */}
            <div
              className="px-box px-box-indigo"
              style={{
                padding: 14,
                borderColor: selectedWeapon.color,
                background: 'linear-gradient(180deg, rgba(16, 23, 42, 0.96) 0%, rgba(10, 14, 26, 0.98) 100%)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="px-tag" style={{ color: selectedWeapon.accent, borderColor: selectedWeapon.color }}>
                  {selectedWeapon.sectName}
                </span>
                <span style={{ fontSize: 12, color: '#f5c451', fontWeight: 700 }}>{selectedWeapon.weaponLabel}</span>
              </div>

              {/* Animated Stage */}
              <div
                style={{
                  position: 'relative',
                  height: 154,
                  background: `radial-gradient(circle at 50% 62%, ${selectedWeapon.color}2e 0%, #090d19 74%)`,
                  border: '2px solid #263254',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  marginBottom: 10,
                }}
              >
                {/* Rotating formation ring */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: 14,
                    width: 126,
                    height: 36,
                    border: `2px dashed ${selectedWeapon.color}`,
                    opacity: 0.55,
                  }}
                />
                {/* Cultivator Sprite + Held Floating Weapon */}
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      transform: 'scale(1.85)',
                      transformOrigin: 'center center',
                      backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=4)',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: `-${(animStep % 4) * 56}px -${selectedSkin.row * 56}px`,
                      imageRendering: 'pixelated',
                    }}
                  />
                  <div
                    style={{
                      transform: `translateY(${animStep % 2 === 0 ? -6 : -10}px)`,
                      transition: 'transform 0.22s steps(2)',
                      filter: `drop-shadow(0 0 6px ${selectedWeapon.color})`,
                    }}
                  >
                    <PixelIcon name={`weapon_${selectedWeapon.id}`} size={44} />
                  </div>
                </div>

                {/* Live nameplate preview */}
                <div
                  style={{
                    position: 'absolute',
                    top: 8,
                    padding: '2px 10px',
                    background: 'rgba(9, 13, 24, 0.88)',
                    border: `1.5px solid ${selectedWeapon.color}`,
                    fontSize: 12,
                    color: '#fff',
                    fontWeight: 700,
                  }}
                >
                  [{selectedWeapon.name}] {displayName.trim() || 'Vô Danh'}
                </div>
                <div style={{ position: 'absolute', bottom: 4, right: 8, fontSize: 10, color: '#9aa8c7' }}>
                  {selectedSkin.label}
                </div>
              </div>

              {/* Special Mechanic Callout */}
              <div
                style={{
                  background: 'rgba(9, 13, 24, 0.88)',
                  border: `2px solid ${selectedWeapon.color}`,
                  padding: '8px 10px',
                  marginBottom: 10,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: selectedWeapon.accent }}>
                  <PixelIcon name="star" size={13} /> Cơ Chế: {selectedWeapon.mechanicTitle}
                </div>
                <div style={{ fontSize: 11, color: '#d7e2fc', marginTop: 3, lineHeight: 1.4 }}>
                  {selectedWeapon.mechanicDesc}
                </div>
              </div>

              {/* 4 Stat Bars */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
                {(
                  [
                    ['Công Kích', selectedWeapon.stats.atk, '#ff7854'],
                    ['Tầm Đánh', selectedWeapon.stats.range, '#52c8ff'],
                    ['Khống Chế', selectedWeapon.stats.control, '#c37dff'],
                    ['Sinh Tồn', selectedWeapon.stats.sustain, '#3ec79a'],
                  ] as const
                ).map(([lbl, val, col]) => (
                  <div key={lbl} style={{ fontSize: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#9aa8c7', marginBottom: 2 }}>
                      <span>{lbl}</span>
                      <span style={{ color: '#eef3ff' }}>{val}</span>
                    </div>
                    <div className="px-bar-track" style={{ height: 7 }}>
                      <div className="px-bar-fill" style={{ width: `${val}%`, background: col }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Basic Attack + 4 Unique Skills */}
              <div style={{ fontSize: 11, color: '#f5c451', fontWeight: 700, marginBottom: 5 }}>
                Tuyệt Kỹ Môn Phái ({selectedWeapon.basicAttack.name} + 4 Chiêu Thức):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                {selectedWeapon.skills.map((sk) => (
                  <div
                    key={sk.id}
                    style={{
                      background: 'rgba(12, 18, 34, 0.9)',
                      border: `1.5px solid ${sk.color}`,
                      padding: '5px 7px',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 700, color: sk.color }}>
                      [{sk.hotkey}] {sk.name}
                    </div>
                    <div style={{ fontSize: 10, color: '#b7c4e3', marginTop: 2, lineHeight: 1.25 }}>
                      {sk.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT: 7 SECTS WEAPON SELECTOR + SKINS + ACCOUNT FIELDS */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Step 1: Choose Sect / Weapon */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 6 }}>
                  1. Chọn Môn Phái & Vũ Khí Luyện Tập (7 Phái):
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 6 }}>
                  {WEAPONS.filter((w) => !w.requiredSkinId).map((w) => {
                    const active = weaponId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        className={`px-btn ${active ? 'px-btn-gold' : ''}`}
                        onClick={() => {
                          sfx.basicSlash(w.id);
                          setWeaponId(w.id);
                        }}
                        style={{
                          flexDirection: 'column',
                          padding: '7px 6px',
                          gap: 4,
                          borderColor: active ? '#ffe28a' : w.color,
                          background: active ? undefined : 'linear-gradient(180deg, #161f38 0%, #0f1526 100%)',
                        }}
                      >
                        <PixelIcon name={`weapon_${w.id}`} size={26} />
                        <span style={{ fontSize: 13, fontWeight: 700, color: active ? '#1a1204' : w.accent }}>
                          {w.name}
                        </span>
                        <span style={{ fontSize: 9, color: active ? '#3b2806' : '#9aa8c7', textAlign: 'center', lineHeight: 1.15 }}>
                          {w.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Choose Skin */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#f5c451' }}>2. Chọn Ngoại Hình Nhân Vật:</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {(
                      [
                        ['all', 'Tất cả'],
                        ['male', 'Nam'],
                        ['female', 'Nữ'],
                      ] as const
                    ).map(([g, label]) => (
                      <button
                        key={g}
                        type="button"
                        className={`px-btn ${genderFilter === g ? 'px-btn-jade' : ''}`}
                        style={{ padding: '2px 8px', fontSize: 11 }}
                        onClick={() => {
                          sfx.click();
                          setGenderFilter(g);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {visibleSkins.map((sk) => {
                    const selected = skinId === sk.id;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        className={`px-btn ${selected ? 'px-btn-gold' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setSkinId(sk.id);
                        }}
                        style={{
                          flexDirection: 'column',
                          padding: '5px 4px',
                          gap: 3,
                          borderColor: selected ? '#f5c451' : sk.accent,
                        }}
                      >
                        <div
                          style={{
                            width: 56,
                            height: 56,
                            transform: 'scale(0.8)',
                            margin: '-6px 0',
                            backgroundImage: 'url(/assets/sprites/cultivator_sheet.png?v=4)',
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: `${selected ? -(animStep % 4) * 56 : 0}px -${sk.row * 56}px`,
                            imageRendering: 'pixelated',
                          }}
                        />
                        <span style={{ fontSize: 10, color: selected ? '#1a1204' : '#eef3ff' }}>{sk.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Name + Register or Quick Enter */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f5c451', marginBottom: 6 }}>
                  3. Danh Xưng & Nhập Thế:
                </div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={18}
                    placeholder="Nhập Đạo Hiệu nhân vật..."
                    style={{
                      flex: 1,
                      minWidth: 0,
                      background: '#090d18',
                      border: '2px solid #354166',
                      color: '#fff',
                      padding: '8px 10px',
                      fontSize: 14,
                    }}
                  />
                  <button
                    type="button"
                    className="px-btn"
                    onClick={handleRandomName}
                    title="Đổi Đạo Hiệu ngẫu nhiên"
                    style={{ padding: '8px 10px', fontSize: 13, flexShrink: 0 }}
                  >
                    Ngẫu Nhiên
                  </button>
                </div>

                {mode === 'quick' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <button
                      type="button"
                      className="px-btn px-btn-gold"
                      disabled={loading}
                      onClick={() => handleGuest('newbie')}
                      style={{ padding: '11px 12px', fontSize: 14 }}
                    >
                      Bái Sư {selectedWeapon.sectName} · Khởi Đầu Tân Thủ
                    </button>
                    <button
                      type="button"
                      className="px-btn px-btn-jade"
                      disabled={loading}
                      onClick={() => handleGuest('lampham')}
                      style={{ padding: '9px 12px', fontSize: 13 }}
                    >
                      Vào Nhanh Luyện Khí VII (Có Tiên Hạc & {selectedWeapon.name})
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleAccountSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Tên đăng nhập (>= 3 ký tự)"
                      required
                      style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '8px 10px', fontSize: 13 }}
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mật khẩu (>= 4 ký tự)"
                      required
                      style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '8px 10px', fontSize: 13 }}
                    />
                    <button type="submit" disabled={loading} className="px-btn px-btn-gold" style={{ padding: '11px 12px', fontSize: 14 }}>
                      {!hasAdmin ? 'Tạo Tài Khoản ADMIN & Vào Game' : `Đăng Ký & Gia Nhập ${selectedWeapon.sectName}`}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
