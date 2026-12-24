import type { BoardTile, TeamMeta } from './types';

// 24-tile loop around a 7x7 rectangular board (outer perimeter)
// Top row: (1,1) to (7,1) => 7 tiles (indices 0..6)
// Right col: (7,2) to (7,6) => 5 tiles (indices 7..11)
// Bottom row: (7,7) to (1,7) => 7 tiles (indices 12..18)
// Left col: (1,6) to (1,2) => 5 tiles (indices 19..23)
export const BOARD_TILES: BoardTile[] = [
  // Top row (left to right)
  { id: 0, type: 'START', label: 'Gajian', shortLabel: 'START', gridCol: 1, gridRow: 1 },
  { id: 1, type: 'KUIS_KEU_PAJAK', label: 'Akuntansi, Keu & Pajak', shortLabel: 'Keu & Pajak', gridCol: 2, gridRow: 1 },
  { id: 2, type: 'BONUS', label: 'Kas Masuk', shortLabel: 'Bonus', gridCol: 3, gridRow: 1 },
  { id: 3, type: 'KUIS_PROCUREMENT', label: 'Kuis Procurement', shortLabel: 'Procure', gridCol: 4, gridRow: 1 },
  { id: 4, type: 'REIMBURSE', label: 'Kartu Klaim', shortLabel: 'Klaim', gridCol: 5, gridRow: 1 },
  { id: 5, type: 'KUIS_MATEMATIKA', label: 'Kuis Matematika', shortLabel: 'Math', gridCol: 6, gridRow: 1 },
  { id: 6, type: 'TENDER', label: 'Tender Kilat', shortLabel: 'Tender', gridCol: 7, gridRow: 1 },

  // Right column (top to bottom)
  { id: 7, type: 'AUDIT', label: 'Audit Mendadak', shortLabel: 'Audit', gridCol: 7, gridRow: 2 },
  { id: 8, type: 'KUIS_UMUM', label: 'Pengetahuan Umum', shortLabel: 'Umum', gridCol: 7, gridRow: 3 },
  { id: 9, type: 'CHALLENGE', label: 'Misi Kedekatan', shortLabel: 'Kompak', gridCol: 7, gridRow: 4 },
  { id: 10, type: 'KUIS_ISLAM', label: 'Agama Islam', shortLabel: 'Islam', gridCol: 7, gridRow: 5 },
  { id: 11, type: 'BONUS', label: 'Dividen Mini', shortLabel: 'Dividen', gridCol: 7, gridRow: 6 },

  // Bottom row (right to left)
  { id: 12, type: 'TENDER', label: 'Tender Kilat', shortLabel: 'Tender', gridCol: 7, gridRow: 7 },
  { id: 13, type: 'KUIS_KARIER', label: 'Dunia Kerja & Healing', shortLabel: 'Kerja GenZ', gridCol: 6, gridRow: 7 },
  { id: 14, type: 'REIMBURSE', label: 'Kartu Klaim', shortLabel: 'Klaim', gridCol: 5, gridRow: 7 },
  { id: 15, type: 'AUDIT', label: 'Audit Mendadak', shortLabel: 'Audit', gridCol: 4, gridRow: 7 },
  { id: 16, type: 'KUIS_KEU_PAJAK', label: 'Akuntansi, Keu & Pajak', shortLabel: 'Keu & Pajak', gridCol: 3, gridRow: 7 },
  { id: 17, type: 'KUIS_POP', label: 'Pop Culture & Medsos', shortLabel: 'Pop Medsos', gridCol: 2, gridRow: 7 },
  { id: 18, type: 'KUIS_PROCUREMENT', label: 'Kuis Procurement', shortLabel: 'Procure', gridCol: 1, gridRow: 7 },

  // Left column (bottom to top)
  { id: 19, type: 'CHALLENGE', label: 'Misi Kedekatan', shortLabel: 'Kompak', gridCol: 1, gridRow: 6 },
  { id: 20, type: 'KUIS_ISLAM', label: 'Agama Islam', shortLabel: 'Islam', gridCol: 1, gridRow: 5 },
  { id: 21, type: 'TENDER', label: 'Tender Kilat', shortLabel: 'Tender', gridCol: 1, gridRow: 4 },
  { id: 22, type: 'CHALLENGE', label: 'Misi Kedekatan', shortLabel: 'Kompak', gridCol: 1, gridRow: 3 },
  { id: 23, type: 'AUDIT', label: 'Audit Mendadak', shortLabel: 'Audit', gridCol: 1, gridRow: 2 },
];

export const BOARD_SIZE = BOARD_TILES.length;

export const TEAMS: TeamMeta[] = [
  { id: 'neraca', name: 'Tim Neraca', color: '#2563EB', bgSoft: 'rgba(37, 99, 235, 0.16)' },
  { id: 'kas', name: 'Tim Arus Kas', color: '#D99B26', bgSoft: 'rgba(217, 155, 38, 0.16)' },
  { id: 'tender', name: 'Tim Tender', color: '#0D9488', bgSoft: 'rgba(13, 148, 136, 0.16)' },
  { id: 'audit', name: 'Tim Audit', color: '#DC4C4C', bgSoft: 'rgba(220, 76, 76, 0.16)' },
];

export const PLAYER_COLORS = [
  '#E05A47', // Coral Vermilion
  '#3B82F6', // Cobalt
  '#E5A93B', // Brass Amber
  '#14B8A6', // Jade Teal
  '#EC4899', // Berry Rose
  '#A855F7', // Royal Plum
];

export const TOKEN_SHAPES: Array<'crown' | 'gem' | 'hex' | 'shield' | 'star' | 'coin'> = [
  'crown',
  'gem',
  'hex',
  'shield',
  'star',
  'coin',
];

export const BOT_NAMES = ['Budi Excel', 'Sari Jurnal', 'Raka PO', 'Dina Audit', 'Tono Cash', 'Lia RFP'];
