import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  Calculator,
  Coins,
  CreditCard,
  Flag,
  Gavel,
  Globe,
  HeartHandshake,
  MoonStar,
  Shield,
  Sparkles,
  Tv,
  Users,
} from 'lucide-react';
import { ASSETS } from '../game/assets';
import { BOARD_TILES } from '../game/board';
import type { BoardTile, PlayerState, PowerUpType, RoomState, TileType } from '../game/types';
import { PlayerToken } from './PlayerToken';

interface BoardViewProps {
  room: RoomState;
  myPlayerId: string | null;
  onRoll: () => void;
  onUsePowerUp: (powerUp: PowerUpType) => void;
}

function getTileStyle(type: TileType): { bg: string; iconColor: string; border: string } {
  switch (type) {
    case 'START':
      return { bg: 'bg-[#ECC062]', iconColor: 'text-[#2A1912]', border: 'border-[#B87D16]' };
    case 'KUIS_KEU_PAJAK':
      return { bg: 'bg-[#F7F5EE]', iconColor: 'text-[#2563EB]', border: 'border-[#CBD5E1]' };
    case 'KUIS_PROCUREMENT':
      return { bg: 'bg-[#F7F5EE]', iconColor: 'text-[#0D9488]', border: 'border-[#BCE0DC]' };
    case 'KUIS_UMUM':
      return { bg: 'bg-[#EEF2FF]', iconColor: 'text-[#4338CA]', border: 'border-[#C7D2FE]' };
    case 'KUIS_MATEMATIKA':
      return { bg: 'bg-[#FEF9E7]', iconColor: 'text-[#B87D16]', border: 'border-[#E6D19A]' };
    case 'KUIS_ISLAM':
      return { bg: 'bg-[#ECFDF3]', iconColor: 'text-[#15803D]', border: 'border-[#A7DAB5]' };
    case 'KUIS_POP':
      return { bg: 'bg-[#FDF2F8]', iconColor: 'text-[#BE185D]', border: 'border-[#FBCFE8]' };
    case 'KUIS_KARIER':
      return { bg: 'bg-[#FFF7ED]', iconColor: 'text-[#C2410C]', border: 'border-[#FED7AA]' };
    case 'BONUS':
      return { bg: 'bg-[#E6F4EA]', iconColor: 'text-[#15803D]', border: 'border-[#A7DAB5]' };
    case 'TENDER':
      return { bg: 'bg-[#E6F2F2]', iconColor: 'text-[#0F766E]', border: 'border-[#99D1CC]' };
    case 'AUDIT':
      return { bg: 'bg-[#FDECEC]', iconColor: 'text-[#B91C1C]', border: 'border-[#F2B8B8]' };
    case 'REIMBURSE':
      return { bg: 'bg-[#F3EEFF]', iconColor: 'text-[#6D28D9]', border: 'border-[#D4C4FA]' };
    case 'CHALLENGE':
      return { bg: 'bg-[#FFF3E3]', iconColor: 'text-[#C2410C]', border: 'border-[#F6CAA1]' };
  }
}

function TileIcon({ type, className }: { type: TileType; className?: string }) {
  switch (type) {
    case 'START':
      return <Flag className={className} />;
    case 'KUIS_KEU_PAJAK':
      return <BookOpen className={className} />;
    case 'KUIS_PROCUREMENT':
      return <Briefcase className={className} />;
    case 'KUIS_UMUM':
      return <Globe className={className} />;
    case 'KUIS_MATEMATIKA':
      return <Calculator className={className} />;
    case 'KUIS_ISLAM':
      return <MoonStar className={className} />;
    case 'KUIS_POP':
      return <Tv className={className} />;
    case 'KUIS_KARIER':
      return <Users className={className} />;
    case 'BONUS':
      return <Coins className={className} />;
    case 'TENDER':
      return <Gavel className={className} />;
    case 'AUDIT':
      return <AlertTriangle className={className} />;
    case 'REIMBURSE':
      return <CreditCard className={className} />;
    case 'CHALLENGE':
      return <HeartHandshake className={className} />;
  }
}

