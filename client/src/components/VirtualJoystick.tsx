import React, { useRef, useState } from 'react';

interface Props {
  onMoveVector: (dx: number, dy: number) => void;
}

export const VirtualJoystick: React.FC<Props> = ({ onMoveVector }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const pointerIdRef = useRef<number | null>(null);

  const maxRadius = 32;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    if (dist < 6) {
      onMoveVector(0, 0);
    } else {
      onMoveVector(dx / maxRadius, dy / maxRadius);
    }
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMoveVector(0, 0);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current === e.pointerId) reset();
      }}
      onPointerCancel={reset}
      className="px-box"
      style={{
        width: 96,
        height: 96,
        background: 'rgba(13, 18, 32, 0.55)',
        borderColor: knob.active ? '#f5c451' : '#3a466e',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        touchAction: 'none',
        position: 'relative',
        pointerEvents: 'auto',
      }}
    >
      {/* Crosshair pixel marks */}
      <div style={{ position: 'absolute', width: 2, height: 14, background: 'rgba(245, 196, 81, 0.25)', top: 8 }} />
      <div style={{ position: 'absolute', width: 2, height: 14, background: 'rgba(245, 196, 81, 0.25)', bottom: 8 }} />
      <div style={{ position: 'absolute', height: 2, width: 14, background: 'rgba(245, 196, 81, 0.25)', left: 8 }} />
      <div style={{ position: 'absolute', height: 2, width: 14, background: 'rgba(245, 196, 81, 0.25)', right: 8 }} />

      {/* Draggable Pixel Knob */}
      <div
        style={{
          width: 34,
          height: 34,
          background: knob.active ? '#f5c451' : '#3ec79a',
          border: '2px solid #090c16',
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.35), 0 3px 0 rgba(0,0,0,0.6)',
          transform: `translate(${Math.round(knob.x)}px, ${Math.round(knob.y)}px)`,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};
