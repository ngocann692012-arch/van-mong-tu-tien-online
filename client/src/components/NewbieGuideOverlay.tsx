import React, { useEffect, useState } from 'react';
import { PixelIcon } from './PixelIcons';
import type { GuideActionModal, GuidePayload } from '../../../shared/protocol';
import { sfx } from '../utils/sfx';

export interface GuideStepDef {
  id: string;
  badge: string;
  title: string;
  icon: string;
  accent: string;
  summary: string;
  bullets: { icon: string; label: string; desc: string }[];
  tip: string;
  actionModal?: GuideActionModal;
  actionLabel?: string;
}

export const NEWBIE_GUIDE_STEPS: GuideStepDef[] = [
  {
    id: 'move_map',
    badge: 'BƯỚC 1 / 5 · NHẬP MÔN',
    title: 'Di Chuyển & Bản Đồ Vân Mộng Tông',
    icon: '',
    accent: '#52e8b8',
    summary: 'Chào mừng đạo hữu đến với Vân Mộng Tu Tiên Online! Hãy làm quen cách di chuyển và các đảo tu luyện chính:',
    bullets: [
      { icon: '', label: 'Di chuyển dễ dàng', desc: 'Trên điện thoại kéo Joystick góc trái; trên PC dùng WASD / mũi tên hoặc chạm trực tiếp lên mặt đất.' },
      { icon: '', label: 'Đại Điện & Tàng Kinh Các', desc: 'Đứng tại Đại Điện được x2 tốc độ Tụ Khí. Gặp Trưởng Lão ở Tàng Kinh Các để học Công Pháp.' },
      { icon: '', label: 'Diễn Võ Trường & PvP', desc: 'Đánh Mộc Nhân / Yêu Thú ở Diễn Võ Trường (phía Đông). Đi qua Cổng Sơn Môn xuống cầu thang Nam để vào Đấu Trường PvP!' },
    ],
    tip: 'Mẹo: Bấm Bản Đồ (góc phải trên) để tự động chạy tới bất kỳ khu vực nào trong tông môn!',
    actionModal: 'map',
    actionLabel: 'Mở Bản Đồ Ngay',
  },
  {
    id: 'cultivate',
    badge: 'BƯỚC 2 / 5 · TU LUYỆN',
    title: 'Tụ Khí, Công Pháp & Linh Thú',
    icon: '',
    accent: '#72ffe0',
    summary: 'Tích lũy Tu Vi là con đường chính để tăng Cảnh Giới và Lực Chiến:',
    bullets: [
      { icon: '', label: 'Tụ Khí / Tự Tu', desc: 'Bấm nút Tụ Khí (góc trái dưới) hoặc bật Tự Tu để nhân vật tự động hấp thụ linh khí và tự đánh quái gần đó.' },
      { icon: '', label: 'Công Pháp & Cường Hóa', desc: 'Dùng Linh Thạch mua và nâng cấp Công Pháp, cường hóa Vũ Khí trong mục Tu Luyện để tăng mạnh Khí Huyết & Công Kích.' },
      { icon: '', label: 'Linh Thú & Đan x2', desc: 'Triệu hồi Linh Thú đồng hành, bật Tụ Linh & dùng Đan x2 để tăng tốc độ tu luyện vượt trội!' },
    ],
    tip: 'Mẹo: Nhớ bấm Phúc Lợi (Điểm Danh) mỗi ngày để nhận miễn phí Linh Thạch, Tiên Ngọc & Đan Dược!',
    actionModal: 'congphap',
    actionLabel: 'Mở Công Pháp',
  },
  {
    id: 'combat_dodge',
    badge: 'BƯỚC 3 / 5 · CHIẾN ĐẤU',
    title: 'Chiêu Thức, Né Vòng Đỏ & Phản Kích',
    icon: '',
    accent: '#ff7d6b',
    summary: 'Quái vật & Boss rất thông minh — chúng sẽ chủ động truy đuổi và tung đòn cảnh báo!',
    bullets: [
      { icon: '', label: 'Đánh thường & 4 Kỹ Năng', desc: 'Dùng cụm nút góc phải (phím Space / 1-2-3-4 trên PC). Chiêu 1 thường là lướt + Hộ Thuẫn giảm 50% sát thương!' },
      { icon: '', label: 'Né Vòng Cảnh Báo Đỏ', desc: 'Khi quái/Boss hiện vòng tròn đỏ đang đầy dần trên đất, hãy chạy hoặc lướt ra ngoài trước khi nổ!' },
      { icon: '', label: 'Né Hoàn Hảo & Liên Trảm', desc: 'Né thành công kích hoạt NÉ HOÀN HẢO (+22% Linh Lực & +35% sát thương PHẢN KÍCH 4.5s). Diệt quái liên tục lên Liên Trảm x5 (+40% thưởng)!' },
    ],
    tip: 'Mẹo: Mỗi loại Vũ Khí (Kiếm, Đao, Thương, Pháp, Họa, Cung, Quạt) có cơ chế đánh khác hẳn nhau — thử đổi trong mục Tu Luyện!',
    actionModal: 'tuluyen',
    actionLabel: 'Xem Môn Phái & Vũ Khí',
  },
  {
    id: 'breakthrough',
    badge: 'BƯỚC 4 / 5 · ĐỘT PHÁ',
    title: 'Đột Phá Cảnh Giới · Bí Cảnh Trảm Boss',
    icon: '',
    accent: '#c48bff',
    summary: 'Khi thanh Tu Vi (TV) đầy 100%, bạn sẽ bước vào Bí Cảnh Boss · Đài Phong Ấn để đột phá:',
    bullets: [
      { icon: '', label: '1v1 Boss Thủ Hộ Cảnh Giới', desc: 'Bấm nút vàng Đột Phá ở góc trái trên để vào đấu trường riêng (không bị ai ks). Trảm Boss xong sẽ tự thăng cảnh giới!' },
      { icon: '', label: 'Chuẩn Bị Đan Dược', desc: 'Đại cảnh giới (như lên Trúc Cơ, Kim Đan...) cần Đan xúc tác (luyện tại Luyện Đan hoặc săn Boss). Ăn Hộ Kiếp Đan giảm 35% sát thương Boss!' },
      { icon: '', label: 'An Toàn Khi Rút Lui', desc: 'Nếu Boss mạnh quá, bấm Rút Lui hoặc đi xuống vòng trận xanh phía Nam. Thua KHÔNG làm mất Đan xúc tác!' },
    ],
    tip: 'Mẹo: Khi Boss dưới 50% máu sẽ vào trạng thái CUỒNG NỘ — căn né vòng đỏ để Phản Kích cực nhanh!',
    actionModal: 'breakthrough',
    actionLabel: 'Xem Đột Phá',
  },
  {
    id: 'talents_social',
    badge: 'BƯỚC 5 / 5 · THÀNH TIÊN',
    title: 'Thiên Phú, Luyện Đan & Giao Lưu',
    icon: '*',
    accent: '#f5c451',
    summary: 'Những tính năng giúp nhân vật của bạn mạnh vượt trội so với đồng đạo:',
    bullets: [
      { icon: '', label: 'Quay 3 Ô Thiên Phú', desc: 'Vào Hồ Sơ → Thiên Phú để quay linh căn/thể chất (có khóa ô ưng ý, bảo hiểm Pity và Combo ẩn cực mạnh!).' },
      { icon: '', label: 'Luyện Đan & Chợ Đen', desc: 'Thu thập Linh Thảo & Yêu Đan để luyện Trúc Cơ Đan, Hộ Kiếp Đan hoặc mua bán với người chơi khác tại Chợ Đen.' },
      { icon: '', label: 'Chat & Xem Hồ Sơ', desc: 'Chạm vào nhân vật người khác để xem Hồ Sơ, tặng Linh Thạch, mời vào Tông Môn hoặc rủ lên Đấu Trường PvP!' },
    ],
    tip: 'Bạn có thể mở lại bảng Hướng Dẫn này bất cứ lúc nào bằng nút [?] ở góc trên màn hình!',
    actionModal: 'profile',
    actionLabel: 'Mở Hồ Sơ & Thiên Phú',
  },
];

