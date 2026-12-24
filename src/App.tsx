import { useEffect, useRef, useState } from 'react';
import { LogOut, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ActionModals } from './components/ActionModals';
import { BoardView } from './components/BoardView';
import { BrandLogo } from './components/BrandLogo';
import { ChallengeWheel } from './components/ChallengeWheel';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { LobbyView } from './components/LobbyView';
import { PodiumView } from './components/PodiumView';
import { QuizModal } from './components/QuizModal';
import { TenderModal } from './components/TenderModal';
import { TitleScreen } from './components/TitleScreen';
import { ASSETS } from './game/assets';
import { sound } from './game/sound';
import { useGameSocket } from './game/useGameSocket';

export default function App() {
  const { connected, busy, roomState, playerId, error, createRoom, joinRoom, leaveRoom, actions } = useGameSocket();
  const [muted, setMuted] = useState(false);
  const initialRoomCode = new URLSearchParams(window.location.search).get('room')?.toUpperCase() || '';

  const prevPhaseRef = useRef<string | null>(null);
  const prevPosRef = useRef<number | null>(null);

  const toggleMute = () => {
    setMuted(sound.toggleMute());
  };

  // Trigger procedural Web Audio cues on state transitions
  useEffect(() => {
    if (!roomState) return;
    const prevPhase = prevPhaseRef.current;
    const phase = roomState.phase;
    const active = roomState.players[roomState.activePlayerIndex];

    if (prevPhase !== phase) {
      if (phase === 'ROLLING') sound.diceRoll();
      else if (phase === 'TILE_QUIZ' || phase === 'BLITZ_QUIZ') sound.tick();
      else if (phase === 'TILE_AUDIT') sound.alert();
      else if (phase === 'TILE_TENDER') sound.coin();
      else if (phase === 'FINAL_PODIUM') sound.fanfare();
      prevPhaseRef.current = phase;
    }

    if (phase === 'ROLLING' && active) {
      if (prevPosRef.current !== active.position) {
        sound.step();
        prevPosRef.current = active.position;
      }
    } else {
      prevPosRef.current = active?.position ?? null;
    }
  }, [roomState]);

  // Global keyboard shortcuts (Space to roll, Enter/Space to continue results)
  useEffect(() => {
    if (!roomState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (roomState.phase === 'TURN_WAIT' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        actions.rollDice();
      } else if ((roomState.phase === 'TILE_RESULT' || roomState.phase === 'BLITZ_RESULT') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        actions.continueGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [roomState, actions]);

  // Screen 1: Title Screen
  if (!roomState) {
    return (
      <TitleScreen
        connected={connected}
        busy={busy}
        error={error}
        initialRoomCode={initialRoomCode}
        onCreate={createRoom}
        onJoin={joinRoom}
      />
    );
  }

  // Screen 2: Lobby
  if (roomState.phase === 'LOBBY') {
    return (
      <LobbyView
        room={roomState}
        myPlayerId={playerId}
        muted={muted}
        onToggleMute={toggleMute}
        onLeave={leaveRoom}
        actions={actions}
      />
    );
  }

  // Screen 3: Final Podium
  if (roomState.phase === 'FINAL_PODIUM') {
    return (
      <PodiumView
        room={roomState}
        onOpenWheel={() => {
          sound.click();
          actions.openWheel();
        }}
        onReset={() => {
          sound.click();
          actions.resetRoom();
        }}
      />
    );
  }

  // Screen 4: Challenge Spin Wheel for Bottom-Ranked Player
  if (roomState.phase === 'FINAL_WHEEL') {
    return (
      <ChallengeWheel
        room={roomState}
        onSpin={() => {
          sound.click();
          actions.spinWheel();
        }}
        onComplete={() => {
          sound.fanfare();
          actions.completeWheel();
        }}
        onReset={() => {
          sound.click();
          actions.resetRoom();
        }}
      />
    );
  }

  // Screen 5: Active Tabletop Playfield + Live Leaderboard
  return (
    <div
      className="min-h-screen w-full flex flex-col overflow-hidden"
      style={{
        backgroundImage: `linear-gradient(rgba(10,34,27,0.86), rgba(10,34,27,0.92)), url(${ASSETS.feltBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Compact Game Perimeter Bar (low occlusion) */}
      <header className="w-full px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 border-b border-[#F7F5EE]/10 bg-[#071D17]/65">
        <div className="flex items-center gap-2 min-w-0">
          <BrandLogo size="sm" />
          <span className="font-display font-extrabold text-base sm:text-lg text-[#FCFBF7] whitespace-nowrap">
            GASKEUN KPI
          </span>
          <span className="text-[#F7F5EE]/30">·</span>
          <span className="font-mono text-xs font-semibold text-[#ECC062] tabular-nums whitespace-nowrap">
            {roomState.code}
          </span>
          <span className="hidden sm:inline text-[#F7F5EE]/30">·</span>
          <span className="hidden sm:inline text-xs text-[#F7F5EE]/70 truncate">
            Ronde {roomState.round}/{roomState.settings.totalRounds}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
            className="p-2 rounded-lg bg-[#0E2F26] border border-[#F7F5EE]/14 text-[#F7F5EE]/85 hover:text-[#FCFBF7] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => {
              sound.click();
              actions.resetRoom();
            }}
            aria-label="Ulangi dari lobi"
            className="p-2 rounded-lg bg-[#0E2F26] border border-[#F7F5EE]/14 text-[#F7F5EE]/85 hover:text-[#ECC062] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={leaveRoom}
            aria-label="Keluar room"
            className="p-2 rounded-lg bg-[#0E2F26] border border-[#F7F5EE]/14 text-[#F7F5EE]/85 hover:text-[#FCA5A5] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Playfield + Live Side Leaderboard */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 sm:p-4 items-stretch min-h-0">
        <div className="lg:col-span-8 xl:col-span-9 flex items-center justify-center min-h-[380px]">
          <BoardView
            room={roomState}
            myPlayerId={playerId}
            onRoll={() => {
              sound.click();
              actions.rollDice();
            }}
            onUsePowerUp={(p) => {
              sound.coin();
              actions.usePowerUp(p);
            }}
          />
        </div>

        <div className="lg:col-span-4 xl:col-span-3 min-h-[260px] max-h-[760px]">
          <LeaderboardPanel room={roomState} myPlayerId={playerId} />
        </div>
      </main>

      {/* Interactive Modals */}
      {(roomState.phase === 'TILE_QUIZ' || roomState.phase === 'BLITZ_QUIZ') && (
        <QuizModal
          room={roomState}
          myPlayerId={playerId}
          onAnswer={(choiceIdx, actorId) => {
            const isCorrect = choiceIdx === roomState.activeQuiz?.question.correctIndex;
            if (roomState.phase === 'TILE_QUIZ') {
              if (isCorrect) sound.correct();
              else sound.wrong();
            } else {
              sound.click();
            }
            actions.answerQuiz(choiceIdx, actorId);
          }}
        />
      )}

      {roomState.phase === 'TILE_TENDER' && (
        <TenderModal
          room={roomState}
          myPlayerId={playerId}
          onPickVendor={(vendorId, actorId) => {
            sound.click();
            actions.pickTender(vendorId, actorId);
          }}
        />
      )}

      <ActionModals
        room={roomState}
        myPlayerId={playerId}
        onAnswerAudit={(choiceIdx) => {
          const ok = choiceIdx === roomState.activeAudit?.verificationQuestion.correctIndex;
          if (ok) sound.correct();
          else sound.wrong();
          actions.answerAudit(choiceIdx);
        }}
        onPickReimburse={(cardId) => {
          sound.coin();
          actions.pickReimburse(cardId);
        }}
        onResolveChallenge={(done) => {
          if (done) sound.correct();
          else sound.wrong();
          actions.resolveChallenge(done);
        }}
        onContinue={() => {
          sound.click();
          actions.continueGame();
        }}
      />
    </div>
  );
}
