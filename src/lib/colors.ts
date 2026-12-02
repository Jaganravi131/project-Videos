import type { ColorKey } from '../types';

export const COLORS: Record<ColorKey, { label: string; hex: string }> = {
  violet: { label: 'Violet', hex: '#7c3aed' },
  blue: { label: 'Blue', hex: '#2563eb' },
  teal: { label: 'Teal', hex: '#0d9488' },
  green: { label: 'Green', hex: '#16a34a' },
  amber: { label: 'Amber', hex: '#d97706' },
  orange: { label: 'Orange', hex: '#ea580c' },
  rose: { label: 'Rose', hex: '#e11d48' },
  pink: { label: 'Pink', hex: '#db2777' },
  slate: { label: 'Slate', hex: '#475569' },
};

export const COLOR_KEYS = Object.keys(COLORS) as ColorKey[];

export function colorHex(key: ColorKey): string {
  return COLORS[key]?.hex ?? COLORS.violet.hex;
}

/** "#rrggbb" + alpha (0..1) as an rgba() string, for older WebViews. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
