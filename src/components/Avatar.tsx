import { useState } from 'react';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-lg',
};

const COLOR_PALETTES = [
  'bg-gradient-to-br from-teal-500 to-cyan-600 text-white',
  'bg-gradient-to-br from-blue-500 to-indigo-600 text-white',
  'bg-gradient-to-br from-violet-500 to-purple-600 text-white',
  'bg-gradient-to-br from-rose-500 to-pink-600 text-white',
  'bg-gradient-to-br from-amber-500 to-orange-500 text-white',
  'bg-gradient-to-br from-emerald-500 to-teal-600 text-white',
];

function getInitials(name: string): string {
  const cleaned = name.replace(/^Dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPaletteIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash % COLOR_PALETTES.length;
}

export function Avatar({ name, src, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_MAP[size]} rounded-full object-cover object-top shrink-0 ring-2 ring-white dark:ring-slate-800 shadow-sm bg-slate-100 dark:bg-slate-800 ${className}`}
      />
    );
  }

  const palette = COLOR_PALETTES[getPaletteIndex(name)];

  return (
    <div
      aria-label={name}
      className={`${SIZE_MAP[size]} ${palette} rounded-full shrink-0 flex items-center justify-center font-display font-bold shadow-sm ring-2 ring-white dark:ring-slate-900 ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
