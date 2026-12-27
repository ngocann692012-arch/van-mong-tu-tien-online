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
    case 'weapon_kiem':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="11" y="1" width="3" height="3" fill="#e6faff" />
          <rect x="9" y="3" width="3" height="3" fill="#72ffe0" />
          <rect x="7" y="5" width="3" height="3" fill="#52c8ff" />
          <rect x="5" y="7" width="3" height="3" fill="#3298db" />
          <rect x="3" y="8" width="5" height="2" fill="#f5c451" />
          <rect x="4" y="10" width="2" height="3" fill="#9c7221" />
          <rect x="2" y="12" width="3" height="2" fill="#f5c451" />
        </svg>
      );
    case 'weapon_dao':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="9" y="2" width="4" height="2" fill="#ffe6b3" />
          <rect x="8" y="4" width="5" height="3" fill="#ff7854" />
          <rect x="6" y="6" width="5" height="3" fill="#e64833" />
          <rect x="5" y="8" width="4" height="2" fill="#ffbe55" />
          <rect x="3" y="9" width="4" height="2" fill="#f5c451" />
          <rect x="2" y="11" width="3" height="3" fill="#8c3219" />
        </svg>
      );
    case 'weapon_thuong':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="11" y="1" width="3" height="3" fill="#fff5b8" />
          <rect x="10" y="3" width="3" height="2" fill="#ffd147" />
          <rect x="9" y="5" width="2" height="2" fill="#ff5c5c" />
          <rect x="7" y="6" width="2" height="2" fill="#d98c38" />
          <rect x="5" y="8" width="2" height="2" fill="#b86b24" />
          <rect x="3" y="10" width="2" height="2" fill="#8f5018" />
          <rect x="1" y="12" width="2" height="2" fill="#ffd147" />
        </svg>
      );
    case 'weapon_phap':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="9" y="2" width="4" height="4" fill="#ff70c8" />
          <rect x="10" y="3" width="2" height="2" fill="#fff0fa" />
          <rect x="8" y="5" width="2" height="2" fill="#c37dff" />
          <rect x="6" y="7" width="2" height="2" fill="#9a52db" />
          <rect x="4" y="9" width="2" height="2" fill="#6b3aa8" />
          <rect x="2" y="11" width="2" height="3" fill="#f5c451" />
          <rect x="7" y="2" width="1" height="2" fill="#ffe28a" />
          <rect x="13" y="6" width="1" height="2" fill="#ffe28a" />
        </svg>
      );
    case 'weapon_hoa':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="10" y="2" width="3" height="3" fill="#182038" />
          <rect x="11" y="1" width="3" height="2" fill="#4de8c2" />
          <rect x="9" y="4" width="2" height="2" fill="#ffe28a" />
          <rect x="7" y="6" width="2" height="2" fill="#c9853b" />
          <rect x="5" y="8" width="2" height="2" fill="#9c6428" />
          <rect x="3" y="10" width="2" height="3" fill="#5e3a16" />
          <rect x="2" y="4" width="3" height="2" fill="#ff6b8b" />
          <rect x="11" y="10" width="3" height="3" fill="#ffe28a" />
        </svg>
      );
    case 'weapon_cung':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="5" y="2" width="3" height="2" fill="#f5c451" />
          <rect x="8" y="3" width="2" height="3" fill="#6eff87" />
          <rect x="9" y="6" width="2" height="4" fill="#3ec79a" />
          <rect x="8" y="10" width="2" height="3" fill="#6eff87" />
          <rect x="5" y="12" width="3" height="2" fill="#f5c451" />
          <rect x="5" y="4" width="1" height="8" fill="#d8e8ff" />
          <rect x="3" y="7" width="9" height="2" fill="#ffe86b" />
          <rect x="11" y="6" width="3" height="4" fill="#ffffff" />
        </svg>
      );
    case 'weapon_quat':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="2" width="8" height="2" fill="#a8f9ff" />
          <rect x="2" y="4" width="12" height="3" fill="#63f2ff" />
          <rect x="3" y="7" width="10" height="3" fill="#35bdd1" />
          <rect x="5" y="5" width="2" height="3" fill="#ffe28a" />
          <rect x="9" y="5" width="2" height="3" fill="#ffe28a" />
          <rect x="6" y="10" width="4" height="2" fill="#f5c451" />
          <rect x="7" y="12" width="2" height="2" fill="#9c7221" />
        </svg>
      );
    case 'weapon_guitar':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="11" y="1" width="3" height="2" fill="#3a1c12" />
          <rect x="10" y="3" width="2" height="2" fill="#9c5e2b" />
          <rect x="8" y="4" width="3" height="2" fill="#c9853b" />
          <rect x="6" y="6" width="3" height="2" fill="#e6a84c" />
          <rect x="3" y="7" width="6" height="6" fill="#e0602c" />
          <rect x="4" y="8" width="4" height="4" fill="#ffc44d" />
          <rect x="2" y="9" width="2" height="4" fill="#c4421a" />
          <rect x="4" y="11" width="3" height="2" fill="#fff3d6" />
          <rect x="12" y="1" width="1" height="1" fill="#ffe27a" />
        </svg>
      );
    case 'weapon_ngoclong':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="5" y="2" width="6" height="2" fill="#a9eedf" />
          <rect x="3" y="4" width="2" height="6" fill="#61afb1" />
          <rect x="11" y="4" width="2" height="6" fill="#61afb1" />
          <rect x="5" y="10" width="6" height="2" fill="#a9eedf" />
          <rect x="6" y="5" width="4" height="4" fill="#d8ccf0" />
          <rect x="7" y="6" width="2" height="2" fill="#ffffff" />
          <rect x="7" y="12" width="2" height="3" fill="#61afb1" />
          <rect x="4" y="11" width="2" height="3" fill="#a9eedf" />
          <rect x="10" y="11" width="2" height="3" fill="#a9eedf" />
        </svg>
      );
    case 'weapon_spacium':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="1" width="4" height="14" fill="#58b4ff" />
          <rect x="1" y="6" width="14" height="4" fill="#58b4ff" />
          <rect x="7" y="2" width="2" height="12" fill="#c8f4ff" />
          <rect x="2" y="7" width="12" height="2" fill="#c8f4ff" />
          <rect x="6" y="6" width="4" height="4" fill="#ffffff" />
          <rect x="4" y="4" width="2" height="2" fill="#d83a4a" />
          <rect x="10" y="10" width="2" height="2" fill="#d83a4a" />
        </svg>
      );
    case 'weapon_bass':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="11" y="1" width="3" height="2" fill="#2b2948" />
          <rect x="9" y="3" width="3" height="2" fill="#9c78ff" />
          <rect x="7" y="5" width="3" height="2" fill="#dcd2ff" />
          <rect x="3" y="7" width="6" height="6" fill="#b83c34" />
          <rect x="4" y="8" width="4" height="4" fill="#e68c48" />
          <rect x="4" y="10" width="3" height="2" fill="#f5d8a8" />
          <rect x="2" y="9" width="2" height="4" fill="#7c52f2" />
        </svg>
      );
    case 'spacium_beam':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="1" y="6" width="14" height="4" fill="#3b8cff" />
          <rect x="2" y="7" width="12" height="2" fill="#ffffff" />
          <rect x="11" y="3" width="2" height="10" fill="#8ce0ff" />
          <rect x="10" y="5" width="4" height="6" fill="#c8f4ff" />
        </svg>
      );
    case 'bass_amp':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="3" width="12" height="10" fill="#2f2654" />
          <rect x="3" y="4" width="10" height="2" fill="#a884ff" />
          <rect x="4" y="7" width="8" height="5" fill="#4e30b8" />
          <rect x="6" y="8" width="4" height="3" fill="#dcd2ff" />
        </svg>
      );
    case 'guitar_note':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="5" y="3" width="8" height="2" fill="#ff5eb8" />
          <rect x="5" y="5" width="2" height="7" fill="#ffe27a" />
          <rect x="11" y="5" width="2" height="6" fill="#ffe27a" />
          <rect x="3" y="10" width="4" height="3" fill="#ff5eb8" />
          <rect x="9" y="9" width="4" height="3" fill="#ff5eb8" />
          <rect x="6" y="4" width="6" height="1" fill="#ffffff" />
        </svg>
      );
    case 'guitar_star':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="7" y="1" width="2" height="14" fill="#ffe27a" />
          <rect x="1" y="7" width="14" height="2" fill="#ff5eb8" />
          <rect x="4" y="4" width="8" height="8" fill="#ffb8e6" />
          <rect x="6" y="6" width="4" height="4" fill="#ffffff" />
        </svg>
      );
    case 'jade_lotus':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="2" width="4" height="4" fill="#ffffff" />
          <rect x="4" y="5" width="8" height="5" fill="#a9eedf" />
          <rect x="2" y="8" width="12" height="3" fill="#61afb1" />
          <rect x="4" y="12" width="8" height="2" fill="#d8ccf0" />
        </svg>
      );
    case 'jade_dragon':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="3" width="5" height="3" fill="#a9eedf" />
          <rect x="2" y="5" width="3" height="3" fill="#ffffff" />
          <rect x="6" y="6" width="5" height="3" fill="#61afb1" />
          <rect x="8" y="9" width="5" height="3" fill="#a9eedf" />
          <rect x="4" y="11" width="4" height="2" fill="#d8ccf0" />
        </svg>
      );
    case 'brush':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="10" y="1" width="4" height="4" fill="#4de8c2" />
          <rect x="8" y="4" width="3" height="3" fill="#ffe28a" />
          <rect x="6" y="7" width="3" height="3" fill="#c9853b" />
          <rect x="3" y="10" width="3" height="3" fill="#8f5018" />
          <rect x="1" y="12" width="3" height="3" fill="#ff6b8b" />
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
    case 'crown':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="5" width="2" height="6" fill="#f5c451" />
          <rect x="7" y="3" width="2" height="8" fill="#ffe27a" />
          <rect x="12" y="5" width="2" height="6" fill="#f5c451" />
          <rect x="4" y="7" width="8" height="4" fill="#f5c451" />
          <rect x="2" y="11" width="12" height="2" fill="#b87e1b" />
          <rect x="7" y="8" width="2" height="2" fill="#ff385c" />
        </svg>
      );
    case 'weapon_co_than_an':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="2" width="8" height="2" fill="#dc142c" />
          <rect x="2" y="4" width="2" height="8" fill="#dc142c" />
          <rect x="12" y="4" width="2" height="8" fill="#dc142c" />
          <rect x="4" y="12" width="8" height="2" fill="#dc142c" />
          <rect x="5" y="5" width="6" height="6" fill="#7a0009" />
          <rect x="7" y="4" width="2" height="8" fill="#ff2a2a" />
          <rect x="4" y="7" width="8" height="2" fill="#ff2a2a" />
          <rect x="7" y="7" width="2" height="2" fill="#ffe0e0" />
        </svg>
      );
    case 'dash':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="4" width="6" height="2" fill="#72ffe0" />
          <rect x="4" y="7" width="9" height="2" fill="#ffffff" />
          <rect x="11" y="5" width="2" height="6" fill="#72ffe0" />
          <rect x="13" y="7" width="2" height="2" fill="#ffe27a" />
          <rect x="2" y="10" width="7" height="2" fill="#3ec79a" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="2" width="10" height="2" fill="#72ffe0" />
          <rect x="2" y="4" width="12" height="5" fill="#3ec79a" />
          <rect x="4" y="9" width="8" height="3" fill="#2a9472" />
          <rect x="6" y="12" width="4" height="2" fill="#1b6b52" />
          <rect x="5" y="5" width="2" height="4" fill="#c9ffed" />
        </svg>
      );
    case 'compass':
    case 'sea':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="1" width="8" height="2" fill="#52c8ff" />
          <rect x="2" y="3" width="12" height="10" fill="#183862" />
          <rect x="4" y="13" width="8" height="2" fill="#52c8ff" />
          <rect x="4" y="3" width="8" height="10" fill="#1e4b7a" />
          <rect x="7" y="4" width="2" height="4" fill="#ff5c7a" />
          <rect x="7" y="8" width="2" height="4" fill="#ffe27a" />
          <rect x="6" y="7" width="4" height="2" fill="#ffffff" />
        </svg>
      );
    case 'fire':
    case 'overdrive':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="7" y="1" width="2" height="3" fill="#ffe27a" />
          <rect x="5" y="4" width="6" height="4" fill="#ff6e30" />
          <rect x="3" y="7" width="10" height="5" fill="#ff2448" />
          <rect x="5" y="12" width="6" height="2" fill="#b81234" />
          <rect x="6" y="7" width="4" height="4" fill="#ffe27a" />
        </svg>
      );
    case 'dragon':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="9" y="1" width="2" height="2" fill="#ffd466" />
          <rect x="12" y="2" width="2" height="2" fill="#ffd466" />
          <rect x="7" y="3" width="6" height="4" fill="#ff1c4b" />
          <rect x="10" y="4" width="2" height="1" fill="#ffffff" />
          <rect x="4" y="6" width="6" height="4" fill="#d9143c" />
          <rect x="2" y="9" width="6" height="4" fill="#ff385c" />
          <rect x="6" y="11" width="6" height="3" fill="#ffd466" />
        </svg>
      );
    case 'skull':
    case 'ban':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="2" width="8" height="2" fill="#ffd4dc" />
          <rect x="3" y="4" width="10" height="6" fill="#f1e4e8" />
          <rect x="5" y="6" width="2" height="2" fill="#ff245b" />
          <rect x="9" y="6" width="2" height="2" fill="#ff245b" />
          <rect x="5" y="10" width="6" height="3" fill="#d6c2c8" />
          <rect x="6" y="11" width="1" height="2" fill="#2b0914" />
          <rect x="9" y="11" width="1" height="2" fill="#2b0914" />
        </svg>
      );
    case 'lock':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="5" y="2" width="6" height="2" fill="#94a3b8" />
          <rect x="4" y="4" width="2" height="3" fill="#94a3b8" />
          <rect x="10" y="4" width="2" height="3" fill="#94a3b8" />
          <rect x="3" y="7" width="10" height="7" fill="#f5c451" />
          <rect x="7" y="9" width="2" height="3" fill="#1a1204" />
        </svg>
      );
    case 'unlock':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="2" width="6" height="2" fill="#58e396" />
          <rect x="10" y="4" width="2" height="3" fill="#58e396" />
          <rect x="3" y="7" width="10" height="7" fill="#3ec79a" />
          <rect x="7" y="9" width="2" height="3" fill="#0c261c" />
        </svg>
      );
    case 'key':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="5" width="5" height="6" fill="#f5c451" />
          <rect x="3" y="7" width="2" height="2" fill="#1a1204" />
          <rect x="7" y="7" width="7" height="2" fill="#ffe27a" />
          <rect x="10" y="9" width="2" height="2" fill="#f5c451" />
          <rect x="13" y="9" width="1" height="3" fill="#f5c451" />
        </svg>
      );
    case 'gift':
    case 'chest':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="2" width="4" height="2" fill="#ff5c7a" />
          <rect x="9" y="2" width="4" height="2" fill="#ff5c7a" />
          <rect x="2" y="4" width="12" height="3" fill="#f5c451" />
          <rect x="3" y="7" width="10" height="7" fill="#c9853b" />
          <rect x="7" y="4" width="2" height="10" fill="#ff5c7a" />
        </svg>
      );
    case 'trophy':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="2" width="8" height="6" fill="#f5c451" />
          <rect x="2" y="3" width="2" height="3" fill="#ffe27a" />
          <rect x="12" y="3" width="2" height="3" fill="#ffe27a" />
          <rect x="6" y="8" width="4" height="3" fill="#d49b2a" />
          <rect x="4" y="11" width="8" height="3" fill="#9c6b16" />
          <rect x="6" y="3" width="2" height="3" fill="#fff3b0" />
        </svg>
      );
    case 'gear':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="1" width="4" height="2" fill="#94a3b8" />
          <rect x="6" y="13" width="4" height="2" fill="#94a3b8" />
          <rect x="1" y="6" width="2" height="4" fill="#94a3b8" />
          <rect x="13" y="6" width="2" height="4" fill="#94a3b8" />
          <rect x="3" y="3" width="10" height="10" fill="#cbd5e1" />
          <rect x="6" y="6" width="4" height="4" fill="#1e293b" />
        </svg>
      );
    case 'help':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="2" width="8" height="2" fill="#72ffe0" />
          <rect x="10" y="4" width="2" height="3" fill="#72ffe0" />
          <rect x="7" y="7" width="3" height="2" fill="#72ffe0" />
          <rect x="7" y="9" width="2" height="2" fill="#52e8b8" />
          <rect x="7" y="12" width="2" height="2" fill="#ffe27a" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="7" y="1" width="2" height="14" fill="#ffe27a" />
          <rect x="1" y="7" width="14" height="2" fill="#f5c451" />
          <rect x="4" y="4" width="8" height="8" fill="#ffe27a" />
          <rect x="6" y="6" width="4" height="4" fill="#ffffff" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="3" width="4" height="4" fill="#ff4d6d" />
          <rect x="9" y="3" width="4" height="4" fill="#ff4d6d" />
          <rect x="2" y="5" width="12" height="4" fill="#ff245b" />
          <rect x="4" y="9" width="8" height="3" fill="#d9143c" />
          <rect x="6" y="12" width="4" height="2" fill="#a80d2c" />
        </svg>
      );
    case 'warn':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="7" y="2" width="2" height="2" fill="#f5c451" />
          <rect x="5" y="4" width="6" height="3" fill="#f5c451" />
          <rect x="3" y="7" width="10" height="4" fill="#f59e0b" />
          <rect x="2" y="11" width="12" height="3" fill="#d97706" />
          <rect x="7" y="5" width="2" height="4" fill="#1a1204" />
          <rect x="7" y="11" width="2" height="2" fill="#1a1204" />
        </svg>
      );
    case 'check':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="11" y="3" width="3" height="3" fill="#58e396" />
          <rect x="9" y="5" width="3" height="3" fill="#58e396" />
          <rect x="7" y="7" width="3" height="3" fill="#3ec79a" />
          <rect x="5" y="9" width="3" height="3" fill="#3ec79a" />
          <rect x="3" y="7" width="2" height="3" fill="#58e396" />
        </svg>
      );
    case 'cross':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="3" y="3" width="3" height="3" fill="#ff4d6d" />
          <rect x="10" y="3" width="3" height="3" fill="#ff4d6d" />
          <rect x="6" y="6" width="4" height="4" fill="#ff245b" />
          <rect x="3" y="10" width="3" height="3" fill="#ff4d6d" />
          <rect x="10" y="10" width="3" height="3" fill="#ff4d6d" />
        </svg>
      );
    case 'minigame':
    case 'fish':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="6" width="2" height="4" fill="#52c8ff" />
          <rect x="4" y="5" width="2" height="6" fill="#72ffe0" />
          <rect x="6" y="4" width="6" height="8" fill="#3ec79a" />
          <rect x="12" y="6" width="2" height="4" fill="#72ffe0" />
          <rect x="10" y="6" width="2" height="2" fill="#0c1526" />
          <rect x="7" y="5" width="2" height="2" fill="#ffe27a" />
        </svg>
      );
    case 'trigram':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="1" width="8" height="2" fill="#b876ff" />
          <rect x="2" y="3" width="12" height="10" fill="#2a1647" />
          <rect x="4" y="13" width="8" height="2" fill="#b876ff" />
          <rect x="5" y="4" width="6" height="2" fill="#ffe27a" />
          <rect x="5" y="7" width="2" height="2" fill="#72ffe0" />
          <rect x="9" y="7" width="2" height="2" fill="#72ffe0" />
          <rect x="5" y="10" width="6" height="2" fill="#ffe27a" />
        </svg>
      );
    case 'stone_cut':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="3" width="8" height="10" fill="#64748b" />
          <rect x="2" y="5" width="12" height="6" fill="#475569" />
          <rect x="6" y="5" width="4" height="6" fill="#58e396" />
          <rect x="7" y="6" width="2" height="4" fill="#a8ffde" />
        </svg>
      );
    case 'codex':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="2" y="2" width="12" height="12" fill="#f5c451" />
          <rect x="4" y="3" width="8" height="10" fill="#2a1c42" />
          <rect x="6" y="5" width="4" height="2" fill="#ffe27a" />
          <rect x="5" y="8" width="6" height="1" fill="#72ffe0" />
          <rect x="5" y="10" width="5" height="1" fill="#72ffe0" />
        </svg>
      );
    case 'balance':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="7" y="2" width="2" height="11" fill="#f5c451" />
          <rect x="2" y="4" width="12" height="2" fill="#ffe27a" />
          <rect x="2" y="6" width="3" height="3" fill="#72ffe0" />
          <rect x="11" y="6" width="3" height="3" fill="#ff5c7a" />
          <rect x="4" y="13" width="8" height="2" fill="#b87e1b" />
        </svg>
      );
    case 'refresh':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="3" width="8" height="2" fill="#72ffe0" />
          <rect x="10" y="5" width="3" height="3" fill="#72ffe0" />
          <rect x="4" y="11" width="8" height="2" fill="#52c8ff" />
          <rect x="3" y="8" width="3" height="3" fill="#52c8ff" />
        </svg>
      );
    case 'tower':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="6" y="1" width="4" height="2" fill="#ff5c7a" />
          <rect x="4" y="3" width="8" height="2" fill="#f5c451" />
          <rect x="5" y="5" width="6" height="3" fill="#64748b" />
          <rect x="3" y="8" width="10" height="2" fill="#f5c451" />
          <rect x="4" y="10" width="8" height="4" fill="#475569" />
          <rect x="7" y="11" width="2" height="3" fill="#ffe27a" />
        </svg>
      );
    case 'portal':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="4" y="1" width="8" height="2" fill="#b876ff" />
          <rect x="2" y="3" width="2" height="10" fill="#72ffe0" />
          <rect x="12" y="3" width="2" height="10" fill="#72ffe0" />
          <rect x="4" y="13" width="8" height="2" fill="#b876ff" />
          <rect x="5" y="4" width="6" height="8" fill="#3b1d6e" />
          <rect x="7" y="6" width="2" height="4" fill="#ffffff" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="8" y="1" width="4" height="3" fill="#ffe27a" />
          <rect x="6" y="4" width="4" height="3" fill="#f5c451" />
          <rect x="4" y="7" width="7" height="2" fill="#fff3b0" />
          <rect x="7" y="9" width="4" height="3" fill="#f5c451" />
          <rect x="5" y="12" width="3" height="3" fill="#d97706" />
        </svg>
      );
    case 'meteor':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="10" y="2" width="4" height="2" fill="#ffe27a" />
          <rect x="7" y="4" width="5" height="3" fill="#ff7d52" />
          <rect x="3" y="7" width="7" height="6" fill="#ff245b" />
          <rect x="5" y="9" width="3" height="3" fill="#ffffff" />
        </svg>
      );
    case 'moon':
      return (
        <svg viewBox="0 0 16 16" style={s}>
          <rect x="5" y="2" width="6" height="2" fill="#ff4d8d" />
          <rect x="3" y="4" width="4" height="8" fill="#ff4d8d" />
          <rect x="5" y="12" width="6" height="2" fill="#b81d58" />
          <rect x="7" y="4" width="2" height="2" fill="#ff9cc2" />
          <rect x="7" y="10" width="2" height="2" fill="#ff9cc2" />
        </svg>
      );
    default:
      return null;
  }
};
