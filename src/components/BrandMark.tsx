import {
  AtSign,
  BookOpen,
  Bookmark,
  Brain,
  Briefcase,
  Calculator,
  CalendarDays,
  FileText,
  Github,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutTemplate,
  Mail,
  Palette,
  Send,
  Shapes,
  SpellCheck2,
  Timer,
  Trophy,
  Youtube,
} from 'lucide-react';
import { AppIconKey } from '../types';

interface BrandMarkProps {
  className?: string;
}

/**
 * Custom geometric interlocking logo mark for Rawabeti (روابطي).
 * Palette: deep navy, crisp white, violet highlight, emerald node.
 */
export function BrandMark({ className = 'w-9 h-9' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rawabeti-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#rawabeti-bg)" />
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12.25" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
      <path
        d="M17.5 29.5L30.5 16.5"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M20.5 15.5H27.5C31.09 15.5 34 18.41 34 22C34 25.59 31.09 28.5 27.5 28.5H25"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M27.5 32.5H20.5C16.91 32.5 14 29.59 14 26C14 22.41 16.91 19.5 20.5 19.5H23"
        stroke="#DDD6FE"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="34.5" cy="14.5" r="3.6" fill="#10B981" stroke="#0F172A" strokeWidth="1.4" />
    </svg>
  );
}

interface AppIconProps {
  name: AppIconKey;
  className?: string;
}

export function AppIcon({ name, className = 'w-6 h-6' }: AppIconProps) {
  switch (name) {
    case 'calculator':
      return <Calculator className={className} strokeWidth={1.9} />;
    case 'book-open':
      return <BookOpen className={className} strokeWidth={1.9} />;
    case 'calendar':
      return <CalendarDays className={className} strokeWidth={1.9} />;
    case 'layers':
      return <Layers className={className} strokeWidth={1.9} />;
    case 'trophy':
      return <Trophy className={className} strokeWidth={1.9} />;
    case 'brain':
      return <Brain className={className} strokeWidth={1.9} />;
    case 'spell-check':
      return <SpellCheck2 className={className} strokeWidth={1.9} />;
    case 'timer':
      return <Timer className={className} strokeWidth={1.9} />;
    case 'palette':
      return <Palette className={className} strokeWidth={1.9} />;
    case 'languages':
      return <Languages className={className} strokeWidth={1.9} />;
    case 'shapes':
      return <Shapes className={className} strokeWidth={1.9} />;
    case 'layout':
      return <LayoutTemplate className={className} strokeWidth={1.9} />;
    case 'image':
      return <ImageIcon className={className} strokeWidth={1.9} />;
    case 'file-text':
      return <FileText className={className} strokeWidth={1.9} />;
    case 'bookmark':
      return <Bookmark className={className} strokeWidth={1.9} />;
    case 'github':
      return <Github className={className} strokeWidth={1.9} />;
    case 'at-sign':
      return <AtSign className={className} strokeWidth={1.9} />;
    case 'youtube':
      return <Youtube className={className} strokeWidth={1.9} />;
    case 'briefcase':
      return <Briefcase className={className} strokeWidth={1.9} />;
    case 'send':
      return <Send className={className} strokeWidth={1.9} />;
    case 'mail':
      return <Mail className={className} strokeWidth={1.9} />;
    default:
      return <Layers className={className} strokeWidth={1.9} />;
  }
}
