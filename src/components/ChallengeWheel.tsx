import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Flame, RotateCcw, Sparkles } from 'lucide-react';
import { sound } from '../game/sound';
import type { RoomState } from '../game/types';
import { PlayerToken } from './PlayerToken';

interface ChallengeWheelProps {
  room: RoomState;
  onSpin: () => void;
  onComplete: () => void;
  onReset: () => void;
}

const WEDGE_COLORS = ['#0E2F26', '#D99B26', '#1C5242', '#B91C1C', '#2563EB', '#0F766E'];

export function ChallengeWheel({ room, onSpin, onComplete, onReset }: ChallengeWheelProps) {
  const wheel = room.wheel;
  const [rotation, setRotation] = useState(0);
  const [timerLeft, setTimerLeft] = useState(30);
  const lastNonceRef = useRef(0);
  const tickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!wheel) return;
    if (wheel.spinning && wheel.selectedIndex !== null && wheel.spinNonce !== lastNonceRef.current) {
      lastNonceRef.current = wheel.spinNonce;
      const count = wheel.options.length;
      const sliceDeg = 360 / count;
      // Align selected wedge center directly under the top pointer (0 deg)
      const targetCenterDeg = wheel.selectedIndex * sliceDeg + sliceDeg / 2;
      const extraSpins = 360 * 6;
      setRotation((prev) => {
        const base = prev - (prev % 360);
        return base + extraSpins + (360 - targetCenterDeg);
      });

      // Play decelerating click ticks matching the 4.2s spin
      if (tickTimerRef.current) window.clearTimeout(tickTimerRef.current);
      let elapsed = 0;
      let delay = 70;
      const playTick = () => {
        if (elapsed >= 3900) return;
        sound.wheelTick();
        elapsed += delay;
        delay = Math.min(340, delay * 1.12);
        tickTimerRef.current = window.setTimeout(playTick, delay);
      };
      playTick();
    }
    return () => {
      if (tickTimerRef.current) window.clearTimeout(tickTimerRef.current);
    };
  }, [wheel]);

  useEffect(() => {
    if (!wheel?.timerStartedAtMs || wheel.spinning || wheel.completed) return;
    const tick = () => {
      const elapsedSec = (Date.now() - (wheel.timerStartedAtMs || 0)) / 1000;
      setTimerLeft(Math.max(0, Math.ceil(wheel.timerDurationSec - elapsedSec)));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [wheel?.timerStartedAtMs, wheel?.spinning, wheel?.completed, wheel?.timerDurationSec]);

  if (!wheel) return null;

  const target = room.players.find((p) => p.id === wheel.targetPlayerId);
  const count = wheel.options.length;
  const sliceDeg = 360 / count;
  const selectedChallenge =
    !wheel.spinning && wheel.selectedIndex !== null ? wheel.options[wheel.selectedIndex] : null;

  const buildWedgePath = (idx: number) => {
    const startAngle = (idx * sliceDeg - 90) * (Math.PI / 180);
    const endAngle = ((idx + 1) * sliceDeg - 90) * (Math.PI / 180);
    const r = 150;
    const cx = 160;
    const cy = 160;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = sliceDeg > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 sm:p-8"
      style={{
        backgroundImage: `linear-gradient(rgba(10,34,27,0.9), rgba(14,47,38,0.95)), url('/src/assets/images/board_felt_texture_1797939853804.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="w-full max-w-5xl bg-[#F7F5EE] text-[#181D1A] rounded-3xl border-4 border-[#4A2E20] shadow-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-modal-enter">
        {/* Left: Interactive SVG Wheel */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center relative">
          {/* Pointer triangle */}
          <div className="z-20 -mb-3 w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-t-[24px] border-t-[#B91C1C] drop-shadow-md" />

          <div className="relative w-[290px] h-[290px] sm:w-[340px] sm:h-[340px] rounded-full p-2.5 bg-[#4A2E20] shadow-xl">
            <svg
              viewBox="0 0 320 320"
              className="w-full h-full rounded-full"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: wheel.spinning
                  ? 'transform 4.1s cubic-bezier(0.12, 0.82, 0.14, 1)'
                  : 'none',
              }}
            >
              {wheel.options.map((_opt, idx) => {
                const midAngle = idx * sliceDeg + sliceDeg / 2 - 90;
                const rad = midAngle * (Math.PI / 180);
                const tx = 160 + 104 * Math.cos(rad);
                const ty = 160 + 104 * Math.sin(rad);
                return (
                  <g key={idx}>
                    <path
                      d={buildWedgePath(idx)}
                      fill={WEDGE_COLORS[idx % WEDGE_COLORS.length]}
                      stroke="#F7F5EE"
                      strokeWidth="2"
                    />
                    <text
                      x={tx}
                      y={ty}
                      fill="#FCFBF7"
                      fontSize="13"
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle + 90}, ${tx}, ${ty})`}
                    >
                      #{idx + 1}
                    </text>
                  </g>
                );
              })}
              <circle cx="160" cy="160" r="22" fill="#ECC062" stroke="#4A2E20" strokeWidth="4" />
            </svg>
          </div>
        </div>

        {/* Right: Challenge Control & Reveal */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#B91C1C]">
            <Flame className="w-4 h-4" />
            Roda Tantangan Juru Kunci
          </div>

          {target && (
            <div className="flex items-center gap-3">
              <PlayerToken player={target} size="lg" active />
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#181D1A]">
                  {target.name}
                </div>
                <div className="text-xs text-[#5B6760] font-mono tabular-nums">
                  Skor akhir: {target.score.toLocaleString('id-ID')} poin
                </div>
              </div>
            </div>
          )}

          {!selectedChallenge ? (
            <div className="p-5 rounded-2xl bg-[#ECE7DA]/80 border border-[#DCD4C1] text-sm text-[#39443E] leading-relaxed">
              {wheel.spinning
                ? 'Roda sedang berputar... siap-siap terima takdir dari seluruh tim!'
                : `Ada ${wheel.options.length} tantangan kocak di dalam roda. Klik putar untuk menentukan misi sportif buat ${target?.name || 'juru kunci'}!`}
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-[#FFF8E6] border-2 border-[#D99B26] flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#B87D16] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Tantangan #{(wheel.selectedIndex ?? 0) + 1}
                </span>
                {!wheel.completed && (
                  <span className="font-mono text-lg font-extrabold tabular-nums text-[#B91C1C]">
                    {timerLeft}d
                  </span>
                )}
              </div>
              <p className="font-display text-xl sm:text-2xl font-bold text-[#181D1A] leading-snug">
                “{selectedChallenge}”
              </p>
              {wheel.completed && (
                <div className="text-sm font-bold text-[#15803D] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Valid no debat, mental baja banget! Salute buat {target?.name || 'kamu'}.
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            {!wheel.spinning && !selectedChallenge && (
              <button
                onClick={onSpin}
                className="w-full py-3.5 rounded-xl font-display font-bold text-lg bg-[#B91C1C] hover:bg-[#991B1B] text-[#FCFBF7] shadow-md cursor-pointer transition-colors"
              >
                Putar Roda Takdir
              </button>
            )}

            {selectedChallenge && !wheel.completed && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={onSpin}
                  className="py-3 rounded-xl font-bold text-sm bg-[#ECE7DA] hover:bg-[#DCD4C1] text-[#39443E] cursor-pointer"
                >
                  Putar Ulang
                </button>
                <button
                  onClick={onComplete}
                  className="py-3 rounded-xl font-bold text-sm bg-[#15803D] hover:bg-[#166534] text-[#FCFBF7] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Done, Slay!
                </button>
              </div>
            )}

            <button
              onClick={onReset}
              className="w-full py-3 rounded-xl font-display font-bold text-sm bg-[#0E2F26] hover:bg-[#1C5242] text-[#FCFBF7] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Rematch Lagi (Reset Meja)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
