import type { PlayerState } from '../game/types';

interface PlayerTokenProps {
  player: PlayerState;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
}

export function PlayerToken({ player, size = 'md', active = false }: PlayerTokenProps) {
  const dim = size === 'sm' ? 'w-6 h-6 text-[10px]' : size === 'lg' ? 'w-10 h-10 text-sm' : 'w-7 h-7 text-xs';
  const initials = player.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      title={player.name}
      style={{ backgroundColor: player.color }}
      className={`${dim} relative rounded-full font-display font-bold text-[#FCFBF7] flex items-center justify-center shrink-0 border-2 ${
        active ? 'border-[#FCFBF7] ring-2 ring-[#ECC062] scale-110 z-20' : 'border-[#1A1E1C]/60 shadow-sm'
      } transition-transform duration-150 select-none`}
    >
      <span className="leading-none tracking-tight">{initials || 'P'}</span>
    </div>
  );
}
