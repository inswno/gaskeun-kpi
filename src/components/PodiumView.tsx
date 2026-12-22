import { useMemo } from 'react';
import { Award, Flame, Quote, RotateCcw, Trophy } from 'lucide-react';
import { TEAMS } from '../game/board';
import { GENZ_BOTTOM_QUOTES, GENZ_CLOSING_QUOTES, GENZ_WINNER_QUOTES } from '../game/data';
import type { RoomState } from '../game/types';
import { PlayerToken } from './PlayerToken';

interface PodiumViewProps {
  room: RoomState;
  onOpenWheel: () => void;
  onReset: () => void;
}

export function PodiumView({ room, onOpenWheel, onReset }: PodiumViewProps) {
  const ranked = [...room.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.stats.correctAnswers - a.stats.correctAnswers;
  });

  const winner = ranked[0];
  const bottom = ranked[ranked.length - 1];

  const { closingQuote, winnerQuote, bottomQuote } = useMemo(() => {
    const seed = room.code.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) + room.players.length + (winner?.score || 0);
    return {
      closingQuote: GENZ_CLOSING_QUOTES[seed % GENZ_CLOSING_QUOTES.length],
      winnerQuote: GENZ_WINNER_QUOTES[seed % GENZ_WINNER_QUOTES.length],
      bottomQuote: GENZ_BOTTOM_QUOTES[seed % GENZ_BOTTOM_QUOTES.length],
    };
  }, [room.code, room.players.length, winner?.score]);

  const teamRows = TEAMS.map((t) => {
    const members = room.players.filter((p) => p.teamId === t.id);
    return { team: t, members, score: members.reduce((s, p) => s + p.score, 0) };
  })
    .filter((r) => r.members.length > 0)
    .sort((a, b) => b.score - a.score);

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 sm:p-8"
      style={{
        backgroundImage: `linear-gradient(rgba(10,34,27,0.88), rgba(14,47,38,0.95)), url('/src/assets/images/board_felt_texture_1797939853804.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="w-full max-w-4xl bg-[#F7F5EE] text-[#181D1A] rounded-3xl border-4 border-[#4A2E20] shadow-2xl p-5 sm:p-8 flex flex-col gap-5 animate-modal-enter">
        {/* Champion Banner */}
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 pb-5 border-b border-[#DCD4C1]">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-[#0E2F26] border-2 border-[#D99B26] shrink-0">
            <img
              src="/src/assets/images/trophy_emblem_1797939853283.jpg"
              alt="Trofi Juara GASKEUN KPI"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="text-center sm:text-left flex-1">
            <div className="text-xs font-bold text-[#B87D16] flex items-center justify-center sm:justify-start gap-1.5">
              <Trophy className="w-4 h-4" />
              Game Over, Slay Done · {room.settings.totalRounds} Ronde
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#181D1A] mt-1">
              {room.settings.mode === 'TEAM' && teamRows[0]
                ? `${teamRows[0].team.name} Menang Telak!`
                : `${winner?.name} Juara!`}
            </h2>
            <p className="text-sm text-[#39443E] mt-1">
              Hadiah Utama: <strong className="text-[#0E2F26]">{room.settings.rewards[0]}</strong>
            </p>
          </div>
        </div>

        {/* Gen Z Closing Vibe Message */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0E2F26] text-[#FCFBF7] border border-[#D99B26]/45 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <Quote className="w-5 h-5 text-[#ECC062] shrink-0 mt-0.5" />
            <p className="font-display text-base sm:text-lg font-bold leading-snug text-[#FCFBF7]">
              “{closingQuote}”
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-[#F7F5EE]/12 text-xs leading-relaxed">
            <div>
              <span className="font-bold text-[#ECC062]">Buat {winner?.name}: </span>
              <span className="text-[#ECE7DA]/90">{winnerQuote}</span>
            </div>
            {bottom && ranked.length > 1 && (
              <div>
                <span className="font-bold text-[#FCA5A5]">Buat {bottom.name}: </span>
                <span className="text-[#ECE7DA]/90">{bottomQuote}</span>
              </div>
            )}
          </div>
        </div>

        {/* Top 3 Reward Podium */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {ranked.slice(0, 3).map((p, idx) => (
            <div
              key={p.id}
              className={`p-4 rounded-2xl border-2 flex flex-col justify-between gap-3 ${
                idx === 0
                  ? 'bg-[#FFF8E6] border-[#D99B26]'
                  : idx === 1
                  ? 'bg-[#FCFBF7] border-[#94A3B8]'
                  : 'bg-[#FCFBF7] border-[#C08A5B]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#5B6760] tabular-nums">
                  Juara {idx + 1}
                </span>
                <Award className="w-4 h-4 text-[#B87D16]" />
              </div>

              <div className="flex items-center gap-2.5">
                <PlayerToken player={p} size="lg" active={idx === 0} />
                <div className="min-w-0">
                  <div className="font-display font-bold text-lg text-[#181D1A] truncate">{p.name}</div>
                  <div className="text-xs text-[#5B6760]">{p.earnedTitle || 'Finalis'}</div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#DCD4C1]">
                <div className="font-mono text-2xl font-extrabold text-[#0E2F26] tabular-nums">
                  {p.score.toLocaleString('id-ID')}
                </div>
                <div className="text-xs text-[#39443E] mt-1 leading-snug">
                  Reward: {room.settings.rewards[idx]}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Full Standings Table */}
        <div className="overflow-x-auto border border-[#DCD4C1] rounded-xl bg-[#FCFBF7]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCD4C1] text-[#5B6760]">
                <th className="py-2.5 px-3 font-semibold">#</th>
                <th className="py-2.5 px-3 font-semibold">Pemain</th>
                <th className="py-2.5 px-3 font-semibold">Gelar</th>
                <th className="py-2.5 px-3 font-semibold text-right">Kuis Benar</th>
                <th className="py-2.5 px-3 font-semibold text-right">Tender</th>
                <th className="py-2.5 px-3 font-semibold text-right">Skor</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((p, idx) => (
                <tr key={p.id} className="border-b last:border-b-0 border-[#ECE7DA]">
                  <td className="py-2 px-3 font-mono font-bold tabular-nums">{idx + 1}</td>
                  <td className="py-2 px-3 font-bold text-[#181D1A]">{p.name}</td>
                  <td className="py-2 px-3 text-[#5B6760]">{p.earnedTitle}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums">
                    {p.stats.correctAnswers}/{p.stats.totalQuestions}
                  </td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums">{p.stats.tendersWon}</td>
                  <td className="py-2 px-3 font-mono font-bold text-right tabular-nums text-[#0E2F26]">
                    {p.score.toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Bottom Player Challenge CTA */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          {bottom && ranked.length > 1 && (
            <button
              onClick={onOpenWheel}
              className="flex-1 py-3.5 px-5 rounded-xl font-display font-bold text-base bg-[#B91C1C] hover:bg-[#991B1B] text-[#FCFBF7] flex items-center justify-center gap-2 cursor-pointer shadow-md transition-colors"
            >
              <Flame className="w-5 h-5" />
              Gas Tantangan Juru Kunci: {bottom.name}
            </button>
          )}
          <button
            onClick={onReset}
            className="py-3.5 px-6 rounded-xl font-display font-bold text-base bg-[#0E2F26] hover:bg-[#1C5242] text-[#FCFBF7] flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Rematch Lagi
          </button>
        </div>
      </div>
    </div>
  );
}
