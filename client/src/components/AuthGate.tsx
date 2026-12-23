import React, { useEffect, useState } from 'react';
import { SKINS, type SkinId } from '../../../shared/gameData';
import { sfx } from '../utils/sfx';

interface AuthResult {
  token: string;
  accountId: string;
  displayName: string;
  role?: string;
}

interface Props {
  onAuthenticated: (auth: AuthResult) => void;
}

export const AuthGate: React.FC<Props> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'quick' | 'login' | 'register'>('quick');
  const [displayName, setDisplayName] = useState('Lâm Phàm');
  const [skinId, setSkinId] = useState<SkinId>('male_thanhvan');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d) => setHasAdmin(Boolean(d.hasAdmin)))
      .catch(() => {});
  }, []);

  const handleGuest = async (preset: 'lampham' | 'newbie') => {
    sfx.click();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: displayName.trim() || undefined, preset, skinId }),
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

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sfx.click();
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, displayName, skinId }),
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
        background: '#090d18',
      }}
    >
      {/* Atmospheric background from sliced map */}
      <img
        src="/assets/map/sky-backdrop.webp"
        alt="Vân Mộng Sơn"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 0.35,
          filter: 'blur(2px)',
        }}
      />
      <img
        src="/assets/map/dai-dien.webp"
        alt="Đại Điện"
        style={{
          position: 'absolute',
          width: '62vw',
          maxWidth: 920,
          opacity: 0.45,
          pointerEvents: 'none',
        }}
      />

      <div
        className="px-box px-box-gold"
        style={{
          position: 'relative',
          width: 'min(440px, 92vw)',
          padding: 20,
          background: 'rgba(13, 18, 32, 0.95)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: '#f5c451', letterSpacing: 1 }}>VÂN MỘNG TU TIÊN ONLINE</div>
          <div style={{ fontSize: 12, color: '#52e8b8', marginTop: 4 }}>Thế Giới Tu Chân Pixel · Tông Môn · Luyện Đan · Ngự Kiếm</div>
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          <button className={`px-btn ${mode === 'quick' ? 'px-btn-gold' : ''}`} style={{ flex: 1 }} onClick={() => setMode('quick')}>
            Chơi Ngay
          </button>
          <button className={`px-btn ${mode === 'login' ? 'px-btn-gold' : ''}`} style={{ flex: 1 }} onClick={() => setMode('login')}>
            Đăng Nhập
          </button>
          <button className={`px-btn ${mode === 'register' ? 'px-btn-gold' : ''}`} style={{ flex: 1 }} onClick={() => setMode('register')}>
            Đăng Ký {!hasAdmin ? '👑' : ''}
          </button>
        </div>

        {!hasAdmin && mode === 'register' && (
          <div style={{ background: 'rgba(245, 196, 81, 0.16)', border: '2px solid #f5c451', padding: '6px 10px', fontSize: 12, color: '#ffe28a', marginBottom: 10 }}>
            👑 Server chưa có Admin — Tài khoản đăng ký đầu tiên sẽ tự động làm <strong>ADMIN Tối Cao</strong>!
          </div>
        )}

        {error && (
          <div style={{ background: 'rgba(222, 76, 94, 0.2)', border: '2px solid #de4c5e', padding: '6px 10px', fontSize: 12, color: '#ff9ca8', marginBottom: 12 }}>
            {error}
          </div>
        )}

        {mode !== 'login' && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: '#9aa8c7', marginBottom: 6 }}>Chọn Ngoại Hình (Nam / Nữ):</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {SKINS.map((sk) => {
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
                        backgroundImage: 'url(/assets/sprites/cultivator_sheet.png)',
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: `0px -${sk.row * 56}px`,
                        imageRendering: 'pixelated',
                      }}
                    />
                    <span style={{ fontSize: 10, color: selected ? '#1a1204' : '#eef3ff' }}>{sk.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'quick' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, color: '#9aa8c7', marginBottom: 4 }}>Đạo Hiệu của bạn:</div>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={18}
                placeholder="Nhập tên nhân vật..."
                style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '8px 10px', fontSize: 14 }}
              />
            </div>

            <button
              className="px-btn px-btn-gold"
              disabled={loading}
              onClick={() => handleGuest('lampham')}
              style={{ padding: '10px 12px', fontSize: 14 }}
            >
              Vào Ngay · Luyện Khí VII (Có Tiên Hạc)
            </button>
            <button
              className="px-btn px-btn-jade"
              disabled={loading}
              onClick={() => handleGuest('newbie')}
              style={{ padding: '9px 12px', fontSize: 13 }}
            >
              Khởi Đầu Tân Thủ · Luyện Khí I (Cổng Sơn Môn)
            </button>
          </div>
        ) : (
          <form onSubmit={handleAccountSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {mode === 'register' && (
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Đạo hiệu hiển thị (vd: Hàn Lập)"
                required
                style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '8px 10px', fontSize: 13 }}
              />
            )}
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Tên tài khoản"
              required
              style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '8px 10px', fontSize: 13 }}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mật khẩu"
              required
              style={{ width: '100%', background: '#090d18', border: '2px solid #354166', color: '#fff', padding: '8px 10px', fontSize: 13 }}
            />
            <button type="submit" className="px-btn px-btn-gold" disabled={loading} style={{ padding: '10px 12px', fontSize: 14 }}>
              {mode === 'login' ? 'Bước Vào Sơn Môn' : 'Khai Mở Tiên Lộ'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
