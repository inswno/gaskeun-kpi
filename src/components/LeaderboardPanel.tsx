import { useState } from 'react';
import { Award, Shield, Trophy, Users } from 'lucide-react';
import { TEAMS } from '../game/board';
import type { PlayerState, RoomState } from '../game/types';
import { PlayerToken } from './PlayerToken';

interface LeaderboardPanelProps {
  room: RoomState;
  myPlayerId: string | null;
}

export function LeaderboardPanel({ room, myPlayerId }: LeaderboardPanelProps) {
  const [view, setView] = useState<'INDIVIDUAL' | 'TEAM'>(room.settings.mode === 'TEAM' ? 'TEAM' : 'INDIVIDUAL');
  const activePlayer = room.players[room.activePlayerIndex];

  const rankedPlayers: PlayerState[] = [...room.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.stats.correctAnswers - a.stats.correctAnswers;
  });

  const bottomPlayerId = rankedPlayers.length > 1 ? rankedPlayers[rankedPlayers.length - 1].id : null;

  const teamRows = TEAMS.map((team) => {
    const members = room.players.filter((p) => p.teamId === team.id);
    const totalScore = members.reduce((sum, p) => sum + p.score, 0);
    const totalCorrect = members.reduce((sum, p) => sum + p.stats.correctAnswers, 0);
    return { team, members, totalScore, totalCorrect };
  })
    .filter((row) => row.members.length > 0)
    .sort((a, b) => b.totalScore - a.totalScore);

  return (
    <aside className="w-full h-full flex flex-col bg-[#0A221B]/88 border border-[#D99B26]/22 rounded-2xl p-4 gap-3 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F7F5EE]/10">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#ECC062] shrink-0" />
          <h2 className="font-display font-bold text-base text-[#FCFBF7] whitespace-nowrap">
            Leaderboard Live
          </h2>
        </div>

        {room.settings.mode === 'TEAM' && (
          <div className="flex items-center gap-0.5 p-0.5 bg-[#0E2F26] rounded-lg border border-[#F7F5EE]/10">
            <button
              onClick={() => setView('TEAM')}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                view === 'TEAM' ? 'bg-[#D99B26] text-[#1A140A]' : 'text-[#F7F5EE]/70 hover:text-[#FCFBF7]'
              }`}
            >
              Tim
            </button>
            <button
              onClick={() => setView('INDIVIDUAL')}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                view === 'INDIVIDUAL' ? 'bg-[#D99B26] text-[#1A140A]' : 'text-[#F7F5EE]/70 hover:text-[#FCFBF7]'
              }`}
            >
              Individu
            </button>
          </div>
        )}
      </div>

      {/* Rankings List */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-0.5">
        {view === 'TEAM' && room.settings.mode === 'TEAM'
          ? teamRows.map((row, idx) => (
              <div
                key={row.team.id}
                className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 ${
                  idx === 0
                    ? 'bg-[#D99B26]/14 border-[#ECC062]/50'
                    : 'bg-[#0E2F26]/70 border-[#F7F5EE]/8'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-sm font-bold tabular-nums w-5 text-center text-[#ECC062]">
                    {idx + 1}
                  </span>
                  <div
                    className="w-3 h-7 rounded-sm shrink-0"
                    style={{ backgroundColor: row.team.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#FCFBF7] truncate">{row.team.name}</div>
                    <div className="text-[11px] text-[#F7F5EE]/60 flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {row.members.length} anggota · {row.totalCorrect} benar
                    </div>
                  </div>
                </div>
                <div className="font-mono font-bold text-base text-[#FCFBF7] tabular-nums shrink-0 pl-2">
                  {row.totalScore.toLocaleString('id-ID')}
                </div>
              </div>
            ))
          : rankedPlayers.map((p, idx) => {
              const isLeader = idx === 0;
              const isBottom = p.id === bottomPlayerId;
              const isTurn = activePlayer?.id === p.id;
              const teamMeta = TEAMS.find((t) => t.id === p.teamId);

              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 ${
                    isTurn
                      ? 'bg-[#1C5242]/80 border-[#ECC062]/70'
                      : isLeader
                      ? 'bg-[#D99B26]/12 border-[#ECC062]/35'
                      : isBottom
                      ? 'bg-[#B91C1C]/14 border-[#EF4444]/30'
                      : 'bg-[#0E2F26]/70 border-[#F7F5EE]/8'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums w-4 text-center ${
                        isLeader ? 'text-[#ECC062]' : isBottom ? 'text-[#FCA5A5]' : 'text-[#F7F5EE]/55'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <PlayerToken player={p} size="sm" active={isTurn} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-semibold text-[#FCFBF7] truncate">
                          {p.name}
                          {p.id === myPlayerId && room.settings.playStyle === 'ONLINE' ? ' (Kamu)' : ''}
                        </span>
                        {p.isBot && <span className="text-[10px] text-[#F7F5EE]/45 shrink-0">Bot</span>}
                      </div>
                      <div className="text-[11px] text-[#F7F5EE]/60 flex items-center gap-1.5 truncate">
                        {room.settings.mode === 'TEAM' && teamMeta && (
                          <span style={{ color: teamMeta.color }}>{teamMeta.name}</span>
                        )}
                        {room.settings.mode === 'TEAM' && teamMeta && <span aria-hidden="true">·</span>}
                        <span>{p.stats.correctAnswers} benar</span>
                        {p.streak >= 2 && <span className="text-[#ECC062]">· {p.streak}x</span>}
                        {isBottom && <span className="text-[#FCA5A5]">· Juru Kunci</span>}
                        {p.powerUps.includes('TAMENG_AUDIT') && (
                          <Shield className="w-3 h-3 text-[#ECC062] shrink-0" />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 pl-2">
                    <div className="font-mono font-bold text-sm sm:text-base text-[#FCFBF7] tabular-nums leading-none">
                      {p.score.toLocaleString('id-ID')}
                    </div>
                    {p.lastDelta !== 0 && (
                      <div
                        className={`font-mono text-[10px] tabular-nums mt-0.5 ${
                          p.lastDelta > 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        {p.lastDelta > 0 ? `+${p.lastDelta}` : p.lastDelta}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
      </div>

      {/* Reward Preview Footer */}
      <div className="pt-2.5 border-t border-[#F7F5EE]/10 text-xs">
        <div className="flex items-center gap-1.5 text-[#ECC062] font-semibold mb-1">
          <Award className="w-3.5 h-3.5 shrink-0" />
          <span>Hadiah Juara 1</span>
        </div>
        <p className="text-[#F7F5EE]/80 truncate">{room.settings.rewards[0]}</p>
      </div>
    </aside>
  );
}
