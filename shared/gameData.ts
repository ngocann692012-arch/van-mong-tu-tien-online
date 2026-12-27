import { type SeaWorldId, isSeaWorld, getSeaMapDef } from './seaMaps.js';
import { isBackroomsWalkable, clampToNearestBackroomsFloor, BR_SPAWN } from './backroomsGen.js';

export const WORLD_WIDTH = 3840;
export const WORLD_HEIGHT = 2160;

export type WeaponId = 'kiem' | 'dao' | 'thuong' | 'phap' | 'hoa' | 'cung' | 'quat' | 'guitar' | 'ngoclong' | 'spacium' | 'bass' | 'huyet_bai' | 'co_than_an';
export type SkillSlotId = 's1' | 's2' | 's3' | 's4';

export type VfxKind =
  | 'hothe'
  | 'loiphap'
  | 'danhoi'
  | 'vankiem'
  | 'dotpha'
  | 'kiemkhi'
  | 'dao_cleave'
  | 'dao_whirl'
  | 'thuong_thrust'
  | 'thuong_barrage'
  | 'phap_orb'
  | 'phap_meteor'
  | 'hoa_splash'
  | 'hoa_dragon'
  | 'cung_arrow'
  | 'cung_rain'
  | 'quat_wind'
  | 'quat_tornado'
  | 'guitar_strum'
  | 'guitar_encore'
  | 'ngoclong_slash'
  | 'ngoclong_ulti'
  | 'ultraman_slash'
  | 'ultraman_beam'
  | 'ultraman_pillar'
  | 'mio_bass_wave'
  | 'mio_amp_drop'
  | 'huyet_trao'
  | 'huyet_lien'
  | 'huyet_an'
  | 'vuc_huyet'
  | 'than_long'
  | 'vl_tram_nguyet'
  | 'vl_ma_tran'
  | 'vl_huyet_an'
  | 'vl_vuc_tham'
  | 'vl_huyet_long'
  | 'unknown_slash'
  | 'unknown_beam'
  | 'unknown_pillar'
  | 'unknown_halo'
  | 'unknown_vortex'
  | 'tam_nguyet_trinity'
  | 'tam_nguyet_maw'
  | 'tam_nguyet_clone'
  | 'tam_nguyet_sutra'
  | 'tam_nguyet_furnace'
  | 'tam_nguyet_charge'
  | 'tam_nguyet_nova'
  | 'tam_nguyet_laser'
  | 'tam_nguyet_fake_potion'
  | 'tam_nguyet_last_breath'
  | 'boss_telegraph'
  | 'thien_kiep';

