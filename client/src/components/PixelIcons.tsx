import React from 'react';

export const PixelIcon: React.FC<{ name: string; size?: number }> = ({ name, size = 24 }) => {
  const s = { width: size, height: size, imageRendering: 'pixelated' as const, flexShrink: 0 };

  switch (name) {
    case 'linhthach':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="1" width="4" height="2" fill="#8ae2ff" />
          <rect x="4" y="3" width="8" height="3" fill="#4da8da" />
          <rect x="5" y="3" width="3" height="3" fill="#9ee8ff" />
          <rect x="3" y="6" width="10" height="4" fill="#327eb3" />
          <rect x="5" y="6" width="4" height="4" fill="#67c7f5" />
          <rect x="4" y="10" width="8" height="3" fill="#255f8f" />
          <rect x="6" y="13" width="4" height="2" fill="#184166" />
        </svg>
      );
    case 'tienngoc':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="5" y="2" width="6" height="2" fill="#a8ffde" />
          <rect x="3" y="4" width="10" height="8" fill="#3ec79a" />
          <rect x="4" y="4" width="4" height="4" fill="#8cf5cf" />
          <rect x="6" y="6" width="4" height="4" fill="#1a7d5c" />
          <rect x="5" y="12" width="6" height="2" fill="#1d6b52" />
        </svg>
      );
    case 'tuluyen':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="2" width="4" height="3" fill="#3ec79a" />
          <rect x="5" y="5" width="6" height="4" fill="#52e8b8" />
          <rect x="3" y="9" width="10" height="3" fill="#f5c451" />
          <rect x="2" y="12" width="12" height="2" fill="#9c7221" />
        </svg>
      );
    case 'congphap':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="2" width="10" height="3" fill="#f5c451" />
          <rect x="4" y="5" width="8" height="7" fill="#e8d5a7" />
          <rect x="5" y="6" width="6" height="1" fill="#5b482c" />
          <rect x="5" y="8" width="5" height="1" fill="#5b482c" />
          <rect x="5" y="10" width="6" height="1" fill="#5b482c" />
          <rect x="3" y="12" width="10" height="2" fill="#b57e1b" />
        </svg>
      );
    case 'luyendan':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="1" width="4" height="2" fill="#58e396" />
          <rect x="4" y="3" width="8" height="2" fill="#b876ff" />
          <rect x="3" y="5" width="10" height="6" fill="#52628a" />
          <rect x="5" y="7" width="6" height="3" fill="#ff7d52" />
          <rect x="4" y="11" width="2" height="3" fill="#354161" />
          <rect x="10" y="11" width="2" height="3" fill="#354161" />
        </svg>
      );
    case 'linhthu':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="2" width="2" height="3" fill="#7ee6ff" />
          <rect x="7" y="1" width="2" height="4" fill="#7ee6ff" />
          <rect x="10" y="2" width="2" height="3" fill="#7ee6ff" />
          <rect x="4" y="6" width="8" height="6" fill="#4da8da" />
          <rect x="5" y="7" width="6" height="4" fill="#9ee8ff" />
          <rect x="5" y="12" width="6" height="2" fill="#2c6f9e" />
        </svg>
      );
    case 'tongmon':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="2" width="10" height="2" fill="#f5c451" />
          <rect x="2" y="4" width="12" height="2" fill="#de4c5e" />
          <rect x="4" y="6" width="2" height="7" fill="#de4c5e" />
          <rect x="10" y="6" width="2" height="7" fill="#de4c5e" />
          <rect x="6" y="7" width="4" height="2" fill="#f5c451" />
          <rect x="2" y="13" width="12" height="2" fill="#7a88a8" />
        </svg>
      );
    case 'nhiemvu':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="2" width="10" height="12" fill="#f5c451" />
          <rect x="4" y="3" width="8" height="10" fill="#1d243b" />
          <rect x="7" y="4" width="2" height="5" fill="#ffe28a" />
          <rect x="7" y="10" width="2" height="2" fill="#ffe28a" />
        </svg>
      );
    case 'hanhtrang':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="5" y="2" width="6" height="2" fill="#f5c451" />
          <rect x="2" y="4" width="12" height="9" fill="#9c6428" />
          <rect x="3" y="5" width="10" height="3" fill="#c9853b" />
          <rect x="7" y="7" width="2" height="3" fill="#ffe28a" />
        </svg>
      );
    case 'hothe':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="2" width="8" height="2" fill="#8cf5cf" />
          <rect x="3" y="4" width="10" height="6" fill="#3ec79a" />
          <rect x="5" y="10" width="6" height="3" fill="#279972" />
          <rect x="7" y="13" width="2" height="2" fill="#1a6e52" />
          <rect x="5" y="5" width="3" height="3" fill="#c9ffed" />
        </svg>
      );
    case 'loiphap':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="8" y="1" width="4" height="3" fill="#e8c8ff" />
          <rect x="6" y="4" width="4" height="3" fill="#b876ff" />
          <rect x="4" y="7" width="7" height="2" fill="#e8c8ff" />
          <rect x="7" y="9" width="4" height="3" fill="#b876ff" />
          <rect x="5" y="12" width="3" height="3" fill="#8c52e0" />
        </svg>
      );
    case 'danhoi':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="2" width="4" height="2" fill="#ff9eb5" />
          <rect x="4" y="4" width="8" height="8" fill="#de4c5e" />
          <rect x="5" y="5" width="2" height="3" fill="#ffc4d2" />
          <rect x="5" y="12" width="6" height="2" fill="#8f2131" />
        </svg>
      );
    case 'vankiem':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="2" width="2" height="9" fill="#8ce2ff" />
          <rect x="2" y="11" width="4" height="1" fill="#f5c451" />
          <rect x="7" y="1" width="2" height="11" fill="#c9f3ff" />
          <rect x="6" y="12" width="4" height="1" fill="#f5c451" />
          <rect x="11" y="2" width="2" height="9" fill="#8ce2ff" />
          <rect x="10" y="11" width="4" height="1" fill="#f5c451" />
        </svg>
      );
    case 'ngukiem':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="11" y="2" width="3" height="3" fill="#c9f3ff" />
          <rect x="9" y="4" width="3" height="3" fill="#8ce2ff" />
          <rect x="7" y="6" width="3" height="3" fill="#52c8ff" />
          <rect x="5" y="8" width="3" height="3" fill="#3b9cd9" />
          <rect x="3" y="9" width="4" height="4" fill="#f5c451" />
          <rect x="2" y="12" width="2" height="2" fill="#de4c5e" />
        </svg>
      );
    case 'chat':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="3" width="12" height="8" fill="#f5c451" />
          <rect x="3" y="4" width="10" height="6" fill="#182038" />
          <rect x="4" y="6" width="2" height="2" fill="#52e8b8" />
          <rect x="7" y="6" width="2" height="2" fill="#52e8b8" />
          <rect x="10" y="6" width="2" height="2" fill="#52e8b8" />
          <rect x="4" y="11" width="3" height="2" fill="#f5c451" />
        </svg>
      );
    case 'sword':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="10" y="2" width="3" height="3" fill="#d9e8ff" />
          <rect x="8" y="4" width="3" height="3" fill="#a8c8f0" />
          <rect x="6" y="6" width="3" height="3" fill="#a8c8f0" />
          <rect x="3" y="8" width="5" height="2" fill="#f5c451" />
          <rect x="3" y="10" width="2" height="3" fill="#9c7221" />
        </svg>
      );
    case 'kiemkhi':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="9" y="2" width="4" height="3" fill="#c9f3ff" />
          <rect x="11" y="4" width="3" height="5" fill="#72ffe0" />
          <rect x="9" y="9" width="4" height="3" fill="#52c8ff" />
          <rect x="5" y="11" width="5" height="2" fill="#f5c451" />
          <rect x="3" y="4" width="4" height="2" fill="#ffffff" />
          <rect x="4" y="7" width="5" height="2" fill="#8ce2ff" />
        </svg>
      );
    case 'sound_on':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="6" width="3" height="4" fill="#96ffe0" />
          <rect x="5" y="4" width="3" height="8" fill="#3ec79a" />
          <rect x="10" y="5" width="2" height="6" fill="#f5c451" />
          <rect x="13" y="3" width="2" height="10" fill="#f5c451" />
        </svg>
      );
    case 'sound_off':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="6" width="3" height="4" fill="#64748b" />
          <rect x="5" y="4" width="3" height="8" fill="#64748b" />
          <rect x="10" y="5" width="2" height="2" fill="#de4c5e" />
          <rect x="12" y="7" width="2" height="2" fill="#de4c5e" />
          <rect x="10" y="9" width="2" height="2" fill="#de4c5e" />
          <rect x="12" y="5" width="2" height="2" fill="#de4c5e" />
          <rect x="12" y="9" width="2" height="2" fill="#de4c5e" />
        </svg>
      );
    default:
      return null;
  }
};
