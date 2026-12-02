import type { CSSProperties } from 'react';
import {
  Activity,
  AlarmClock,
  Apple,
  Ban,
  Bath,
  BedDouble,
  Bike,
  BookOpen,
  Brain,
  Briefcase,
  Brush,
  Camera,
  CandyOff,
  Check,
  CigaretteOff,
  Code,
  Coffee,
  Dog,
  Droplet,
  Dumbbell,
  Flame,
  Flower2,
  Footprints,
  Gamepad2,
  GlassWater,
  GraduationCap,
  Guitar,
  HandHeart,
  Heart,
  Languages,
  Laptop,
  Leaf,
  Medal,
  Mic,
  Moon,
  Mountain,
  Music,
  Notebook,
  Palette,
  PenLine,
  Phone,
  PiggyBank,
  Pill,
  Salad,
  ShowerHead,
  Smartphone,
  Smile,
  Sparkles,
  Sprout,
  Stethoscope,
  Sun,
  Sunrise,
  Target,
  Timer,
  Trophy,
  Utensils,
  Wallet,
  Waves,
  WineOff,
  Zap,
  type LucideIcon,
} from 'lucide-react';

/** Habit icons are stored in `Habit.emoji` as "icon:<name>"; anything else is an emoji. */
export const ICON_PREFIX = 'icon:';

export const ICONS: Record<string, { label: string; icon: LucideIcon; group: string }> = {
  check: { label: 'Check', icon: Check, group: 'General' },
  target: { label: 'Target', icon: Target, group: 'General' },
  flame: { label: 'Flame', icon: Flame, group: 'General' },
  zap: { label: 'Energy', icon: Zap, group: 'General' },
  trophy: { label: 'Trophy', icon: Trophy, group: 'General' },
  medal: { label: 'Medal', icon: Medal, group: 'General' },
  sparkles: { label: 'Sparkles', icon: Sparkles, group: 'General' },
  timer: { label: 'Timer', icon: Timer, group: 'General' },
  alarm: { label: 'Alarm', icon: AlarmClock, group: 'General' },
  sunrise: { label: 'Early rise', icon: Sunrise, group: 'General' },
  sun: { label: 'Sun', icon: Sun, group: 'General' },
  moon: { label: 'Moon', icon: Moon, group: 'General' },

  dumbbell: { label: 'Gym', icon: Dumbbell, group: 'Health' },
  footprints: { label: 'Walk', icon: Footprints, group: 'Health' },
  bike: { label: 'Cycle', icon: Bike, group: 'Health' },
  waves: { label: 'Swim', icon: Waves, group: 'Health' },
  mountain: { label: 'Hike', icon: Mountain, group: 'Health' },
  activity: { label: 'Cardio', icon: Activity, group: 'Health' },
  droplet: { label: 'Water', icon: Droplet, group: 'Health' },
  glass: { label: 'Drink', icon: GlassWater, group: 'Health' },
  salad: { label: 'Eat healthy', icon: Salad, group: 'Health' },
  apple: { label: 'Fruit', icon: Apple, group: 'Health' },
  pill: { label: 'Medicine', icon: Pill, group: 'Health' },
  stethoscope: { label: 'Health', icon: Stethoscope, group: 'Health' },
  bed: { label: 'Sleep', icon: BedDouble, group: 'Health' },
  heart: { label: 'Heart', icon: Heart, group: 'Health' },

  brain: { label: 'Meditate', icon: Brain, group: 'Mind' },
  book: { label: 'Read', icon: BookOpen, group: 'Mind' },
  notebook: { label: 'Journal', icon: Notebook, group: 'Mind' },
  pen: { label: 'Write', icon: PenLine, group: 'Mind' },
  languages: { label: 'Language', icon: Languages, group: 'Mind' },
  graduation: { label: 'Study', icon: GraduationCap, group: 'Mind' },
  guitar: { label: 'Guitar', icon: Guitar, group: 'Mind' },
  music: { label: 'Music', icon: Music, group: 'Mind' },
  mic: { label: 'Sing', icon: Mic, group: 'Mind' },
  palette: { label: 'Art', icon: Palette, group: 'Mind' },
  camera: { label: 'Photo', icon: Camera, group: 'Mind' },
  smile: { label: 'Gratitude', icon: Smile, group: 'Mind' },

  code: { label: 'Code', icon: Code, group: 'Work & life' },
  laptop: { label: 'Work', icon: Laptop, group: 'Work & life' },
  briefcase: { label: 'Career', icon: Briefcase, group: 'Work & life' },
  wallet: { label: 'Budget', icon: Wallet, group: 'Work & life' },
  piggy: { label: 'Save', icon: PiggyBank, group: 'Work & life' },
  phone: { label: 'Call', icon: Phone, group: 'Work & life' },
  brush: { label: 'Clean', icon: Brush, group: 'Work & life' },
  utensils: { label: 'Cook', icon: Utensils, group: 'Work & life' },
  shower: { label: 'Shower', icon: ShowerHead, group: 'Work & life' },
  bath: { label: 'Self-care', icon: Bath, group: 'Work & life' },
  coffee: { label: 'Coffee', icon: Coffee, group: 'Work & life' },
  dog: { label: 'Pet', icon: Dog, group: 'Work & life' },
  sprout: { label: 'Plants', icon: Sprout, group: 'Work & life' },
  leaf: { label: 'Nature', icon: Leaf, group: 'Work & life' },
  flower: { label: 'Flower', icon: Flower2, group: 'Work & life' },
  handheart: { label: 'Kindness', icon: HandHeart, group: 'Work & life' },

  'no-smoking': { label: 'No smoking', icon: CigaretteOff, group: 'Quit' },
  'no-alcohol': { label: 'No alcohol', icon: WineOff, group: 'Quit' },
  'no-sugar': { label: 'No sugar', icon: CandyOff, group: 'Quit' },
  phoneoff: { label: 'Less phone', icon: Smartphone, group: 'Quit' },
  gamepad: { label: 'Less gaming', icon: Gamepad2, group: 'Quit' },
  ban: { label: 'Stop', icon: Ban, group: 'Quit' },
};

export const DEFAULT_ICON = `${ICON_PREFIX}check`;

export function iconName(value: string): string | null {
  if (!value.startsWith(ICON_PREFIX)) return null;
  const name = value.slice(ICON_PREFIX.length);
  return name in ICONS ? name : null;
}

/** Emoji prefix for plain-text places such as <option>; empty for line icons. */
export function textPrefix(value: string): string {
  return value.startsWith(ICON_PREFIX) ? '' : `${value} `;
}

interface HabitIconProps {
  value: string;
  /** Pixel size of the glyph. */
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** Renders a habit's icon: a line icon for "icon:<name>", otherwise the emoji itself. */
export function HabitIcon({ value, size = 20, className, style }: HabitIconProps) {
  const name = iconName(value);
  if (name) {
    const Icon = ICONS[name].icon;
    return <Icon width={size} height={size} strokeWidth={2.2} className={className} style={style} aria-hidden="true" />;
  }
  if (value.startsWith(ICON_PREFIX)) {
    return <Check width={size} height={size} strokeWidth={2.2} className={className} style={style} aria-hidden="true" />;
  }
  return (
    <span className={className} style={{ fontSize: size, lineHeight: 1, ...style }} aria-hidden="true">
      {value}
    </span>
  );
}
