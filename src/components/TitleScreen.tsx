import { useState } from 'react';
import { ArrowRight, BookOpen, Users, Wifi } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { extractRoomCode } from '../game/peerRoom';
import type { GameMode, PlayStyle } from '../game/types';
import { BrandLogo } from './BrandLogo';
import { QuickGuideModal } from './QuickGuideModal';

const SAVED_NAME_KEY = 'gaskeun_kpi_name';

interface TitleScreenProps {
  connected: boolean;
  busy?: boolean;
  error: string | null;
  initialRoomCode: string;
  onCreate: (name: string, playStyle: PlayStyle, mode: GameMode) => void;
  onJoin: (code: string, name: string) => void;
}

export function TitleScreen({ connected, busy = false, error, initialRoomCode, onCreate, onJoin }: TitleScreenProps) {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(SAVED_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [joinCode, setJoinCode] = useState(() => extractRoomCode(initialRoomCode));
  const [mode, setMode] = useState<GameMode>('INDIVIDUAL');
  const [showJoin, setShowJoin] = useState(Boolean(initialRoomCode));
  const [showGuide, setShowGuide] = useState(false);

  const effectiveName = name.trim() || 'Kapten Tim';
  const inviteMode = Boolean(initialRoomCode) && showJoin && joinCode.length === 4;

  const handleNameChange = (val: string) => {
    setName(val);
    try {
      localStorage.setItem(SAVED_NAME_KEY, val);
    } catch {
      // ignore storage errors
    }
  };

  const handleJoinCodeChange = (val: string) => {
    // Allow pasting full invite link or spaced code; automatically extract the 4-char code
    setJoinCode(extractRoomCode(val));
  };

  return (
    <div
      className="relative min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-8 overflow-hidden"
      style={{
        backgroundImage: `url(${ASSETS.heroBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Measured scrim keeping warm tabletop edges visible while guaranteeing 4.5:1+ center legibility */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#071D17]/78 via-[#0A241D]/74 to-[#071D17]/88" />

      <main className="relative z-10 w-full max-w-xl flex flex-col items-center text-center gap-5 sm:gap-6">
        {/* GASKEUN KPI Brand Lockup */}
        <div className="flex flex-col items-center gap-3">
          <BrandLogo size="lg" />

          <div>
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-[#FCFBF7] text-balance leading-[1.02] drop-shadow-md">
              GASKEUN KPI
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[#ECC062] tracking-wide mt-1.5">
              Kerja Pelan · Iya-in Aja
            </p>
            <p className="text-sm sm:text-base text-[#ECE7DA]/90 mt-2 max-w-md mx-auto">
              Kerja santai tapi poin tetap slay. Kuis kantor sampai info dunia, misi biar makin bestie — yang paling bawah siap kena tantangan.
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0A221B]/72 hover:bg-[#1C5242] border border-[#ECC062]/35 text-xs font-semibold text-[#ECC062] transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Panduan Singkat
            </button>
          </div>
        </div>

        {/* Clean Zero-Login Action Panel */}
        <div className="w-full max-w-md bg-[#0A221B]/88 border border-[#D99B26]/35 rounded-2xl p-5 sm:p-6 shadow-2xl flex flex-col gap-3.5 text-left">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="player-name" className="text-xs font-semibold text-[#ECC062]">
                Nama Panggilan
              </label>
              <span className="text-[11px] text-[#ECE7DA]/60">Tanpa login · Langsung gas</span>
            </div>
            <input
              id="player-name"
              type="text"
              maxLength={18}
              autoFocus={Boolean(initialRoomCode)}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (showJoin && joinCode.length === 4) {
                    onJoin(joinCode, effectiveName);
                  } else {
                    onCreate(effectiveName, 'LOCAL', mode);
                  }
                }
              }}
              placeholder="Mis. Dinda Ops"
              className="w-full px-4 py-3 rounded-xl bg-[#0E2F26] border border-[#F7F5EE]/22 text-sm text-[#FCFBF7] placeholder:text-[#F7F5EE]/40 focus:outline-none focus:border-[#ECC062]"
            />
          </div>

          {/* When opened from QR code / invite link, promote Join Room as effortless 1-tap primary action */}
          {inviteMode ? (
            <>
              <div className="p-3.5 rounded-xl bg-[#0E2F26] border border-[#ECC062]/45 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-[#ECC062] font-semibold">Undangan Room</div>
                  <div className="font-mono text-2xl font-extrabold tracking-[0.22em] text-[#FCFBF7] tabular-nums">
                    {joinCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowJoin(false)}
                  className="text-xs font-semibold text-[#ECE7DA]/70 hover:text-[#FCFBF7] underline cursor-pointer"
                >
                  Batal
                </button>
              </div>

              <button
                type="button"
                disabled={!connected || busy || joinCode.length < 4}
                onClick={() => onJoin(joinCode, effectiveName)}
                className="w-full py-3.5 px-4 rounded-xl font-display font-bold text-base bg-[#D99B26] hover:bg-[#ECC062] text-[#1A140A] flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                {busy ? `Menghubungkan ke ${joinCode}...` : `Gabung Room ${joinCode}`}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowJoin(false);
                  setJoinCode('');
                }}
                className="w-full text-center text-xs font-semibold text-[#ECE7DA]/70 hover:text-[#ECC062] py-1 cursor-pointer"
              >
                Atau bikin room sendiri
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 p-1 bg-[#0E2F26] rounded-xl border border-[#F7F5EE]/12">
                <button
                  type="button"
                  onClick={() => setMode('INDIVIDUAL')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'INDIVIDUAL' ? 'bg-[#D99B26] text-[#1A140A]' : 'text-[#F7F5EE]/75 hover:text-[#FCFBF7]'
                  }`}
                >
                  Individu
                </button>
                <button
                  type="button"
                  onClick={() => setMode('TEAM')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'TEAM' ? 'bg-[#D99B26] text-[#1A140A]' : 'text-[#F7F5EE]/75 hover:text-[#FCFBF7]'
                  }`}
                >
                  Mode Tim
                </button>
              </div>

              <button
                type="button"
                disabled={!connected || busy}
                onClick={() => onCreate(effectiveName, 'LOCAL', mode)}
                className="w-full py-3.5 px-4 rounded-xl font-display font-bold text-base bg-[#D99B26] hover:bg-[#ECC062] text-[#1A140A] flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                <Users className="w-4 h-4" />
                Main Bareng (1 Layar + Bot)
              </button>

              <button
                type="button"
                disabled={!connected || busy}
                onClick={() => onCreate(effectiveName, 'ONLINE', mode)}
                className="w-full py-3 px-4 rounded-xl font-display font-bold text-sm bg-[#1C5242] hover:bg-[#246652] border border-[#ECC062]/40 text-[#FCFBF7] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Wifi className="w-4 h-4 text-[#ECC062]" />
                {busy ? 'Menghubungkan Room...' : 'Buat Room Online (QR + Invite)'}
              </button>

              {/* Inline Join Room (accepts 4-char code OR pasted full invite link) */}
              <div className="pt-2 border-t border-[#F7F5EE]/12">
                {!showJoin ? (
                  <button
                    type="button"
                    onClick={() => setShowJoin(true)}
                    className="w-full text-center text-xs font-semibold text-[#ECC062] hover:underline py-1 cursor-pointer"
                  >
                    Punya kode / link room teman? Gabung di sini
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => handleJoinCodeChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinCode.length === 4 && !busy) {
                          onJoin(joinCode, effectiveName);
                        }
                      }}
                      placeholder="KODE"
                      className="w-32 px-3 py-2.5 rounded-xl bg-[#0E2F26] border border-[#F7F5EE]/22 font-mono text-sm font-bold tracking-widest text-center text-[#ECC062] placeholder:text-[#F7F5EE]/35 focus:outline-none focus:border-[#ECC062]"
                    />
                    <button
                      type="button"
                      disabled={!connected || busy || joinCode.length < 4}
                      onClick={() => onJoin(joinCode, effectiveName)}
                      className="flex-1 py-2.5 px-4 rounded-xl font-bold text-sm bg-[#F7F5EE] hover:bg-[#FFFFFF] text-[#0E2F26] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                    >
                      {busy ? 'Masuk...' : 'Gabung'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {error && (
            <p className="text-xs font-medium text-[#FCA5A5] text-center leading-relaxed">{error}</p>
          )}
        </div>

        {/* Single flat control-hint line */}
        <p className="text-xs text-[#ECE7DA]/75 tracking-wide">
          Space Lempar Dadu · 1–4 Pilih Jawaban · Enter Lanjut
        </p>
      </main>

      <QuickGuideModal open={showGuide} onClose={() => setShowGuide(false)} />
    </div>
  );
}