interface Props {
  guide: GuidePayload | null;
  onClose: (markDone?: boolean) => void;
  onOpenModal: (modal: GuideActionModal) => void;
  onSwitchToFullGuide: () => void;
}

export const NewbieGuideOverlay: React.FC<Props> = ({
  guide,
  onClose,
  onOpenModal,
  onSwitchToFullGuide,
}) => {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!guide) return;
    if (guide.mode === 'step' && typeof guide.stepIndex === 'number') {
      setStepIdx(Math.max(0, Math.min(NEWBIE_GUIDE_STEPS.length - 1, guide.stepIndex)));
    } else if (guide.mode === 'full') {
      setStepIdx(0);
    }
  }, [guide]);

  if (!guide) return null;

  const isCustom = guide.mode === 'custom';
  const isAdminPushed = Boolean(guide.forcedByAdmin);

  if (isCustom) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 62,
          background: 'rgba(6, 9, 18, 0.72)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 12,
        }}
      >
        <div
          className="px-box anim-pop-in"
          style={{
            width: 'min(520px, 96vw)',
            maxHeight: '88vh',
            overflowY: 'auto',
            borderColor: '#f5c451',
            background: 'linear-gradient(180deg, rgba(36, 16, 32, 0.97) 0%, rgba(16, 19, 34, 0.98) 100%)',
            padding: 16,
            boxShadow: '0 0 0 3px #121728, 0 0 28px rgba(245, 196, 81, 0.35)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
            <div>
              <div
                style={{
                  display: 'inline-block',
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 7px',
                  background: '#ff5268',
                  color: '#fff',
                  marginBottom: 6,
                  letterSpacing: 0.5,
                }}
              >
                HƯỚNG DẪN TRỰC TIẾP TỪ ADMIN{guide.senderName ? ` · ${guide.senderName}` : ''}
              </div>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#ffe28a', lineHeight: 1.25 }}>
                <PixelIcon name="codex" size={13} /> {guide.title || 'Chỉ Dẫn Từ Quản Trị Viên'}
              </div>
            </div>
            <button
              className="px-btn"
              style={{ padding: '3px 8px', fontSize: 11, flexShrink: 0 }}
              onClick={() => {
                sfx.click();
                onClose(false);
              }}
            >
              X
            </button>
          </div>

          <div
            className="px-box px-box-indigo"
            style={{
              padding: '12px 14px',
              fontSize: 13,
              lineHeight: 1.55,
              color: '#eef3ff',
              whiteSpace: 'pre-wrap',
              marginBottom: 12,
              borderColor: '#4c5f94',
            }}
          >
            {guide.message || 'Hãy làm theo hướng dẫn của Admin để trải nghiệm game tốt nhất nhé!'}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {guide.actionModal && (
                <button
                  className="px-btn px-btn-jade"
                  style={{ fontSize: 12, padding: '6px 12px' }}
                  onClick={() => {
                    sfx.pickup();
                    const m = guide.actionModal!;
                    onClose(false);
                    onOpenModal(m);
                  }}
                >
                  → {guide.actionLabel || 'Mở Tính Năng Này'}
                </button>
              )}
              <button
                className="px-btn"
                style={{ fontSize: 11, padding: '6px 10px' }}
                onClick={() => {
                  sfx.click();
                  onSwitchToFullGuide();
                }}
              >
                Xem Full HD Tân Thủ
              </button>
            </div>
            <button
              className="px-btn px-btn-gold"
              style={{ fontSize: 12, padding: '6px 14px' }}
              onClick={() => {
                sfx.click();
                onClose(false);
              }}
            >
              Đã Hiểu
            </button>
          </div>
        </div>
      </div>
    );
  }

  const step = NEWBIE_GUIDE_STEPS[stepIdx] || NEWBIE_GUIDE_STEPS[0];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === NEWBIE_GUIDE_STEPS.length - 1;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 62,
        background: 'rgba(6, 9, 18, 0.74)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 10,
      }}
    >
      <div
        className="px-box px-box-gold anim-pop-in"
        style={{
          width: 'min(580px, 96vw)',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '14px 16px',
          background: 'linear-gradient(180deg, rgba(18, 24, 44, 0.98) 0%, rgba(11, 15, 28, 0.98) 100%)',
          borderColor: step.accent,
        }}
      >
        {/* Top bar: Admin badge (if pushed) + Step label + Skip button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {isAdminPushed && (
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 6px',
                  background: '#ff5268',
                  color: '#fff',
                }}
              >
                ADMIN {guide.senderName || ''} GỬI HƯỚNG DẪN
              </span>
            )}
            <span
              className="px-tag"
              style={{ color: step.accent, borderColor: step.accent, fontSize: 10, fontWeight: 700 }}
            >
              {step.badge}
            </span>
          </div>
          <button
            className="px-btn"
            style={{ fontSize: 11, padding: '3px 9px', color: '#c4d0ec', borderColor: '#4c5a82' }}
            onClick={() => {
              sfx.click();
              onClose(true);
            }}
          >
            Bỏ Qua (Skip) X
          </button>
        </div>

        {/* Step selector pills */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
          {NEWBIE_GUIDE_STEPS.map((st, idx) => {
            const active = idx === stepIdx;
            return (
              <button
                key={st.id}
                onClick={() => {
                  sfx.click();
                  setStepIdx(idx);
                }}
                style={{
                  flex: 1,
                  height: 24,
                  background: active ? st.accent : idx < stepIdx ? 'rgba(82, 232, 184, 0.22)' : '#131a2e',
                  color: active ? '#101522' : '#c8d4f0',
                  border: `2px solid ${active ? '#fff' : idx < stepIdx ? '#52e8b8' : '#2d395c'}`,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
                title={st.title}
              >
                {st.icon} {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Title & summary */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 22 }}>{step.icon}</span>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#ffe28a' }}>{step.title}</div>
        </div>
        <div style={{ fontSize: 12, color: '#c8d6f5', marginBottom: 10, lineHeight: 1.45 }}>{step.summary}</div>

        {/* Detailed Bullets */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 10 }}>
          {step.bullets.map((b, i) => (
            <div
              key={i}
              className="px-box px-box-indigo"
              style={{
                padding: '8px 10px',
                display: 'flex',
                gap: 8,
                alignItems: 'flex-start',
                borderColor: '#33426b',
              }}
            >
              <span style={{ fontSize: 16, lineHeight: 1.2, flexShrink: 0 }}>{b.icon}</span>
              <div style={{ fontSize: 12, lineHeight: 1.45, color: '#dde7ff' }}>
                <strong style={{ color: step.accent }}>{b.label}:</strong> {b.desc}
              </div>
            </div>
          ))}
        </div>

        {/* Tip Banner */}
        <div
          style={{
            background: 'rgba(245, 196, 81, 0.11)',
            border: '1px solid rgba(245, 196, 81, 0.55)',
            padding: '7px 10px',
            fontSize: 11,
            color: '#ffe499',
            marginBottom: 12,
            lineHeight: 1.4,
          }}
        >
          {step.tip}
        </div>

        {/* Navigation Footer */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="px-btn"
              disabled={isFirst}
              style={{ fontSize: 12, padding: '6px 10px', opacity: isFirst ? 0.4 : 1 }}
              onClick={() => {
                sfx.click();
                setStepIdx((i) => Math.max(0, i - 1));
              }}
            >
              ◀ Trước
            </button>
            {step.actionModal && (
              <button
                className="px-btn px-btn-jade"
                style={{ fontSize: 11, padding: '6px 10px' }}
                onClick={() => {
                  sfx.pickup();
                  const m = step.actionModal!;
                  onClose(true);
                  onOpenModal(m);
                }}
              >
                {step.actionLabel || 'Thử Ngay'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {!isLast ? (
              <button
                className="px-btn px-btn-gold"
                style={{ fontSize: 12, padding: '6px 14px' }}
                onClick={() => {
                  sfx.click();
                  setStepIdx((i) => Math.min(NEWBIE_GUIDE_STEPS.length - 1, i + 1));
                }}
              >
                Tiếp Theo ▶
              </button>
            ) : (
              <button
                className="px-btn px-btn-gold anim-gold-ready"
                style={{ fontSize: 12, padding: '6px 16px' }}
                onClick={() => {
                  sfx.pickup();
                  onClose(true);
                }}
              >
                Bắt Đầu Tu Tiên!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