export interface WeaponSkillDef {
  slot: SkillSlotId;
  id: string;
  name: string;
  hotkey: string;
  mpCost: number;
  cooldownMs: number;
  damageMult: number;
  color: string;
  vfx: VfxKind;
  behavior: 'shield' | 'dash_shield' | 'backstep_shield' | 'single_burst' | 'line_pierce' | 'aoe_targeted' | 'heal' | 'heal_mp' | 'heal_ally' | 'aoe_self' | 'cone_multi' | 'arrow_fan';
  range: number;
  aoeRadius?: number;
  dashPx?: number;
  lifestealPct?: number;
  knockbackPx?: number;
  description: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  weaponLabel: string;
  sectName: string;
  title: string;
  color: string;
  accent: string;
  requiredSkinId?: SkinId;
  mechanicTitle: string;
  mechanicDesc: string;
  stats: { atk: number; range: number; control: number; sustain: number };
  basicAttack: {
    name: string;
    desc: string;
    cooldownMs: number;
    range: number;
    damageMult: number;
    vfx: VfxKind;
    critChance: number;
    critMult: number;
    aoeRadius?: number;
    coneDeg?: number;
    dashPx?: number;
    lifestealPct?: number;
    knockbackPx?: number;
    comboEvery?: number;
  };
  skills: [WeaponSkillDef, WeaponSkillDef, WeaponSkillDef, WeaponSkillDef];
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'kiem',
    name: 'Kiếm',
    weaponLabel: 'Thanh Vân Kiếm',
    sectName: 'Thanh Vân Kiếm Tông',
    title: 'Ngự Khí Kiếm Đạo',
    color: '#52c8ff',
    accent: '#72ffe0',
    mechanicTitle: 'Kiếm Ý Liên Kích',
    mechanicDesc: 'Phóng kiếm khí tầm trung linh hoạt. Mỗi đòn đánh thứ 3 tự động nổ Bạo Kích Kiếm Ý x1.85.',
    stats: { atk: 85, range: 70, control: 60, sustain: 70 },
    basicAttack: {
      name: 'KIẾM KHÍ',
      desc: 'Phóng kiếm khí tầm 350px; đòn thứ 3 bạo kích mạnh.',
      cooldownMs: 300,
      range: 350,
      damageMult: 1.05,
      vfx: 'kiemkhi',
      critChance: 0.25,
      critMult: 1.75,
      comboEvery: 3,
    },
    skills: [
      {
        slot: 's1',
        id: 'kiem_dot',
        name: 'Kiếm Độn',
        hotkey: '1',
        mpCost: 55,
        cooldownMs: 7500,
        damageMult: 1.2,
        color: '#3ec79a',
        vfx: 'hothe',
        behavior: 'dash_shield',
        range: 240,
        dashPx: 165,
        description: 'Lướt kiếm độn 165px và dựng Hộ Thể Kiếm Thuẫn giảm 50% sát thương 6s.',
      },
      {
        slot: 's2',
        id: 'thien_loi_kiem',
        name: 'Thiên Lôi',
        hotkey: '2',
        mpCost: 90,
        cooldownMs: 4000,
        damageMult: 2.5,
        color: '#a875ff',
        vfx: 'loiphap',
        behavior: 'single_burst',
        range: 420,
        description: 'Dẫn Thiên Lôi giáng xuống mục tiêu gây bạo kích sét.',
      },
      {
        slot: 's3',
        id: 'thanh_tam_kiem',
        name: 'Đan Hồi',
        hotkey: '3',
        mpCost: 40,
        cooldownMs: 6000,
        damageMult: 0,
        color: '#ff6b8b',
        vfx: 'danhoi',
        behavior: 'heal',
        range: 0,
        description: 'Hồi phục ngay 35% Khí Huyết và 25% Linh Lực.',
      },
      {
        slot: 's4',
        id: 'van_kiem_quy_tong',
        name: 'Vạn Kiếm',
        hotkey: '4',
        mpCost: 140,
        cooldownMs: 7000,
        damageMult: 3.6,
        color: '#52c8ff',
        vfx: 'vankiem',
        behavior: 'aoe_self',
        range: 420,
        aoeRadius: 420,
        description: 'Triệu hồi Vạn Kiếm Quy Tông chém toàn bộ địch quanh bản thân.',
      },
    ],
  },
  {
    id: 'dao',
    name: 'Đao',
    weaponLabel: 'Cuồng Bá Đao',
    sectName: 'Cuồng Đao Bá Môn',
    title: 'Quét Nón · Hút Huyết',
    color: '#ff6b4a',
    accent: '#ffb84d',
    mechanicTitle: 'Quét Vòng Cung & Hút Máu',
    mechanicDesc: 'Chém cận chiến hình nón rộng 150° trúng mọi mục tiêu trước mặt và hút 10% Khí Huyết.',
    stats: { atk: 95, range: 45, control: 65, sustain: 88 },
    basicAttack: {
      name: 'BÁ ĐAO',
      desc: 'Chém quạt 150° (tầm 230px) trúng đa mục tiêu + hút 10% KH.',
      cooldownMs: 380,
      range: 230,
      damageMult: 1.25,
      vfx: 'dao_cleave',
      critChance: 0.22,
      critMult: 1.8,
      coneDeg: 150,
      lifestealPct: 0.1,
    },
    skills: [
      {
        slot: 's1',
        id: 'thiet_bo_sam',
        name: 'Bá Thể',
        hotkey: '1',
        mpCost: 60,
        cooldownMs: 8500,
        damageMult: 0,
        color: '#ffb84d',
        vfx: 'hothe',
        behavior: 'shield',
        range: 0,
        description: 'Kích hoạt Bá Đao Hộ Thể giảm 55% sát thương nhận trong 6s.',
      },
      {
        slot: 's2',
        id: 'liet_dia_tram',
        name: 'Liệt Địa',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 4200,
        damageMult: 2.85,
        color: '#ff5c4a',
        vfx: 'dao_cleave',
        behavior: 'cone_multi',
        range: 300,
        aoeRadius: 280,
        dashPx: 110,
        lifestealPct: 0.15,
        description: 'Lao bổ xuống đất chém vỡ địa mạch hình nón + hút 15% Khí Huyết.',
      },
      {
        slot: 's3',
        id: 'huyet_chien',
        name: 'Huyết Hồn',
        hotkey: '3',
        mpCost: 45,
        cooldownMs: 6500,
        damageMult: 0,
        color: '#ff4769',
        vfx: 'danhoi',
        behavior: 'heal',
        range: 0,
        description: 'Thiêu đốt huyết khí hồi ngay 42% Khí Huyết và 20% Linh Lực.',
      },
      {
        slot: 's4',
        id: 'ma_dao_loan_vu',
        name: 'Loạn Vũ',
        hotkey: '4',
        mpCost: 145,
        cooldownMs: 7500,
        damageMult: 4.0,
        color: '#ff7043',
        vfx: 'dao_whirl',
        behavior: 'aoe_self',
        range: 320,
        aoeRadius: 320,
        lifestealPct: 0.18,
        description: 'Xoay cuồng đao 360° càn quét mọi đối thủ bán kính 320px + hút 18% máu.',
      },
    ],
  },
  {
    id: 'thuong',
    name: 'Thương',
    weaponLabel: 'Long Hồn Thương',
    sectName: 'Phá Trận Thương Phủ',
    title: 'Đột Kích Xuyên Trục',
    color: '#ffd147',
    accent: '#ff9640',
    mechanicTitle: 'Xung Phong Xuyên Thấu',
    mechanicDesc: 'Đâm xuyên đường thẳng tầm 300px kèm nhích bước xung phong về trước, xuyên qua nhiều mục tiêu.',
    stats: { atk: 88, range: 78, control: 75, sustain: 68 },
    basicAttack: {
      name: 'DU LONG',
      desc: 'Đâm thương xuyên trục 300px + xung phong tiến 38px.',
      cooldownMs: 320,
      range: 300,
      damageMult: 1.12,
      vfx: 'thuong_thrust',
      critChance: 0.28,
      critMult: 1.8,
      dashPx: 38,
      knockbackPx: 18,
    },
    skills: [
      {
        slot: 's1',
        id: 'long_thuong_bich',
        name: 'Thương Bích',
        hotkey: '1',
        mpCost: 55,
        cooldownMs: 8000,
        damageMult: 1.1,
        color: '#ffd147',
        vfx: 'hothe',
        behavior: 'shield',
        range: 180,
        knockbackPx: 75,
        description: 'Xoay thương tạo Bích Chướng giảm 50% sát thương 6s & đẩy lùi địch gần.',
      },
      {
        slot: 's2',
        id: 'pha_quan_dot_kich',
        name: 'Phá Quân',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 4000,
        damageMult: 2.75,
        color: '#ff9640',
        vfx: 'thuong_thrust',
        behavior: 'line_pierce',
        range: 360,
        dashPx: 190,
        knockbackPx: 45,
        description: 'Lao vút 190px xuyên thủng toàn bộ mục tiêu trên đường thẳng.',
      },
      {
        slot: 's3',
        id: 'chien_hon',
        name: 'Chiến Hồn',
        hotkey: '3',
        mpCost: 40,
        cooldownMs: 6000,
        damageMult: 0,
        color: '#58e396',
        vfx: 'danhoi',
        behavior: 'heal',
        range: 0,
        description: 'Khơi dậy chiến ý hồi 35% Khí Huyết và 25% Linh Lực.',
      },
      {
        slot: 's4',
        id: 'bach_dieu_trieu_phuong',
        name: 'Triều Phượng',
        hotkey: '4',
        mpCost: 140,
        cooldownMs: 7000,
        damageMult: 3.85,
        color: '#ffe066',
        vfx: 'thuong_barrage',
        behavior: 'cone_multi',
        range: 410,
        aoeRadius: 380,
        description: 'Phóng trăm mũi thương kim quang xuyên nát vùng phía trước.',
      },
    ],
  },
  {
    id: 'phap',
    name: 'Pháp',
    weaponLabel: 'Huyền Thiên Trượng',
    sectName: 'Huyền Thiên Pháp Các',
    title: 'Ma Pháp Nổ Vùng',
    color: '#c37dff',
    accent: '#ff70c8',
    mechanicTitle: 'Ma Pháp Nổ Lan & Thiểm Biến',
    mechanicDesc: 'Tung cầu ma pháp tầm siêu xa 440px phát nổ AoE tại điểm trúng, lượng Linh Lực dồi dào.',
    stats: { atk: 96, range: 92, control: 72, sustain: 64 },
    basicAttack: {
      name: 'MA PHÁP',
      desc: 'Phóng Huyền Hỏa Cầu 440px nổ lan bán kính 110px.',
      cooldownMs: 360,
      range: 440,
      damageMult: 1.08,
      vfx: 'phap_orb',
      critChance: 0.25,
      critMult: 1.75,
      aoeRadius: 110,
    },
    skills: [
      {
        slot: 's1',
        id: 'thuan_di_phap_tran',
        name: 'Thuấn Di',
        hotkey: '1',
        mpCost: 60,
        cooldownMs: 7500,
        damageMult: 0,
        color: '#c37dff',
        vfx: 'hothe',
        behavior: 'dash_shield',
        range: 250,
        dashPx: 230,
        description: 'Thuấn di tức thời 230px thoát hiểm & dựng Ma Pháp Kết Giới.',
      },
      {
        slot: 's2',
        id: 'cuu_tieu_thien_loi',
        name: 'Cửu Lôi',
        hotkey: '2',
        mpCost: 95,
        cooldownMs: 3800,
        damageMult: 2.75,
        color: '#b876ff',
        vfx: 'loiphap',
        behavior: 'aoe_targeted',
        range: 480,
        aoeRadius: 155,
        description: 'Triệu hồi Thiên Lôi giáng nổ vùng 155px từ khoảng cách cực xa.',
      },
      {
        slot: 's3',
        id: 'tu_nguyen_hoan',
        name: 'Tụ Nguyên',
        hotkey: '3',
        mpCost: 30,
        cooldownMs: 5500,
        damageMult: 0,
        color: '#62c4ff',
        vfx: 'danhoi',
        behavior: 'heal_mp',
        range: 0,
        description: 'Hấp thu thiên địa hồi 28% Khí Huyết và tới 48% Linh Lực.',
      },
      {
        slot: 's4',
        id: 'thien_hoa_luu_tinh',
        name: 'Lưu Tinh',
        hotkey: '4',
        mpCost: 155,
        cooldownMs: 7500,
        damageMult: 4.15,
        color: '#ff69b4',
        vfx: 'phap_meteor',
        behavior: 'aoe_targeted',
        range: 490,
        aoeRadius: 270,
        description: 'Gọi Thiên Hỏa Lưu Tinh khổng lồ giáng nổ vùng rộng 270px.',
      },
    ],
  },
  {
    id: 'hoa',
    name: 'Hoạ',
    weaponLabel: 'Mặc Thần Phán Bút',
    sectName: 'Mặc Thần Hoạ Viện',
    title: 'Thần Bút Vẽ Tự Do',
    color: '#4de8c2',
    accent: '#ffe28a',
    mechanicTitle: 'Vẽ Gì Tuỳ Thích · Hóa Thực',
    mechanicDesc: 'Bật Chế Độ Bút Vẽ để vẽ trực tiếp bất cứ hình gì lên bản đồ! Mọi người đều thấy và nét vẽ nổ sát thương!',
    stats: { atk: 84, range: 82, control: 92, sustain: 78 },
    basicAttack: {
      name: 'MẶC ĐIỂM',
      desc: 'Vẩy bút bắn hoa mực tầm 380px nổ lan nhẹ.',
      cooldownMs: 320,
      range: 380,
      damageMult: 1.05,
      vfx: 'hoa_splash',
      critChance: 0.25,
      critMult: 1.75,
      aoeRadius: 85,
    },
    skills: [
      {
        slot: 's1',
        id: 'mac_thuan_gioi',
        name: 'Mặc Thuẫn',
        hotkey: '1',
        mpCost: 55,
        cooldownMs: 8000,
        damageMult: 0,
        color: '#4de8c2',
        vfx: 'hothe',
        behavior: 'shield',
        range: 0,
        description: 'Vẽ vòng Bát Quái Thủy Mặc hộ thể giảm 50% sát thương 6s.',
      },
      {
        slot: 's2',
        id: 'than_long_xuat_thuy',
        name: 'Họa Long',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 4000,
        damageMult: 2.65,
        color: '#ffe28a',
        vfx: 'hoa_dragon',
        behavior: 'line_pierce',
        range: 440,
        description: 'Chấm nhãn Thần Long mực vàng lao xuyên qua hàng loạt kẻ địch.',
      },
      {
        slot: 's3',
        id: 'tay_mac_hoi_xuan',
        name: 'Hoa Sen',
        hotkey: '3',
        mpCost: 40,
        cooldownMs: 6000,
        damageMult: 0,
        color: '#ff9ec4',
        vfx: 'danhoi',
        behavior: 'heal',
        range: 0,
        description: 'Họa liên hoa thanh tẩy hồi 35% Khí Huyết và 30% Linh Lực.',
      },
      {
        slot: 's4',
        id: 'giang_son_nhu_hoa',
        name: 'Giang Sơn',
        hotkey: '4',
        mpCost: 140,
        cooldownMs: 7000,
        damageMult: 3.9,
        color: '#72ffe0',
        vfx: 'hoa_splash',
        behavior: 'aoe_self',
        range: 430,
        aoeRadius: 430,
        description: 'Trải cuộn tranh Giang Sơn Như Họa bùng nổ vạn nét mực 430px.',
      },
    ],
  },
  {
    id: 'cung',
    name: 'Cung',
    weaponLabel: 'Linh Tiễn Thần Cung',
    sectName: 'Linh Tiễn Thần Cung',
    title: 'Bắn Tỉa · Thả Diều',
    color: '#6eff87',
    accent: '#ffe86b',
    mechanicTitle: 'Tầm Siêu Xa & Bạo Kích Cao',
    mechanicDesc: 'Tầm bắn xa nhất (500px), tốc độ ra tiễn nhanh nhất, Bạo Kích 35% & nhảy lùi giữ khoảng cách.',
    stats: { atk: 90, range: 100, control: 68, sustain: 62 },
    basicAttack: {
      name: 'LINH TIỄN',
      desc: 'Bắn tỉa tầm 500px siêu nhanh, 35% tỷ lệ Bạo Kích.',
      cooldownMs: 260,
      range: 500,
      damageMult: 1.0,
      vfx: 'cung_arrow',
      critChance: 0.35,
      critMult: 1.9,
    },
    skills: [
      {
        slot: 's1',
        id: 'dap_phong_bo',
        name: 'Đạp Phong',
        hotkey: '1',
        mpCost: 50,
        cooldownMs: 7000,
        damageMult: 0.9,
        color: '#6eff87',
        vfx: 'hothe',
        behavior: 'backstep_shield',
        range: 360,
        dashPx: 185,
        description: 'Nhảy lùi 185px giữ khoảng cách, bắn tên kìm chân & tạo thuẫn gió.',
      },
      {
        slot: 's2',
        id: 'tam_lien_tien',
        name: 'Tam Tiễn',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 3600,
        damageMult: 2.7,
        color: '#ffe86b',
        vfx: 'cung_arrow',
        behavior: 'arrow_fan',
        range: 500,
        aoeRadius: 210,
        description: 'Bắn quạt 3 mũi tên xuyên phá tầm 500px gây sát thương bạo kích.',
      },
      {
        slot: 's3',
        id: 'cam_lo_tien',
        name: 'Cam Lộ',
        hotkey: '3',
        mpCost: 40,
        cooldownMs: 6000,
        damageMult: 0,
        color: '#58e396',
        vfx: 'danhoi',
        behavior: 'heal',
        range: 0,
        description: 'Hồi 32% Khí Huyết và 30% Linh Lực chuẩn bị đợt bắn mới.',
      },
      {
        slot: 's4',
        id: 'luu_tinh_tien_vu',
        name: 'Tiễn Vũ',
        hotkey: '4',
        mpCost: 140,
        cooldownMs: 7000,
        damageMult: 3.85,
        color: '#96ff6b',
        vfx: 'cung_rain',
        behavior: 'aoe_targeted',
        range: 520,
        aoeRadius: 250,
        description: 'Trút cơn mưa hàng trăm mũi tên ánh sáng xuống mục tiêu từ xa.',
      },
    ],
  },
  {
    id: 'quat',
    name: 'Quạt',
    weaponLabel: 'Thanh Phong Ngọc Phiến',
    sectName: 'Thanh Phong Phiến Cư',
    title: 'Phong Ba · Hỗ Trợ',
    color: '#63f2ff',
    accent: '#9effd8',
    mechanicTitle: 'Đẩy Lùi Gió Lốc & Hồi Đồng Đội',
    mechanicDesc: 'Tung lưỡi gió đẩy lùi kẻ áp sát, thả Lốc Xoáy PvP và hồi máu cho đồng minh cùng Tông Môn.',
    stats: { atk: 78, range: 84, control: 96, sustain: 92 },
    basicAttack: {
      name: 'PHONG NHẪN',
      desc: 'Phóng lưỡi gió tầm 360px đẩy lùi nhẹ kẻ địch.',
      cooldownMs: 310,
      range: 360,
      damageMult: 1.02,
      vfx: 'quat_wind',
      critChance: 0.25,
      critMult: 1.75,
      knockbackPx: 32,
    },
    skills: [
      {
        slot: 's1',
        id: 'phong_quyen_van',
        name: 'Phong Giới',
        hotkey: '1',
        mpCost: 55,
        cooldownMs: 7500,
        damageMult: 1.0,
        color: '#63f2ff',
        vfx: 'hothe',
        behavior: 'shield',
        range: 220,
        knockbackPx: 95,
        description: 'Tạo gió lốc hộ thể giảm 50% sát thương & đẩy văng kẻ địch quanh mình.',
      },
      {
        slot: 's2',
        id: 'long_quyen_phong',
        name: 'Lốc Xoáy',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 4000,
        damageMult: 2.55,
        color: '#4de8ff',
        vfx: 'quat_tornado',
        behavior: 'aoe_targeted',
        range: 420,
        aoeRadius: 170,
        knockbackPx: 85,
        description: 'Thả Long Quyển Phong cuốn bay & gây sát thương vùng 170px.',
      },
      {
        slot: 's3',
        id: 'xuan_phong_hoa_vu',
        name: 'Xuân Phong',
        hotkey: '3',
        mpCost: 45,
        cooldownMs: 6000,
        damageMult: 0,
        color: '#9effd8',
        vfx: 'danhoi',
        behavior: 'heal_ally',
        range: 360,
        aoeRadius: 360,
        description: 'Hồi 38% Khí Huyết & 30% Linh Lực + hồi 20% HP cho đồng minh Tông Môn gần.',
      },
      {
        slot: 's4',
        id: 'bao_tap_cuong_phien',
        name: 'Cuồng Bão',
        hotkey: '4',
        mpCost: 140,
        cooldownMs: 7000,
        damageMult: 3.65,
        color: '#7ef9ff',
        vfx: 'quat_tornado',
        behavior: 'aoe_self',
        range: 430,
        aoeRadius: 430,
        knockbackPx: 110,
        description: 'Phất quạt gọi Siêu Bão Lốc thổi bay toàn bộ kẻ địch bán kính 430px.',
      },
    ],
  },
  {
    id: 'guitar',
    name: 'Guitar',
    weaponLabel: 'Guitar Giita (K-ON!)',
    sectName: 'Khinh Âm Bộ · Yui',
    title: 'Âm Sóng · Anh Đào',
    color: '#ff5eb8',
    accent: '#ffe27a',
    requiredSkinId: 'admin_yui',
    mechanicTitle: 'Độc Quyền Yui · Sóng Âm Rẽ Quạt 3 Phách',
    mechanicDesc: 'Binh khí riêng của Skin Yui (K-ON!). Gẩy đàn nhịp nhanh 215ms phóng 3 Sóng Âm rẽ quạt; mỗi phách thứ 3 nổ Trọng Âm Ngôi Sao quanh mục tiêu & hồi nhẹ Linh Lực.',
    stats: { atk: 96, range: 86, control: 88, sustain: 90 },
    basicAttack: {
      name: 'GẨY ĐÀN',
      desc: 'Gẩy Giita phóng 3 sóng âm rẽ quạt tầm 340px; phách thứ 3 nổ Trọng Âm 110px + hồi 18 Linh Lực.',
      cooldownMs: 215,
      range: 340,
      damageMult: 0.98,
      vfx: 'guitar_strum',
      critChance: 0.32,
      critMult: 1.85,
      aoeRadius: 110,
    },
    skills: [
      {
        slot: 's1',
        id: 'nhip_dieu_khien',
        name: 'Nhịp Điệu',
        hotkey: '1',
        mpCost: 50,
        cooldownMs: 7000,
        damageMult: 1.3,
        color: '#ff5eb8',
        vfx: 'hothe',
        behavior: 'dash_shield',
        range: 240,
        dashPx: 175,
        description: 'Lướt 175px để lại cánh anh đào, bật Equalizer & Vòng Âm Nhạc giảm 50% sát thương 6s.',
      },
      {
        slot: 's2',
        id: 'khuong_nhac_phao',
        name: 'Khuông Pháo',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 3600,
        damageMult: 2.9,
        color: '#ffe27a',
        vfx: 'loiphap',
        behavior: 'aoe_targeted',
        range: 460,
        aoeRadius: 165,
        description: 'Phóng Khuông Nhạc Sóng Âm giáng Spotlight Ngôi Sao nổ vùng 165px.',
      },
      {
        slot: 's3',
        id: 'tra_chieu_anh_dao',
        name: 'Trà Đào',
        hotkey: '3',
        mpCost: 40,
        cooldownMs: 5800,
        damageMult: 0,
        color: '#ffb8e6',
        vfx: 'danhoi',
        behavior: 'heal_ally',
        range: 360,
        aoeRadius: 360,
        description: 'Cành Hoa Anh Đào tỏa hương hồi 38% Khí Huyết, 35% Linh Lực & hồi 20% HP đồng minh.',
      },
      {
        slot: 's4',
        id: 'fuwa_fuwa_encore',
        name: 'Encore!',
        hotkey: '4',
        mpCost: 135,
        cooldownMs: 6800,
        damageMult: 4.25,
        color: '#ff78c8',
        vfx: 'guitar_encore',
        behavior: 'aoe_self',
        range: 440,
        aoeRadius: 440,
        lifestealPct: 0.12,
        description: 'Khai mở sân khấu 6 cột Equalizer, Đại Ngôi Sao & Bão Anh Đào quét 440px + hút 12% máu.',
      },
    ],
  },
  {
    id: 'ngoclong',
    name: 'Ngọc Long',
    weaponLabel: 'Thanh Long Ngọc Hoàn',
    sectName: 'Cửu Thiên Dạ Ngọc Điện',
    title: 'Ngự Long · Bích Ngọc',
    color: '#61afb1',
    accent: '#a9eedf',
    requiredSkinId: 'special_thanhhuyen',
    mechanicTitle: 'Độc Quyền Thanh Huyền · Ngự Long Ngọc Ảnh',
    mechanicDesc: 'Pháp khí riêng của Skin Thanh Huyền · Dạ Ngọc. Điều khiển Thiên Hoàn & Thanh Long bích ngọc xuyên phá, đẩy lùi & mở trận Liên Hoa.',
    stats: { atk: 98, range: 90, control: 90, sustain: 86 },
    basicAttack: {
      name: 'NGỌC ẢNH',
      desc: 'Vung Thiên Hoàn phóng trảm khí bích ngọc tầm 400px, nổ lan 90px.',
      cooldownMs: 280,
      range: 400,
      damageMult: 1.18,
      vfx: 'ngoclong_slash',
      critChance: 0.3,
      critMult: 1.85,
      aoeRadius: 90,
    },
    skills: [
      {
        slot: 's1',
        id: 'thien_hoan_bich_ngoc',
        name: 'Thiên Hoàn',
        hotkey: '1',
        mpCost: 50,
        cooldownMs: 7000,
        damageMult: 1.35,
        color: '#a9eedf',
        vfx: 'hothe',
        behavior: 'dash_shield',
        range: 250,
        dashPx: 180,
        knockbackPx: 80,
        description: 'Lướt lụa ngọc 180px, mở Liên Hoa & Thiên Hoàn hộ thể 6s + đẩy lùi kẻ áp sát.',
      },
      {
        slot: 's2',
        id: 'thanh_long_xuat_uyen',
        name: 'Long Xuất',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 3600,
        damageMult: 2.95,
        color: '#61afb1',
        vfx: 'hoa_dragon',
        behavior: 'line_pierce',
        range: 460,
        dashPx: 90,
        knockbackPx: 50,
        description: 'Triệu hồi Thanh Long lao xuyên trục 460px, bùng nổ Điểm Nhãn & Trụ Bích Ngọc.',
      },
      {
        slot: 's3',
        id: 'ngoc_lo_lien_hoa',
        name: 'Ngọc Lộ',
        hotkey: '3',
        mpCost: 40,
        cooldownMs: 5800,
        damageMult: 0,
        color: '#a9eedf',
        vfx: 'danhoi',
        behavior: 'heal',
        range: 0,
        description: 'Dâng Tháp Bích Ngọc & Đài Sen hồi ngay 40% Khí Huyết và 35% Linh Lực.',
      },
      {
        slot: 's4',
        id: 'cuu_thien_thanh_long',
        name: 'Cửu Thiên',
        hotkey: '4',
        mpCost: 135,
        cooldownMs: 6800,
        damageMult: 4.3,
        color: '#a9eedf',
        vfx: 'ngoclong_ulti',
        behavior: 'aoe_self',
        range: 450,
        aoeRadius: 450,
        lifestealPct: 0.12,
        description: 'Gọi Song Thanh Long tuần du, 4 trụ bích ngọc & đại ấn Cửu Thiên quét 450px + hút 12% máu.',
      },
    ],
  },
  {
    id: 'spacium',
    name: 'Spacium',
    weaponLabel: 'Quang Lõi Spacium (Ultra)',
    sectName: 'Tinh Vân M78 · Quang Chi Quốc',
    title: 'Quang Trảm · Tia Spacium',
    color: '#58b4ff',
    accent: '#c8f4ff',
    requiredSkinId: 'special_ultraman',
    mechanicTitle: 'Độc Quyền Ultraman · Quang Trảm & Tia Spacium',
    mechanicDesc: 'Năng lượng riêng của Skin Ultraman. Chém Trăng Lưỡi Liềm Quang Năng tầm 420px; mỗi đòn thứ 3 tự bắn Tia Spacium xuyên thẳng 520px!',
    stats: { atk: 100, range: 94, control: 88, sustain: 90 },
    basicAttack: {
      name: 'QUANG TRẢM',
      desc: 'Chém bán nguyệt năng lượng xanh tầm 420px; đòn thứ 3 bắn Tia Spacium xuyên thẳng 520px.',
      cooldownMs: 260,
      range: 420,
      damageMult: 1.2,
      vfx: 'ultraman_slash',
      critChance: 0.32,
      critMult: 1.88,
      aoeRadius: 95,
      comboEvery: 3,
    },
    skills: [
      {
        slot: 's1',
        id: 'ultra_barrier',
        name: 'Quang Thuẫn',
        hotkey: '1',
        mpCost: 50,
        cooldownMs: 6800,
        damageMult: 1.35,
        color: '#58b4ff',
        vfx: 'hothe',
        behavior: 'dash_shield',
        range: 260,
        dashPx: 195,
        knockbackPx: 95,
        description: 'Lướt quang tốc 195px, dựng Ultra Barrier giảm 50% sát thương 6s & đẩy lùi địch.',
      },
      {
        slot: 's2',
        id: 'ultra_pillar',
        name: 'Quang Trụ',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 3600,
        damageMult: 3.0,
        color: '#8ce0ff',
        vfx: 'ultraman_pillar',
        behavior: 'aoe_targeted',
        range: 480,
        aoeRadius: 175,
        description: 'Triệu hồi Cột Quang Năng M78 giáng nổ bùng vùng 175px.',
      },
      {
        slot: 's3',
        id: 'color_timer_surge',
        name: 'Color Timer',
        hotkey: '3',
        mpCost: 35,
        cooldownMs: 5600,
        damageMult: 0,
        color: '#ffe27a',
        vfx: 'danhoi',
        behavior: 'heal',
        range: 0,
        description: 'Kích hoạt Color Timer nạp năng lượng mặt trời hồi 42% Khí Huyết & 38% Linh Lực.',
      },
      {
        slot: 's4',
        id: 'spacium_beam',
        name: 'Spacium Beam',
        hotkey: '4',
        mpCost: 135,
        cooldownMs: 6600,
        damageMult: 4.45,
        color: '#62c8ff',
        vfx: 'ultraman_beam',
        behavior: 'line_pierce',
        range: 600,
        aoeRadius: 140,
        knockbackPx: 110,
        lifestealPct: 0.1,
        description: 'Chữ thập tay bắn Đại Tia Spacium xuyên hủy 600px bùng nổ Tinh Mang!',
      },
    ],
  },
  {
    id: 'bass',
    name: 'Bass',
    weaponLabel: 'Bass Elizabass (Mio)',
    sectName: 'Khinh Âm Bộ · Mio Akiyama',
    title: 'Trầm Âm · Loa Chấn Động',
    color: '#9c78ff',
    accent: '#dcd2ff',
    requiredSkinId: 'special_mio',
    mechanicTitle: 'Độc Quyền Mio · Trầm Âm Chấn Động & Amp Resonance',
    mechanicDesc: 'Đàn Bass tay trái độc quyền của Skin Mio Akiyama. Gẩy sóng trầm nổ vùng & đẩy lùi; mỗi phách thứ 3 thả Loa Bass chấn động hồi +22 Linh Lực!',
    stats: { atk: 96, range: 88, control: 94, sustain: 92 },
    basicAttack: {
      name: 'ĐÁNH BASS',
      desc: 'Gẩy Elizabass phóng sóng trầm tím tầm 380px nổ lan 110px; phách thứ 3 thả Loa Bass hồi +22 LL.',
      cooldownMs: 250,
      range: 380,
      damageMult: 1.14,
      vfx: 'mio_bass_wave',
      critChance: 0.31,
      critMult: 1.85,
      aoeRadius: 110,
      knockbackPx: 38,
      comboEvery: 3,
    },
    skills: [
      {
        slot: 's1',
        id: 'mio_groove_shield',
        name: 'Âm Vực',
        hotkey: '1',
        mpCost: 50,
        cooldownMs: 7000,
        damageMult: 1.3,
        color: '#9c78ff',
        vfx: 'hothe',
        behavior: 'dash_shield',
        range: 250,
        dashPx: 180,
        knockbackPx: 85,
        description: 'Lướt lùi/tiến 180px bật Vòng Trầm Âm hộ thể giảm 50% sát thương 6s & đẩy lùi kẻ áp sát.',
      },
      {
        slot: 's2',
        id: 'mio_amp_shock',
        name: 'Loa Chấn',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 3600,
        damageMult: 2.95,
        color: '#b89eff',
        vfx: 'mio_amp_drop',
        behavior: 'aoe_targeted',
        range: 460,
        aoeRadius: 175,
        knockbackPx: 90,
        description: 'Thả Loa Amp Bass phóng sóng Equalizer tím nổ rung chấn 175px.',
      },
      {
        slot: 's3',
        id: 'mio_lullaby',
        name: 'Khúc Dịu',
        hotkey: '3',
        mpCost: 35,
        cooldownMs: 5600,
        damageMult: 0,
        color: '#dcd2ff',
        vfx: 'danhoi',
        behavior: 'heal_ally',
        range: 380,
        aoeRadius: 380,
        description: 'Ngân giai điệu Bass trầm ấm hồi 40% Khí Huyết, 40% Linh Lực & hồi 22% máu đồng minh.',
      },
      {
        slot: 's4',
        id: 'mio_bass_solo',
        name: 'Bass Solo',
        hotkey: '4',
        mpCost: 135,
        cooldownMs: 6800,
        damageMult: 4.35,
        color: '#a884ff',
        vfx: 'mio_amp_drop',
        behavior: 'aoe_self',
        range: 450,
        aoeRadius: 450,
        lifestealPct: 0.14,
        knockbackPx: 100,
        description: 'Bùng nổ sân khấu Bass Solo với Loa Amp, Khuông Nhạc Tím & Equalizer quét 450px + hút 14% máu.',
      },
    ],
  },
  {
    id: 'huyet_bai',
    name: 'Huyết Bài',
    weaponLabel: 'Huyết Bài · Thiên Cơ [SSS]',
    sectName: 'Thần Toán · Huyết Nhãn [SSS]',
    title: 'Chiêm Đoán · Huyết Mạch · Thần Long',
    color: '#ff385c',
    accent: '#ffd466',
    requiredSkinId: 'special_huyetnhan',
    mechanicTitle: 'Độc Quyền SSS · Huyết Trảo · Bài Thiên Cơ & Thần Long Huyết Ảnh',
    mechanicDesc: 'Vũ khí tối thượng độc quyền Skin Thần Toán · Huyết Nhãn [SSS]. Đánh thường phóng Huyết Trảo liên kích; đòn thứ 3 xoay Dòng Huyết nổ vùng + hút 12% máu!',
    stats: { atk: 100, range: 94, control: 96, sustain: 94 },
    basicAttack: {
      name: 'HUYẾT TRẢO',
      desc: 'Triệu hồi Huyết Trảo xé gió tầm 395px; đòn thứ 3 bùng Dòng Huyết lưỡi liềm xoay bạo kích & hút 12% KH.',
      cooldownMs: 240,
      range: 395,
      damageMult: 1.18,
      vfx: 'huyet_trao',
      critChance: 0.34,
      critMult: 1.9,
      aoeRadius: 120,
      lifestealPct: 0.12,
      comboEvery: 3,
    },
    skills: [
      {
        slot: 's1',
        id: 'huyet_xe_lien',
        name: 'Huyết Xé',
        hotkey: '1',
        mpCost: 50,
        cooldownMs: 6500,
        damageMult: 1.65,
        color: '#ff385c',
        vfx: 'huyet_lien',
        behavior: 'dash_shield',
        range: 280,
        dashPx: 195,
        aoeRadius: 170,
        description: 'Lướt Huyết Xé 195px triệu hồi Gai Huyết Liên + Thập Tự Huyết & dựng Hộ Thể Huyết Mạch giảm 50% sát thương 6s.',
      },
      {
        slot: 's2',
        id: 'huyet_an_nhan_gioi',
        name: 'Nhãn Giới',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 3600,
        damageMult: 3.1,
        color: '#ff245b',
        vfx: 'huyet_an',
        behavior: 'aoe_targeted',
        range: 490,
        aoeRadius: 210,
        description: 'Mở Huyết Ấn · Nhãn Giới khổng lồ với 8 quân bài Mạt Chược trấn áp diện rộng 210px.',
      },
      {
        slot: 's3',
        id: 'bai_huyet_vuc',
        name: 'Vực Huyết',
        hotkey: '3',
        mpCost: 40,
        cooldownMs: 5500,
        damageMult: 0,
        color: '#ffd466',
        vfx: 'vuc_huyet',
        behavior: 'heal',
        range: 0,
        description: 'Kích hoạt Bài Huyết Thiên Cơ & Vực Huyết hồi 44% Khí Huyết và 40% Linh Lực tức thì.',
      },
      {
        slot: 's4',
        id: 'than_long_huyet_anh',
        name: 'Thần Long',
        hotkey: '4',
        mpCost: 140,
        cooldownMs: 6800,
        damageMult: 4.55,
        color: '#ff1446',
        vfx: 'than_long',
        behavior: 'aoe_self',
        range: 480,
        aoeRadius: 480,
        lifestealPct: 0.16,
        knockbackPx: 110,
        description: 'TUYỆT KỸ: Triệu hồi Thần Long Huyết Ảnh khổng lồ quét sạch 480px chiến trường + hút 16% máu!',
      },
    ],
  },
  {
    id: 'co_than_an',
    name: 'Cổ Thần Ấn',
    weaponLabel: 'Cổ Thần Ma Ấn · Vương Lâm [SSR]',
    sectName: 'Vương Lâm · Cổ Thần [SSR]',
    title: 'Huyết Ma · Cổ Thần · Ngạo Thiên',
    color: '#b80012',
    accent: '#dc142c',
    requiredSkinId: 'special_vuonglam',
    mechanicTitle: 'Độc Quyền SSR · Trảm Nguyệt · Ma Trận & Phóng Rồng Máu Cổ Thần',
    mechanicDesc: 'Thần ấn độc quyền của Vương Lâm · Cổ Thần [SSR]. Đánh thường chém Trảm Nguyệt đỏ máu; đòn thứ 3 kích nổ Huyết Ấn kiếm trụ + hút 12% máu!',
    stats: { atk: 100, range: 95, control: 95, sustain: 93 },
    basicAttack: {
      name: 'TRẢM NGUYỆT',
      desc: 'Phóng lưỡi trăng đỏ máu Trảm Nguyệt tầm 410px; đòn thứ 3 kích nổ Huyết Ấn cổ thần bạo kích & hút 12% KH.',
      cooldownMs: 245,
      range: 410,
      damageMult: 1.18,
      vfx: 'vl_tram_nguyet',
      critChance: 0.33,
      critMult: 1.88,
      aoeRadius: 120,
      lifestealPct: 0.12,
      comboEvery: 3,
    },
    skills: [
      {
        slot: 's1',
        id: 'vl_trieu_hoi_ma_tran',
        name: 'Ma Trận',
        hotkey: '1',
        mpCost: 52,
        cooldownMs: 6400,
        damageMult: 1.7,
        color: '#b80012',
        vfx: 'vl_ma_tran',
        behavior: 'dash_shield',
        range: 290,
        dashPx: 195,
        aoeRadius: 175,
        description: 'Lướt 195px khai mở Triệu Hồi Ma Trận Cổ Thần bùng cột huyết quang đỏ máu & hộ thể giảm 50% sát thương 6s.',
      },
      {
        slot: 's2',
        id: 'vl_huyet_an_kiem',
        name: 'Huyết Ấn',
        hotkey: '2',
        mpCost: 85,
        cooldownMs: 3600,
        damageMult: 3.1,
        color: '#dc142c',
        vfx: 'vl_huyet_an',
        behavior: 'aoe_targeted',
        range: 490,
        aoeRadius: 210,
        description: 'Giáng Tam Kiếm Huyết Ấn cổ thần đỏ máu chấn nổ mục tiêu phạm vi 210px.',
      },
      {
        slot: 's3',
        id: 'vl_vuc_tham_huyet',
        name: 'Vực Thẳm',
        hotkey: '3',
        mpCost: 42,
        cooldownMs: 5600,
        damageMult: 0,
        color: '#99000d',
        vfx: 'vl_vuc_tham',
        behavior: 'heal',
        range: 0,
        description: 'Mở Vực Thẳm Huyết đỏ thẫm hấp thu thiên địa huyết khí hồi 44% Khí Huyết và 40% Linh Lực tức thì.',
      },
      {
        slot: 's4',
        id: 'vl_phong_rong_mau',
        name: 'Huyết Long',
        hotkey: '4',
        mpCost: 140,
        cooldownMs: 6800,
        damageMult: 4.5,
        color: '#b80012',
        vfx: 'vl_huyet_long',
        behavior: 'aoe_self',
        range: 500,
        aoeRadius: 480,
        lifestealPct: 0.16,
        knockbackPx: 115,
        description: 'TUYỆT KỸ SSR: Phóng Rồng Máu Cổ Thần đỏ thẫm lao xuyên chiến trường 480px + nổ sóng huyết chấn & hút 16% máu!',
      },
    ],
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponDef> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w])
) as Record<WeaponId, WeaponDef>;

