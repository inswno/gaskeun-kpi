import { useEffect, useState } from 'react';
import { BookOpen, Bot, Check, Copy, LogOut, Play, Plus, Trash2, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { TEAMS } from '../game/board';
import { ALL_QUIZ_CATEGORY_IDS, CORE_QUIZ_CATEGORY_IDS, getCategoryMeta, QUIZ_CATEGORIES } from '../game/data';
import type { QuizCategory, RoomSettings, RoomState } from '../game/types';
import { BrandLogo } from './BrandLogo';
import { PlayerToken } from './PlayerToken';
import { QuickGuideModal } from './QuickGuideModal';

interface LobbyViewProps {
  room: RoomState;
  myPlayerId: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onLeave: () => void;
  actions: {
    addPlayer: (name: string, isBot: boolean) => void;
    removePlayer: (id: string) => void;
    setTeam: (playerId: string, teamId: string) => void;
    updateSettings: (settings: Partial<RoomSettings>) => void;
    startGame: () => void;
  };
}

export function LobbyView({ room, myPlayerId, muted, onToggleMute, onLeave, actions }: LobbyViewProps) {
  const [newName, setNewName] = useState('');
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'RULES' | 'CATEGORIES' | 'REWARDS' | 'CHALLENGES'>('RULES');
  const [newChallenge, setNewChallenge] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [rewardsDraft, setRewardsDraft] = useState<[string, string, string]>(room.settings.rewards);

  const me = room.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const selectedCats: QuizCategory[] =
    room.settings.selectedCategories?.length > 0
      ? room.settings.selectedCategories
      : ALL_QUIZ_CATEGORY_IDS;

  useEffect(() => {
    setRewardsDraft(room.settings.rewards);
  }, [room.settings.rewards]);

  const toggleCategory = (catId: QuizCategory) => {
    if (!isHost) return;
    const exists = selectedCats.includes(catId);
    if (exists) {
      if (selectedCats.length <= 1) return; // keep at least 1 category active
      actions.updateSettings({ selectedCategories: selectedCats.filter((id) => id !== catId) });
    } else {
      actions.updateSettings({ selectedCategories: [...selectedCats, catId] });
    }
  };

  const copyInvite = async () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleAddHuman = () => {
    if (!newName.trim()) return;
    actions.addPlayer(newName.trim(), false);
    setNewName('');
  };

  const saveRewards = () => {
    actions.updateSettings({ rewards: rewardsDraft });
  };

  const addChallengeItem = () => {
    const txt = newChallenge.trim();
    if (!txt) return;
    actions.updateSettings({ challenges: [txt, ...room.settings.challenges].slice(0, 18) });
    setNewChallenge('');
  };

  const removeChallengeItem = (idx: number) => {
    if (room.settings.challenges.length <= 3) return;
    const next = room.settings.challenges.filter((_, i) => i !== idx);
    actions.updateSettings({ challenges: next });
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col p-4 sm:p-6 lg:p-8"
      style={{
        backgroundImage: `linear-gradient(rgba(10,34,27,0.88), rgba(14,47,38,0.92)), url(${ASSETS.feltBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Clean top bar */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 pb-5 border-b border-[#F7F5EE]/12">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <BrandLogo size="sm" />
          <h1 className="font-display text-xl sm:text-3xl font-extrabold text-[#FCFBF7] tracking-tight whitespace-nowrap">
            GASKEUN KPI
          </h1>
          <span className="hidden sm:inline text-[#F7F5EE]/35">·</span>
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline text-xs text-[#F7F5EE]/65">Kode Room</span>
            <span className="font-mono text-base sm:text-lg font-bold text-[#ECC062] tracking-widest tabular-nums">
              {room.code}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowGuide(true)}
            aria-label="Panduan singkat"
            title="Panduan Singkat"
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#0A221B]/80 hover:bg-[#1C5242] border border-[#F7F5EE]/15 text-[#ECC062] flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Panduan</span>
          </button>
          <button
            onClick={copyInvite}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1C5242] hover:bg-[#246652] text-[#FCFBF7] border border-[#ECC062]/30 flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#6EE7B7]" /> : <Copy className="w-3.5 h-3.5 text-[#ECC062]" />}
            {copied ? 'Link Disalin' : 'Salin Link'}
          </button>
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
            className="p-2 rounded-lg bg-[#0A221B]/80 border border-[#F7F5EE]/15 text-[#F7F5EE]/80 hover:text-[#FCFBF7] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onLeave}
            aria-label="Keluar room"
            className="p-2 rounded-lg bg-[#0A221B]/80 border border-[#F7F5EE]/15 text-[#F7F5EE]/80 hover:text-[#FCA5A5] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main 2-column Lobby */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 flex-1 items-stretch">
        {/* Left: Players & Roster */}
        <section className="lg:col-span-7 bg-[#0A221B]/85 border border-[#D99B26]/22 rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#ECC062]" />
              <h2 className="font-display font-bold text-lg text-[#FCFBF7]">
                Daftar Pemain ({room.players.length}/8)
              </h2>
            </div>
            <span className="text-xs text-[#F7F5EE]/65">
              {room.settings.playStyle === 'LOCAL' ? 'Mode 1 Layar' : 'Online Multi-Perangkat'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {room.players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0E2F26]/90 border border-[#F7F5EE]/10"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerToken player={p} size="md" active={p.isHost} />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#FCFBF7] truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-[#F7F5EE]/60 flex items-center gap-1.5">
                      <span>{p.isHost ? 'Host' : p.isBot ? 'Rekan Bot' : 'Pemain'}</span>
                      {room.settings.mode === 'TEAM' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <select
                            value={p.teamId}
                            disabled={!isHost && p.id !== myPlayerId}
                            onChange={(e) => actions.setTeam(p.id, e.target.value)}
                            className="bg-transparent text-[#ECC062] font-semibold focus:outline-none cursor-pointer"
                          >
                            {TEAMS.map((t) => (
                              <option key={t.id} value={t.id} className="bg-[#0E2F26] text-[#FCFBF7]">
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {isHost && !p.isHost && (
                  <button
                    onClick={() => actions.removePlayer(p.id)}
                    aria-label={`Hapus ${p.name}`}
                    className="p-1.5 rounded-lg text-[#F7F5EE]/45 hover:text-[#FCA5A5] hover:bg-[#B91C1C]/20 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {isHost && room.players.length < 8 && (
            <div className="mt-auto pt-3 border-t border-[#F7F5EE]/10 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newName}
                maxLength={18}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddHuman()}
                placeholder="Tambah nama teman..."
                className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-lg bg-[#0E2F26] border border-[#F7F5EE]/18 text-sm text-[#FCFBF7] placeholder:text-[#F7F5EE]/40 focus:outline-none focus:border-[#ECC062]"
              />
              <button
                onClick={handleAddHuman}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#1C5242] hover:bg-[#246652] text-[#FCFBF7] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Tambah
              </button>
              <button
                onClick={() => actions.addPlayer('', true)}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#0E2F26] hover:bg-[#1C5242] border border-[#F7F5EE]/18 text-[#ECC062] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Bot className="w-4 h-4" />
                + Bot
              </button>
            </div>
          )}
        </section>

        {/* Right: Settings, Rewards, Challenges */}
        <section className="lg:col-span-5 bg-[#F7F5EE] text-[#181D1A] rounded-2xl p-5 flex flex-col gap-4 border-2 border-[#DCD4C1]">
          <div className="flex items-center gap-1 p-1 bg-[#ECE7DA] rounded-xl">
            <button
              onClick={() => setTab('RULES')}
              className={`flex-1 py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'RULES' ? 'bg-[#FCFBF7] text-[#181D1A] shadow-sm' : 'text-[#5B6760] hover:text-[#181D1A]'
              }`}
            >
              Aturan
            </button>
            <button
              onClick={() => setTab('CATEGORIES')}
              className={`flex-1 py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'CATEGORIES' ? 'bg-[#FCFBF7] text-[#181D1A] shadow-sm' : 'text-[#5B6760] hover:text-[#181D1A]'
              }`}
            >
              Kategori ({selectedCats.length})
            </button>
            <button
              onClick={() => setTab('REWARDS')}
              className={`flex-1 py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'REWARDS' ? 'bg-[#FCFBF7] text-[#181D1A] shadow-sm' : 'text-[#5B6760] hover:text-[#181D1A]'
              }`}
            >
              Hadiah
            </button>
            <button
              onClick={() => setTab('CHALLENGES')}
              className={`flex-1 py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'CHALLENGES' ? 'bg-[#FCFBF7] text-[#181D1A] shadow-sm' : 'text-[#5B6760] hover:text-[#181D1A]'
              }`}
            >
              Tantangan
            </button>
          </div>

          {tab === 'RULES' && (
            <div className="flex flex-col gap-4 flex-1">
              <div>
                <div className="text-xs font-bold text-[#5B6760] mb-1.5">Mode Kompetisi</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['INDIVIDUAL', 'TEAM'] as const).map((m) => (
                    <button
                      key={m}
                      disabled={!isHost}
                      onClick={() => actions.updateSettings({ mode: m })}
                      className={`py-2.5 px-3 rounded-lg text-sm font-bold border transition-colors cursor-pointer ${
                        room.settings.mode === m
                          ? 'bg-[#0E2F26] text-[#FCFBF7] border-[#0E2F26]'
                          : 'bg-[#FCFBF7] text-[#39443E] border-[#DCD4C1] hover:border-[#0E2F26]/40'
                      } disabled:opacity-65`}
                    >
                      {m === 'INDIVIDUAL' ? 'Individu' : 'Mode Tim'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#5B6760] mb-1.5">Jumlah Ronde</div>
                <div className="grid grid-cols-4 gap-2">
                  {[4, 6, 10, 14].map((r) => (
                    <button
                      key={r}
                      disabled={!isHost}
                      onClick={() => actions.updateSettings({ totalRounds: r })}
                      className={`py-2 rounded-lg font-mono text-sm font-bold border transition-colors cursor-pointer tabular-nums ${
                        room.settings.totalRounds === r
                          ? 'bg-[#D99B26] text-[#1A140A] border-[#B87D16]'
                          : 'bg-[#FCFBF7] text-[#39443E] border-[#DCD4C1] hover:border-[#B87D16]/60'
                      } disabled:opacity-65`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FCFBF7] border border-[#DCD4C1] flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0E2F26]">
                    Kategori Aktif ({selectedCats.length}/{QUIZ_CATEGORIES.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('CATEGORIES')}
                    className="text-xs font-bold text-[#B87D16] hover:underline cursor-pointer"
                  >
                    {isHost ? 'Pilih Kategori →' : 'Lihat →'}
                  </button>
                </div>
                <p className="text-xs text-[#39443E] leading-relaxed">
                  {selectedCats.map((id) => getCategoryMeta(id).shortLabel).join(' · ')}
                </p>
              </div>

              <div className="pt-2 border-t border-[#DCD4C1] text-xs text-[#39443E] leading-relaxed space-y-1.5 text-justify">
                <p><strong>Lempar dadu & jelajahi 24 petak:</strong> Kuis dari kategori pilihan host, Lelang Tender Kilat, Audit Mendadak, Kartu Klaim, dan Misi Kedekatan Tim.</p>
                <p><strong>Kuis Rebutan Serentak</strong> muncul tiap akhir ronde, plus urutan main otomatis diacak begitu game dimulai biar adil no debat.</p>
              </div>
            </div>
          )}

          {tab === 'CATEGORIES' && (
            <div className="flex flex-col gap-2.5 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#5B6760]">
                  Pilih kategori soal (minimal 1)
                </span>
                {isHost && (
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => actions.updateSettings({ selectedCategories: [...ALL_QUIZ_CATEGORY_IDS] })}
                      className="text-[#0E2F26] hover:underline cursor-pointer"
                    >
                      Semua
                    </button>
                    <span className="text-[#DCD4C1]">|</span>
                    <button
                      type="button"
                      onClick={() => actions.updateSettings({ selectedCategories: [...CORE_QUIZ_CATEGORY_IDS] })}
                      className="text-[#B87D16] hover:underline cursor-pointer"
                    >
                      Inti (5)
                    </button>
                  </div>
                )}
              </div>

              <div className="overflow-y-auto max-h-[250px] space-y-2 pr-1">
                {QUIZ_CATEGORIES.map((cat) => {
                  const active = selectedCats.includes(cat.id);
                  const lockedLast = active && selectedCats.length <= 1;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={!isHost || lockedLast}
                      onClick={() => toggleCategory(cat.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-2.5 ${
                        active
                          ? 'bg-[#0E2F26] text-[#FCFBF7] border-[#0E2F26] shadow-sm'
                          : 'bg-[#FCFBF7] text-[#39443E] border-[#DCD4C1] hover:border-[#0E2F26]/40'
                      } ${isHost && !lockedLast ? 'cursor-pointer' : 'cursor-default'} disabled:opacity-90`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded-md flex items-center justify-center shrink-0 border ${
                          active
                            ? 'bg-[#D99B26] border-[#D99B26] text-[#1A140A]'
                            : 'border-[#B8C0BA] bg-transparent'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-snug">{cat.label}</div>
                        <div className={`text-[11px] leading-snug mt-0.5 ${active ? 'text-[#ECE7DA]/80' : 'text-[#5B6760]'}`}>
                          {cat.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#5B6760] mt-auto">
                Lelang Tender Kilat tetap selalu aktif di papan.
              </p>
            </div>
          )}

          {tab === 'REWARDS' && (
            <div className="flex flex-col gap-3 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#5B6760]">
                <Trophy className="w-4 h-4 text-[#B87D16]" />
                Hadiah Pemenang (bisa diedit host)
              </div>
              {([0, 1, 2] as const).map((rank) => (
                <div key={rank}>
                  <label className="text-xs font-semibold text-[#39443E]">Juara {rank + 1}</label>
                  <input
                    type="text"
                    disabled={!isHost}
                    value={rewardsDraft[rank]}
                    onChange={(e) => {
                      const next = [...rewardsDraft] as [string, string, string];
                      next[rank] = e.target.value;
                      setRewardsDraft(next);
                    }}
                    onBlur={saveRewards}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[#FCFBF7] border border-[#DCD4C1] text-sm text-[#181D1A] focus:outline-none focus:border-[#0E2F26] disabled:opacity-75"
                  />
                </div>
              ))}
              {isHost && (
                <button
                  onClick={saveRewards}
                  className="self-start px-4 py-2 rounded-lg text-xs font-bold bg-[#0E2F26] text-[#FCFBF7] hover:bg-[#1C5242] cursor-pointer"
                >
                  Simpan Hadiah
                </button>
              )}
            </div>
          )}

          {tab === 'CHALLENGES' && (
            <div className="flex flex-col gap-2.5 flex-1 max-h-[260px]">
              {isHost && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newChallenge}
                    onChange={(e) => setNewChallenge(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addChallengeItem()}
                    placeholder="Tambah tantangan lucu..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#FCFBF7] border border-[#DCD4C1] text-xs text-[#181D1A] focus:outline-none focus:border-[#0E2F26]"
                  />
                  <button
                    onClick={addChallengeItem}
                    className="px-3 py-2 rounded-lg text-xs font-bold bg-[#0E2F26] text-[#FCFBF7] cursor-pointer"
                  >
                    +
                  </button>
                </div>
              )}
              <div className="overflow-y-auto flex-1 space-y-1.5 pr-1">
                {room.settings.challenges.map((ch, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-[#FCFBF7] border border-[#ECE7DA] text-xs text-[#39443E]">
                    <span>{ch}</span>
                    {isHost && (
                      <button
                        onClick={() => removeChallengeItem(idx)}
                        className="text-[#5B6760] hover:text-[#B91C1C] shrink-0 cursor-pointer"
                        aria-label="Hapus tantangan"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={actions.startGame}
            disabled={!isHost}
            className={`mt-auto w-full py-3.5 rounded-xl font-display font-bold text-base flex items-center justify-center gap-2 transition-all ${
              isHost
                ? 'bg-[#D99B26] hover:bg-[#ECC062] text-[#1A140A] shadow-md cursor-pointer active:scale-[0.98]'
                : 'bg-[#ECE7DA] text-[#5B6760] cursor-default'
            }`}
          >
            <Play className="w-5 h-5 fill-current" />
            {isHost ? 'Mulai Permainan' : 'Menunggu Host Memulai...'}
          </button>
        </section>
      </div>

      <QuickGuideModal open={showGuide} onClose={() => setShowGuide(false)} />
    </div>
  );
}
