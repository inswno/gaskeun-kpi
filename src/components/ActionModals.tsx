import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, CreditCard, HeartHandshake } from 'lucide-react';
import type { RoomState } from '../game/types';
import { PlayerToken } from './PlayerToken';

interface ActionModalsProps {
  room: RoomState;
  myPlayerId: string | null;
  onAnswerAudit: (choiceIndex: number) => void;
  onPickReimburse: (cardId: string) => void;
  onResolveChallenge: (done: boolean) => void;
  onContinue: () => void;
}

export function ActionModals({
  room,
  myPlayerId,
  onAnswerAudit,
  onPickReimburse,
  onResolveChallenge,
  onContinue,
}: ActionModalsProps) {
  const me = room.players.find((p) => p.id === myPlayerId);
  const [challengeSecLeft, setChallengeSecLeft] = useState(45);

  useEffect(() => {
    if (room.phase !== 'TILE_CHALLENGE' || !room.activeChallenge?.deadlineMs) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil(((room.activeChallenge?.deadlineMs || 0) - Date.now()) / 1000));
      setChallengeSecLeft(left);
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [room.phase, room.activeChallenge?.deadlineMs]);

  // AUDIT MENDADAK
  if (room.phase === 'TILE_AUDIT' && room.activeAudit) {
    const audit = room.activeAudit;
    const target = room.players.find((p) => p.id === audit.playerId);
    const canAct =
      !audit.answered &&
      !target?.isBot &&
      (room.settings.playStyle === 'LOCAL' || target?.id === myPlayerId);

    return (
      <div className="fixed inset-0 z-40 bg-[#051410]/80 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl bg-[#F7F5EE] text-[#181D1A] rounded-2xl border-2 border-[#F2B8B8] shadow-2xl p-6 flex flex-col gap-4 animate-modal-enter">
          <div className="flex items-center justify-between text-xs font-semibold text-[#B91C1C]">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              Audit Mendadak · Denda -{audit.penalty} poin
            </span>
            {target && <span className="text-[#39443E]">{target.name}</span>}
          </div>

          <p className="text-sm font-medium text-[#7F1D1D] bg-[#FEE2E2] px-4 py-3 rounded-xl">
            {audit.promptText}
          </p>

          <div>
            <div className="text-xs font-semibold text-[#5B6760] mb-1">
              Jawab benar untuk lolos audit dan dapat +100 poin:
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D1A] leading-snug">
              {audit.verificationQuestion.question}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {audit.verificationQuestion.options.map((opt, idx) => (
              <button
                key={idx}
                disabled={!canAct}
                onClick={() => onAnswerAudit(idx)}
                className={`min-h-[50px] px-4 py-2.5 rounded-xl border-2 text-left text-sm font-semibold transition-colors ${
                  audit.answered && idx === audit.verificationQuestion.correctIndex
                    ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D]'
                    : canAct
                    ? 'bg-[#FCFBF7] border-[#DCD4C1] hover:border-[#0E2F26] text-[#181D1A] cursor-pointer'
                    : 'bg-[#ECE7DA]/70 border-[#DCD4C1] text-[#5B6760] cursor-default'
                }`}
              >
                <span className="font-mono text-xs mr-2 opacity-65">{String.fromCharCode(65 + idx)}.</span>
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // KARTU KLAIM / REIMBURSE
  if (room.phase === 'TILE_REIMBURSE' && room.activeReimburse) {
    const rb = room.activeReimburse;
    const target = room.players.find((p) => p.id === rb.playerId);
    const canAct = !target?.isBot && (room.settings.playStyle === 'LOCAL' || target?.id === myPlayerId);

    return (
      <div className="fixed inset-0 z-40 bg-[#051410]/80 flex items-center justify-center p-4">
        <div className="w-full max-w-3xl bg-[#F7F5EE] text-[#181D1A] rounded-2xl border-2 border-[#DCD4C1] shadow-2xl p-6 flex flex-col gap-4 animate-modal-enter">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-[#6D28D9] flex items-center gap-1.5">
              <CreditCard className="w-4 h-4" />
              Kartu Klaim & Taktik
            </div>
            {target && (
              <div className="flex items-center gap-2">
                <PlayerToken player={target} size="sm" active />
                <span className="text-sm font-bold text-[#181D1A]">{target.name}</span>
              </div>
            )}
          </div>
          <h3 className="font-display text-2xl font-bold text-[#181D1A]">Pilih 1 Kartu Strategi</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {rb.choices.map((c) => (
              <button
                key={c.id}
                disabled={!canAct}
                onClick={() => onPickReimburse(c.id)}
                className={`p-4 rounded-xl border-2 text-left flex flex-col justify-between gap-4 min-h-[140px] transition-all ${
                  canAct
                    ? 'bg-[#FCFBF7] border-[#DCD4C1] hover:border-[#D99B26] hover:-translate-y-0.5 cursor-pointer'
                    : 'bg-[#ECE7DA]/70 border-[#DCD4C1] opacity-75 cursor-default'
                }`}
              >
                <div>
                  <div className="font-display font-bold text-base text-[#181D1A]">{c.title}</div>
                  <p className="text-xs text-[#5B6760] mt-1.5 leading-relaxed">{c.description}</p>
                </div>
                <div className="text-xs font-bold text-[#0E2F26]">Ambil kartu →</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // TANTANGAN MINI DI TENGAH PERMAINAN
  if (room.phase === 'TILE_CHALLENGE' && room.activeChallenge) {
    const ch = room.activeChallenge;
    const target = room.players.find((p) => p.id === ch.playerId);

    return (
      <div className="fixed inset-0 z-40 bg-[#051410]/80 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-[#F7F5EE] text-[#181D1A] rounded-2xl border-2 border-[#F6CAA1] shadow-2xl p-6 flex flex-col items-center text-center gap-4 animate-modal-enter">
          <div className="text-xs font-semibold text-[#C2410C] flex items-center gap-1.5">
            <HeartHandshake className="w-4 h-4" />
            Misi Kedekatan Tim · +180 poin jika selesai
          </div>

          {target && (
            <div className="flex items-center gap-2">
              <PlayerToken player={target} size="md" active />
              <span className="font-display text-lg font-bold text-[#181D1A]">{target.name}</span>
            </div>
          )}

          <p className="font-display text-xl sm:text-2xl font-bold text-[#181D1A] leading-snug">
            “{ch.challengeText}”
          </p>

          <div className="font-mono text-3xl font-bold tabular-nums text-[#C2410C]">
            {challengeSecLeft}d
          </div>

          <div className="w-full grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => onResolveChallenge(false)}
              className="py-3 rounded-xl font-bold text-sm bg-[#ECE7DA] hover:bg-[#DCD4C1] text-[#39443E] cursor-pointer"
            >
              Lewati (-80)
            </button>
            <button
              onClick={() => onResolveChallenge(true)}
              className="py-3 rounded-xl font-bold text-sm bg-[#15803D] hover:bg-[#166534] text-[#FCFBF7] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Selesai (+180)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // HASIL PETAK / BLITZ
  if ((room.phase === 'TILE_RESULT' || room.phase === 'BLITZ_RESULT') && room.resultSummary) {
    const res = room.resultSummary;
    const active = room.players[room.activePlayerIndex];
    const canContinue =
      room.settings.playStyle === 'LOCAL' ||
      Boolean(me?.isHost) ||
      active?.id === myPlayerId ||
      room.phase === 'BLITZ_RESULT';

    const buttonLabel =
      res.nextAction === 'START_BLITZ'
        ? 'Lanjut ke Kuis Rebutan'
        : res.nextAction === 'NEXT_ROUND'
        ? `Mulai Ronde ${room.round + 1}`
        : res.nextAction === 'FINISH_GAME'
        ? 'Lihat Podium Juara'
        : 'Giliran Berikutnya';

    return (
      <div className="fixed inset-0 z-40 bg-[#051410]/76 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-[#F7F5EE] text-[#181D1A] rounded-2xl border-2 border-[#DCD4C1] shadow-2xl p-6 flex flex-col gap-4 animate-modal-enter">
          <div className="text-xs font-semibold text-[#5B6760]">{res.categoryLabel}</div>
          <div>
            <h3 className="font-display text-2xl font-bold text-[#181D1A]">{res.title}</h3>
            <p className="text-sm text-[#39443E] mt-1">{res.subtitle}</p>
          </div>

          {res.explanation && (
            <div className="p-3.5 rounded-xl bg-[#ECE7DA]/80 text-xs text-[#39443E] leading-relaxed">
              {res.explanation}
            </div>
          )}

          <div className="flex flex-col gap-1.5 border-t border-[#DCD4C1] pt-3">
            {res.deltas.map((d, i) => (
              <div key={`${d.playerId}-${i}`} className="flex items-center justify-between text-sm">
                <div className="min-w-0 truncate">
                  <span className="font-bold text-[#181D1A]">{d.playerName}</span>
                  {d.note && <span className="text-xs text-[#5B6760] ml-2">{d.note}</span>}
                </div>
                <span
                  className={`font-mono font-bold tabular-nums shrink-0 ${
                    d.delta > 0 ? 'text-[#15803D]' : d.delta < 0 ? 'text-[#B91C1C]' : 'text-[#5B6760]'
                  }`}
                >
                  {d.delta > 0 ? `+${d.delta}` : d.delta}
                </span>
              </div>
            ))}
          </div>

          <button
            onClick={onContinue}
            disabled={!canContinue}
            className={`w-full py-3 rounded-xl font-display font-bold text-base flex items-center justify-center gap-2 transition-colors ${
              canContinue
                ? 'bg-[#D99B26] hover:bg-[#ECC062] text-[#1A140A] cursor-pointer'
                : 'bg-[#ECE7DA] text-[#5B6760] cursor-default'
            }`}
          >
            {buttonLabel}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
}