export function getWeaponDef(weaponId?: string | null): WeaponDef {
  if (weaponId && weaponId in WEAPON_MAP) {
    return WEAPON_MAP[weaponId as WeaponId];
  }
  return WEAPON_MAP.kiem;
}

export function getWeaponSkill(weaponId: WeaponId, slotOrLegacy: string): WeaponSkillDef {
  const w = getWeaponDef(weaponId);
  const legacyMap: Record<string, SkillSlotId> = {
    hothe: 's1',
    loiphap: 's2',
    danhoi: 's3',
    vankiem: 's4',
  };
  const slot = (legacyMap[slotOrLegacy] || slotOrLegacy) as SkillSlotId;
  return w.skills.find((s) => s.slot === slot || s.id === slotOrLegacy) || w.skills[0];
}

export type SkinId =
  | 'male_thanhvan'
  | 'male_kiemton'
  | 'male_kimdan'
  | 'female_bachlien'
  | 'female_hoadao'
  | 'female_huyennu'
  | 'admin_yui'
  | 'special_thanhhuyen'
  | 'special_ultraman'
  | 'special_mio'
  | 'special_huyetnhan'
  | 'special_vuonglam';

export interface SkinDef {
  id: SkinId;
  label: string;
  gender: 'male' | 'female';
  row: number;
  accent: string;
  adminOnly?: boolean;
  signatureWeaponId?: WeaponId;
  portraitUrl?: string;
  tagline?: string;
}

export const SKINS: SkinDef[] = [
  { id: 'male_thanhvan', label: 'Nam · Thanh Vân', gender: 'male', row: 0, accent: '#52a8eb', portraitUrl: '/assets/sprites/male_thanhvan_portrait.png?v=4' },
  { id: 'male_kiemton', label: 'Nam · Kiếm Tôn', gender: 'male', row: 1, accent: '#d4404e', portraitUrl: '/assets/sprites/male_kiemton_portrait.png?v=4' },
  { id: 'male_kimdan', label: 'Nam · Kim Đan', gender: 'male', row: 2, accent: '#f5c451', portraitUrl: '/assets/sprites/male_kimdan_portrait.png?v=4' },
  { id: 'female_bachlien', label: 'Nữ · Bạch Liên', gender: 'female', row: 3, accent: '#58e3c4', portraitUrl: '/assets/sprites/female_bachlien_portrait.png?v=4' },
  { id: 'female_hoadao', label: 'Nữ · Hoa Đào', gender: 'female', row: 4, accent: '#f282a8', portraitUrl: '/assets/sprites/female_hoadao_portrait.png?v=4' },
  { id: 'female_huyennu', label: 'Nữ · Tử Hà', gender: 'female', row: 5, accent: '#b876ff', portraitUrl: '/assets/sprites/female_huyennu_portrait.png?v=4' },
  {
    id: 'admin_yui',
    label: 'K-ON! · Yui (Đặc Biệt)',
    gender: 'female',
    row: 6,
    accent: '#ff78c8',
    adminOnly: true,
    signatureWeaponId: 'guitar',
    portraitUrl: '/assets/sprites/yui_portrait.png?v=4',
    tagline: 'Vũ khí riêng: Guitar Giita · Sóng Âm Equalizer & Hoa Anh Đào',
  },
  {
    id: 'special_thanhhuyen',
    label: 'Thanh Huyền · Dạ Ngọc',
    gender: 'male',
    row: 7,
    accent: '#61afb1',
    adminOnly: true,
    signatureWeaponId: 'ngoclong',
    portraitUrl: '/assets/sprites/thanhhuyen_portrait.png?v=4',
    tagline: 'Vũ khí riêng: Thanh Long Ngọc Hoàn · Liên Hoa Bích Ngọc & Thiên Hoàn',
  },
  {
    id: 'special_ultraman',
    label: 'Ultraman · Quang Chiến Sĩ',
    gender: 'male',
    row: 8,
    accent: '#58b4ff',
    adminOnly: true,
    signatureWeaponId: 'spacium',
    portraitUrl: '/assets/sprites/ultraman_portrait.png?v=4',
    tagline: 'Vũ khí riêng: Quang Lõi Spacium · Tia Spacium Beam & Quang Trụ M78',
  },
  {
    id: 'special_mio',
    label: 'K-ON! · Mio Akiyama',
    gender: 'female',
    row: 9,
    accent: '#a884ff',
    adminOnly: true,
    signatureWeaponId: 'bass',
    portraitUrl: '/assets/sprites/mio_portrait.png?v=4',
    tagline: 'Vũ khí riêng: Bass Elizabass · Sóng Trầm Equalizer & Loa Amp Bass Solo',
  },
  {
    id: 'special_huyetnhan',
    label: 'Thần Toán · Huyết Nhãn [SSS]',
    gender: 'male',
    row: 10,
    accent: '#ff385c',
    adminOnly: true,
    signatureWeaponId: 'huyet_bai',
    portraitUrl: '/assets/sprites/huyetnhan_portrait.png?v=1',
    tagline: 'Vũ khí riêng: Huyết Bài Thiên Cơ · Nhãn Giới & Tuyệt Kỹ Thần Long Huyết Ảnh',
  },
  {
    id: 'special_vuonglam',
    label: 'Vương Lâm · Cổ Thần [SSR]',
    gender: 'male',
    row: 11,
    accent: '#dc142c',
    adminOnly: true,
    signatureWeaponId: 'co_than_an',
    portraitUrl: '/assets/sprites/vuonglam_portrait.png?v=1',
    tagline: 'Vũ khí riêng: Cổ Thần Ma Ấn · Trảm Nguyệt, Ma Trận & Phóng Rồng Máu Cổ Thần',
  },
];

export const SPECIAL_SKIN_IDS: SkinId[] = SKINS.filter((s) => s.adminOnly).map((s) => s.id);

export function resolveAllowedSkin(
  requestedSkinId: unknown,
  role?: string | null,
  unlockedSkins?: readonly string[] | null
): SkinId {
  const found = SKINS.find((s) => s.id === requestedSkinId);
  if (!found) return 'male_thanhvan';
  if (found.adminOnly && role !== 'admin' && !(unlockedSkins && unlockedSkins.includes(found.id))) {
    return 'male_thanhvan';
  }
  return found.id;
}

export function canUseWeapon(
  requestedWeaponId: unknown,
  role?: string | null,
  unlockedSkins?: readonly string[] | null
): boolean {
  const found = WEAPONS.find((w) => w.id === requestedWeaponId);
  if (!found) return false;
  if (!found.requiredSkinId) return true;
  if (role === 'admin') return true;
  return Boolean(unlockedSkins && unlockedSkins.includes(found.requiredSkinId));
}

export function resolveAllowedWeapon(
  requestedWeaponId: unknown,
  role?: string | null,
  unlockedSkins?: readonly string[] | null
): WeaponId {
  if (canUseWeapon(requestedWeaponId, role, unlockedSkins)) {
    return requestedWeaponId as WeaponId;
  }
  return 'kiem';
}

export type BreakthroughChoice = 'dao_tam' | 'pha_chuong' | 'ma_khi';
export type BreakthroughFailTier = 'minor_fail' | 'tau_hoa' | 'bao_the';

export function computeBreakthroughChance(params: {
  baseRate: number;
  hasHoKiepBuff: boolean;
  choice?: BreakthroughChoice;
  qteScore?: number;
  dangerContext?: boolean;
}): number {
  let rate = params.baseRate;
  if (params.hasHoKiepBuff) rate += 0.2;
  if (params.choice === 'dao_tam') rate += 0.1;
  else if (params.choice === 'pha_chuong') rate += 0.18;
  else if (params.choice === 'ma_khi') rate += 0.22;

  if (typeof params.qteScore === 'number') {
    const sc = Math.max(0, Math.min(100, params.qteScore));
    if (sc >= 85) rate += params.dangerContext ? 0.25 : 0.2;
    else if (sc >= 55) rate += 0.1;
    else if (sc < 35) rate -= 0.1;
  }
  return Math.max(0.15, Math.min(0.96, rate));
}

export function rollBreakthroughFailureTier(params: {
  isMajor: boolean;
  choice?: BreakthroughChoice;
  qteScore?: number;
  dangerContext?: boolean;
}): BreakthroughFailTier {
  const sc = typeof params.qteScore === 'number' ? params.qteScore : 60;
  // Mượn Ma Khí or botching QTE badly under pressure drastically spikes Tẩu Hỏa / Bạo Thể risk!
  let baoTheChance = params.isMajor ? 0.28 : 0.08;
  let tauHoaChance = params.isMajor ? 0.42 : 0.28;

  if (params.choice === 'ma_khi') {
    baoTheChance += 0.25;
    tauHoaChance += 0.35;
  } else if (params.choice === 'dao_tam') {
    baoTheChance *= 0.4;
    tauHoaChance *= 0.55;
  } else if (params.choice === 'pha_chuong') {
    baoTheChance *= 0.55;
    tauHoaChance *= 0.7;
  }

  if (sc < 35) {
    baoTheChance += 0.22;
    tauHoaChance += 0.2;
  } else if (sc >= 80) {
    baoTheChance *= 0.5;
  }
  if (params.dangerContext) {
    tauHoaChance += 0.12;
  }

  const r = Math.random();
  if (r < baoTheChance) return 'bao_the';
  if (r < baoTheChance + tauHoaChance) return 'tau_hoa';
  return 'minor_fail';
}

export interface RealmDef {
  id: number;
  name: string;
  shortTag: string;
  tier:
    | 'Luyện Khí'
    | 'Trúc Cơ'
    | 'Kim Đan'
    | 'Nguyên Anh'
    | 'Hóa Thần'
    | 'Đại Thừa'
    | 'Độ Kiếp'
    | 'Chân Tiên'
    | 'Địa Tiên'
    | 'Thiên Tiên'
    | 'Kim Tiên'
    | 'Thái Ất'
    | 'Đại La'
    | 'Tiên Vương'
    | 'Tiên Đế'
    | 'Hồng Mông'
    | 'Thái Cổ'
    | 'Hỗn Độn'
    | 'Sáng Thế'
    | 'Chúa Tể'
    | 'Vĩnh Hằng';
  roman: string;
  minLevel?: number;
  maxHp: number;
  maxMp: number;
  maxTuVi: number;
  baseAtk: number;
  qiPerSec: number;
  variant: 'cyan' | 'jade' | 'gold' | 'violet';
  badgeColor: string;
  breakthroughRate: number;
  isMajorBreakthrough?: boolean;
  breakthroughItemId?: string;
  breakthroughItemQty?: number;
}