function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips: Record<number, number[][]> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
  };
  const coords = pips[value] || pips[1];

  return (
    <div
      className={`w-11 h-11 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-xl bg-[#FCFBF7] border-2 border-[#DCD4C1] shadow-md flex items-center justify-center ${
        rolling ? 'animate-dice-tumble' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {coords.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="9" fill="#1A1E1C" />
        ))}
      </svg>
    </div>
  );
}

export function BoardView({ room, myPlayerId, onRoll, onUsePowerUp }: BoardViewProps) {
  const activePlayer: PlayerState | undefined = room.players[room.activePlayerIndex];
  const me = room.players.find((p) => p.id === myPlayerId);
  const canAct =
    room.phase === 'TURN_WAIT' &&
    activePlayer &&
    !activePlayer.isBot &&
    (room.settings.playStyle === 'LOCAL' || activePlayer.id === myPlayerId || (me?.isHost && activePlayer.isBot));

  const playersByTile = new Map<number, PlayerState[]>();
  for (const p of room.players) {
    const arr = playersByTile.get(p.position) || [];
    arr.push(p);
    playersByTile.set(p.position, arr);
  }

  const lastLog = room.eventLog[0];
  const currentDie = room.lastDice?.[0] || 6;
  const doubled = room.lastDice?.[1] === 2;

  return (
    <div className="relative w-full h-full flex items-center justify-center p-2 sm:p-3">
      {/* 7x7 Responsive Perimeter Board */}
      <div
        className="w-full max-w-[760px] aspect-square grid grid-cols-7 grid-rows-7 gap-1 sm:gap-2 p-1.5 sm:p-3 rounded-2xl border-2 sm:border-4 border-[#4A2E20] shadow-2xl"
        style={{
          backgroundImage: `linear-gradient(rgba(14,47,38,0.88), rgba(10,34,27,0.92)), url(${ASSETS.feltBg})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {BOARD_TILES.map((tile: BoardTile) => {
          const st = getTileStyle(tile.type);
          const occupants = playersByTile.get(tile.id) || [];
          const isActiveTile = activePlayer?.position === tile.id;

          return (
            <div
              key={tile.id}
              title={`${tile.id + 1}. ${tile.label}`}
              style={{ gridColumn: tile.gridCol, gridRow: tile.gridRow }}
              className={`relative rounded-md sm:rounded-lg border ${st.bg} ${st.border} ${
                isActiveTile ? 'ring-2 ring-[#ECC062] shadow-md' : 'shadow-sm'
              } flex flex-col items-center justify-between p-0.5 sm:p-1.5 min-w-0 min-h-0 transition-transform duration-150 overflow-hidden`}
            >
              <div className="w-full flex items-center justify-between">
                <span className="hidden sm:inline font-mono text-[10px] font-semibold text-[#39443E]/70 tabular-nums leading-none">
                  {tile.id === 0 ? '00' : String(tile.id).padStart(2, '0')}
                </span>
                <TileIcon type={tile.type} className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${st.iconColor} shrink-0 mx-auto sm:mx-0`} />
              </div>

              <span className="text-[7px] sm:text-[11px] font-bold text-[#181D1A] leading-tight text-center tracking-tight truncate w-full">
                {tile.shortLabel}
              </span>

              {/* Pawn stack */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {occupants.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-0.5 max-w-[92%]">
                    {occupants.map((occ) => (
                      <div key={occ.id} className={room.phase === 'ROLLING' && occ.id === activePlayer?.id ? 'animate-pawn-hop' : ''}>
                        <PlayerToken player={occ} size="sm" active={occ.id === activePlayer?.id} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Center Courtyard (cols 2-6, rows 2-6) */}
        <div
          className="flex flex-col items-center justify-between p-2 sm:p-5 rounded-xl border border-[#D99B26]/30 bg-[#0A221B]/72 min-w-0 min-h-0 overflow-hidden"
          style={{ gridColumn: '2 / 7', gridRow: '2 / 7' }}
        >
          {/* Top metadata row (zero pills, clean separators) */}
          <div className="w-full flex items-center justify-between text-[10px] sm:text-xs text-[#F7F5EE]/75 border-b border-[#F7F5EE]/10 pb-1.5 sm:pb-2">
            <span className="font-mono font-semibold tabular-nums text-[#ECC062] whitespace-nowrap">
              R{room.round}/{room.settings.totalRounds}
            </span>
            <span className="truncate max-w-[140px] sm:max-w-[180px] text-right">
              {room.settings.mode === 'TEAM' ? 'Tim' : 'Solo'} · {room.code}
            </span>
          </div>

          {/* Active Turn & Dice Focal Zone */}
          <div className="flex flex-col items-center text-center gap-1.5 sm:gap-3 my-auto">
            {activePlayer && (
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <div className="hidden sm:block">
                  <PlayerToken player={activePlayer} size="lg" active />
                </div>
                <div className="text-center sm:text-left min-w-0">
                  <div className="text-[9px] sm:text-[11px] text-[#F7F5EE]/65 leading-none mb-0.5 sm:mb-1">
                    {activePlayer.isBot ? 'Giliran Bot' : 'Giliran Aktif'}
                  </div>
                  <div className="font-display text-sm sm:text-2xl font-bold text-[#FCFBF7] leading-none truncate max-w-[140px] sm:max-w-none">
                    {activePlayer.name}
                  </div>
                  {activePlayer.redemptionActive && (
                    <div className="text-[9px] sm:text-[11px] font-semibold text-[#ECC062] mt-0.5 sm:mt-1">
                      Comeback 2x aktif
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-4 my-1">
              <DieFace value={currentDie} rolling={room.phase === 'ROLLING'} />
              {doubled && (
                <div className="font-display font-extrabold text-2xl text-[#ECC062] tabular-nums">
                  ×2
                </div>
              )}
            </div>

            {/* Power-up quick triggers */}
            {room.phase === 'TURN_WAIT' && canAct && activePlayer && activePlayer.powerUps.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {activePlayer.powerUps.includes('DADU_X2') && (
                  <button
                    onClick={() => onUsePowerUp('DADU_X2')}
                    disabled={Boolean(room.usedPowerUpThisTurn)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1C5242] hover:bg-[#246652] border border-[#ECC062]/50 text-[#FCFBF7] disabled:opacity-45 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#ECC062]" />
                    Dadu x2
                  </button>
                )}
                {activePlayer.powerUps.includes('BONUS_KUIS') && !activePlayer.redemptionActive && (
                  <button
                    onClick={() => onUsePowerUp('BONUS_KUIS')}
                    disabled={Boolean(room.usedPowerUpThisTurn)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1C5242] hover:bg-[#246652] border border-[#ECC062]/50 text-[#FCFBF7] disabled:opacity-45 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Award className="w-3.5 h-3.5 text-[#ECC062]" />
                    Kuis 2x
                  </button>
                )}
                {activePlayer.powerUps.includes('TAMENG_AUDIT') && (
                  <span className="text-xs text-[#ECC062]/90 flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" />
                    Tameng siap
                  </span>
                )}
              </div>
            )}

            {/* Primary Roll Button */}
            {room.phase === 'TURN_WAIT' && (
              <button
                onClick={onRoll}
                disabled={!canAct}
                className={`px-4 py-2 sm:px-7 sm:py-3 rounded-xl font-display font-bold text-xs sm:text-lg tracking-tight transition-all duration-150 whitespace-nowrap ${
                  canAct
                    ? 'bg-[#D99B26] hover:bg-[#ECC062] text-[#1A140A] shadow-lg active:scale-95 cursor-pointer'
                    : 'bg-[#1C5242]/60 text-[#F7F5EE]/60 border border-[#F7F5EE]/15 cursor-default'
                }`}
              >
                {canAct
                  ? room.usedPowerUpThisTurn === 'DADU_X2'
                    ? 'Lempar x2'
                    : 'Lempar Dadu'
                  : activePlayer?.isBot
                  ? 'Bot mikir...'
                  : `Giliran ${activePlayer?.name || 'teman'}`}
              </button>
            )}

            {room.phase === 'ROLLING' && (
              <div className="font-display text-xs sm:text-base font-semibold text-[#ECC062]">
                Maju {room.lastDice ? room.lastDice[0] * (room.lastDice[1] === 2 ? 2 : 1) : ''} petak...
              </div>
            )}
          </div>

          {/* Concise live event note */}
          <div className="w-full border-t border-[#F7F5EE]/10 pt-1.5 sm:pt-2 text-center">
            <p className="text-[10px] sm:text-xs text-[#F7F5EE]/80 truncate">
              {lastLog ? lastLog.text : 'Lewat Gajian +250 poin.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
