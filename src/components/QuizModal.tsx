import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { RoomState } from '../game/types';
import { PlayerToken } from './PlayerToken';

interface QuizModalProps {
  room: RoomState;
  myPlayerId: string | null;
  onAnswer: (choiceIndex: number, actorId?: string) => void;
}

export function QuizModal({ room, myPlayerId, onAnswer }: QuizModalProps) {
  const quiz = room.activeQuiz;
  const isBlitz = room.phase === 'BLITZ_QUIZ';
  const [nowMs, setNowMs] = useState(Date.now());
  const [localActorId, setLocalActorId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  const humans = room.players.filter((p) => !p.isBot);
  const unansweredHumans = humans.filter((p) => quiz && !quiz.answers[p.id]);
  const effectiveActorId = isBlitz
    ? room.settings.playStyle === 'LOCAL'
      ? localActorId && quiz && !quiz.answers[localActorId]
        ? localActorId
        : unansweredHumans[0]?.id || myPlayerId
      : myPlayerId
    : quiz?.targetPlayerId || null;

  const activeTarget = room.players.find((p) => p.id === effectiveActorId);
  const myAnswer = quiz && effectiveActorId ? quiz.answers[effectiveActorId] : undefined;
  const totalSec = room.settings.quizTimerSec;
  const remainingSec = quiz ? Math.max(0, (quiz.deadlineMs - nowMs) / 1000) : 0;
  const pct = Math.max(0, Math.min(100, (remainingSec / totalSec) * 100));

  const me = room.players.find((p) => p.id === myPlayerId);
  const canAnswer =
    Boolean(quiz) &&
    !quiz?.revealed &&
    Boolean(effectiveActorId) &&
    !myAnswer &&
    !activeTarget?.isBot &&
    (room.settings.playStyle === 'LOCAL' ||
      isBlitz ||
      quiz?.targetPlayerId === myPlayerId ||
      Boolean(me?.isHost && activeTarget?.isBot));

  // Keyboard 1-4 shortcuts
  useEffect(() => {
    if (!canAnswer) return;
    const onKey = (e: KeyboardEvent) => {
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        onAnswer(idx, isBlitz && room.settings.playStyle === 'LOCAL' ? effectiveActorId || undefined : undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canAnswer, effectiveActorId, isBlitz, onAnswer, room.settings.playStyle]);

  if (!quiz) return null;

  const catLabel =
    quiz.question.category === 'AKUNTANSI'
      ? 'Akuntansi'
      : quiz.question.category === 'KEUANGAN'
      ? 'Keuangan'
      : quiz.question.category === 'PROCUREMENT'
      ? 'Procurement'
      : quiz.question.category === 'UMUM'
      ? 'Pengetahuan Umum'
      : 'Pengetahuan Sosial';

  return (
    <div className="fixed inset-0 z-40 bg-[#051410]/78 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#F7F5EE] text-[#181D1A] rounded-2xl border-2 border-[#DCD4C1] shadow-2xl overflow-hidden animate-modal-enter">
        {/* Progress bar timer */}
        <div className="w-full h-2 bg-[#ECE7DA]">
          <div
            className="h-full transition-all duration-100"
            style={{
              width: `${pct}%`,
              backgroundColor: remainingSec < 5 ? '#DC2626' : isBlitz ? '#D99B26' : '#0E2F26',
            }}
          />
        </div>

        <div className="p-5 sm:p-7 flex flex-col gap-4">
          {/* Header metadata (unboxed) */}
          <div className="flex items-center justify-between gap-3 text-xs text-[#5B6760]">
            <div className="font-semibold">
              {isBlitz ? 'Kuis Rebutan Serentak' : 'Kuis Giliran'} · {catLabel} · {quiz.question.difficulty}
            </div>
            <div className={`font-mono font-bold text-sm tabular-nums flex items-center gap-1 ${remainingSec < 5 ? 'text-[#B91C1C]' : 'text-[#0E2F26]'}`}>
              <Clock className="w-4 h-4" />
              {Math.ceil(remainingSec)}d
            </div>
          </div>

          {/* Target player or local blitz switcher */}
          {!isBlitz && activeTarget && (
            <div className="flex items-center gap-2.5">
              <PlayerToken player={activeTarget} size="sm" active />
              <span className="text-sm font-bold text-[#0E2F26]">
                {activeTarget.name}
                {activeTarget.redemptionActive && ' · Bonus Comeback 2x aktif!'}
              </span>
            </div>
          )}

          {isBlitz && room.settings.playStyle === 'LOCAL' && !quiz.revealed && (
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <span className="text-xs font-semibold text-[#5B6760]">Pilih yang menjawab:</span>
              {humans.map((p) => {
                const answered = Boolean(quiz.answers[p.id]);
                const selected = effectiveActorId === p.id;
                return (
                  <button
                    key={p.id}
                    disabled={answered}
                    onClick={() => setLocalActorId(p.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                      answered
                        ? 'bg-[#E6F4EA] border-[#A7DAB5] text-[#15803D] opacity-75 cursor-default'
                        : selected
                        ? 'bg-[#0E2F26] border-[#0E2F26] text-[#FCFBF7]'
                        : 'bg-[#FCFBF7] border-[#DCD4C1] text-[#39443E] hover:border-[#0E2F26]'
                    }`}
                  >
                    {p.name}
                    {answered && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Question */}
          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#181D1A] leading-snug">
            {quiz.question.question}
          </h3>

          {/* Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-1">
            {quiz.question.options.map((opt, idx) => {
              const isCorrect = idx === quiz.question.correctIndex;
              const isChosenByTarget = myAnswer?.choiceIndex === idx;
              let styleClass =
                'bg-[#FCFBF7] border-[#DCD4C1] text-[#181D1A] hover:border-[#0E2F26] hover:bg-[#FFFFFF]';

              if (quiz.revealed) {
                if (isCorrect) {
                  styleClass = 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D]';
                } else if (isChosenByTarget) {
                  styleClass = 'bg-[#FEE2E2] border-[#DC2626] text-[#7F1D1D]';
                } else {
                  styleClass = 'bg-[#ECE7DA]/60 border-[#DCD4C1] text-[#5B6760] opacity-70';
                }
              } else if (isChosenByTarget) {
                styleClass = 'bg-[#0E2F26] border-[#0E2F26] text-[#FCFBF7]';
              }

              return (
                <button
                  key={idx}
                  disabled={!canAnswer}
                  onClick={() =>
                    onAnswer(idx, isBlitz && room.settings.playStyle === 'LOCAL' ? effectiveActorId || undefined : undefined)
                  }
                  className={`min-h-[54px] px-4 py-3 rounded-xl border-2 text-left flex items-start gap-3 transition-all duration-150 ${styleClass} ${
                    canAnswer ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'
                  }`}
                >
                  <span className="font-mono text-xs font-bold mt-0.5 opacity-70 shrink-0">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="text-sm font-semibold leading-snug flex-1">{opt}</span>
                  {quiz.revealed && isCorrect && <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />}
                  {quiz.revealed && isChosenByTarget && !isCorrect && (
                    <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Blitz live submission progress */}
          {isBlitz && !quiz.revealed && (
            <div className="pt-2 border-t border-[#DCD4C1] flex items-center justify-between text-xs text-[#5B6760]">
              <span>
                Sudah menjawab: <strong className="font-mono tabular-nums text-[#181D1A]">{Object.keys(quiz.answers).length}/{room.players.length}</strong> pemain
              </span>
              {!canAnswer && myAnswer && <span className="font-semibold text-[#15803D]">Jawaban terkunci, menunggu teman...</span>}
            </div>
          )}

          {quiz.revealed && (
            <div className="pt-3 border-t border-[#DCD4C1] text-sm text-[#39443E] leading-relaxed">
              <strong className="text-[#0E2F26]">Catatan:</strong> {quiz.question.explanation}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