export const REALMS: RealmDef[] = [
  // PHÀM GIỚI (0..22) — Compressed non-inflated stats! True power comes from Gear, Talents, Skill & Dodging Bosses!
  { id: 0, name: 'Luyện Khí I', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'I', minLevel: 1, maxHp: 420, maxMp: 220, maxTuVi: 4200, baseAtk: 28, qiPerSec: 5, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.78 },
  { id: 1, name: 'Luyện Khí II', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'II', minLevel: 2, maxHp: 560, maxMp: 290, maxTuVi: 9500, baseAtk: 37, qiPerSec: 7, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.78 },
  { id: 2, name: 'Luyện Khí III', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'III', minLevel: 4, maxHp: 740, maxMp: 380, maxTuVi: 19000, baseAtk: 48, qiPerSec: 9, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.76 },
  { id: 3, name: 'Luyện Khí IV', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'IV', minLevel: 6, maxHp: 960, maxMp: 490, maxTuVi: 36000, baseAtk: 61, qiPerSec: 12, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.76 },
  { id: 4, name: 'Luyện Khí V', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'V', minLevel: 8, maxHp: 1240, maxMp: 620, maxTuVi: 64000, baseAtk: 77, qiPerSec: 15, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.74 },
  { id: 5, name: 'Luyện Khí VI', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'VI', minLevel: 10, maxHp: 1580, maxMp: 790, maxTuVi: 108000, baseAtk: 96, qiPerSec: 19, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.74 },
  { id: 6, name: 'Luyện Khí VII', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'VII', minLevel: 12, maxHp: 1980, maxMp: 980, maxTuVi: 175000, baseAtk: 118, qiPerSec: 23, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.72 },
  { id: 7, name: 'Luyện Khí VIII', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'VIII', minLevel: 13, maxHp: 2450, maxMp: 1200, maxTuVi: 280000, baseAtk: 144, qiPerSec: 28, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.70 },
  { id: 8, name: 'Luyện Khí IX', shortTag: 'Luyện Khí', tier: 'Luyện Khí', roman: 'IX', minLevel: 14, maxHp: 3000, maxMp: 1450, maxTuVi: 450000, baseAtk: 175, qiPerSec: 34, variant: 'cyan', badgeColor: '#4da8da', breakthroughRate: 0.45, isMajorBreakthrough: true, breakthroughItemId: 'truc_co_dan', breakthroughItemQty: 1 },
  { id: 9, name: 'Trúc Cơ I', shortTag: 'Trúc Cơ', tier: 'Trúc Cơ', roman: 'I', minLevel: 15, maxHp: 3900, maxMp: 1850, maxTuVi: 780000, baseAtk: 225, qiPerSec: 44, variant: 'jade', badgeColor: '#3ec79a', breakthroughRate: 0.70 },
  { id: 10, name: 'Trúc Cơ II', shortTag: 'Trúc Cơ', tier: 'Trúc Cơ', roman: 'II', minLevel: 18, maxHp: 5000, maxMp: 2350, maxTuVi: 1300000, baseAtk: 285, qiPerSec: 56, variant: 'jade', badgeColor: '#3ec79a', breakthroughRate: 0.68 },
  { id: 11, name: 'Trúc Cơ III', shortTag: 'Trúc Cơ', tier: 'Trúc Cơ', roman: 'III', minLevel: 21, maxHp: 6400, maxMp: 3000, maxTuVi: 2150000, baseAtk: 360, qiPerSec: 72, variant: 'jade', badgeColor: '#3ec79a', breakthroughRate: 0.44, isMajorBreakthrough: true, breakthroughItemId: 'ket_kim_dan', breakthroughItemQty: 2 },
  { id: 12, name: 'Kim Đan I', shortTag: 'Kim Đan', tier: 'Kim Đan', roman: 'I', minLevel: 25, maxHp: 8500, maxMp: 3950, maxTuVi: 3600000, baseAtk: 470, qiPerSec: 94, variant: 'gold', badgeColor: '#f0b840', breakthroughRate: 0.66 },
  { id: 13, name: 'Kim Đan II', shortTag: 'Kim Đan', tier: 'Kim Đan', roman: 'II', minLevel: 29, maxHp: 11000, maxMp: 5100, maxTuVi: 5900000, baseAtk: 600, qiPerSec: 122, variant: 'gold', badgeColor: '#f0b840', breakthroughRate: 0.64 },
  { id: 14, name: 'Kim Đan III', shortTag: 'Kim Đan', tier: 'Kim Đan', roman: 'III', minLevel: 32, maxHp: 14200, maxMp: 6500, maxTuVi: 9600000, baseAtk: 770, qiPerSec: 158, variant: 'gold', badgeColor: '#f0b840', breakthroughRate: 0.42, isMajorBreakthrough: true, breakthroughItemId: 'hai_linh_chau', breakthroughItemQty: 3 },
  { id: 15, name: 'Nguyên Anh I', shortTag: 'Nguyên Anh', tier: 'Nguyên Anh', roman: 'I', minLevel: 36, maxHp: 19000, maxMp: 8600, maxTuVi: 15800000, baseAtk: 1020, qiPerSec: 210, variant: 'violet', badgeColor: '#b876ff', breakthroughRate: 0.62 },
  { id: 16, name: 'Nguyên Anh II', shortTag: 'Nguyên Anh', tier: 'Nguyên Anh', roman: 'II', minLevel: 42, maxHp: 25000, maxMp: 11200, maxTuVi: 25800000, baseAtk: 1320, qiPerSec: 275, variant: 'violet', badgeColor: '#b876ff', breakthroughRate: 0.40, isMajorBreakthrough: true, breakthroughItemId: 'hai_linh_chau', breakthroughItemQty: 4 },
  { id: 17, name: 'Hóa Thần I', shortTag: 'Hóa Thần', tier: 'Hóa Thần', roman: 'I', minLevel: 48, maxHp: 33000, maxMp: 14800, maxTuVi: 42000000, baseAtk: 1720, qiPerSec: 360, variant: 'violet', badgeColor: '#ff70c8', breakthroughRate: 0.60 },
  { id: 18, name: 'Hóa Thần II', shortTag: 'Hóa Thần', tier: 'Hóa Thần', roman: 'II', minLevel: 52, maxHp: 43000, maxMp: 19200, maxTuVi: 68000000, baseAtk: 2220, qiPerSec: 470, variant: 'violet', badgeColor: '#ff70c8', breakthroughRate: 0.58 },
  { id: 19, name: 'Hóa Thần III', shortTag: 'Hóa Thần', tier: 'Hóa Thần', roman: 'III', minLevel: 56, maxHp: 56000, maxMp: 24800, maxTuVi: 110000000, baseAtk: 2880, qiPerSec: 610, variant: 'violet', badgeColor: '#ff70c8', breakthroughRate: 0.38, isMajorBreakthrough: true, breakthroughItemId: 'hai_linh_chau', breakthroughItemQty: 6 },
  { id: 20, name: 'Đại Thừa I', shortTag: 'Đại Thừa', tier: 'Đại Thừa', roman: 'I', minLevel: 60, maxHp: 74000, maxMp: 32500, maxTuVi: 180000000, baseAtk: 3750, qiPerSec: 800, variant: 'gold', badgeColor: '#ffe27a', breakthroughRate: 0.56 },
  { id: 21, name: 'Đại Thừa II', shortTag: 'Đại Thừa', tier: 'Đại Thừa', roman: 'II', minLevel: 67, maxHp: 96000, maxMp: 42000, maxTuVi: 295000000, baseAtk: 4850, qiPerSec: 1040, variant: 'gold', badgeColor: '#ffe27a', breakthroughRate: 0.36, isMajorBreakthrough: true, breakthroughItemId: 'thien_kiem_tinh', breakthroughItemQty: 3 },
  { id: 22, name: 'Độ Kiếp Kỳ', shortTag: 'Độ Kiếp', tier: 'Độ Kiếp', roman: 'IX', minLevel: 74, maxHp: 126000, maxMp: 55000, maxTuVi: 485000000, baseAtk: 6300, qiPerSec: 1360, variant: 'violet', badgeColor: '#ff5eb8', breakthroughRate: 0.32, isMajorBreakthrough: true, breakthroughItemId: 'thien_kiem_tinh', breakthroughItemQty: 5 },
  // TIÊN GIỚI (23..40) — Smooth tight power progression (155k -> 680k HP)
  { id: 23, name: 'Chân Tiên I', shortTag: 'Chân Tiên', tier: 'Chân Tiên', roman: 'I', minLevel: 88, maxHp: 155000, maxMp: 67000, maxTuVi: 780000000, baseAtk: 7700, qiPerSec: 1750, variant: 'gold', badgeColor: '#fff0a8', breakthroughRate: 0.54 },
  { id: 24, name: 'Chân Tiên II', shortTag: 'Chân Tiên', tier: 'Chân Tiên', roman: 'II', minLevel: 93, maxHp: 185000, maxMp: 80000, maxTuVi: 1200000000, baseAtk: 9200, qiPerSec: 2200, variant: 'gold', badgeColor: '#fff0a8', breakthroughRate: 0.52 },
  { id: 25, name: 'Chân Tiên III', shortTag: 'Chân Tiên', tier: 'Chân Tiên', roman: 'III', minLevel: 98, maxHp: 218000, maxMp: 94000, maxTuVi: 1850000000, baseAtk: 10800, qiPerSec: 2780, variant: 'gold', badgeColor: '#fff0a8', breakthroughRate: 0.34, isMajorBreakthrough: true, breakthroughItemId: 'thien_kiem_tinh', breakthroughItemQty: 7 },
  { id: 26, name: 'Địa Tiên I', shortTag: 'Địa Tiên', tier: 'Địa Tiên', roman: 'I', minLevel: 104, maxHp: 255000, maxMp: 110000, maxTuVi: 2800000000, baseAtk: 12600, qiPerSec: 3500, variant: 'jade', badgeColor: '#66f5b0', breakthroughRate: 0.52 },
  { id: 27, name: 'Địa Tiên II', shortTag: 'Địa Tiên', tier: 'Địa Tiên', roman: 'II', minLevel: 110, maxHp: 295000, maxMp: 127000, maxTuVi: 4200000000, baseAtk: 14600, qiPerSec: 4400, variant: 'jade', badgeColor: '#66f5b0', breakthroughRate: 0.50 },
  { id: 28, name: 'Địa Tiên III', shortTag: 'Địa Tiên', tier: 'Địa Tiên', roman: 'III', minLevel: 116, maxHp: 338000, maxMp: 145000, maxTuVi: 6300000000, baseAtk: 16800, qiPerSec: 5500, variant: 'jade', badgeColor: '#66f5b0', breakthroughRate: 0.32, isMajorBreakthrough: true, breakthroughItemId: 'loi_bang_hach', breakthroughItemQty: 4 },
  { id: 29, name: 'Thiên Tiên I', shortTag: 'Thiên Tiên', tier: 'Thiên Tiên', roman: 'I', minLevel: 122, maxHp: 385000, maxMp: 165000, maxTuVi: 9400000000, baseAtk: 19200, qiPerSec: 6900, variant: 'cyan', badgeColor: '#6be6ff', breakthroughRate: 0.50 },
  { id: 30, name: 'Thiên Tiên II', shortTag: 'Thiên Tiên', tier: 'Thiên Tiên', roman: 'II', minLevel: 126, maxHp: 435000, maxMp: 186000, maxTuVi: 14000000000, baseAtk: 21700, qiPerSec: 8600, variant: 'cyan', badgeColor: '#6be6ff', breakthroughRate: 0.48 },
  { id: 31, name: 'Thiên Tiên III', shortTag: 'Thiên Tiên', tier: 'Thiên Tiên', roman: 'III', minLevel: 130, maxHp: 488000, maxMp: 208000, maxTuVi: 20800000000, baseAtk: 24400, qiPerSec: 10800, variant: 'cyan', badgeColor: '#6be6ff', breakthroughRate: 0.30, isMajorBreakthrough: true, breakthroughItemId: 'loi_bang_hach', breakthroughItemQty: 6 },
  { id: 32, name: 'Kim Tiên I', shortTag: 'Kim Tiên', tier: 'Kim Tiên', roman: 'I', minLevel: 134, maxHp: 545000, maxMp: 232000, maxTuVi: 31000000000, baseAtk: 27200, qiPerSec: 13500, variant: 'gold', badgeColor: '#ffcb47', breakthroughRate: 0.48 },
  { id: 33, name: 'Kim Tiên II', shortTag: 'Kim Tiên', tier: 'Kim Tiên', roman: 'II', minLevel: 137, maxHp: 605000, maxMp: 258000, maxTuVi: 46000000000, baseAtk: 30200, qiPerSec: 16800, variant: 'gold', badgeColor: '#ffcb47', breakthroughRate: 0.46 },
  { id: 34, name: 'Kim Tiên III', shortTag: 'Kim Tiên', tier: 'Kim Tiên', roman: 'III', minLevel: 140, maxHp: 668000, maxMp: 285000, maxTuVi: 68000000000, baseAtk: 33400, qiPerSec: 21000, variant: 'gold', badgeColor: '#ffcb47', breakthroughRate: 0.28, isMajorBreakthrough: true, breakthroughItemId: 'loi_bang_hach', breakthroughItemQty: 8 },
  { id: 35, name: 'Thái Ất I', shortTag: 'Thái Ất', tier: 'Thái Ất', roman: 'I', minLevel: 142, maxHp: 735000, maxMp: 314000, maxTuVi: 102000000000, baseAtk: 36800, qiPerSec: 26200, variant: 'violet', badgeColor: '#d094ff', breakthroughRate: 0.46 },
  { id: 36, name: 'Thái Ất II', shortTag: 'Thái Ất', tier: 'Thái Ất', roman: 'II', minLevel: 146, maxHp: 805000, maxMp: 344000, maxTuVi: 152000000000, baseAtk: 40300, qiPerSec: 32800, variant: 'violet', badgeColor: '#d094ff', breakthroughRate: 0.44 },
  { id: 37, name: 'Thái Ất III', shortTag: 'Thái Ất', tier: 'Thái Ất', roman: 'III', minLevel: 150, maxHp: 880000, maxMp: 376000, maxTuVi: 226000000000, baseAtk: 44000, qiPerSec: 41000, variant: 'violet', badgeColor: '#d094ff', breakthroughRate: 0.28, isMajorBreakthrough: true, breakthroughItemId: 'long_linh_cot', breakthroughItemQty: 4 },
  { id: 38, name: 'Đại La I', shortTag: 'Đại La', tier: 'Đại La', roman: 'I', minLevel: 154, maxHp: 960000, maxMp: 410000, maxTuVi: 336000000000, baseAtk: 48000, qiPerSec: 51000, variant: 'violet', badgeColor: '#ff70e8', breakthroughRate: 0.44 },
  { id: 39, name: 'Đại La II', shortTag: 'Đại La', tier: 'Đại La', roman: 'II', minLevel: 158, maxHp: 1045000, maxMp: 446000, maxTuVi: 500000000000, baseAtk: 52200, qiPerSec: 64000, variant: 'violet', badgeColor: '#ff70e8', breakthroughRate: 0.42 },
  { id: 40, name: 'Đại La III', shortTag: 'Đại La', tier: 'Đại La', roman: 'III', minLevel: 162, maxHp: 1135000, maxMp: 484000, maxTuVi: 745000000000, baseAtk: 56800, qiPerSec: 80000, variant: 'violet', badgeColor: '#ff70e8', breakthroughRate: 0.26, isMajorBreakthrough: true, breakthroughItemId: 'long_linh_cot', breakthroughItemQty: 6 },
  // THẦN / ĐẠO GIỚI (41..47) — Compressed from 37B HP down to 1.23M -> 1.85M HP!
  { id: 41, name: 'Tiên Vương I', shortTag: 'Tiên Vương', tier: 'Tiên Vương', roman: 'I', minLevel: 165, maxHp: 1230000, maxMp: 525000, maxTuVi: 1100000000000, baseAtk: 61500, qiPerSec: 100000, variant: 'gold', badgeColor: '#ff9640', breakthroughRate: 0.42 },
  { id: 42, name: 'Tiên Vương II', shortTag: 'Tiên Vương', tier: 'Tiên Vương', roman: 'II', minLevel: 169, maxHp: 1330000, maxMp: 568000, maxTuVi: 1640000000000, baseAtk: 66500, qiPerSec: 125000, variant: 'gold', badgeColor: '#ff9640', breakthroughRate: 0.40 },
  { id: 43, name: 'Tiên Vương III', shortTag: 'Tiên Vương', tier: 'Tiên Vương', roman: 'III', minLevel: 173, maxHp: 1435000, maxMp: 612000, maxTuVi: 2440000000000, baseAtk: 71800, qiPerSec: 156000, variant: 'gold', badgeColor: '#ff9640', breakthroughRate: 0.26, isMajorBreakthrough: true, breakthroughItemId: 'long_linh_cot', breakthroughItemQty: 8 },
  { id: 44, name: 'Tiên Đế I', shortTag: 'Tiên Đế', tier: 'Tiên Đế', roman: 'I', minLevel: 177, maxHp: 1545000, maxMp: 660000, maxTuVi: 3620000000000, baseAtk: 77200, qiPerSec: 195000, variant: 'violet', badgeColor: '#ff4260', breakthroughRate: 0.40 },
  { id: 45, name: 'Tiên Đế II', shortTag: 'Tiên Đế', tier: 'Tiên Đế', roman: 'II', minLevel: 181, maxHp: 1660000, maxMp: 710000, maxTuVi: 5380000000000, baseAtk: 83000, qiPerSec: 244000, variant: 'violet', badgeColor: '#ff4260', breakthroughRate: 0.25, isMajorBreakthrough: true, breakthroughItemId: 'long_linh_cot', breakthroughItemQty: 10 },
  { id: 46, name: 'Hồng Mông Đạo Tổ', shortTag: 'Hồng Mông', tier: 'Hồng Mông', roman: 'I', minLevel: 185, maxHp: 1780000, maxMp: 760000, maxTuVi: 8000000000000, baseAtk: 89000, qiPerSec: 305000, variant: 'gold', badgeColor: '#ffe875', breakthroughRate: 0.38 },
  { id: 47, name: 'Hồng Mông Chí Tôn', shortTag: 'Chí Tôn', tier: 'Hồng Mông', roman: 'II', minLevel: 189, maxHp: 1910000, maxMp: 815000, maxTuVi: 11800000000000, baseAtk: 95500, qiPerSec: 380000, variant: 'gold', badgeColor: '#ffe875', breakthroughRate: 0.24, isMajorBreakthrough: true, breakthroughItemId: 'long_linh_cot', breakthroughItemQty: 12 },
  // THÁI CỔ · HỖN ĐỘN · SÁNG THẾ · VĨNH HẰNG (48..71) — Tight Endgame Cap: max 3.6M HP / 180k ATK!
  { id: 48, name: 'Thái Cổ Thần Vương I', shortTag: 'Thái Cổ', tier: 'Thái Cổ', roman: 'I', minLevel: 192, maxHp: 2000000, maxMp: 855000, maxTuVi: 17500000000000, baseAtk: 100000, qiPerSec: 475000, variant: 'violet', badgeColor: '#ff5278', breakthroughRate: 0.38 },
  { id: 49, name: 'Thái Cổ Thần Vương II', shortTag: 'Thái Cổ', tier: 'Thái Cổ', roman: 'II', minLevel: 195, maxHp: 2090000, maxMp: 895000, maxTuVi: 26000000000000, baseAtk: 104500, qiPerSec: 595000, variant: 'violet', badgeColor: '#ff5278', breakthroughRate: 0.36 },
  { id: 50, name: 'Thái Cổ Thần Vương III', shortTag: 'Thái Cổ', tier: 'Thái Cổ', roman: 'III', minLevel: 198, maxHp: 2180000, maxMp: 935000, maxTuVi: 38500000000000, baseAtk: 109000, qiPerSec: 745000, variant: 'violet', badgeColor: '#ff5278', breakthroughRate: 0.24, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 4 },
  { id: 51, name: 'Thái Cổ Thần Đế I', shortTag: 'Thần Đế', tier: 'Thái Cổ', roman: 'IV', minLevel: 201, maxHp: 2270000, maxMp: 975000, maxTuVi: 57000000000000, baseAtk: 113500, qiPerSec: 930000, variant: 'gold', badgeColor: '#ff8a3d', breakthroughRate: 0.36 },
  { id: 52, name: 'Thái Cổ Thần Đế II', shortTag: 'Thần Đế', tier: 'Thái Cổ', roman: 'V', minLevel: 204, maxHp: 2360000, maxMp: 1015000, maxTuVi: 84500000000000, baseAtk: 118000, qiPerSec: 1160000, variant: 'gold', badgeColor: '#ff8a3d', breakthroughRate: 0.34 },
  { id: 53, name: 'Thái Cổ Thần Đế III', shortTag: 'Thần Đế', tier: 'Thái Cổ', roman: 'VI', minLevel: 207, maxHp: 2450000, maxMp: 1055000, maxTuVi: 125000000000000, baseAtk: 122500, qiPerSec: 1450000, variant: 'gold', badgeColor: '#ff8a3d', breakthroughRate: 0.22, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 6 },
  { id: 54, name: 'Hỗn Độn Chân Thần I', shortTag: 'Hỗn Độn', tier: 'Hỗn Độn', roman: 'I', minLevel: 210, maxHp: 2540000, maxMp: 1095000, maxTuVi: 185000000000000, baseAtk: 127000, qiPerSec: 1810000, variant: 'violet', badgeColor: '#c084fc', breakthroughRate: 0.34 },
  { id: 55, name: 'Hỗn Độn Chân Thần II', shortTag: 'Hỗn Độn', tier: 'Hỗn Độn', roman: 'II', minLevel: 213, maxHp: 2630000, maxMp: 1135000, maxTuVi: 274000000000000, baseAtk: 131500, qiPerSec: 2260000, variant: 'violet', badgeColor: '#c084fc', breakthroughRate: 0.32 },
  { id: 56, name: 'Hỗn Độn Chân Thần III', shortTag: 'Hỗn Độn', tier: 'Hỗn Độn', roman: 'III', minLevel: 216, maxHp: 2720000, maxMp: 1175000, maxTuVi: 405000000000000, baseAtk: 136000, qiPerSec: 2820000, variant: 'violet', badgeColor: '#c084fc', breakthroughRate: 0.22, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 8 },
  { id: 57, name: 'Hỗn Độn Đạo Tôn I', shortTag: 'Đạo Tôn', tier: 'Hỗn Độn', roman: 'IV', minLevel: 220, maxHp: 2810000, maxMp: 1215000, maxTuVi: 600000000000000, baseAtk: 140500, qiPerSec: 3520000, variant: 'cyan', badgeColor: '#38bdf8', breakthroughRate: 0.32 },
  { id: 58, name: 'Hỗn Độn Đạo Tôn II', shortTag: 'Đạo Tôn', tier: 'Hỗn Độn', roman: 'V', minLevel: 223, maxHp: 2900000, maxMp: 1255000, maxTuVi: 888000000000000, baseAtk: 145000, qiPerSec: 4400000, variant: 'cyan', badgeColor: '#38bdf8', breakthroughRate: 0.30 },
  { id: 59, name: 'Hỗn Độn Đạo Tôn III', shortTag: 'Đạo Tôn', tier: 'Hỗn Độn', roman: 'VI', minLevel: 226, maxHp: 2990000, maxMp: 1295000, maxTuVi: 1310000000000000, baseAtk: 149500, qiPerSec: 5500000, variant: 'cyan', badgeColor: '#38bdf8', breakthroughRate: 0.20, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 11 },
  { id: 60, name: 'Sáng Thế Chân Chủ I', shortTag: 'Sáng Thế', tier: 'Sáng Thế', roman: 'I', minLevel: 229, maxHp: 3080000, maxMp: 1335000, maxTuVi: 1940000000000000, baseAtk: 154000, qiPerSec: 6880000, variant: 'jade', badgeColor: '#34d399', breakthroughRate: 0.30 },
  { id: 61, name: 'Sáng Thế Chân Chủ II', shortTag: 'Sáng Thế', tier: 'Sáng Thế', roman: 'II', minLevel: 232, maxHp: 3170000, maxMp: 1375000, maxTuVi: 2870000000000000, baseAtk: 158500, qiPerSec: 8600000, variant: 'jade', badgeColor: '#34d399', breakthroughRate: 0.28 },
  { id: 62, name: 'Sáng Thế Chân Chủ III', shortTag: 'Sáng Thế', tier: 'Sáng Thế', roman: 'III', minLevel: 235, maxHp: 3260000, maxMp: 1415000, maxTuVi: 4250000000000000, baseAtk: 163000, qiPerSec: 10750000, variant: 'jade', badgeColor: '#34d399', breakthroughRate: 0.20, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 15 },
  { id: 63, name: 'Chúa Tể Cửu Vực I', shortTag: 'Chúa Tể', tier: 'Chúa Tể', roman: 'I', minLevel: 238, maxHp: 3340000, maxMp: 1455000, maxTuVi: 6280000000000000, baseAtk: 167000, qiPerSec: 13400000, variant: 'gold', badgeColor: '#f5c451', breakthroughRate: 0.28 },
  { id: 64, name: 'Chúa Tể Cửu Vực II', shortTag: 'Chúa Tể', tier: 'Chúa Tể', roman: 'II', minLevel: 240, maxHp: 3420000, maxMp: 1495000, maxTuVi: 9300000000000000, baseAtk: 171000, qiPerSec: 16800000, variant: 'gold', badgeColor: '#f5c451', breakthroughRate: 0.26 },
  { id: 65, name: 'Chúa Tể Cửu Vực III', shortTag: 'Chúa Tể', tier: 'Chúa Tể', roman: 'III', minLevel: 242, maxHp: 3500000, maxMp: 1535000, maxTuVi: 13800000000000000, baseAtk: 175000, qiPerSec: 21000000, variant: 'gold', badgeColor: '#f5c451', breakthroughRate: 0.19, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 19 },
  { id: 66, name: 'Vĩnh Hằng Thiên Tôn I', shortTag: 'Vĩnh Hằng', tier: 'Vĩnh Hằng', roman: 'I', minLevel: 244, maxHp: 3580000, maxMp: 1575000, maxTuVi: 20400000000000000, baseAtk: 179000, qiPerSec: 26200000, variant: 'violet', badgeColor: '#ff3878', breakthroughRate: 0.25 },
  { id: 67, name: 'Vĩnh Hằng Thiên Tôn II', shortTag: 'Vĩnh Hằng', tier: 'Vĩnh Hằng', roman: 'II', minLevel: 246, maxHp: 3660000, maxMp: 1615000, maxTuVi: 30200000000000000, baseAtk: 183000, qiPerSec: 32800000, variant: 'violet', badgeColor: '#ff3878', breakthroughRate: 0.24 },
  { id: 68, name: 'Vĩnh Hằng Thiên Tôn III', shortTag: 'Vĩnh Hằng', tier: 'Vĩnh Hằng', roman: 'III', minLevel: 247, maxHp: 3740000, maxMp: 1655000, maxTuVi: 44800000000000000, baseAtk: 187000, qiPerSec: 41000000, variant: 'violet', badgeColor: '#ff3878', breakthroughRate: 0.18, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 25 },
  { id: 69, name: 'Vĩnh Hằng Đạo Tổ I', shortTag: 'Đạo Tổ', tier: 'Vĩnh Hằng', roman: '★', minLevel: 248, maxHp: 3820000, maxMp: 1700000, maxTuVi: 66500000000000000, baseAtk: 191000, qiPerSec: 51200000, variant: 'gold', badgeColor: '#ffe875', breakthroughRate: 0.22 },
  { id: 70, name: 'Vĩnh Hằng Đạo Tổ II', shortTag: 'Đạo Tổ', tier: 'Vĩnh Hằng', roman: '★★', minLevel: 249, maxHp: 3900000, maxMp: 1750000, maxTuVi: 98500000000000000, baseAtk: 195000, qiPerSec: 64000000, variant: 'gold', badgeColor: '#ffe875', breakthroughRate: 0.18, isMajorBreakthrough: true, breakthroughItemId: 'hu_vo_hai_tam', breakthroughItemQty: 32 },
  { id: 71, name: 'Vĩnh Hằng Chí Cao Thiên Đế', shortTag: 'Chí Cao', tier: 'Vĩnh Hằng', roman: '✦', minLevel: 250, maxHp: 4000000, maxMp: 1800000, maxTuVi: 999999999999999999, baseAtk: 200000, qiPerSec: 80000000, variant: 'gold', badgeColor: '#ffffff', breakthroughRate: 1.0 },
];

