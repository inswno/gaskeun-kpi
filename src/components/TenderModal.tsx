import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Gavel } from 'lucide-react';
import type { RoomState } from '../game/types';

interface TenderModalProps {
  room: RoomState;
  myPlayerId: string | null;
  onPickVendor: (vendorId: string, actorId?: string) => void;
}

export function TenderModal({ room, myPlayerId, onPickVendor }: TenderModalProps) {
  const tender = room.activeTender;
  const [nowMs, setNowMs] = useState(Date.now());
  const [localActorId, setLocalActorId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 150);
    return () => window.clearInterval(id);
  }, []);

  if (!tender) return null;

  const humans = room.players.filter((p) => !p.isBot);
  const unansweredHumans = humans.filter((p) => !tender.picks[p.id]);
  const effectiveActorId =
    room.settings.playStyle === 'LOCAL'
      ? localActorId && !tender.picks[localActorId]
        ? localActorId
        : unansweredHumans[0]?.id || myPlayerId
      : myPlayerId;

  const myPick = effectiveActorId ? tender.picks[effectiveActorId] : undefined;
  const canPick = !tender.revealed && Boolean(effectiveActorId) && !myPick;
  const remainingSec = Math.max(0, (tender.deadlineMs - nowMs) / 1000);

  return (
    <div className="fixed inset-0 z-40 bg-[#051410]/80 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#F7F5EE] text-[#181D1A] rounded-2xl border-2 border-[#DCD4C1] shadow-2xl overflow-hidden animate-modal-enter my-auto">
        <div className="p-5 sm:p-7 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4 border-b border-[#DCD4C1] pb-3">
            <div>
              <div className="text-xs font-semibold text-[#0F766E] flex items-center gap-1.5">
                <Gavel className="w-4 h-4" />
                Lelang Tender Kilat · Budget Rp{tender.scenario.budgetJt} juta
              </div>
              <h3 className="font-display text-2xl font-bold text-[#181D1A] mt-1">
                {tender.scenario.title}
              </h3>
              <p className="text-sm text-[#5B6760] mt-0.5">{tender.scenario.context}</p>
            </div>
            <div className="font-mono text-base font-bold tabular-nums text-[#0E2F26] flex items-center gap-1 shrink-0">
              <Clock className="w-4 h-4" />
              {Math.ceil(remainingSec)}d
            </div>
          </div>

          {room.settings.playStyle === 'LOCAL' && !tender.revealed && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#5B6760]">Giliran pilih vendor:</span>
              {humans.map((p) => {
                const picked = Boolean(tender.picks[p.id]);
                const selected = effectiveActorId === p.id;
                return (
                  <button
                    key={p.id}
                    disabled={picked}
                    onClick={() => setLocalActorId(p.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                      picked
                        ? 'bg-[#E6F4EA] border-[#A7DAB5] text-[#15803D] opacity-80 cursor-default'
                        : selected
                        ? 'bg-[#0E2F26] border-[#0E2F26] text-[#FCFBF7]'
                        : 'bg-[#FCFBF7] border-[#DCD4C1] text-[#39443E]'
                    }`}
                  >
                    {p.name}
                    {picked && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* 3 Vendor Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {tender.scenario.vendors.map((v) => {
              const overBudget = v.priceJt > tender.scenario.budgetJt;
              const isPicked = myPick?.vendorId === v.id;
              let cardStyle = 'bg-[#FCFBF7] border-[#DCD4C1] hover:border-[#0F766E]';
              if (tender.revealed) {
                cardStyle = v.isBest
                  ? 'bg-[#DCFCE7] border-[#16A34A]'
                  : 'bg-[#ECE7DA]/70 border-[#DCD4C1] opacity-80';
              } else if (isPicked) {
                cardStyle = 'bg-[#E6F2F2] border-[#0F766E]';
              }

              return (
                <div
                  key={v.id}
                  className={`rounded-xl border-2 p-4 flex flex-col justify-between gap-3 transition-all ${cardStyle}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-display font-bold text-base text-[#181D1A] leading-tight">
                        {v.name}
                      </h4>
                      {tender.revealed && v.isBest && (
                        <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                      )}
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#5B6760]">Harga</span>
                        <span className={`font-mono font-bold tabular-nums ${overBudget ? 'text-[#B91C1C]' : 'text-[#181D1A]'}`}>
                          Rp{v.priceJt} jt
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5B6760]">Lead Time</span>
                        <span className="font-mono font-bold tabular-nums text-[#181D1A]">{v.leadTimeDays} hari</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5B6760]">SLA</span>
                        <span className="font-mono font-bold tabular-nums text-[#181D1A]">{v.slaPercent}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5B6760]">Termin</span>
                        <span className="font-semibold text-[#181D1A]">{v.paymentTerm}</span>
                      </div>
                    </div>

                    <p className="mt-3 pt-2.5 border-t border-[#DCD4C1] text-xs text-[#39443E] leading-relaxed">
                      {tender.revealed ? v.outcomeText : v.note}
                    </p>
                  </div>

                  {!tender.revealed ? (
                    <button
                      disabled={!canPick}
                      onClick={() =>
                        onPickVendor(v.id, room.settings.playStyle === 'LOCAL' ? effectiveActorId || undefined : undefined)
                      }
                      className={`w-full py-2.5 rounded-lg text-sm font-bold transition-colors ${
                        isPicked
                          ? 'bg-[#0F766E] text-[#FCFBF7] cursor-default'
                          : canPick
                          ? 'bg-[#0E2F26] hover:bg-[#1C5242] text-[#FCFBF7] cursor-pointer'
                          : 'bg-[#ECE7DA] text-[#5B6760] cursor-default'
                      }`}
                    >
                      {isPicked ? 'Dipilih' : 'Pilih Vendor'}
                    </button>
                  ) : (
                    <div
                      className={`text-center font-mono text-sm font-bold tabular-nums py-1.5 rounded-lg ${
                        v.pointsReward > 0
                          ? 'bg-[#0E2F26]/10 text-[#15803D]'
                          : 'bg-[#B91C1C]/10 text-[#B91C1C]'
                      }`}
                    >
                      {v.pointsReward > 0 ? `+${v.pointsReward}` : v.pointsReward} poin
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-xs text-[#5B6760] flex items-center justify-between pt-1">
            <span>
              Terkumpul: <strong className="font-mono tabular-nums text-[#181D1A]">{Object.keys(tender.picks).length}/{room.players.length}</strong> penawaran tim
            </span>
            <span>Pilih berbasis TCO (harga + SLA + lead time + termin).</span>
          </div>
        </div>
      </div>
    </div>
  );
}
