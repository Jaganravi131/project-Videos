import type { ColorKey } from '../types';

/**
 * Habit palette: saturated colours that read well on a pure black card and
 * on white. Order is the order shown in the picker. Keys from earlier
 * versions (violet, blue, teal, green, amber, orange, rose, pink, slate) are
 * kept so existing data and backups stay valid.
 */
export const COLORS: Record<ColorKey, { label: string; hex: string }> = {
  yellow: { label: 'Yellow', hex: '#FFD60A' },
  red: { label: 'Coral', hex: '#FF4F5A' },
  emerald: { label: 'Emerald', hex: '#00A97E' },
  green: { label: 'Green', hex: '#55AE72' },
  orange: { label: 'Orange', hex: '#FF9800' },
  cyan: { label: 'Cyan', hex: '#00BCD4' },
  amber: { label: 'Tangerine', hex: '#FF6A00' },
  rose: { label: 'Rose', hex: '#F05D6E' },
  purple: { label: 'Purple', hex: '#C653FF' },
  teal: { label: 'Teal', hex: '#26A69A' },
  blue: { label: 'Blue', hex: '#3D8BFF' },
  violet: { label: 'Violet', hex: '#8C6CFF' },
  pink: { label: 'Pink', hex: '#FF5FA2' },
  slate: { label: 'Grey', hex: '#9E9E9E' },
};

export const COLOR_KEYS = Object.keys(COLORS) as ColorKey[];

export const DEFAULT_COLOR: ColorKey = 'yellow';

/** The app accent, used for rings and primary buttons. */
export const ACCENT = '#FFD60A';

export function colorHex(key: ColorKey): string {
  return COLORS[key]?.hex ?? COLORS[DEFAULT_COLOR].hex;
}

/** "#rrggbb" + alpha (0..1) as an rgba() string, for older WebViews. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Text/icon colour on top of `hex`: black on very light colours (yellow),
 * white on everything else, matching the bold look of the habit buttons.
 */
export function onColor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum > 0.5 ? '#000000' : '#FFFFFF';
}