export type Poly = [number, number][];

export interface ZoneDef {
  id: string;
  name: string;
  subtitle: string;
  centerX: number;
  centerY: number;
  qiMultiplier: number;
  description: string;
  color: string;
  walkPolys: Poly[];
  blockedPolys?: Poly[];
  meditationSpot?: { x: number; y: number; radius: number };
  hidden?: boolean;
}

export interface BridgeElevation {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  archLift: number; // positive = arch upward (-Y on screen), negative = suspension sag (+Y)
  kind: 'arch' | 'suspension' | 'stairs';
}

export const BRIDGES: BridgeElevation[] = [
  // Stone Arch Bridges (character rises smoothly along the stone arch!)
  { x1: 1000, y1: 1180, x2: 1380, y2: 1310, archLift: 24, kind: 'arch' }, // Đại Điện <-> Luyện Đan
  { x1: 2460, y1: 1180, x2: 2840, y2: 1310, archLift: 24, kind: 'arch' }, // Đại Điện <-> Diễn Võ
  { x1: 1300, y1: 1750, x2: 1710, y2: 1890, archLift: 24, kind: 'arch' }, // Sơn Môn <-> Dược Viên
  { x1: 2140, y1: 1750, x2: 2600, y2: 1890, archLift: 24, kind: 'arch' }, // Sơn Môn <-> Phường Thị
  { x1: 1310, y1: 540, x2: 1620, y2: 660, archLift: 18, kind: 'arch' },   // Tàng Kinh <-> Linh Mạch Động
  // Suspension Bridges (slight gentle sag)
  { x1: 2430, y1: 800, x2: 2770, y2: 1060, archLift: -12, kind: 'suspension' }, // Đại Điện <-> Linh Thú Viên
  { x1: 2210, y1: 330, x2: 2590, y2: 540, archLift: -10, kind: 'suspension' },  // Tàng Kinh <-> Vọng Tiên Đình
  // Stone Stairs
  { x1: 1840, y1: 1430, x2: 2010, y2: 1670, archLift: 6, kind: 'stairs' },
  { x1: 1850, y1: 680, x2: 2000, y2: 1160, archLift: 5, kind: 'stairs' },
  { x1: 3170, y1: 1450, x2: 3280, y2: 1700, archLift: 6, kind: 'stairs' },
];

export const ZONES: ZoneDef[] = [
  {
    id: 'son-mon',
    name: 'CỔNG SƠN MÔN',
    subtitle: 'Tầng 1 · Cửa Ngõ Tông Môn',
    centerX: 1935,
    centerY: 1915,
    qiMultiplier: 1.0,
    description: 'Cổng chính Vân Mộng Sơn, nơi các tân đệ tử bước chân vào con đường tu tiên.',
    color: '#67d4c0',
    walkPolys: [
      // Center archway opening (strictly between the 2 red columns!)
      [[1875, 1630], [1995, 1630], [1995, 1890], [1875, 1890]],
      // Front plaza (overlaps cleanly with BOTH left & right bridges up to y=1790!)
      [[1640, 1790], [2220, 1790], [2220, 1980], [2060, 2015], [1805, 2015], [1640, 1980]],
      // Bottom stone stairway
      [[1865, 1990], [2005, 1990], [2045, 2135], [1825, 2135]],
      // Left bridge deck to Dược Viên (generous overlap at both ends!)
      [[1290, 1775], [1725, 1775], [1725, 1905], [1290, 1905]],
      // Right bridge deck to Phường Thị (generous overlap at both ends!)
      [[2135, 1775], [2610, 1775], [2610, 1905], [2135, 1905]],
    ],
    blockedPolys: [
      // Only the 2 inner gate column bases (keeps side paths to bridges 100% open!)
      [[1850, 1835], [1875, 1835], [1875, 1872], [1850, 1872]],
      [[1995, 1835], [2020, 1835], [2020, 1872], [1995, 1872]],
    ],
  },
  {
    id: 'dai-dien',
    name: 'VÂN MỘNG ĐẠI ĐIỆN',
    subtitle: 'Tầng 3 · Bát Quái Tụ Linh Trận',
    centerX: 1920,
    centerY: 1270,
    qiMultiplier: 1.8,
    description: 'Trung tâm Sơn Môn với Thái Cực Bát Quái Trận giúp tốc độ Tụ Khí đạt x1.8.',
    color: '#f5c451',
    walkPolys: [
      // Main octagonal courtyard strictly inside balustrade & in front of Sảnh Chính steps
      [[1330, 1130], [2510, 1130], [2555, 1210], [2555, 1300], [2435, 1405], [2330, 1445], [1510, 1445], [1405, 1405], [1295, 1300], [1295, 1210]],
      // South stairs down to Cổng Sơn Môn
      [[1855, 1430], [1995, 1430], [1995, 1670], [1855, 1670]],
      // North passage through Sảnh Chính steps up to Tàng Kinh Các
      [[1865, 670], [1985, 670], [1985, 1150], [1865, 1150]],
      // Left stone bridge to Luyện Đan Các (generous overlap 1000..1380!)
      [[1000, 1195], [1380, 1195], [1380, 1295], [1000, 1295]],
      // Right stone bridge to Diễn Võ Trường (generous overlap 2460..2840!)
      [[2460, 1195], [2840, 1195], [2840, 1295], [2460, 1295]],
      // East courtyard connector + Suspension bridge to Linh Thú Viên
      [[2450, 1020], [2550, 1020], [2550, 1230], [2450, 1230]],
      [[2450, 990], [2710, 815], [2765, 875], [2510, 1050]],
    ],
    blockedPolys: [
      // 4 Bronze Cauldrons (Lư hương)
      [[1545, 1110], [1630, 1110], [1630, 1175], [1545, 1175]],
      [[2215, 1110], [2300, 1110], [2300, 1175], [2215, 1175]],
      [[1570, 1345], [1655, 1345], [1655, 1410], [1570, 1410]],
      [[2190, 1345], [2275, 1345], [2275, 1410], [2190, 1410]],
    ],
    meditationSpot: { x: 1920, y: 1270, radius: 160 },
  },
  {
    id: 'tang-kinh-cac',
    name: 'TÀNG KINH CÁC',
    subtitle: 'Tầng 4 · Bảo Tháp Công Pháp',
    centerX: 1920,
    centerY: 605,
    qiMultiplier: 1.5,
    description: 'Nơi lưu giữ cổ tịch, kiếm quyết và tâm pháp thượng thừa của tông môn.',
    color: '#7ab8ff',
    walkPolys: [
      // Courtyard in front of Pagoda
      [[1560, 520], [2280, 520], [2280, 690], [1560, 690]],
      // Bridge left to Linh Mạch Động
      [[1310, 550], [1610, 550], [1610, 650], [1310, 650]],
      // Suspension bridge right to Vọng Tiên Đình
      [[2220, 445], [2560, 330], [2600, 405], [2255, 535]],
    ],
  },
  {
    id: 'vong-tien-dinh',
    name: 'VỌNG TIÊN ĐÌNH',
    subtitle: 'Tầng 6 · Cửu Tiêu Ngộ Đạo',
    centerX: 2690,
    centerY: 265,
    qiMultiplier: 2.2,
    description: 'Ba đình tiên lơ lửng giữa tầng mây, linh khí đậm đặc bậc nhất (x2.2).',
    color: '#c78cff',
    walkPolys: [
      [[2520, 195], [2885, 195], [2885, 390], [2520, 390]],
      [[2295, 145], [2565, 195], [2565, 255], [2295, 200]],
    ],
    meditationSpot: { x: 2690, y: 260, radius: 105 },
  },
  {
    id: 'linh-mach-dong',
    name: 'LINH MẠCH ĐỘNG PHỦ',
    subtitle: 'Tầng 5 · Thủy Tinh & Tiên Liên',
    centerX: 675,
    centerY: 660,
    qiMultiplier: 2.0,
    description: 'Động phủ tinh thể lam và Tụ Linh Trận cổ, thích hợp bế quan Đột Phá cảnh giới.',
    color: '#52f2df',
    walkPolys: [
      // Crystal ritual circle + stone shore path to bridge
      [[220, 600], [720, 575], [1365, 540], [1365, 755], [680, 790], [220, 790]],
    ],
    blockedPolys: [
      // Deep lotus pond center (keeps player on the stone rim & bridges!)
      [[820, 615], [1085, 615], [1085, 755], [820, 755]],
    ],
    meditationSpot: { x: 455, y: 705, radius: 130 },
  },
  {
    id: 'luyen-dan-duoc-vien',
    name: 'LUYỆN ĐAN & DƯỢC VIÊN',
    subtitle: 'Tầng 2 · Lò Đan & Vườn Linh Thảo',
    centerX: 670,
    centerY: 1330,
    qiMultiplier: 1.3,
    description: 'Thu hoạch Linh Thảo mọc quanh suối linh và khai lò luyện đan dược.',
    color: '#58e396',
    walkPolys: [
      // Upper Alchemy courtyard (overlaps cleanly with bridge at x=1000..1075!)
      [[340, 1215], [1075, 1185], [1075, 1345], [910, 1465], [415, 1465], [275, 1355]],
      // Gate passage strictly between pillars!
      [[630, 1450], [715, 1450], [715, 1630], [630, 1630]],
      // Lower Herb Garden terraces & wooden bridges (overlaps bridge at x=1290..1360!)
      [[260, 1615], [1360, 1615], [1360, 1895], [940, 2020], [260, 2020]],
    ],
    blockedPolys: [
      // Main Alchemy Cauldron (Lò Đan)
      [[590, 1235], [710, 1235], [710, 1330], [590, 1330]],
    ],
  },
  {
    id: 'linh-thu-vien',
    name: 'LINH THÚ VIÊN',
    subtitle: 'Tầng 4 · Hồ Tiên Hạc',
    centerX: 3320,
    centerY: 560,
    qiMultiplier: 1.4,
    description: 'Nơi thuần dưỡng Tiên Hạc, Hỏa Hồ và các linh thú đồng hành.',
    color: '#7ee6ff',
    walkPolys: [
      [[2680, 480], [3640, 480], [3640, 880], [2680, 880]],
    ],
    blockedPolys: [
      // Deep crane pond center (keeps wooden dock at y<680 walkable!)
      [[2980, 680], [3350, 680], [3350, 810], [2980, 810]],
    ],
  },
  {
    id: 'dien-vo-truong',
    name: 'DIỄN VÕ TRƯỜNG',
    subtitle: 'Tầng 3 · Tỷ Thí & Bí Cảnh',
    centerX: 3225,
    centerY: 1255,
    qiMultiplier: 1.2,
    description: 'Đấu trường bát giác để rèn luyện chiêu thức trên Mộc Nhân và khiêu chiến Yêu Thú.',
    color: '#ff7d6b',
    walkPolys: [
      // Octagonal Arena strictly inside stone walls (extends to x=2785 to overlap right bridge!)
      [[2785, 1185], [2845, 1085], [3085, 1030], [3370, 1030], [3610, 1085], [3660, 1220], [3660, 1345], [3545, 1460], [2915, 1460], [2785, 1345]],
      // South Gate passage & stairs to Phường Thị
      [[3182, 1450], [3268, 1450], [3268, 1705], [3182, 1705]],
      // North Gate passage
      [[3182, 975], [3268, 975], [3268, 1045], [3182, 1045]],
    ],
  },
  {
    id: 'phuong-thi',
    name: 'PHƯỜNG THỊ · CHỢ ĐEN',
    subtitle: 'Tầng 1 · Giao Dịch Đạo Hữu',
    centerX: 3100,
    centerY: 1815,
    qiMultiplier: 1.0,
    description: 'Phố giao thương sầm uất nơi tu sĩ toàn server mua bán Linh Thảo & Đan Dược.',
    color: '#ffbe55',
    walkPolys: [
      [[2540, 1680], [3550, 1680], [3605, 1870], [3295, 1965], [2660, 1935], [2540, 1875]],
    ],
  },
  {
    id: 'bi-dao-hu-vo',
    name: '???',
    subtitle: '...',
    centerX: 5750,
    centerY: 556,
    qiMultiplier: 1.0,
    description: '...',
    color: '#d9954c',
    hidden: true,
    walkPolys: [
      // Narrow hidden opening on the far eastern edge of Linh Thú Viên extending strictly OUTSIDE the map (bridge renders from x=3840..7660)
      [[3615, 504], [7660, 504], [7660, 608], [3615, 608]],
    ],
  },
];

export interface SkillDef {
  id: 'hothe' | 'loiphap' | 'danhoi' | 'vankiem';
  name: string;
  hotkey: string;
  mpCost: number;
  cooldownMs: number;
  damageMult: number;
  description: string;
  color: string;
}

export const SKILLS: SkillDef[] = [
  {
    id: 'hothe',
    name: 'Hộ Thể',
    hotkey: '1',
    mpCost: 60,
    cooldownMs: 8000,
    damageMult: 0,
    description: 'Tạo kết giới ngọc bích giảm 50% sát thương & tăng +25% Linh Khí trong 6s.',
    color: '#3ec79a',
  },
  {
    id: 'loiphap',
    name: 'Lôi Pháp',
    hotkey: '2',
    mpCost: 90,
    cooldownMs: 4000,
    damageMult: 2.4,
    description: 'Triệu hồi Thiên Lôi giáng xuống mục tiêu gần nhất, gây sát thương bạo kích.',
    color: '#a875ff',
  },
  {
    id: 'danhoi',
    name: 'Đan Hồi',
    hotkey: '3',
    mpCost: 40,
    cooldownMs: 6000,
    damageMult: 0,
    description: 'Vận chuyển linh dược hồi phục ngay 35% Khí Huyết và 25% Linh Lực.',
    color: '#ff6b8b',
  },
  {
    id: 'vankiem',
    name: 'Vạn Kiếm',
    hotkey: '4',
    mpCost: 140,
    cooldownMs: 7000,
    damageMult: 3.6,
    description: 'Phóng Vạn Kiếm Quy Tông tấn công mọi mục tiêu quanh nhân vật.',
    color: '#52c8ff',
  },
];

export interface ItemDef {
  id: string;
  name: string;
  type: 'herb' | 'pill' | 'talisman' | 'scroll';
  rarity: 'phàm' | 'linh' | 'tiên' | 'thần';
  description: string;
  sellPrice: number;
  shopPrice?: number;
  isHealPotion?: boolean;
  healCdMs?: number;
  effect?: {
    hp?: number;
    hpPct?: number;
    mp?: number;
    mpPct?: number;
    tuVi?: number;
    shieldSec?: number;
    cleanse?: boolean;
    buffDoublePillSec?: number;
    breakthroughBonus?: number;
  };
}

export const ITEMS: Record<string, ItemDef> = {
  linh_thao: {
    id: 'linh_thao',
    name: 'Linh Thảo',
    type: 'herb',
    rarity: 'phàm',
    description: 'Thảo dược tụ linh sinh trưởng ở Dược Viên, nguyên liệu chính để luyện đan.',
    sellPrice: 15,
  },
  huyen_hoa_thao: {
    id: 'huyen_hoa_thao',
    name: 'Huyền Hỏa Thảo',
    type: 'herb',
    rarity: 'linh',
    description: 'Linh thảo hiếm hấp thụ tinh hoa mạch linh, dùng luyện Trúc Cơ Đan.',
    sellPrice: 80,
  },
  tu_khi_dan: {
    id: 'tu_khi_dan',
    name: 'Tụ Khí Đan',
    type: 'pill',
    rarity: 'phàm',
    description: 'Tăng ngay +650 Tu Vi và kích hoạt Đan x2 tốc độ tu luyện trong 90 giây.',
    sellPrice: 60,
    effect: { tuVi: 650, buffDoublePillSec: 90 },
  },
  hoi_linh_dan: {
    id: 'hoi_linh_dan',
    name: 'Hồi Linh Đan',
    type: 'pill',
    rarity: 'phàm',
    description: 'Hồi phục 2,400 Khí Huyết và 1,200 Linh Lực ngay lập tức.',
    sellPrice: 45,
    effect: { hp: 2400, mp: 1200 },
  },
  truc_co_dan: {
    id: 'truc_co_dan',
    name: 'Trúc Cơ Đan',
    type: 'pill',
    rarity: 'linh',
    description: 'Đan dược thượng phẩm tăng +4,200 Tu Vi và cộng 15% tỷ lệ Đột Phá.',
    sellPrice: 280,
    effect: { tuVi: 4200, breakthroughBonus: 0.15 },
  },
  kim_dan_bao_lo: {
    id: 'kim_dan_bao_lo',
    name: 'Kim Đan Bảo Lộ',
    type: 'pill',
    rarity: 'tiên',
    description: 'Tiên đan quý giá tăng +26,000 Tu Vi và Đan x2 trong 180 giây.',
    sellPrice: 900,
    effect: { tuVi: 26000, buffDoublePillSec: 180 },
  },
  cuu_chuyen_linh_dan: {
    id: 'cuu_chuyen_linh_dan',
    name: 'Cửu Chuyển Linh Đan',
    type: 'pill',
    rarity: 'tiên',
    description: 'Cực phẩm linh đan tăng ngay +115,000 Tu Vi, hồi 120,000 Khí Huyết & 60,000 Linh Lực.',
    sellPrice: 2200,
    effect: { tuVi: 115000, hp: 120000, mp: 60000, buffDoublePillSec: 240 },
  },
  yeu_dan: {
    id: 'yeu_dan',
    name: 'Yêu Đan Tinh Thuần',
    type: 'herb',
    rarity: 'linh',
    description: 'Nội đan thu được khi hạ Yêu Thú, dùng Cường Hóa Thần Binh & luyện Đan Đại Cảnh Giới.',
    sellPrice: 120,
  },
  ho_kiep_dan: {
    id: 'ho_kiep_dan',
    name: 'Hộ Kiếp Đan',
    type: 'pill',
    rarity: 'linh',
    description: 'Bảo hộ tâm mạch khi Độ Kiếp: tăng +20% tỷ lệ Đột Phá thành công trong 90 giây!',
    sellPrice: 240,
    effect: { hp: 4500, breakthroughBonus: 0.2 },
  },
  ket_kim_dan: {
    id: 'ket_kim_dan',
    name: 'Kết Kim Đan',
    type: 'pill',
    rarity: 'tiên',
    description: 'Tiên đan bắt buộc để Độ Kiếp Trúc Cơ III → Kim Đan I! Cũng có thể luyện từ Yêu Đan.',
    sellPrice: 650,
  },
  hoa_anh_dan: {
    id: 'hoa_anh_dan',
    name: 'Hóa Anh Đan',
    type: 'pill',
    rarity: 'tiên',
    description: 'Tiên đan bắt buộc để Độ Kiếp Kim Đan III → Nguyên Anh I!',
    sellPrice: 1400,
  },
  than_dao_ngoc: {
    id: 'than_dao_ngoc',
    name: 'Thần Đạo Ngọc Tủy',
    type: 'pill',
    rarity: 'tiên',
    description: 'Chí bảo tiên giới bắt buộc để Độ Kiếp Nguyên Anh II → Hóa Thần!',
    sellPrice: 3000,
  },
  thuoc_hoi_mau_nho: {
    id: 'thuoc_hoi_mau_nho',
    name: 'Hồi Huyết Dược',
    type: 'pill',
    rarity: 'phàm',
    description: 'Thuốc hồi máu bán tại Chợ Đen: hồi ngay 35% Khí Huyết tối đa (hồi chiêu 3.5s). Rất cần khi đánh Boss Ẩn!',
    sellPrice: 60,
    shopPrice: 180,
    isHealPotion: true,
    healCdMs: 3500,
    effect: { hpPct: 35 },
  },
  thuoc_hoi_mau_lon: {
    id: 'thuoc_hoi_mau_lon',
    name: 'Thánh Huyết Tiên Dược',
    type: 'pill',
    rarity: 'linh',
    description: 'Thuốc hồi máu cao cấp tại Chợ Đen: hồi ngay 65% Khí Huyết & 30% Linh Lực tối đa (hồi chiêu 4s).',
    sellPrice: 220,
    shopPrice: 650,
    isHealPotion: true,
    healCdMs: 4000,
    effect: { hpPct: 65, mpPct: 30 },
  },
  bat_tu_than_thuy: {
    id: 'bat_tu_than_thuy',
    name: 'Bất Tử Thần Thủy',
    type: 'pill',
    rarity: 'tiên',
    description: 'Thần dược tối thượng Chợ Đen: hồi 100% Khí Huyết & 50% Linh Lực, giải choáng và tạo Hộ Thuẫn 2.5s (hồi chiêu 5s)!',
    sellPrice: 600,
    shopPrice: 1800,
    isHealPotion: true,
    healCdMs: 5000,
    effect: { hpPct: 100, mpPct: 50, shieldSec: 2.5, cleanse: true },
  },
  chia_khoa_ss2: {
    id: 'chia_khoa_ss2',
    name: 'Chìa Khóa SS2',
    type: 'talisman',
    rarity: 'thần',
    description: 'Bảo vật rơi lại khi [U̷n̸k̶n̴o̵w̸n̵] bỏ chạy. Dùng để mở cổng Huyết Nguyệt Chi Giới thách đấu Boss Ẩn SS2 [Dị Hợp Thể · Tam Nguyệt] (không mất chìa khi thua), hoặc đổi lấy Linh Thạch & Tiên Ngọc.',
    sellPrice: 0,
  },
  manh_ky_uc_tam_vi: {
    id: 'manh_ky_uc_tam_vi',
    name: 'Mảnh Ký Ức (Tam Vị)',
    type: 'talisman',
    rarity: 'thần',
    description: 'Cổ thư đẫm ánh Tam Nguyệt kết tinh từ ký ức bị khâu nối của Thanh Huyền, Chưởng Quỹ & Trưởng Lão. Sử dụng để hấp thụ sức mạnh vĩnh viễn (+25,000 HP, +4,500 Công Kích, +4% Bạo Kích)!',
    sellPrice: 0,
  },
  vat_pham_an_ss2: {
    id: 'vat_pham_an_ss2',
    name: 'Vật Phẩm Ẩn (?)',
    type: 'talisman',
    rarity: 'thần',
    description: 'Khối lập phương dị hợp mang mã nguồn cốt lõi của [Dị Hợp Thể · Tam Nguyệt]. Mở ra để giải phóng kho báu cấm kỵ SS2 (+Tiên Ngọc, +Linh Thạch, +Chỉ Số Hạch Tâm Vĩnh Viễn)!',
    sellPrice: 0,
  },
  // 5 Linh Vật Đột Phá Hải Vực (rơi tại 13 Map Thiên Quyết Đại Lục!)
  hai_linh_chau: {
    id: 'hai_linh_chau',
    name: 'Hải Linh Châu',
    type: 'herb',
    rarity: 'linh',
    description: 'Linh châu kết tụ tại 4 vùng đầu Thiên Quyết Đại Lục (Thái Dương / Lạc Diệp / Thiên Thạch / Thiên Thủy). Dùng đột phá Nguyên Anh → Đại Thừa.',
    sellPrice: 3500,
  },
  thien_kiem_tinh: {
    id: 'thien_kiem_tinh',
    name: 'Thiên Kiếm Tinh',
    type: 'herb',
    rarity: 'linh',
    description: 'Tinh thạch kiếm khí & địa hỏa rơi tại Hoàng Sa / Kiếm Thiên / Hỏa Linh. Dùng đột phá Độ Kiếp → Địa Tiên.',
    sellPrice: 12000,
  },
  loi_bang_hach: {
    id: 'loi_bang_hach',
    name: 'Lôi Băng Hạch',
    type: 'herb',
    rarity: 'tiên',
    description: 'Hạch tâm lôi kiếp & cực hàn rơi tại Lôi Kiếp Vân Hải & Băng Phong Tiên Khư. Dùng đột phá Thiên Tiên → Thái Ất.',
    sellPrice: 45000,
  },
  long_linh_cot: {
    id: 'long_linh_cot',
    name: 'Thần Long Linh Cốt',
    type: 'herb',
    rarity: 'tiên',
    description: 'Cổ cốt rồng thiêng rơi tại Tiên Linh Đảo & Thần Long Đảo. Dùng đột phá Đại La → Thái Cổ Thần Vương.',
    sellPrice: 180000,
  },
  hu_vo_hai_tam: {
    id: 'hu_vo_hai_tam',
    name: 'Hư Vô Hải Tâm',
    type: 'herb',
    rarity: 'thần',
    description: 'Hạch tâm tối thượng rơi tại Xích Huyết Tiên Quận & Hư Vô Biển Khơi. Bắt buộc để chứng đạo Hỗn Độn → Vĩnh Hằng Chí Cao Thiên Đế!',
    sellPrice: 750000,
  },
  hanh_nhan_thuy: {
    id: 'hanh_nhan_thuy',
    name: 'Hạnh Nhân Thủy (Almond Water)',
    type: 'pill',
    rarity: 'tiên',
    description: 'Chai nước ngọt thanh có mùi hạnh nhân nhặt được tại The Backrooms · Level 0. Uống giúp ổn định Đạo Tâm, hồi phục sinh lực & linh lực tức thì.',
    sellPrice: 25000,
    effect: { hpPct: 0.45, mpPct: 0.45, cleanse: true },
  },
};

export const MARKET_POTION_IDS = ['thuoc_hoi_mau_nho', 'thuoc_hoi_mau_lon', 'bat_tu_than_thuy'] as const;

export interface TitleDef {
  id: string;
  name: string;
  color: string;
  unlockDesc: string;
  adminOnly?: boolean;
  glitch?: boolean;
  glitchStyle?: 'paradox' | 'blood_moon' | 'liminal' | 'hollow';
}

export const TITLES: TitleDef[] = [
  { id: 'tan_tu', name: 'Tán Tu', color: '#9aa8c7', unlockDesc: 'Mặc định khi nhập môn' },
  { id: 'nhap_mon', name: 'Sơn Môn Đệ Tử', color: '#67d4c0', unlockDesc: 'Đạt Luyện Khí IV trở lên' },
  { id: 'truc_co_ky_tai', name: 'Trúc Cơ Kỳ Tài', color: '#3ec79a', unlockDesc: 'Đạt cảnh giới Trúc Cơ I' },
  { id: 'kim_dan_chan_nhan', name: 'Kim Đan Chân Nhân', color: '#f5c451', unlockDesc: 'Đạt cảnh giới Kim Đan I' },
  { id: 'nguyen_anh_lao_to', name: 'Nguyên Anh Lão Tổ', color: '#b876ff', unlockDesc: 'Đạt cảnh giới Nguyên Anh I' },
  { id: 'hoa_than_ton_gia', name: 'Hóa Thần Tôn Giả', color: '#ff70c8', unlockDesc: 'Đạt cảnh giới Hóa Thần I' },
  { id: 'dai_thua_lao_to', name: 'Đại Thừa Đạo Quân', color: '#ffe27a', unlockDesc: 'Đạt cảnh giới Đại Thừa I' },
  { id: 'chan_tien_chi_ton', name: 'Chân Tiên Bất Diệt', color: '#fff0a8', unlockDesc: 'Đạt cảnh giới Chân Tiên' },
  { id: 'duoc_su', name: 'Luyện Đan Đại Sư', color: '#58e396', unlockDesc: 'Luyện thành công >= 3 lò đan' },
  { id: 'chien_than', name: 'Huyết Chiến Thiên Kiêu', color: '#ff5268', unlockDesc: 'Hạ gục >= 2 đối thủ tại PvP' },
  { id: 'san_yeu', name: 'Trừ Yêu Hộ Đạo', color: '#ff9640', unlockDesc: 'Tiêu diệt >= 3 Yêu Thú' },
  { id: 'paradox_eraser', name: 'Kẻ Xóa Sổ Nghịch Lí', color: '#ff3ea5', unlockDesc: 'Đánh bại [Entity: Unknown] tại Vùng Lỗi', glitch: true, glitchStyle: 'paradox' },
  { id: 'tam_nguyet_slayer', name: 'Kẻ Phá Xiềng Tam Nguyệt', color: '#ff245b', unlockDesc: 'Giải cứu 3 NPC & tiêu diệt Boss Ẩn SS2 [Dị Hợp Thể · Tam Nguyệt]', glitch: true, glitchStyle: 'blood_moon' },
  { id: 'backrooms_escapee', name: 'Kẻ Thoát Khỏi Level 0', color: '#e8d46b', unlockDesc: 'Noclip xuống The Backrooms · Level 0 và tìm được Lối Thoát Thực Tại', glitch: true, glitchStyle: 'liminal' },
  { id: 'hollow_survivor', name: 'Kẻ Sống Sót Qua Tiếng Kêu Cứu', color: '#e2e8f0', unlockDesc: 'Hạ gục Thực Thể Ký Sinh [Hắc Nịch Thể] tại The Backrooms · Level 0', glitch: true, glitchStyle: 'hollow' },
  { id: 'thien_dao', name: 'Thiên Đạo Chí Tôn', color: '#ffd56b', unlockDesc: 'Đặc quyền Đạo Tổ Admin', adminOnly: true },
];

export const TITLE_MAP: Record<string, TitleDef> = Object.fromEntries(TITLES.map((t) => [t.id, t]));

export function isTitleUnlocked(
  titleId: string,
  stats: { role: string; realmId: number; pillsCrafted: number; pvpKills: number; beastsKilled: number; unknownDefeated?: boolean; tamNguyetDefeated?: boolean; backroomsEscaped?: boolean; hollowDefeated?: boolean }
): boolean {
  if (stats.role === 'admin') return true;
  switch (titleId) {
    case 'tan_tu':
      return true;
    case 'nhap_mon':
      return stats.realmId >= 3;
    case 'truc_co_ky_tai':
      return stats.realmId >= 9;
    case 'kim_dan_chan_nhan':
      return stats.realmId >= 12;
    case 'nguyen_anh_lao_to':
      return stats.realmId >= 15;
    case 'hoa_than_ton_gia':
      return stats.realmId >= 17;
    case 'dai_thua_lao_to':
      return stats.realmId >= 20;
    case 'chan_tien_chi_ton':
      return stats.realmId >= 23;
    case 'duoc_su':
      return stats.pillsCrafted >= 3;
    case 'chien_than':
      return stats.pvpKills >= 2;
    case 'san_yeu':
      return stats.beastsKilled >= 3;
    case 'paradox_eraser':
      return Boolean(stats.unknownDefeated);
    case 'tam_nguyet_slayer':
      return Boolean(stats.tamNguyetDefeated);
    case 'backrooms_escapee':
      return Boolean(stats.backroomsEscaped);
    case 'hollow_survivor':
      return Boolean(stats.hollowDefeated);
    case 'thien_dao':
      return false;
    default:
      return false;
  }
}

export interface DailyRewardDef {
  day: number;
  label: string;
  spiritStones: number;
  immortalJade: number;
  tuVi: number;
  itemId?: string;
  qty?: number;
}

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, label: 'Ngày 1', spiritStones: 450, immortalJade: 20, tuVi: 450, itemId: 'tu_khi_dan', qty: 2 },
  { day: 2, label: 'Ngày 2', spiritStones: 750, immortalJade: 30, tuVi: 1100, itemId: 'hoi_linh_dan', qty: 3 },
  { day: 3, label: 'Ngày 3', spiritStones: 1200, immortalJade: 45, tuVi: 2500, itemId: 'truc_co_dan', qty: 1 },
  { day: 4, label: 'Ngày 4', spiritStones: 1800, immortalJade: 60, tuVi: 5500, itemId: 'tu_khi_dan', qty: 4 },
  { day: 5, label: 'Ngày 5', spiritStones: 2600, immortalJade: 80, tuVi: 12000, itemId: 'kim_dan_bao_lo', qty: 1 },
  { day: 6, label: 'Ngày 6', spiritStones: 3800, immortalJade: 110, tuVi: 24000, itemId: 'kim_dan_bao_lo', qty: 2 },
  { day: 7, label: 'Ngày 7 ★', spiritStones: 6000, immortalJade: 200, tuVi: 65000, itemId: 'cuu_chuyen_linh_dan', qty: 1 },
];

export const QUICK_EMOTES: string[] = [
  'Đắc Đạo!',
  'Giao Lưu Nào!',
  'Tỉ Thí PvP?',
  'Đột Phá!!',
  'Đa Tạ Đạo Hữu!',
  'Hảo Công Phu!',
];

export interface AlchemyRecipe {
  id: string;
  outputItemId: string;
  outputQty: number;
  ingredients: { itemId: string; qty: number }[];
  spiritStoneCost: number;
  minRealmId: number;
}

export const ALCHEMY_RECIPES: AlchemyRecipe[] = [
  {
    id: 'craft_hoi_linh',
    outputItemId: 'hoi_linh_dan',
    outputQty: 2,
    ingredients: [{ itemId: 'linh_thao', qty: 3 }],
    spiritStoneCost: 30,
    minRealmId: 0,
  },
  {
    id: 'craft_tu_khi',
    outputItemId: 'tu_khi_dan',
    outputQty: 1,
    ingredients: [{ itemId: 'linh_thao', qty: 5 }],
    spiritStoneCost: 60,
    minRealmId: 0,
  },
  {
    id: 'craft_truc_co',
    outputItemId: 'truc_co_dan',
    outputQty: 1,
    ingredients: [
      { itemId: 'linh_thao', qty: 10 },
      { itemId: 'huyen_hoa_thao', qty: 2 },
    ],
    spiritStoneCost: 220,
    minRealmId: 4,
  },
  {
    id: 'craft_kim_dan_bao_lo',
    outputItemId: 'kim_dan_bao_lo',
    outputQty: 1,
    ingredients: [
      { itemId: 'linh_thao', qty: 20 },
      { itemId: 'huyen_hoa_thao', qty: 5 },
    ],
    spiritStoneCost: 600,
    minRealmId: 9,
  },
  {
    id: 'craft_ho_kiep',
    outputItemId: 'ho_kiep_dan',
    outputQty: 1,
    ingredients: [
      { itemId: 'linh_thao', qty: 6 },
      { itemId: 'yeu_dan', qty: 1 },
    ],
    spiritStoneCost: 140,
    minRealmId: 0,
  },
  {
    id: 'craft_ket_kim_dan',
    outputItemId: 'ket_kim_dan',
    outputQty: 1,
    ingredients: [
      { itemId: 'huyen_hoa_thao', qty: 3 },
      { itemId: 'yeu_dan', qty: 3 },
    ],
    spiritStoneCost: 420,
    minRealmId: 6,
  },
  {
    id: 'craft_hoa_anh_dan',
    outputItemId: 'hoa_anh_dan',
    outputQty: 1,
    ingredients: [
      { itemId: 'huyen_hoa_thao', qty: 6 },
      { itemId: 'yeu_dan', qty: 6 },
    ],
    spiritStoneCost: 900,
    minRealmId: 11,
  },
  {
    id: 'craft_than_dao_ngoc',
    outputItemId: 'than_dao_ngoc',
    outputQty: 1,
    ingredients: [
      { itemId: 'huyen_hoa_thao', qty: 10 },
      { itemId: 'yeu_dan', qty: 12 },
    ],
    spiritStoneCost: 1800,
    minRealmId: 14,
  },
];

export interface PetDef {
  id: 'crane' | 'fox';
  name: string;
  title: string;
  qiBonusPct: number;
  atkBonusPct: number;
  costSpiritStones: number;
  description: string;
}

export const PETS: PetDef[] = [
  {
    id: 'crane',
    name: 'Tiên Hạc',
    title: 'Linh Thú · Thanh Phong',
    qiBonusPct: 20,
    atkBonusPct: 10,
    costSpiritStones: 800,
    description: 'Tiên Hạc của Linh Thú Viên, giúp tốc độ Tụ Khí tăng +20% và Công Kích +10%.',
  },
  {
    id: 'fox',
    name: 'Hỏa Hồ Tam Vĩ',
    title: 'Linh Thú · Viêm Linh',
    qiBonusPct: 15,
    atkBonusPct: 28,
    costSpiritStones: 2400,
    description: 'Linh hồ ba đuôi tung hoành Diễn Võ Trường, tăng +28% Công Kích và +15% Tụ Khí.',
  },
];

export interface GongFaDef {
  id: string;
  name: string;
  maxLevel: number;
  baseCost: number;
  bonusPerLevel: string;
  qiPctPerLevel: number;
  atkPctPerLevel: number;
  hpPctPerLevel: number;
}

export const GONGFA_LIST: GongFaDef[] = [
  {
    id: 'thanh_van_quyet',
    name: 'Thanh Vân Tụ Linh Quyết',
    maxLevel: 15,
    baseCost: 520,
    bonusPerLevel: '+6% tốc độ Tụ Khí, +1% Công, +2% HP mỗi tầng',
    qiPctPerLevel: 6,
    atkPctPerLevel: 1,
    hpPctPerLevel: 2,
  },
  {
    id: 'ngu_loi_kiem_phap',
    name: 'Ngự Lôi Kiếm Pháp',
    maxLevel: 15,
    baseCost: 750,
    bonusPerLevel: '+7% Công Kích & +1% Tụ Khí mỗi tầng',
    qiPctPerLevel: 1,
    atkPctPerLevel: 7,
    hpPctPerLevel: 1,
  },
  {
    id: 'bat_diet_kim_than',
    name: 'Bất Diệt Kim Thân',
    maxLevel: 15,
    baseCost: 620,
    bonusPerLevel: '+8% Khí Huyết & +2% Công Kích mỗi tầng',
    qiPctPerLevel: 2,
    atkPctPerLevel: 2,
    hpPctPerLevel: 8,
  },
];

export interface QuestDef {
  id: string;
  title: string;
  targetType: 'herb' | 'meditate' | 'kill_dummy' | 'kill_beast' | 'craft_pill';
  targetCount: number;
  targetZoneId: string;
  rewardSpiritStones: number;
  rewardJade: number;
  rewardTuVi: number;
}

export const QUESTS: QuestDef[] = [
  {
    id: 'q_collect_herb',
    title: 'Thu thập Linh Thảo',
    targetType: 'herb',
    targetCount: 10,
    targetZoneId: 'luyen-dan-duoc-vien',
    rewardSpiritStones: 550,
    rewardJade: 25,
    rewardTuVi: 480,
  },
  {
    id: 'q_meditate_dai_dien',
    title: 'Tụ Linh tại Đại Điện',
    targetType: 'meditate',
    targetCount: 30,
    targetZoneId: 'dai-dien',
    rewardSpiritStones: 500,
    rewardJade: 25,
    rewardTuVi: 750,
  },
  {
    id: 'q_train_dummy',
    title: 'Đánh Mộc Nhân Diễn Võ',
    targetType: 'kill_dummy',
    targetCount: 6,
    targetZoneId: 'dien-vo-truong',
    rewardSpiritStones: 800,
    rewardJade: 35,
    rewardTuVi: 1100,
  },
  {
    id: 'q_hunt_beast',
    title: 'Trừ Yêu Thú Huyền Thiên',
    targetType: 'kill_beast',
    targetCount: 5,
    targetZoneId: 'dien-vo-truong',
    rewardSpiritStones: 1600,
    rewardJade: 65,
    rewardTuVi: 2400,
  },
];

function pointInPoly(x: number, y: number, poly: Poly): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function closestPointOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): [number, number] {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return [ax, ay];
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return [ax + t * dx, ay + t * dy];
}

export type WorldId = 'sect' | 'pvp' | 'trial' | 'glitch' | 'ss2' | 'backrooms_l0' | SeaWorldId;

export const SECT_TO_PVP_PORTAL = { x: 1935, y: 2100, radius: 75 };
export const PVP_TO_SECT_PORTAL = { x: 1920, y: 2095, radius: 75 };
export const PVP_SPAWN = { x: 1920, y: 1945 };
export const SECT_RETURN_SPAWN = { x: 1935, y: 1960 };
export const TRIAL_SPAWN = { x: 1910, y: 1345 };
export const TRIAL_BOSS_SPAWN = { x: 1910, y: 950 };
export const TRIAL_EXIT_PORTAL = { x: 1545, y: 1845, radius: 95 };

export interface RealmBossDef {
  realmId: number;
  name: string;
  title: string;
  hp: number;
  atk: number;
  armorPct?: number; // 0..0.72 damage reduction pierced 100% by Perfect Dodge Counter!
}

export const REALM_BOSSES: RealmBossDef[] = [
  { realmId: 0, name: 'Huyền Thủy Linh Sĩ', title: 'Luyện Khí I · Tâm Ma', hp: 1300, atk: 55 },
  { realmId: 1, name: 'Huyền Thạch Ma Khôi', title: 'Luyện Khí II · Thủ Hộ', hp: 2100, atk: 80 },
  { realmId: 2, name: 'Thương Lang Yêu Vương', title: 'Luyện Khí III · Yêu Tướng', hp: 3300, atk: 118 },
  { realmId: 3, name: 'Thanh Mộc Kiếm Khách', title: 'Luyện Khí IV · Đạo Vệ', hp: 5000, atk: 165 },
  { realmId: 4, name: 'Băng Tinh Cự Khôi', title: 'Luyện Khí V · Hàn Băng', hp: 7600, atk: 225 },
  { realmId: 5, name: 'Thiết Giáp Chiến Tướng', title: 'Luyện Khí VI · Kim Giáp', hp: 11200, atk: 305 },
  { realmId: 6, name: 'Bạch Hổ Thánh Thú', title: 'Luyện Khí VII · Thần Thú', hp: 16500, atk: 410 },
  { realmId: 7, name: 'Thương Long Hộ Pháp', title: 'Luyện Khí VIII · Long Vệ', hp: 24000, atk: 545 },
  { realmId: 8, name: 'Hoàng Kim Cự Nhân', title: 'Luyện Khí IX · Đỉnh Phong', hp: 36000, atk: 740 },
  { realmId: 9, name: 'Cổ Thạch Thần Khôi', title: 'Trúc Cơ I · Địa Mạch', hp: 54000, atk: 1050 },
  { realmId: 10, name: 'Huyền Băng Thiết Kỵ', title: 'Trúc Cơ II · Hàn Uyên', hp: 80000, atk: 1480 },
  { realmId: 11, name: 'Linh Lộc Thần Sứ', title: 'Trúc Cơ III · Linh Tháp', hp: 120000, atk: 2100 },
  { realmId: 12, name: 'Dung Nham Viêm Khôi', title: 'Kim Đan I · Địa Hỏa', hp: 185000, atk: 3050 },
  { realmId: 13, name: 'Chu Tước Hỏa Hoàng', title: 'Kim Đan II · Niết Bàn', hp: 270000, atk: 4250 },
  { realmId: 14, name: 'Xích Viêm Chiến Thần', title: 'Kim Đan III · Đan Kiếp', hp: 410000, atk: 6000 },
  { realmId: 15, name: 'U Minh Tử Đế', title: 'Nguyên Anh I · Tâm Ma', hp: 620000, atk: 8800 },
  { realmId: 16, name: 'Cửu Dực Thiên Sứ', title: 'Nguyên Anh II · Thánh Vệ', hp: 960000, atk: 13000 },
  { realmId: 17, name: 'Tử Tiêu Hư Không Long', title: 'Hóa Thần I · Tinh Không', hp: 1480000, atk: 19200 },
  { realmId: 18, name: 'Tinh Hải Cự Kình', title: 'Hóa Thần II · Thương Hải', hp: 2250000, atk: 28000 },
  { realmId: 19, name: 'Thái Hư Đạo Tôn', title: 'Hóa Thần III · Hỗn Độn', hp: 3450000, atk: 41000 },
  { realmId: 20, name: 'Hoàng Kim Kỳ Lân', title: 'Đại Thừa I · Thánh Thú', hp: 5200000, atk: 60000 },
  { realmId: 21, name: 'Cửu Thiên Thanh Long', title: 'Đại Thừa II · Long Vương', hp: 8000000, atk: 88000 },
  { realmId: 22, name: 'Lôi Đình Kiếp Chủ', title: 'Độ Kiếp Kỳ · Thiên Phạt', hp: 12800000, atk: 132000 },
  { realmId: 23, name: 'Thái Cổ Chân Tiên Đế', title: 'Chân Tiên · Vĩnh Hằng', hp: 21000000, atk: 198000 },
];

export function getRealmBossDef(realmId: number): RealmBossDef {
  const idx = Math.max(0, Math.min(REALMS.length - 1, Math.round(realmId)));
  const r = REALMS[idx];
  const base = REALM_BOSSES[idx % REALM_BOSSES.length];
  // Bosses grow MUCH tankier & deadlier at higher realms!
  // HP scales from 5.5x realm HP (Realm 0) -> 22x (Realm 15) -> 55x (Realm 47) -> 80x (Realm 71)
  // Armor scales from 5% -> 72% (pierced 100% by Perfect Dodge Counter!)
  const hpMult = 5.5 + idx * 1.05;
  const armorPct = Number(Math.min(0.72, 0.05 + idx * 0.0105).toFixed(3));
  return {
    realmId: idx,
    name: idx < REALM_BOSSES.length ? base.name : `${r.shortTag} · ${base.name}`,
    title: `${r.name} · Giáp ${Math.round(armorPct * 100)}%`,
    hp: Math.round(r.maxHp * hpMult),
    atk: Math.round(r.baseAtk * (1.25 + idx * 0.045)),
    armorPct,
  };
}

export const TRIAL_ZONES: ZoneDef[] = [
  {
    id: 'trial-arena',
    name: 'BÍ CẢNH BOSS · ĐÀI PHONG ẤN',
    subtitle: 'Bí Cảnh Độ Kiếp · Trảm Boss Đột Phá',
    centerX: 1910,
    centerY: 1010,
    qiMultiplier: 2.2,
    description: 'Đánh bại Boss Thủ Hộ Cảnh Giới để đột phá! Né vòng đỏ để kích hoạt Phản Kích. Đi xuống vòng trận xanh phía Nam để rút lui.',
    color: '#52c8ff',
    walkPolys: [
      [
        [1910, 605], [2230, 630], [2510, 705], [2700, 825], [2775, 980], [2720, 1155], [2540, 1300], [2250, 1410],
        [1910, 1455], [1570, 1410], [1280, 1300], [1100, 1155], [1045, 980], [1120, 825], [1310, 705], [1590, 630],
      ],
      [[1755, 445], [2065, 445], [2065, 640], [1755, 640]],
      [[1520, 385], [2300, 385], [2300, 505], [1520, 505]],
      [[1765, 1420], [2055, 1420], [2055, 1755], [1765, 1755]],
      [[1340, 1715], [2470, 1715], [2470, 1920], [1340, 1920]],
    ],
    meditationSpot: { x: 1910, y: 1010, radius: 220 },
  },
];

export const PVP_ZONES: ZoneDef[] = [
  {
    id: 'pvp-gate',
    name: 'CỔNG ĐẤU TRƯỜNG PVP',
    subtitle: 'Lối Vào · Truyền Tống Sơn Môn',
    centerX: 1920,
    centerY: 1850,
    qiMultiplier: 1.0,
    description: 'Đi xuống cầu thang phía nam để quay về Cổng Sơn Môn.',
    color: '#ff7d6b',
    walkPolys: [
      [[1850, 1890], [1990, 1890], [1990, 2145], [1850, 2145]],
      [[1360, 1690], [2480, 1690], [2480, 1930], [1360, 1930]],
      // Left & Right side stairs around the PvP Hall leading up to Thái Cực Đấu Trường
      [[1400, 1420], [1640, 1420], [1640, 1720], [1400, 1720]],
      [[2200, 1420], [2440, 1420], [2440, 1720], [2200, 1720]],
    ],
    blockedPolys: [
      [[1640, 1500], [2200, 1500], [2200, 1690], [1640, 1690]],
    ],
  },
  {
    id: 'pvp-center',
    name: 'THÁI CỰC ĐẤU TRƯỜNG',
    subtitle: 'Khu Hỗn Chiến Tự Do (PvP)',
    centerX: 1920,
    centerY: 1030,
    qiMultiplier: 1.5,
    description: 'Khu vực tỷ thí tự do giữa các tu sĩ! Đánh bại đối thủ nhận Linh Thạch & Tu Vi.',
    color: '#ff5268',
    walkPolys: [
      // Huge outer + inner circular arena ring & center Taiji floor
      [[1050, 720], [1320, 500], [1760, 420], [2080, 420], [2520, 500], [2790, 720], [2860, 1050], [2760, 1380], [2460, 1560], [1380, 1560], [1080, 1380], [980, 1050]],
      // Diagonal bridges to 4 corner arenas
      [[700, 420], [1280, 620], [1200, 720], [640, 510]], // NW
      [[2560, 620], [3140, 420], [3200, 510], [2640, 720]], // NE
      [[640, 1540], [1200, 1340], [1280, 1440], [700, 1650]], // SW
      [[2640, 1340], [3200, 1540], [3140, 1650], [2560, 1440]], // SE
      // 4 Corner Arenas
      [[420, 290], [840, 290], [840, 530], [420, 530]],
      [[3000, 290], [3420, 290], [3420, 530], [3000, 530]],
      [[420, 1520], [840, 1520], [840, 1810], [420, 1810]],
      [[3000, 1520], [3420, 1520], [3420, 1810], [3000, 1810]],
      // West Healing Lotus Bridge & Pavilion
      [[220, 940], [1080, 940], [1080, 1140], [220, 1140]],
      // East Practice Dummies & Chest Bridge
      [[2760, 940], [3640, 940], [3640, 1210], [2760, 1210]],
    ],
  },
  {
    id: 'pvp-leaderboard',
    name: 'BẢNG PHONG THẦN',
    subtitle: 'Đài Vinh Danh Cường Giả',
    centerX: 1920,
    centerY: 340,
    qiMultiplier: 1.2,
    description: 'Nơi ghi danh top cao thủ toàn server (Admin ẩn danh không lên BXH).',
    color: '#f5c451',
    walkPolys: [
      [[1680, 270], [2160, 270], [2160, 480], [1680, 480]],
    ],
  },
];

export const GLITCH_ZONES: ZoneDef[] = [
  {
    id: 'glitch-arena',
    name: 'VÙNG LỖI · N̸U̷L̵L̸_S̸E̷C̵T̸O̷R̵',
    subtitle: 'E̷n̸t̶i̴t̵y̸: U̷n̸k̶n̴o̵w̸n̵',
    centerX: 1920,
    centerY: 1050,
    qiMultiplier: 2.5,
    description: 'Không gian bị bẻ cong bởi thực thể vô danh. Bấm nút Hồi Máu liên tục và né kỹ năng để sống sót! Đi xuống cổng phía Nam để thoát.',
    color: '#c87cff',
    walkPolys: [
      // Central floating glitched Taiji arena (measured directly from mapglitch.jpg)
      [
        [1920, 560], [2340, 600], [2680, 725], [2880, 910], [2905, 1110], [2750, 1320], [2440, 1490],
        [1920, 1550], [1400, 1490], [1090, 1320], [935, 1110], [960, 910], [1160, 725], [1500, 600],
      ],
      // Upper rift altar steps
      [[1710, 415], [2130, 415], [2130, 610], [1710, 610]],
      // South ruined gate & courtyard exit
      [[1750, 1490], [2090, 1490], [2090, 1980], [1750, 1980]],
      [[1330, 1690], [2510, 1690], [2510, 1960], [1330, 1960]],
    ],
  },
];

export const SS2_ZONES: ZoneDef[] = [
  {
    id: 'ss2-arena',
    name: 'HUYẾT NGUYỆT CHI GIỚI · TAM NGUYỆT',
    subtitle: 'Dị Hợp Thể · Thanh Huyền × Chưởng Quỹ × Trưởng Lão',
    centerX: 1920,
    centerY: 1080,
    qiMultiplier: 3.0,
    description: 'Tế đàn cổ vỡ nát dưới ba vầng Huyết Nguyệt. Đánh qua từng giai đoạn để giải thoát 3 NPC bị khâu sống bên trong Dị Hợp Thể!',
    color: '#ff2e88',
    walkPolys: [
      [
        [1920, 415], [2440, 470], [2850, 670], [3030, 960], [3010, 1270], [2790, 1550], [2380, 1720],
        [1920, 1760], [1460, 1720], [1050, 1550], [830, 1270], [810, 960], [990, 670], [1400, 470],
      ],
    ],
  },
];

export const BACKROOMS_ZONES: ZoneDef[] = [
  {
    id: 'backrooms-l0',
    name: 'THE BACKROOMS · LEVEL 0',
    subtitle: 'Hành Lang Vàng Vô Tận · Mất Tín Hiệu Thực Tại',
    centerX: BR_SPAWN.x,
    centerY: BR_SPAWN.y,
    qiMultiplier: 0.5,
    description: 'Mê cung giấy dán tường vàng ố và thảm ẩm vô tận dưới tiếng rè đèn huỳnh quang. Đi sâu để tìm Lối Thoát Thực Tại và nhặt Hạnh Nhân Thủy ổn định Đạo Tâm.',
    color: '#d8c35c',
    walkPolys: [[[-1000000, -1000000], [1000000, -1000000], [1000000, 1000000], [-1000000, 1000000]]],
  },
];

function getSeaWorldZones(worldId: SeaWorldId): ZoneDef[] {
  const def = getSeaMapDef(worldId);
  if (!def) return ZONES;
  return [
    {
      id: def.id,
      name: def.name.toUpperCase(),
      subtitle: def.subtitle,
      centerX: 1920,
      centerY: 1080,
      qiMultiplier: def.qiMultiplier,
      description: def.lore,
      color: def.color,
      walkPolys: [[[140, 140], [3700, 140], [3700, 2020], [140, 2020]]],
      meditationSpot: def.meditationSpot,
    },
  ];
}

export function isPointWalkable(x: number, y: number, worldId: WorldId = 'sect'): boolean {
  if (worldId === 'backrooms_l0') {
    return isBackroomsWalkable(x, y);
  }
  if (isSeaWorld(worldId)) {
    return x >= 140 && x <= 3700 && y >= 140 && y <= 2020;
  }
  const list = worldId === 'pvp' ? PVP_ZONES : worldId === 'trial' ? TRIAL_ZONES : worldId === 'glitch' ? GLITCH_ZONES : worldId === 'ss2' ? SS2_ZONES : ZONES;
  let inAnyZone = false;
  for (const zone of list) {
    for (const poly of zone.walkPolys) {
      if (pointInPoly(x, y, poly)) {
        inAnyZone = true;
        break;
      }
    }
    if (zone.blockedPolys) {
      for (const bpoly of zone.blockedPolys) {
        if (pointInPoly(x, y, bpoly)) {
          return false;
        }
      }
    }
  }
  return inAnyZone;
}

export function clampToNearestWalkable(x: number, y: number, worldId: WorldId = 'sect'): { x: number; y: number } {
  if (worldId === 'backrooms_l0') {
    return clampToNearestBackroomsFloor(x, y);
  }
  if (isSeaWorld(worldId)) {
    return { x: Math.max(140, Math.min(3700, x)), y: Math.max(140, Math.min(2020, y)) };
  }
  if (isPointWalkable(x, y, worldId)) return { x, y };
  const list = worldId === 'pvp' ? PVP_ZONES : worldId === 'trial' ? TRIAL_ZONES : worldId === 'glitch' ? GLITCH_ZONES : worldId === 'ss2' ? SS2_ZONES : ZONES;
  let bestX = x;
  let bestY = y;
  let bestDist = Infinity;

  for (const zone of list) {
    for (const poly of zone.walkPolys) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const [cx, cy] = closestPointOnSegment(x, y, a[0], a[1], b[0], b[1]);
        const d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < bestDist) {
          const midX = poly.reduce((s, p) => s + p[0], 0) / poly.length;
          const midY = poly.reduce((s, p) => s + p[1], 0) / poly.length;
          const vx = midX - cx;
          const vy = midY - cy;
          const vlen = Math.hypot(vx, vy) || 1;
          const nx = cx + (vx / vlen) * 2;
          const ny = cy + (vy / vlen) * 2;
          const blocked = zone.blockedPolys?.some((bp) => pointInPoly(nx, ny, bp));
          if (!blocked) {
            bestDist = d;
            bestX = nx;
            bestY = ny;
          }
        }
      }
    }
  }
  return { x: bestX, y: bestY };
}

export function getBridgeElevationAt(x: number, y: number, isFlying: boolean, worldId: WorldId = 'sect'): number {
  if (isFlying || worldId !== 'sect') return 0;
  for (const b of BRIDGES) {
    if (x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2) {
      if (b.kind === 'arch' || b.kind === 'suspension') {
        const t = (x - b.x1) / Math.max(1, b.x2 - b.x1);
        return -Math.sin(t * Math.PI) * b.archLift;
      }
      if (b.kind === 'stairs') {
        const t = (y - b.y1) / Math.max(1, b.y2 - b.y1);
        return -Math.abs(Math.sin(t * Math.PI * 6)) * b.archLift;
      }
    }
  }
  return 0;
}

export function getZoneAtPoint(x: number, y: number, worldId: WorldId = 'sect'): ZoneDef {
  if (worldId === 'backrooms_l0') return BACKROOMS_ZONES[0];
  if (isSeaWorld(worldId)) return getSeaWorldZones(worldId)[0];
  const list = worldId === 'pvp' ? PVP_ZONES : worldId === 'trial' ? TRIAL_ZONES : worldId === 'glitch' ? GLITCH_ZONES : worldId === 'ss2' ? SS2_ZONES : ZONES;
  for (const zone of list) {
    for (const poly of zone.walkPolys) {
      if (pointInPoly(x, y, poly)) {
        return zone;
      }
    }
  }
  let best = list[0];
  let bestD = Infinity;
  for (const zone of list) {
    const dx = zone.centerX - x;
    const dy = zone.centerY - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = zone;
    }
  }
  return best;
}

// ==================== HỆ THỐNG THIÊN PHÚ (TALENTS, PITY & COMBO) ====================

export type TalentRarity = 'pham' | 'linh' | 'huyen' | 'dia' | 'thien' | 'tien';

export type TalentId =
  | 'phe_linh_can'
  | 'da_day_thit_tho'
  | 'ngu_hanh_tap'
  | 'tam_linh_can'
  | 'ban_tay_kheo_leo'
  | 'mat_tinh'
  | 'song_linh_can'
  | 'kiem_tam_thong_minh'
  | 'khang_doc_chi_the'
  | 'thien_linh_can'
  | 'dan_vuong_tai_the'
  | 'bat_khuat_chien_y'
  | 'hoang_co_thanh_the'
  | 'khi_van_chi_tu'
  | 'luan_hoi_gia'
  | 'hon_don_than_the'
  | 'thoi_gian_dao_chu';

export interface TalentRarityMeta {
  id: TalentRarity;
  label: string;
  color: string;
  bg: string;
  border: string;
  weight: number;
}

export const TALENT_RARITIES: Record<TalentRarity, TalentRarityMeta> = {
  pham: { id: 'pham', label: 'Phàm phẩm', color: '#e2e8f0', bg: 'rgba(148, 163, 184, 0.14)', border: '#94a3b8', weight: 44 },
  linh: { id: 'linh', label: 'Linh phẩm', color: '#58e396', bg: 'rgba(62, 199, 154, 0.14)', border: '#3ec79a', weight: 28 },
  huyen: { id: 'huyen', label: 'Huyền phẩm', color: '#52a8eb', bg: 'rgba(82, 168, 235, 0.16)', border: '#52a8eb', weight: 16 },
  dia: { id: 'dia', label: 'Địa phẩm', color: '#c48bff', bg: 'rgba(184, 118, 255, 0.18)', border: '#b876ff', weight: 8 },
  thien: { id: 'thien', label: 'Thiên phẩm', color: '#f5c451', bg: 'rgba(245, 196, 81, 0.2)', border: '#f5c451', weight: 3.2 },
  tien: { id: 'tien', label: 'Tiên phẩm', color: '#ff5268', bg: 'rgba(255, 82, 104, 0.22)', border: '#ff5268', weight: 0.8 },
};

export interface TalentDef {
  id: TalentId;
  name: string;
  rarity: TalentRarity;
  desc: string;
  qiPct?: number;
  hpPct?: number;
  defPct?: number;
  speedPct?: number;
  cdrPct?: number;
  swordDmgPct?: number;
  elemDmgPct?: number;
  breakthroughPct?: number;
  craftSuccessPct?: number;
  doubleCraftPct?: number;
  gatherBonusPct?: number;
  encounterPct?: number;
  rareDropPct?: number;
  toxinImmunePct?: number;
  lowHpAtkPct?: number;
  lowHpMpRegen?: boolean;
  armorPenPct?: number;
  grandEncounterYears?: number;
  reincarnateRetainPct?: number;
  ignoreGongfaLimit?: boolean;
  absorbTribulationBonus?: boolean;
  critStunChance?: number;
}

export const TALENTS: TalentDef[] = [
  // Phàm phẩm (Trắng)
  {
    id: 'phe_linh_can',
    name: 'Phế Linh Căn',
    rarity: 'pham',
    desc: 'Tốc độ tu luyện -10%, nhưng tỉ lệ gặp kỳ ngộ +5%.',
    qiPct: -10,
    encounterPct: 5,
  },
  {
    id: 'da_day_thit_tho',
    name: 'Da Dày Thịt Thô',
    rarity: 'pham',
    desc: 'Máu (HP) +5%, Thân pháp -3%.',
    hpPct: 5,
    speedPct: -3,
  },
  {
    id: 'ngu_hanh_tap',
    name: 'Ngũ Hành Tạp Linh Căn',
    rarity: 'pham',
    desc: 'Tốc độ hấp thụ linh khí bình thường, không kén công pháp (mở khóa Tầng 15 sớm).',
    ignoreGongfaLimit: true,
  },
  // Linh phẩm (Lục)
  {
    id: 'tam_linh_can',
    name: 'Tam Linh Căn',
    rarity: 'linh',
    desc: 'Tốc độ tu luyện +15%.',
    qiPct: 15,
  },
  {
    id: 'ban_tay_kheo_leo',
    name: 'Bàn Tay Khéo Léo',
    rarity: 'linh',
    desc: 'Tỉ lệ thành công khi Luyện đan / Luyện khí +10%.',
    craftSuccessPct: 10,
  },
  {
    id: 'mat_tinh',
    name: 'Mắt Tinh',
    rarity: 'linh',
    desc: 'Tỉ lệ phát hiện thảo dược / kho báu trong bí cảnh +12%.',
    gatherBonusPct: 12,
  },
  // Huyền phẩm (Lam)
  {
    id: 'song_linh_can',
    name: 'Song Linh Căn',
    rarity: 'huyen',
    desc: 'Tốc độ tu luyện +35%, sát thương nguyên tố +10%.',
    qiPct: 35,
    elemDmgPct: 10,
  },
  {
    id: 'kiem_tam_thong_minh',
    name: 'Kiếm Tâm Thông Minh',
    rarity: 'huyen',
    desc: 'Sát thương vũ khí hệ Kiếm +20%, giảm 10% hồi chiêu.',
    swordDmgPct: 20,
    cdrPct: 10,
  },
  {
    id: 'khang_doc_chi_the',
    name: 'Kháng Độc Chi Thể',
    rarity: 'huyen',
    desc: 'Miễn nhiễm 50% sát thương độc, tẩu hỏa và hiệu ứng bất lợi.',
    toxinImmunePct: 50,
  },
  // Địa phẩm (Tím)
  {
    id: 'thien_linh_can',
    name: 'Thiên Linh Căn',
    rarity: 'dia',
    desc: 'Tốc độ tu luyện +60%, tỉ lệ đột phá cảnh giới +15%.',
    qiPct: 60,
    breakthroughPct: 15,
  },
  {
    id: 'dan_vuong_tai_the',
    name: 'Đan Vương Tái Thế',
    rarity: 'dia',
    desc: 'Luyện đan có 25% tỉ lệ ra đan dược cực phẩm (x2 hiệu ứng/số lượng).',
    doubleCraftPct: 25,
  },
  {
    id: 'bat_khuat_chien_y',
    name: 'Bất Khuất Chiến Ý',
    rarity: 'dia',
    desc: 'Khi HP dưới 30%, tấn công tăng 40% và hồi nhẹ nội lực.',
    lowHpAtkPct: 40,
    lowHpMpRegen: true,
  },
  // Thiên phẩm (Vàng)
  {
    id: 'hoang_co_thanh_the',
    name: 'Hoang Cổ Thánh Thể',
    rarity: 'thien',
    desc: 'HP & Phòng thủ +50%, bỏ qua 20% phòng thủ của kẻ địch.',
    hpPct: 50,
    defPct: 50,
    armorPenPct: 20,
  },
  {
    id: 'khi_van_chi_tu',
    name: 'Khí Vận Chi Tử',
    rarity: 'thien',
    desc: 'Tăng 50% tỉ lệ rơi đồ hiếm, mỗi 10 năm trong game chắc chắn kích hoạt 1 kỳ ngộ lớn.',
    rareDropPct: 50,
    grandEncounterYears: 10,
  },
  {
    id: 'luan_hoi_gia',
    name: 'Luân Hồi Giả',
    rarity: 'thien',
    desc: 'Giữ lại 30% tu vi hoặc bảo toàn công pháp khi nhân vật tử trận / chuyển sinh.',
    reincarnateRetainPct: 30,
  },
  // Tiên phẩm (Đỏ)
  {
    id: 'hon_don_than_the',
    name: 'Hỗn Độn Thần Thể',
    rarity: 'tien',
    desc: 'Tốc độ tu luyện +150%, dùng mọi công pháp không giới hạn linh căn; mỗi lần độ kiếp hấp thụ lôi kiếp tăng vĩnh viễn +8% Công & +8% HP.',
    qiPct: 150,
    ignoreGongfaLimit: true,
    absorbTribulationBonus: true,
  },
  {
    id: 'thoi_gian_dao_chu',
    name: 'Thời Gian Đạo Chủ',
    rarity: 'tien',
    desc: 'Giảm 25% hồi chiêu toàn bộ kỹ năng, có 15% tỉ lệ đóng băng thời gian (làm choáng địch 1.6s) khi ra đòn chí mạng.',
    cdrPct: 25,
    critStunChance: 15,
  },
];

export const TALENT_MAP: Record<TalentId, TalentDef> = Object.fromEntries(
  TALENTS.map((t) => [t.id, t])
) as Record<TalentId, TalentDef>;

export interface TalentComboDef {
  id: string;
  name: string;
  requires: TalentId[];
  desc: string;
  critChancePct?: number;
  atkPct?: number;
  doubleCraftPct?: number;
}

export const TALENT_COMBOS: TalentComboDef[] = [
  {
    id: 'kiem_tien_chuyen_the',
    name: 'Kiếm Tiên Chuyển Thế',
    requires: ['kiem_tam_thong_minh', 'thien_linh_can'],
    desc: 'Kiếm Tâm Thông Minh + Thiên Linh Căn → Kích hoạt +15% Bạo Kích!',
    critChancePct: 15,
  },
  {
    id: 'chien_than_bat_diet',
    name: 'Chiến Thần Bất Diệt',
    requires: ['hoang_co_thanh_the', 'bat_khuat_chien_y'],
    desc: 'Hoang Cổ Thánh Thể + Bất Khuất Chiến Ý → Kích hoạt +12% Công Kích vĩnh viễn!',
    atkPct: 12,
  },
  {
    id: 'dan_dao_tong_su',
    name: 'Đan Đạo Tông Sư',
    requires: ['dan_vuong_tai_the', 'ban_tay_kheo_leo'],
    desc: 'Đan Vương Tái Thế + Bàn Tay Khéo Léo → Thêm +10% tỉ lệ Đan Cực Phẩm!',
    doubleCraftPct: 10,
  },
];

export interface TalentSummary {
  qiPct: number;
  hpPct: number;
  defPct: number;
  atkPct: number;
  speedPct: number;
  cdrPct: number;
  critChancePct: number;
  weaponDmgPct: number;
  armorPenPct: number;
  breakthroughPct: number;
  craftSuccessPct: number;
  doubleCraftPct: number;
  gatherBonusPct: number;
  encounterPct: number;
  rareDropPct: number;
  toxinImmunePct: number;
  critStunChance: number;
  reincarnateRetainPct: number;
  ignoreGongfaLimit: boolean;
  lowHpActive: boolean;
  lowHpMpRegen: boolean;
  hasGrandEncounter: boolean;
  hasAbsorbTribulation: boolean;
  activeCombos: TalentComboDef[];
}

export function computeTalentSummary(
  talentIds: readonly TalentId[] | undefined | null,
  ctx?: { weaponId?: WeaponId; hpRatio?: number; chaosStacks?: number }
): TalentSummary {
  const uniqueIds = Array.from(new Set((talentIds || []).filter((id): id is TalentId => id in TALENT_MAP)));
  let qiPct = 0;
  let hpPct = 0;
  let defPct = 0;
  let atkPct = 0;
  let speedPct = 0;
  let cdrPct = 0;
  let critChancePct = 0;
  let weaponDmgPct = 0;
  let armorPenPct = 0;
  let breakthroughPct = 0;
  let craftSuccessPct = 0;
  let doubleCraftPct = 0;
  let gatherBonusPct = 0;
  let encounterPct = 0;
  let rareDropPct = 0;
  let toxinImmunePct = 0;
  let critStunChance = 0;
  let reincarnateRetainPct = 0;
  let ignoreGongfaLimit = false;
  let lowHpActive = false;
  let lowHpMpRegen = false;
  let hasGrandEncounter = false;
  let hasAbsorbTribulation = false;

  const isSword = ctx?.weaponId === 'kiem';
  const isElemWeapon = ctx?.weaponId === 'phap' || ctx?.weaponId === 'quat' || ctx?.weaponId === 'ngoclong' || ctx?.weaponId === 'guitar' || ctx?.weaponId === 'hoa';
  const lowHp = (ctx?.hpRatio ?? 1) < 0.3;

  for (const id of uniqueIds) {
    const t = TALENT_MAP[id];
    qiPct += t.qiPct || 0;
    hpPct += t.hpPct || 0;
    defPct += t.defPct || 0;
    speedPct += t.speedPct || 0;
    cdrPct += t.cdrPct || 0;
    breakthroughPct += t.breakthroughPct || 0;
    craftSuccessPct += t.craftSuccessPct || 0;
    doubleCraftPct += t.doubleCraftPct || 0;
    gatherBonusPct += t.gatherBonusPct || 0;
    encounterPct += t.encounterPct || 0;
    rareDropPct += t.rareDropPct || 0;
    toxinImmunePct = Math.max(toxinImmunePct, t.toxinImmunePct || 0);
    critStunChance += t.critStunChance || 0;
    reincarnateRetainPct = Math.max(reincarnateRetainPct, t.reincarnateRetainPct || 0);
    if (t.swordDmgPct && isSword) weaponDmgPct += t.swordDmgPct;
    if (t.elemDmgPct && isElemWeapon) weaponDmgPct += t.elemDmgPct;
    if (t.armorPenPct) armorPenPct += t.armorPenPct;
    if (t.ignoreGongfaLimit) ignoreGongfaLimit = true;
    if (t.lowHpMpRegen && lowHp) lowHpMpRegen = true;
    if (t.lowHpAtkPct && lowHp) {
      atkPct += t.lowHpAtkPct;
      lowHpActive = true;
    }
    if (t.grandEncounterYears) hasGrandEncounter = true;
    if (t.absorbTribulationBonus) hasAbsorbTribulation = true;
  }

  const activeCombos: TalentComboDef[] = [];
  for (const c of TALENT_COMBOS) {
    if (c.requires.every((req) => uniqueIds.includes(req))) {
      activeCombos.push(c);
      critChancePct += c.critChancePct || 0;
      atkPct += c.atkPct || 0;
      doubleCraftPct += c.doubleCraftPct || 0;
    }
  }

  if (hasAbsorbTribulation && (ctx?.chaosStacks || 0) > 0) {
    // Hard cap 12 stacks (+3%/stack = max +36%) so players can never scale infinitely!
    const stacks = Math.min(12, Math.max(0, ctx?.chaosStacks || 0));
    atkPct += stacks * 3;
    hpPct += stacks * 3;
  }

  return {
    qiPct,
    hpPct,
    defPct,
    atkPct,
    speedPct,
    cdrPct: Math.min(55, cdrPct),
    critChancePct,
    weaponDmgPct,
    armorPenPct: Math.min(60, armorPenPct),
    breakthroughPct,
    craftSuccessPct,
    doubleCraftPct,
    gatherBonusPct,
    encounterPct,
    rareDropPct,
    toxinImmunePct: Math.min(80, toxinImmunePct),
    critStunChance,
    reincarnateRetainPct,
    ignoreGongfaLimit,
    lowHpActive,
    lowHpMpRegen,
    hasGrandEncounter,
    hasAbsorbTribulation,
    activeCombos,
  };
}

export function computeTalentRerollCost(lockedCount: number): number {
  if (lockedCount <= 0) return 250;
  if (lockedCount === 1) return 650;
  return 1400;
}

function pickWeightedTalent(allowedRarities: readonly TalentRarity[], exclude: Set<TalentId>): TalentDef {
  const pool = TALENTS.filter((t) => allowedRarities.includes(t.rarity) && !exclude.has(t.id));
  const candidates = pool.length > 0 ? pool : TALENTS.filter((t) => !exclude.has(t.id));
  let totalWeight = 0;
  for (const t of candidates) totalWeight += TALENT_RARITIES[t.rarity].weight;
  let r = Math.random() * Math.max(0.01, totalWeight);
  for (const t of candidates) {
    r -= TALENT_RARITIES[t.rarity].weight;
    if (r <= 0) return t;
  }
  return candidates[candidates.length - 1] || TALENTS[0];
}

export function rollTalentSlots(params: {
  current: readonly TalentId[];
  lockedIndices: readonly number[];
  pityEpic: number;
  pityLeg: number;
}): {
  talents: TalentId[];
  pityEpic: number;
  pityLeg: number;
  triggeredPity: 'none' | 'epic' | 'legendary';
} {
  const validLocked = Array.from(new Set(params.lockedIndices.filter((i) => i >= 0 && i < 3))).slice(0, 2);
  const nextSlots: (TalentId | null)[] = [null, null, null];
  const used = new Set<TalentId>();

  for (const idx of validLocked) {
    const existing = params.current[idx];
    if (existing && existing in TALENT_MAP && !used.has(existing)) {
      nextSlots[idx] = existing;
      used.add(existing);
    }
  }

  const openIndices = [0, 1, 2].filter((idx) => !nextSlots[idx]);
  let nextPityEpic = params.pityEpic + 1;
  let nextPityLeg = params.pityLeg + 1;
  let triggeredPity: 'none' | 'epic' | 'legendary' = 'none';

  const allRarities: TalentRarity[] = ['pham', 'linh', 'huyen', 'dia', 'thien', 'tien'];

  for (let k = 0; k < openIndices.length; k++) {
    const idx = openIndices[k];
    let picked: TalentDef;
    if (k === 0 && nextPityLeg >= 100) {
      picked = pickWeightedTalent(['thien', 'tien'], used);
      triggeredPity = 'legendary';
    } else if (k === 0 && nextPityEpic >= 50) {
      picked = pickWeightedTalent(['dia', 'thien', 'tien'], used);
      triggeredPity = 'epic';
    } else {
      picked = pickWeightedTalent(allRarities, used);
    }
    nextSlots[idx] = picked.id;
    used.add(picked.id);
  }

  const rolledRarities = openIndices.map((idx) => TALENT_MAP[nextSlots[idx]!].rarity);
  if (rolledRarities.some((r) => r === 'thien' || r === 'tien')) {
    nextPityLeg = 0;
    nextPityEpic = 0;
  } else {
    if (rolledRarities.some((r) => r === 'dia')) {
      nextPityEpic = 0;
    }
  }

  return {
    talents: nextSlots.map((id) => id || 'tam_linh_can'),
    pityEpic: nextPityEpic,
    pityLeg: nextPityLeg,
    triggeredPity,
  };
}
