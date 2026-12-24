import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { BOARD_SIZE, BOARD_TILES, BOT_NAMES, PLAYER_COLORS, TEAMS, TOKEN_SHAPES } from './src/game/board.ts';
import {
  ALL_QUIZ_CATEGORY_IDS,
  AUDIT_PROMPTS,
  DEFAULT_CHALLENGES,
  DEFAULT_REWARDS,
  getCategoryMeta,
  QUIZ_BANK,
  REIMBURSE_CARDS,
  shuffle,
  TENDER_SCENARIOS,
} from './src/game/data.ts';
import type {
  GameMode,
  PlayerState,
  PlayStyle,
  PowerUpType,
  QuizCategory,
  QuizQuestion,
  RoomSettings,
  RoomState,
  TenderScenario,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface RoomInternal {
  state: RoomState;
  sockets: Map<string, Set<WebSocket>>; // playerId -> connected sockets (empty key for spectators)
  usedQuestionIds: Set<string>;
  usedTenderIds: Set<string>;
  timers: Set<NodeJS.Timeout>;
  botTurnToken: number;
}

const rooms = new Map<string, RoomInternal>();

function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}

function addLog(room: RoomInternal, text: string, tone: 'neutral' | 'good' | 'warn' | 'bad' = 'neutral'): void {
  room.state.eventLog.unshift({
    id: makeId('log'),
    text,
    tone,
    timestamp: Date.now(),
  });
  if (room.state.eventLog.length > 25) {
    room.state.eventLog = room.state.eventLog.slice(0, 25);
  }
}

function broadcast(room: RoomInternal): void {
  room.state.serverTimeMs = Date.now();
  const payload = JSON.stringify({ type: 'room:state', state: room.state });
  for (const wsSet of room.sockets.values()) {
    for (const ws of wsSet) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }
}

function sendJson(ws: WebSocket, msg: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function schedule(room: RoomInternal, fn: () => void, delayMs: number): NodeJS.Timeout {
  const t = setTimeout(() => {
    room.timers.delete(t);
    if (!rooms.has(room.state.code)) return;
    fn();
  }, delayMs);
  room.timers.add(t);
  return t;
}

function clearAllTimers(room: RoomInternal): void {
  for (const t of room.timers) {
    clearTimeout(t);
  }
  room.timers.clear();
}

function getActivePlayer(room: RoomInternal): PlayerState | undefined {
  return room.state.players[room.state.activePlayerIndex];
}

function pickQuestion(room: RoomInternal, preferredCategory?: QuizCategory): QuizQuestion {
  const allowed =
    room.state.settings.selectedCategories.length > 0
      ? room.state.settings.selectedCategories
      : ALL_QUIZ_CATEGORY_IDS;
  const targetPool =
    preferredCategory && allowed.includes(preferredCategory)
      ? QUIZ_BANK.filter((q) => q.category === preferredCategory)
      : QUIZ_BANK.filter((q) => allowed.includes(q.category));
  const pool = targetPool.length > 0 ? targetPool : QUIZ_BANK;
  let unused = pool.filter((q) => !room.usedQuestionIds.has(q.id));
  if (unused.length === 0) {
    for (const q of pool) room.usedQuestionIds.delete(q.id);
    unused = pool;
  }
  const picked = unused[Math.floor(Math.random() * unused.length)];
  room.usedQuestionIds.add(picked.id);
  return picked;
}

function pickTender(room: RoomInternal): TenderScenario {
  let unused = TENDER_SCENARIOS.filter((t) => !room.usedTenderIds.has(t.id));
  if (unused.length === 0) {
    room.usedTenderIds.clear();
    unused = TENDER_SCENARIOS;
  }
  const picked = unused[Math.floor(Math.random() * unused.length)];
  room.usedTenderIds.add(picked.id);
  return picked;
}

function createPlayer(
  name: string,
  index: number,
  options: { isHost?: boolean; isBot?: boolean; teamId?: string; id?: string } = {}
): PlayerState {
  return {
    id: options.id || makeId('p'),
    name: name.trim().slice(0, 18) || `Pemain ${index + 1}`,
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    tokenShape: TOKEN_SHAPES[index % TOKEN_SHAPES.length],
    teamId: options.teamId || TEAMS[index % TEAMS.length].id,
    isHost: Boolean(options.isHost),
    isBot: Boolean(options.isBot),
    connected: true,
    position: 0,
    score: 500, // Modal awal kas!
    streak: 0,
    redemptionActive: false,
    powerUps: [],
    stats: {
      correctAnswers: 0,
      totalQuestions: 0,
      tendersWon: 0,
      auditsDodged: 0,
      challengesCompleted: 0,
      cashEarned: 500,
      maxStreak: 0,
    },
    lastDelta: 0,
  };
}

function createRoom(hostName: string, playStyle: PlayStyle, mode: GameMode): { room: RoomInternal; host: PlayerState } {
  const code = makeRoomCode();
  const host = createPlayer(hostName || 'Kapten Tim', 0, { isHost: true, teamId: TEAMS[0].id });
  const settings: RoomSettings = {
    mode,
    playStyle,
    totalRounds: 6,
    selectedCategories: [...ALL_QUIZ_CATEGORY_IDS],
    rewards: [...DEFAULT_REWARDS] as [string, string, string],
    challenges: [...DEFAULT_CHALLENGES],
    quizTimerSec: 18,
  };

  const state: RoomState = {
    code,
    createdAt: Date.now(),
    phase: 'LOBBY',
    round: 1,
    activePlayerIndex: 0,
    settings,
    players: [host],
    lastDice: null,
    usedPowerUpThisTurn: null,
    activeQuiz: null,
    activeTender: null,
    activeReimburse: null,
    activeAudit: null,
    activeChallenge: null,
    resultSummary: null,
    wheel: null,
    eventLog: [],
    serverTimeMs: Date.now(),
  };

  const room: RoomInternal = {
    state,
    sockets: new Map(),
    usedQuestionIds: new Set(),
    usedTenderIds: new Set(),
    timers: new Set(),
    botTurnToken: 0,
  };

  addLog(room, `${host.name} membuka meja GASKEUN KPI (${code}).`, 'good');
  rooms.set(code, room);
  return { room, host };
}

function getRankedPlayers(players: PlayerState[]): PlayerState[] {
  return [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.stats.correctAnswers - a.stats.correctAnswers;
  });
}

function assignFinalTitles(room: RoomInternal): void {
  const ranked = getRankedPlayers(room.state.players);
  if (ranked.length === 0) return;

  const usedTitles = new Set<string>();
  const topScorer = ranked[0];
  topScorer.earnedTitle = 'CEO Vibes';
  usedTitles.add(topScorer.id);

  const tenderKing = [...room.state.players].sort((a, b) => b.stats.tendersWon - a.stats.tendersWon)[0];
  if (tenderKing && tenderKing.stats.tendersWon > 0 && !usedTitles.has(tenderKing.id)) {
    tenderKing.earnedTitle = 'Sultan Tender';
    usedTitles.add(tenderKing.id);
  }

  const auditHero = [...room.state.players].sort((a, b) => b.stats.auditsDodged - a.stats.auditsDodged)[0];
  if (auditHero && auditHero.stats.auditsDodged > 0 && !usedTitles.has(auditHero.id)) {
    auditHero.earnedTitle = 'Anti Audit Club';
    usedTitles.add(auditHero.id);
  }

  const quizWhiz = [...room.state.players].sort((a, b) => b.stats.correctAnswers - a.stats.correctAnswers)[0];
  if (quizWhiz && quizWhiz.stats.correctAnswers > 0 && !usedTitles.has(quizWhiz.id)) {
    quizWhiz.earnedTitle = 'Main Character';
    usedTitles.add(quizWhiz.id);
  }

  const bottom = ranked[ranked.length - 1];
  if (bottom && !usedTitles.has(bottom.id)) {
    bottom.earnedTitle = 'Kandidat Comeback';
    usedTitles.add(bottom.id);
  }

  for (const p of room.state.players) {
    if (!p.earnedTitle) p.earnedTitle = 'Bestie Tim';
  }
}

function addScore(player: PlayerState, delta: number): void {
  player.score = Math.max(0, player.score + delta);
  player.lastDelta = delta;
  if (delta > 0) {
    player.stats.cashEarned += delta;
  }
}

function determineNextAfterTile(room: RoomInternal): 'NEXT_TURN' | 'START_BLITZ' | 'FINISH_GAME' {
  const isLastPlayerInRound = room.state.activePlayerIndex >= room.state.players.length - 1;
  if (!isLastPlayerInRound) return 'NEXT_TURN';
  if (room.state.round >= room.state.settings.totalRounds) return 'FINISH_GAME';
  return 'START_BLITZ';
}

function maybeScheduleBotTurn(room: RoomInternal): void {
  const token = ++room.botTurnToken;
  const active = getActivePlayer(room);

  if (room.state.phase === 'TURN_WAIT' && active?.isBot) {
    schedule(
      room,
      () => {
        if (token !== room.botTurnToken || room.state.phase !== 'TURN_WAIT') return;
        // Bot occasionally uses a power-up
        if (active.powerUps.includes('DADU_X2')) {
          usePowerUp(room, active.id, 'DADU_X2');
        }
        handleRollDice(room, active.id);
      },
      1150
    );
  } else if (room.state.phase === 'TILE_QUIZ' && room.state.activeQuiz) {
    const q = room.state.activeQuiz;
    const target = room.state.players.find((p) => p.id === q.targetPlayerId);
    if (target?.isBot && !q.answers[target.id]) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== 'TILE_QUIZ' || !room.state.activeQuiz) return;
          const isSmart = Math.random() < 0.68;
          const choice = isSmart
            ? q.question.correctIndex
            : [0, 1, 2, 3].filter((i) => i !== q.question.correctIndex)[Math.floor(Math.random() * 3)];
          handleQuizAnswer(room, target.id, choice);
        },
        1400 + Math.floor(Math.random() * 1400)
      );
    }
  } else if (room.state.phase === 'TILE_TENDER' && room.state.activeTender) {
    for (const p of room.state.players) {
      if (p.isBot && !room.state.activeTender.picks[p.id]) {
        schedule(
          room,
          () => {
            if (room.state.phase !== 'TILE_TENDER' || !room.state.activeTender) return;
            const vendors = room.state.activeTender.scenario.vendors;
            const pickBest = Math.random() < 0.55;
            const vendor = pickBest
              ? vendors.find((v) => v.isBest) || vendors[0]
              : vendors[Math.floor(Math.random() * vendors.length)];
            handleTenderPick(room, p.id, vendor.id);
          },
          1200 + Math.floor(Math.random() * 2200)
        );
      }
    }
  } else if (room.state.phase === 'TILE_REIMBURSE' && room.state.activeReimburse) {
    const p = room.state.players.find((x) => x.id === room.state.activeReimburse?.playerId);
    if (p?.isBot) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== 'TILE_REIMBURSE' || !room.state.activeReimburse) return;
          const choices = room.state.activeReimburse.choices;
          const pick = choices[Math.floor(Math.random() * choices.length)];
          handleReimbursePick(room, p.id, pick.id);
        },
        1300
      );
    }
  } else if (room.state.phase === 'TILE_AUDIT' && room.state.activeAudit) {
    const p = room.state.players.find((x) => x.id === room.state.activeAudit?.playerId);
    if (p?.isBot) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== 'TILE_AUDIT' || !room.state.activeAudit) return;
          const smart = Math.random() < 0.65;
          const ans = smart
            ? room.state.activeAudit.verificationQuestion.correctIndex
            : (room.state.activeAudit.verificationQuestion.correctIndex + 1) % 4;
          handleAuditAnswer(room, p.id, ans);
        },
        1500
      );
    }
  } else if (room.state.phase === 'TILE_CHALLENGE' && room.state.activeChallenge) {
    const p = room.state.players.find((x) => x.id === room.state.activeChallenge?.playerId);
    if (p?.isBot) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== 'TILE_CHALLENGE') return;
          handleChallengeResolve(room, p.id, true);
        },
        1800
      );
    }
  } else if (room.state.phase === 'BLITZ_QUIZ' && room.state.activeQuiz) {
    for (const p of room.state.players) {
      if (p.isBot && !room.state.activeQuiz.answers[p.id]) {
        schedule(
          room,
          () => {
            if (room.state.phase !== 'BLITZ_QUIZ' || !room.state.activeQuiz) return;
            const smart = Math.random() < 0.65;
            const choice = smart
              ? room.state.activeQuiz!.question.correctIndex
              : [0, 1, 2, 3].filter((i) => i !== room.state.activeQuiz!.question.correctIndex)[
                  Math.floor(Math.random() * 3)
                ];
            handleQuizAnswer(room, p.id, choice);
          },
          1300 + Math.floor(Math.random() * 3400)
        );
      }
    }
  } else if (room.state.phase === 'TILE_RESULT' && active?.isBot) {
    // Only auto-advance bot results if all players are bots, otherwise let host click Lanjut so humans can read!
    const allBots = room.state.players.every((p) => p.isBot);
    if (allBots) {
      schedule(
        room,
        () => {
          if (room.state.phase === 'TILE_RESULT') handleContinue(room);
        },
        2400
      );
    }
  }
}

function usePowerUp(room: RoomInternal, playerId: string, powerUp: PowerUpType): void {
  const active = getActivePlayer(room);
  if (!active || active.id !== playerId || room.state.phase !== 'TURN_WAIT') return;
  const idx = active.powerUps.indexOf(powerUp);
  if (idx === -1) return;
  if (powerUp === 'TAMENG_AUDIT') return; // passive automatic trigger on Audit tile
  if (room.state.usedPowerUpThisTurn) return;

  active.powerUps.splice(idx, 1);
  room.state.usedPowerUpThisTurn = powerUp;
  if (powerUp === 'BONUS_KUIS') {
    active.redemptionActive = true;
    addLog(room, `${active.name} mengaktifkan Voucher Kuis 2x!`, 'good');
  } else if (powerUp === 'DADU_X2') {
    addLog(room, `${active.name} mengaktifkan Dadu Turbo x2!`, 'good');
  }
  broadcast(room);
}

function resolveTileLanding(room: RoomInternal, player: PlayerState, passedStart: boolean): void {
  const tile = BOARD_TILES[player.position];
  const passNote = passedStart ? ' (+250 bonus lewat Gajian!)' : '';

  if (tile.type === 'START') {
    addScore(player, 200);
    addLog(room, `${player.name} mendarat tepat di Gajian (+200)!`, 'good');
    room.state.resultSummary = {
      title: 'Tepat di Petak Gajian!',
      subtitle: `${player.name} mendapat bonus kas ekstra.`,
      categoryLabel: 'Gajian',
      deltas: [{ playerId: player.id, playerName: player.name, delta: 200 + (passedStart ? 250 : 0), note: passedStart ? 'Termasuk lewat Start' : undefined }],
      nextAction: determineNextAfterTile(room),
    };
    room.state.phase = 'TILE_RESULT';
    broadcast(room);
    return;
  }

  if (tile.type === 'BONUS') {
    const bonus = [150, 200, 250, 300][Math.floor(Math.random() * 4)];
    addScore(player, bonus);
    addLog(room, `${player.name} dapat ${tile.label} (+${bonus})${passNote}!`, 'good');
    room.state.resultSummary = {
      title: tile.label,
      subtitle: 'Penagihan piutang lancar, arus kas mengalir deras!',
      categoryLabel: 'Kas Masuk',
      deltas: [{ playerId: player.id, playerName: player.name, delta: bonus }],
      nextAction: determineNextAfterTile(room),
    };
    room.state.phase = 'TILE_RESULT';
    broadcast(room);
    return;
  }

  if (
    tile.type === 'KUIS_KEU_PAJAK' ||
    tile.type === 'KUIS_PROCUREMENT' ||
    tile.type === 'KUIS_UMUM' ||
    tile.type === 'KUIS_MATEMATIKA' ||
    tile.type === 'KUIS_ISLAM' ||
    tile.type === 'KUIS_POP' ||
    tile.type === 'KUIS_KARIER'
  ) {
    const cat: QuizCategory =
      tile.type === 'KUIS_KEU_PAJAK'
        ? 'KEU_PAJAK'
        : tile.type === 'KUIS_PROCUREMENT'
        ? 'PROCUREMENT'
        : tile.type === 'KUIS_UMUM'
        ? 'UMUM'
        : tile.type === 'KUIS_MATEMATIKA'
        ? 'MATEMATIKA'
        : tile.type === 'KUIS_ISLAM'
        ? 'AGAMA_ISLAM'
        : tile.type === 'KUIS_POP'
        ? 'POP_CULTURE'
        : 'KARIER_GENZ';
    const question = pickQuestion(room, cat);
    const catName = getCategoryMeta(question.category).label;
    const now = Date.now();
    room.state.activeQuiz = {
      question,
      targetPlayerId: player.id,
      startedAtMs: now,
      deadlineMs: now + room.state.settings.quizTimerSec * 1000,
      answers: {},
      revealed: false,
    };
    room.state.phase = 'TILE_QUIZ';
    addLog(room, `${player.name} menghadapi kuis ${catName}.`, 'neutral');
    broadcast(room);
    maybeScheduleBotTurn(room);
    schedule(
      room,
      () => {
        if (room.state.phase === 'TILE_QUIZ' && room.state.activeQuiz?.question.id === question.id && !room.state.activeQuiz.revealed) {
          finalizeSingleQuiz(room);
        }
      },
      room.state.settings.quizTimerSec * 1000 + 400
    );
    return;
  }

  if (tile.type === 'TENDER') {
    const scenario = pickTender(room);
    room.state.activeTender = {
      scenario,
      deadlineMs: Date.now() + 18000,
      picks: {},
      revealed: false,
    };
    room.state.phase = 'TILE_TENDER';
    addLog(room, `Lelang Tender Kilat dimulai: ${scenario.title}!`, 'warn');
    broadcast(room);
    maybeScheduleBotTurn(room);
    schedule(
      room,
      () => {
        if (room.state.phase === 'TILE_TENDER' && room.state.activeTender?.scenario.id === scenario.id && !room.state.activeTender.revealed) {
          finalizeTender(room);
        }
      },
      18400
    );
    return;
  }

  if (tile.type === 'AUDIT') {
    const shieldIdx = player.powerUps.indexOf('TAMENG_AUDIT');
    if (shieldIdx !== -1) {
      player.powerUps.splice(shieldIdx, 1);
      player.stats.auditsDodged += 1;
      addLog(room, `${player.name} memakai Tameng Audit dan lolos tanpa denda!`, 'good');
      room.state.resultSummary = {
        title: 'Tameng Audit Aktif!',
        subtitle: `${player.name} langsung lolos pemeriksaan tanpa potongan kas.`,
        categoryLabel: 'Audit Mendadak',
        deltas: [{ playerId: player.id, playerName: player.name, delta: 0, note: 'Lolos pakai tameng' }],
        nextAction: determineNextAfterTile(room),
      };
      room.state.phase = 'TILE_RESULT';
      broadcast(room);
      return;
    }
    const promptText = AUDIT_PROMPTS[Math.floor(Math.random() * AUDIT_PROMPTS.length)];
    room.state.activeAudit = {
      playerId: player.id,
      promptText,
      penalty: 120,
      verificationQuestion: pickQuestion(room),
      answered: false,
      dodged: false,
    };
    room.state.phase = 'TILE_AUDIT';
    addLog(room, `Audit Mendadak menghampiri ${player.name}!`, 'bad');
    broadcast(room);
    maybeScheduleBotTurn(room);
    return;
  }

  if (tile.type === 'REIMBURSE') {
    const choices = shuffle(REIMBURSE_CARDS).slice(0, 3);
    room.state.activeReimburse = {
      playerId: player.id,
      choices,
      pickedCardId: null,
    };
    room.state.phase = 'TILE_REIMBURSE';
    addLog(room, `${player.name} membuka Kartu Klaim & Taktik!`, 'neutral');
    broadcast(room);
    maybeScheduleBotTurn(room);
    return;
  }

  if (tile.type === 'CHALLENGE') {
    const challengePool = room.state.settings.challenges.length > 0 ? room.state.settings.challenges : DEFAULT_CHALLENGES;
    const text = challengePool[Math.floor(Math.random() * challengePool.length)];
    room.state.activeChallenge = {
      playerId: player.id,
      challengeText: text,
      timerSec: 45,
      deadlineMs: Date.now() + 45000,
      status: 'PENDING',
    };
    room.state.phase = 'TILE_CHALLENGE';
    addLog(room, `Misi Kedekatan Tim untuk ${player.name}!`, 'warn');
    broadcast(room);
    maybeScheduleBotTurn(room);
  }
}

function handleRollDice(room: RoomInternal, playerId: string): void {
  const active = getActivePlayer(room);
  if (!active || room.state.phase !== 'TURN_WAIT') return;
  if (room.state.settings.playStyle === 'ONLINE' && active.id !== playerId) {
    const caller = room.state.players.find((p) => p.id === playerId);
    if (!caller?.isHost || !active.isBot) return;
  }

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const doubled = room.state.usedPowerUpThisTurn === 'DADU_X2';
  const rawSteps = d1 + Math.max(0, Math.min(2, d2 % 3)) - 1; // 1..7 comfortable pace on 24-tile loop? No, classic 1-die (1..6) feels super crisp and readable!
  const dieVal = d1;
  const totalSteps = doubled ? dieVal * 2 : dieVal;

  room.state.lastDice = [dieVal, doubled ? 2 : 0];
  room.state.usedPowerUpThisTurn = null;
  room.state.phase = 'ROLLING';
  addLog(room, `${active.name} melempar dadu: ${dieVal}${doubled ? ' ×2 = ' + totalSteps : ''}!`, 'neutral');
  broadcast(room);

  // Move pawn step by step cleanly for animated hops
  let stepsLeft = totalSteps;
  let passedStart = false;
  const stepInterval = setInterval(() => {
    if (!rooms.has(room.state.code)) {
      clearInterval(stepInterval);
      return;
    }
    if (stepsLeft > 0) {
      active.position = (active.position + 1) % BOARD_SIZE;
      if (active.position === 0 && stepsLeft > 1) {
        passedStart = true;
        addScore(active, 250);
      }
      stepsLeft -= 1;
      broadcast(room);
    } else {
      clearInterval(stepInterval);
      resolveTileLanding(room, active, passedStart);
    }
  }, 210);
  // keep rawSteps unused warning away
  void rawSteps;
}

function finalizeSingleQuiz(room: RoomInternal): void {
  const q = room.state.activeQuiz;
  if (!q || q.revealed) return;
  q.revealed = true;

  const target = room.state.players.find((p) => p.id === q.targetPlayerId);
  if (!target) return;

  const ans = q.answers[target.id];
  let delta = 0;
  let title = 'Waktu Habis!';
  let note = 'Tidak sempat menjawab';
  target.stats.totalQuestions += 1;

  if (ans) {
    if (ans.isCorrect) {
      target.streak += 1;
      target.stats.correctAnswers += 1;
      if (target.streak > target.stats.maxStreak) target.stats.maxStreak = target.streak;
      const base = q.question.difficulty === 'MENANTANG' ? 300 : q.question.difficulty === 'SEDANG' ? 240 : 200;
      const streakMult = target.streak >= 3 ? 1.5 : 1;
      const redemptionMult = target.redemptionActive ? 2 : 1;
      delta = Math.round(base * streakMult * redemptionMult);
      ans.pointsAwarded = delta;
      addScore(target, delta);
      title = 'Jawaban Tepat!';
      const notes: string[] = [];
      if (streakMult > 1) notes.push(`Streak ${target.streak}x`);
      if (redemptionMult > 1) notes.push('Bonus 2x');
      note = notes.length > 0 ? notes.join(' · ') : 'Mantap!';
      target.redemptionActive = false;
      addLog(room, `${target.name} benar di kuis ${getCategoryMeta(q.question.category).shortLabel} (+${delta})!`, 'good');
    } else {
      target.streak = 0;
      target.redemptionActive = false;
      delta = -40;
      ans.pointsAwarded = delta;
      addScore(target, delta);
      title = 'Belum Tepat';
      note = 'Koreksi -40 poin';
      addLog(room, `${target.name} kurang tepat di kuis ${getCategoryMeta(q.question.category).shortLabel} (-40).`, 'bad');
    }
  } else {
    target.streak = 0;
    delta = -50;
    addScore(target, delta);
    addLog(room, `${target.name} kehabisan waktu di kuis (-50).`, 'warn');
  }

  broadcast(room);
  schedule(
    room,
    () => {
      if (room.state.phase !== 'TILE_QUIZ') return;
      room.state.activeQuiz = null;
      room.state.resultSummary = {
        title,
        subtitle: `${target.name} — Jawaban benar: ${String.fromCharCode(65 + q.question.correctIndex)}. ${q.question.options[q.question.correctIndex]}`,
        categoryLabel: `Kuis ${getCategoryMeta(q.question.category).label}`,
        explanation: q.question.explanation,
        deltas: [{ playerId: target.id, playerName: target.name, delta, note }],
        nextAction: determineNextAfterTile(room),
      };
      room.state.phase = 'TILE_RESULT';
      broadcast(room);
      maybeScheduleBotTurn(room);
    },
    1800
  );
}

function finalizeBlitzQuiz(room: RoomInternal): void {
  const q = room.state.activeQuiz;
  if (!q || q.revealed) return;
  q.revealed = true;

  const deltas: { playerId: string; playerName: string; delta: number; note?: string }[] = [];
  const correctList = room.state.players
    .map((p) => ({ p, ans: q.answers[p.id] }))
    .filter((x) => x.ans?.isCorrect)
    .sort((a, b) => (a.ans?.answeredAtMs || 0) - (b.ans?.answeredAtMs || 0));

  for (const p of room.state.players) {
    p.stats.totalQuestions += 1;
    const ans = q.answers[p.id];
    if (ans?.isCorrect) {
      p.streak += 1;
      p.stats.correctAnswers += 1;
      if (p.streak > p.stats.maxStreak) p.stats.maxStreak = p.streak;
      const rankIdx = correctList.findIndex((x) => x.p.id === p.id);
      const speedBonus = rankIdx === 0 ? 150 : rankIdx === 1 ? 80 : 30;
      const base = 200;
      const mult = p.redemptionActive ? 2 : 1;
      const delta = (base + speedBonus) * mult;
      ans.pointsAwarded = delta;
      addScore(p, delta);
      p.redemptionActive = false;
      deltas.push({
        playerId: p.id,
        playerName: p.name,
        delta,
        note: rankIdx === 0 ? 'Tercepat!' : mult > 1 ? 'Redemption 2x' : 'Benar',
      });
    } else {
      p.streak = 0;
      const delta = ans ? -30 : 0;
      if (delta !== 0) addScore(p, delta);
      deltas.push({
        playerId: p.id,
        playerName: p.name,
        delta,
        note: ans ? 'Salah' : 'Tidak jawab',
      });
    }
  }

  // Give catch-up Redemption 2x to current bottom player for next round!
  const ranked = getRankedPlayers(room.state.players);
  const bottom = ranked[ranked.length - 1];
  if (bottom && room.state.players.length > 1) {
    bottom.redemptionActive = true;
    addLog(room, `${bottom.name} di posisi terbawah mendapat Bonus Comeback 2x!`, 'warn');
  }

  broadcast(room);
  schedule(
    room,
    () => {
      if (room.state.phase !== 'BLITZ_QUIZ') return;
      room.state.activeQuiz = null;
      room.state.resultSummary = {
        title: `Hasil Kuis Rebutan Ronde ${room.state.round}`,
        subtitle: `Jawaban benar: ${String.fromCharCode(65 + q.question.correctIndex)}. ${q.question.options[q.question.correctIndex]}`,
        categoryLabel: `Kuis Serentak · ${getCategoryMeta(q.question.category).label}`,
        explanation: q.question.explanation,
        deltas: deltas.sort((a, b) => b.delta - a.delta),
        nextAction: 'NEXT_ROUND',
      };
      room.state.phase = 'BLITZ_RESULT';
      broadcast(room);
    },
    2000
  );
}

function handleQuizAnswer(room: RoomInternal, playerId: string, choiceIndex: number): void {
  const q = room.state.activeQuiz;
  if (!q || q.revealed) return;
  if (choiceIndex < 0 || choiceIndex > 3) return;

  if (room.state.phase === 'TILE_QUIZ') {
    if (playerId !== q.targetPlayerId) {
      // Allow host in LOCAL mode to answer on behalf of active player
      const caller = room.state.players.find((p) => p.id === playerId);
      if (!(room.state.settings.playStyle === 'LOCAL' && caller?.isHost)) return;
    }
    const targetId = q.targetPlayerId!;
    if (q.answers[targetId]) return;
    const isCorrect = choiceIndex === q.question.correctIndex;
    q.answers[targetId] = { choiceIndex, answeredAtMs: Date.now(), isCorrect, pointsAwarded: 0 };
    finalizeSingleQuiz(room);
  } else if (room.state.phase === 'BLITZ_QUIZ') {
    if (q.answers[playerId]) return;
    const isCorrect = choiceIndex === q.question.correctIndex;
    q.answers[playerId] = { choiceIndex, answeredAtMs: Date.now(), isCorrect, pointsAwarded: 0 };
    broadcast(room);
    // If all players answered, reveal immediately!
    if (room.state.players.every((p) => Boolean(q.answers[p.id]))) {
      finalizeBlitzQuiz(room);
    }
  }
}

function finalizeTender(room: RoomInternal): void {
  const t = room.state.activeTender;
  if (!t || t.revealed) return;
  t.revealed = true;

  const deltas: { playerId: string; playerName: string; delta: number; note?: string }[] = [];
  for (const p of room.state.players) {
    const pick = t.picks[p.id];
    if (!pick) {
      deltas.push({ playerId: p.id, playerName: p.name, delta: 0, note: 'Tidak ikut bid' });
      continue;
    }
    const vendor = t.scenario.vendors.find((v) => v.id === pick.vendorId);
    if (!vendor) continue;
    pick.pointsAwarded = vendor.pointsReward;
    addScore(p, vendor.pointsReward);
    if (vendor.isBest) p.stats.tendersWon += 1;
    deltas.push({
      playerId: p.id,
      playerName: p.name,
      delta: vendor.pointsReward,
      note: vendor.name,
    });
  }

  const bestVendor = t.scenario.vendors.find((v) => v.isBest)!;
  addLog(room, `Tender selesai! Vendor terbaik: ${bestVendor.name}.`, 'good');
  broadcast(room);

  schedule(
    room,
    () => {
      if (room.state.phase !== 'TILE_TENDER') return;
      room.state.activeTender = null;
      room.state.resultSummary = {
        title: `Pemenang Tender: ${bestVendor.name}`,
        subtitle: bestVendor.outcomeText,
        categoryLabel: 'Evaluasi Tender',
        explanation: `Budget ${t.scenario.budgetJt} jt · Penawaran terbaik Rp${bestVendor.priceJt} jt, Lead Time ${bestVendor.leadTimeDays} hari, SLA ${bestVendor.slaPercent}%, ${bestVendor.paymentTerm}.`,
        deltas: deltas.sort((a, b) => b.delta - a.delta),
        nextAction: determineNextAfterTile(room),
      };
      room.state.phase = 'TILE_RESULT';
      broadcast(room);
      maybeScheduleBotTurn(room);
    },
    2200
  );
}

function handleTenderPick(room: RoomInternal, playerId: string, vendorId: string): void {
  const t = room.state.activeTender;
  if (!t || t.revealed || room.state.phase !== 'TILE_TENDER') return;
  if (t.picks[playerId]) return;
  if (!t.scenario.vendors.some((v) => v.id === vendorId)) return;

  t.picks[playerId] = { vendorId, pointsAwarded: 0 };
  broadcast(room);

  if (room.state.players.every((p) => Boolean(t.picks[p.id]))) {
    finalizeTender(room);
  }
}

function handleAuditAnswer(room: RoomInternal, playerId: string, choiceIndex: number): void {
  const audit = room.state.activeAudit;
  if (!audit || audit.answered || room.state.phase !== 'TILE_AUDIT') return;
  const target = room.state.players.find((p) => p.id === audit.playerId);
  if (!target) return;
  const caller = room.state.players.find((p) => p.id === playerId);
  if (playerId !== target.id && !(room.state.settings.playStyle === 'LOCAL' && caller?.isHost)) return;

  audit.answered = true;
  target.stats.totalQuestions += 1;
  if (choiceIndex === audit.verificationQuestion.correctIndex) {
    audit.dodged = true;
    target.stats.auditsDodged += 1;
    addScore(target, 100);
    addLog(room, `${target.name} berhasil jawab verifikasi Audit (+100)!`, 'good');
  } else {
    audit.dodged = false;
    addScore(target, -audit.penalty);
    addLog(room, `${target.name} gagal verifikasi Audit (-${audit.penalty}).`, 'bad');
  }

  broadcast(room);
  schedule(
    room,
    () => {
      if (room.state.phase !== 'TILE_AUDIT') return;
      const q = audit.verificationQuestion;
      room.state.activeAudit = null;
      room.state.resultSummary = {
        title: audit.dodged ? 'Lolos Audit dengan Mulus!' : 'Kena Koreksi Audit!',
        subtitle: audit.dodged
          ? `${target.name} berhasil klarifikasi bukti dan dapat bonus apresiasi +100.`
          : `${target.name} dikenakan penyesuaian kas -${audit.penalty} poin.`,
        categoryLabel: 'Audit Mendadak',
        explanation: q.explanation,
        deltas: [
          {
            playerId: target.id,
            playerName: target.name,
            delta: audit.dodged ? 100 : -audit.penalty,
            note: audit.dodged ? 'Terverifikasi' : 'Penyesuaian kas',
          },
        ],
        nextAction: determineNextAfterTile(room),
      };
      room.state.phase = 'TILE_RESULT';
      broadcast(room);
      maybeScheduleBotTurn(room);
    },
    1400
  );
}

function handleReimbursePick(room: RoomInternal, playerId: string, cardId: string): void {
  const rb = room.state.activeReimburse;
  if (!rb || rb.pickedCardId || room.state.phase !== 'TILE_REIMBURSE') return;
  const target = room.state.players.find((p) => p.id === rb.playerId);
  if (!target) return;
  const caller = room.state.players.find((p) => p.id === playerId);
  if (playerId !== target.id && !(room.state.settings.playStyle === 'LOCAL' && caller?.isHost)) return;

  const card = rb.choices.find((c) => c.id === cardId);
  if (!card) return;
  rb.pickedCardId = card.id;

  const deltas: { playerId: string; playerName: string; delta: number; note?: string }[] = [];
  let subtitle = card.description;

  const ranked = getRankedPlayers(room.state.players);
  const leader = ranked.find((p) => p.id !== target.id);

  switch (card.effect) {
    case 'CASH_200':
      addScore(target, 200);
      deltas.push({ playerId: target.id, playerName: target.name, delta: 200 });
      break;
    case 'CASH_300':
      addScore(target, 300);
      deltas.push({ playerId: target.id, playerName: target.name, delta: 300 });
      break;
    case 'STEAL_150':
      if (leader && leader.score > 0) {
        const stolen = Math.min(150, leader.score);
        addScore(leader, -stolen);
        addScore(target, stolen);
        subtitle = `${target.name} mengambil ${stolen} poin dari ${leader.name}!`;
        deltas.push({ playerId: target.id, playerName: target.name, delta: stolen, note: 'Ambil alih' });
        deltas.push({ playerId: leader.id, playerName: leader.name, delta: -stolen, note: 'Kena transfer' });
      } else {
        addScore(target, 150);
        deltas.push({ playerId: target.id, playerName: target.name, delta: 150, note: 'Bonus kas' });
      }
      break;
    case 'POWER_DADU_X2':
      target.powerUps.push('DADU_X2');
      deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: 'Dapat Dadu x2' });
      break;
    case 'POWER_TAMENG':
      target.powerUps.push('TAMENG_AUDIT');
      deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: 'Dapat Tameng Audit' });
      break;
    case 'POWER_BONUS_KUIS':
      target.powerUps.push('BONUS_KUIS');
      deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: 'Dapat Voucher 2x' });
      break;
    case 'ADVANCE_3': {
      const oldPos = target.position;
      target.position = (target.position + 3) % BOARD_SIZE;
      let bonus = 0;
      if (target.position < oldPos) {
        bonus = 250;
        addScore(target, 250);
      }
      subtitle = `${target.name} melesat ke petak ${BOARD_TILES[target.position].label}${bonus ? ' (+250 lewat Gajian)' : ''}!`;
      deltas.push({ playerId: target.id, playerName: target.name, delta: bonus, note: 'Maju +3' });
      break;
    }
    case 'SWAP_LEADER':
      if (leader && leader.position !== target.position) {
        const tmp = target.position;
        target.position = leader.position;
        leader.position = tmp;
        subtitle = `${target.name} bertukar posisi papan dengan ${leader.name}!`;
        deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: `Tukar dgn ${leader.name}` });
      } else {
        addScore(target, 180);
        subtitle = `${target.name} sudah terdepan, jadi dapat bonus +180 poin!`;
        deltas.push({ playerId: target.id, playerName: target.name, delta: 180 });
      }
      break;
  }

  addLog(room, `${target.name} memilih kartu: ${card.title}.`, 'good');
  room.state.activeReimburse = null;
  room.state.resultSummary = {
    title: card.title,
    subtitle,
    categoryLabel: 'Kartu Klaim',
    deltas,
    nextAction: determineNextAfterTile(room),
  };
  room.state.phase = 'TILE_RESULT';
  broadcast(room);
  maybeScheduleBotTurn(room);
}

function handleChallengeResolve(room: RoomInternal, playerId: string, done: boolean): void {
  const ch = room.state.activeChallenge;
  if (!ch || ch.status !== 'PENDING' || room.state.phase !== 'TILE_CHALLENGE') return;
  const target = room.state.players.find((p) => p.id === ch.playerId);
  if (!target) return;
  void playerId;

  ch.status = done ? 'DONE' : 'SKIPPED';
  const delta = done ? 180 : -80;
  if (done) target.stats.challengesCompleted += 1;
  addScore(target, delta);
  addLog(room, done ? `${target.name} menuntaskan tantangan mini (+180)!` : `${target.name} melewatkan tantangan (-80).`, done ? 'good' : 'warn');

  room.state.activeChallenge = null;
  room.state.resultSummary = {
    title: done ? 'Tantangan Selesai!' : 'Tantangan Dilewati',
    subtitle: done ? `Mantap ${target.name}! Tim terhibur, bonus kas cair.` : `Tidak apa-apa, lanjut ke giliran berikutnya.`,
    categoryLabel: 'Tantangan Mini',
    deltas: [{ playerId: target.id, playerName: target.name, delta }],
    nextAction: determineNextAfterTile(room),
  };
  room.state.phase = 'TILE_RESULT';
  broadcast(room);
  maybeScheduleBotTurn(room);
}

function startBlitzQuiz(room: RoomInternal): void {
  const question = pickQuestion(room);
  const now = Date.now();
  room.state.activeQuiz = {
    question,
    targetPlayerId: null,
    startedAtMs: now,
    deadlineMs: now + room.state.settings.quizTimerSec * 1000,
    answers: {},
    revealed: false,
  };
  room.state.resultSummary = null;
  room.state.phase = 'BLITZ_QUIZ';
  addLog(room, `BABAK KUIS REBUTAN Ronde ${room.state.round}! Semua pemain ikut jawab!`, 'warn');
  broadcast(room);
  maybeScheduleBotTurn(room);
  schedule(
    room,
    () => {
      if (room.state.phase === 'BLITZ_QUIZ' && room.state.activeQuiz?.question.id === question.id && !room.state.activeQuiz.revealed) {
        finalizeBlitzQuiz(room);
      }
    },
    room.state.settings.quizTimerSec * 1000 + 500
  );
}

function handleContinue(room: RoomInternal): void {
  if (room.state.phase !== 'TILE_RESULT' && room.state.phase !== 'BLITZ_RESULT') return;
  const action = room.state.resultSummary?.nextAction;
  room.state.resultSummary = null;
  room.state.usedPowerUpThisTurn = null;

  if (action === 'START_BLITZ') {
    startBlitzQuiz(room);
    return;
  }

  if (action === 'NEXT_ROUND') {
    room.state.round += 1;
    room.state.activePlayerIndex = 0;
    room.state.phase = 'TURN_WAIT';
    addLog(room, `Ronde ${room.state.round} dimulai!`, 'neutral');
    broadcast(room);
    maybeScheduleBotTurn(room);
    return;
  }

  if (action === 'FINISH_GAME') {
    assignFinalTitles(room);
    const ranked = getRankedPlayers(room.state.players);
    const bottom = ranked[ranked.length - 1];
    room.state.wheel = {
      targetPlayerId: bottom.id,
      options: room.state.settings.challenges.length > 0 ? [...room.state.settings.challenges] : [...DEFAULT_CHALLENGES],
      spinning: false,
      spinNonce: 0,
      selectedIndex: null,
      timerStartedAtMs: null,
      timerDurationSec: 30,
      completed: false,
    };
    room.state.phase = 'FINAL_PODIUM';
    addLog(room, `Permainan selesai! Juara 1: ${ranked[0].name}!`, 'good');
    broadcast(room);
    return;
  }

  // NEXT_TURN
  room.state.activePlayerIndex = (room.state.activePlayerIndex + 1) % room.state.players.length;
  room.state.phase = 'TURN_WAIT';
  broadcast(room);
  maybeScheduleBotTurn(room);
}

function handleWheelSpin(room: RoomInternal): void {
  const wheel = room.state.wheel;
  if (!wheel) return;
  const idx = Math.floor(Math.random() * wheel.options.length);
  wheel.spinning = true;
  wheel.spinNonce += 1;
  wheel.selectedIndex = idx;
  wheel.timerStartedAtMs = null;
  wheel.completed = false;
  room.state.phase = 'FINAL_WHEEL';
  broadcast(room);

  schedule(
    room,
    () => {
      if (!room.state.wheel || room.state.wheel.spinNonce !== wheel.spinNonce) return;
      room.state.wheel.spinning = false;
      room.state.wheel.timerStartedAtMs = Date.now();
      broadcast(room);
    },
    4200
  );
}

function handleResetRoom(room: RoomInternal): void {
  clearAllTimers(room);
  room.botTurnToken += 1;
  room.state.phase = 'LOBBY';
  room.state.round = 1;
  room.state.activePlayerIndex = 0;
  room.state.lastDice = null;
  room.state.usedPowerUpThisTurn = null;
  room.state.activeQuiz = null;
  room.state.activeTender = null;
  room.state.activeReimburse = null;
  room.state.activeAudit = null;
  room.state.activeChallenge = null;
  room.state.resultSummary = null;
  room.state.wheel = null;
  for (const p of room.state.players) {
    p.position = 0;
    p.score = 500;
    p.streak = 0;
    p.redemptionActive = false;
    p.powerUps = [];
    p.lastDelta = 0;
    p.earnedTitle = undefined;
    p.stats = {
      correctAnswers: 0,
      totalQuestions: 0,
      tendersWon: 0,
      auditsDodged: 0,
      challengesCompleted: 0,
      cashEarned: 500,
      maxStreak: 0,
    };
  }
  addLog(room, 'Meja di-reset. Siap main ronde baru!', 'good');
  broadcast(room);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room tidak ditemukan.' });
      return;
    }
    res.json({
      code: room.state.code,
      phase: room.state.phase,
      playerCount: room.state.players.length,
      mode: room.state.settings.mode,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let currentRoom: RoomInternal | null = null;
    let currentPlayerId: string | null = null;

    const detach = () => {
      if (currentRoom && currentPlayerId) {
        const set = currentRoom.sockets.get(currentPlayerId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            currentRoom.sockets.delete(currentPlayerId);
            const p = currentRoom.state.players.find((x) => x.id === currentPlayerId);
            if (p && !p.isBot) {
              p.connected = false;
              broadcast(currentRoom);
            }
          }
        }
      }
    };

    const attach = (room: RoomInternal, playerId: string) => {
      detach();
      currentRoom = room;
      currentPlayerId = playerId;
      let set = room.sockets.get(playerId);
      if (!set) {
        set = new Set();
        room.sockets.set(playerId, set);
      }
      set.add(ws);
      const p = room.state.players.find((x) => x.id === playerId);
      if (p) p.connected = true;
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        const name = String(msg.name || 'Kapten Tim');
        const playStyle: PlayStyle = msg.playStyle === 'LOCAL' ? 'LOCAL' : 'ONLINE';
        const mode: GameMode = msg.mode === 'TEAM' ? 'TEAM' : 'INDIVIDUAL';
        const { room, host } = createRoom(name, playStyle, mode);
        if (playStyle === 'LOCAL') {
          // Add friendly starter player + 2 bots so local pass & play is immediately ready
          room.state.players.push(createPlayer('Teman 2', 1, { teamId: TEAMS[1].id }));
          room.state.players.push(createPlayer(BOT_NAMES[0], 2, { isBot: true, teamId: TEAMS[2].id }));
          room.state.players.push(createPlayer(BOT_NAMES[1], 3, { isBot: true, teamId: TEAMS[3].id }));
        }
        attach(room, host.id);
        sendJson(ws, { type: 'room:joined', roomCode: room.state.code, playerId: host.id, state: room.state });
        broadcast(room);
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Kode room "${code}" tidak ditemukan.` });
          return;
        }
        const reconnectId = msg.playerId ? String(msg.playerId) : null;
        if (reconnectId) {
          const existing = room.state.players.find((p) => p.id === reconnectId);
          if (existing) {
            attach(room, existing.id);
            sendJson(ws, { type: 'room:joined', roomCode: code, playerId: existing.id, state: room.state });
            broadcast(room);
            return;
          }
        }
        if (room.state.players.length >= 8) {
          sendJson(ws, { type: 'room:error', message: 'Room sudah penuh (maksimal 8 pemain).' });
          return;
        }
        const name = String(msg.name || `Pemain ${room.state.players.length + 1}`);
        const newPlayer = createPlayer(name, room.state.players.length, {
          teamId: TEAMS[room.state.players.length % TEAMS.length].id,
        });
        room.state.players.push(newPlayer);
        addLog(room, `${newPlayer.name} bergabung ke meja!`, 'good');
        attach(room, newPlayer.id);
        sendJson(ws, { type: 'room:joined', roomCode: code, playerId: newPlayer.id, state: room.state });
        broadcast(room);
        return;
      }

      if (!currentRoom || !currentPlayerId) return;
      const room = currentRoom;
      const playerId = currentPlayerId;

      switch (type) {
        case 'lobby:addPlayer': {
          if (room.state.phase !== 'LOBBY' || room.state.players.length >= 8) return;
          const isBot = Boolean(msg.isBot);
          const rawName = String(msg.name || '').trim();
          const defaultBot = BOT_NAMES.find((b) => !room.state.players.some((p) => p.name === b)) || `Bot ${room.state.players.length + 1}`;
          const p = createPlayer(rawName || (isBot ? defaultBot : `Pemain ${room.state.players.length + 1}`), room.state.players.length, {
            isBot,
            teamId: TEAMS[room.state.players.length % TEAMS.length].id,
          });
          room.state.players.push(p);
          addLog(room, `${p.name}${isBot ? ' (Bot)' : ''} ditambahkan.`, 'neutral');
          broadcast(room);
          break;
        }
        case 'lobby:removePlayer': {
          if (room.state.phase !== 'LOBBY') return;
          const targetId = String(msg.playerId || '');
          const idx = room.state.players.findIndex((p) => p.id === targetId && !p.isHost);
          if (idx !== -1) {
            const removed = room.state.players.splice(idx, 1)[0];
            addLog(room, `${removed.name} keluar dari lobi.`, 'neutral');
            broadcast(room);
          }
          break;
        }
        case 'lobby:setTeam': {
          if (room.state.phase !== 'LOBBY') return;
          const targetId = String(msg.playerId || playerId);
          const teamId = String(msg.teamId || TEAMS[0].id);
          const target = room.state.players.find((p) => p.id === targetId);
          if (target && TEAMS.some((t) => t.id === teamId)) {
            target.teamId = teamId;
            broadcast(room);
          }
          break;
        }
        case 'lobby:updateSettings': {
          if (room.state.phase !== 'LOBBY') return;
          const patch = (msg.settings || {}) as Partial<RoomSettings>;
          if (patch.mode === 'INDIVIDUAL' || patch.mode === 'TEAM') room.state.settings.mode = patch.mode;
          if (patch.playStyle === 'ONLINE' || patch.playStyle === 'LOCAL') room.state.settings.playStyle = patch.playStyle;
          if (typeof patch.totalRounds === 'number' && [4, 6, 10, 14].includes(patch.totalRounds)) {
            room.state.settings.totalRounds = patch.totalRounds;
          }
          if (typeof patch.quizTimerSec === 'number' && patch.quizTimerSec >= 10 && patch.quizTimerSec <= 40) {
            room.state.settings.quizTimerSec = patch.quizTimerSec;
          }
          if (Array.isArray(patch.selectedCategories)) {
            const valid = Array.from(
              new Set(
                patch.selectedCategories.filter((c): c is QuizCategory =>
                  ALL_QUIZ_CATEGORY_IDS.includes(c as QuizCategory)
                )
              )
            );
            if (valid.length >= 1) room.state.settings.selectedCategories = valid;
          }
          if (Array.isArray(patch.rewards) && patch.rewards.length === 3) {
            room.state.settings.rewards = patch.rewards.map((r) => String(r).slice(0, 80)) as [string, string, string];
          }
          if (Array.isArray(patch.challenges)) {
            const cleaned = patch.challenges.map((c) => String(c).trim().slice(0, 140)).filter(Boolean);
            if (cleaned.length >= 2) room.state.settings.challenges = cleaned.slice(0, 20);
          }
          broadcast(room);
          break;
        }
        case 'game:start': {
          if (room.state.phase !== 'LOBBY') return;
          if (room.state.players.length < 2) {
            room.state.players.push(createPlayer(BOT_NAMES[0], room.state.players.length, { isBot: true }));
          }
          room.state.players = shuffle(room.state.players);
          room.state.phase = 'TURN_WAIT';
          room.state.round = 1;
          room.state.activePlayerIndex = 0;
          const orderText = room.state.players.map((p) => p.name).join(' → ');
          addLog(room, `Urutan main diacak: ${orderText}.`, 'good');
          addLog(room, 'Game dimulai! Work smart, slay KPI, jangan lupa ngopi.', 'good');
          broadcast(room);
          maybeScheduleBotTurn(room);
          break;
        }
        case 'game:roll': {
          handleRollDice(room, playerId);
          break;
        }
        case 'game:powerUp': {
          const pType = msg.powerUp as PowerUpType;
          usePowerUp(room, getActivePlayer(room)?.id || playerId, pType);
          break;
        }
        case 'quiz:answer': {
          const caller = room.state.players.find((p) => p.id === playerId);
          const actorId =
            room.state.settings.playStyle === 'LOCAL' && caller?.isHost && msg.actorId
              ? String(msg.actorId)
              : playerId;
          handleQuizAnswer(room, actorId, Number(msg.choiceIndex));
          break;
        }
        case 'quiz:forceReveal': {
          if (room.state.phase === 'TILE_QUIZ') finalizeSingleQuiz(room);
          if (room.state.phase === 'BLITZ_QUIZ') finalizeBlitzQuiz(room);
          break;
        }
        case 'tender:pick': {
          handleTenderPick(room, String(msg.actorId || playerId), String(msg.vendorId || ''));
          break;
        }
        case 'audit:answer': {
          handleAuditAnswer(room, playerId, Number(msg.choiceIndex));
          break;
        }
        case 'reimburse:pick': {
          handleReimbursePick(room, playerId, String(msg.cardId || ''));
          break;
        }
        case 'challenge:resolve': {
          handleChallengeResolve(room, playerId, Boolean(msg.done));
          break;
        }
        case 'game:continue': {
          handleContinue(room);
          break;
        }
        case 'wheel:open': {
          if (room.state.phase === 'FINAL_PODIUM') {
            room.state.phase = 'FINAL_WHEEL';
            broadcast(room);
          }
          break;
        }
        case 'wheel:spin': {
          handleWheelSpin(room);
          break;
        }
        case 'wheel:complete': {
          if (room.state.wheel) {
            room.state.wheel.completed = true;
            const target = room.state.players.find((p) => p.id === room.state.wheel?.targetPlayerId);
            if (target) {
              target.stats.challengesCompleted += 1;
              addLog(room, `${target.name} menyelesaikan tantangan juru kunci dengan sportif!`, 'good');
            }
            broadcast(room);
          }
          break;
        }
        case 'game:reset': {
          handleResetRoom(room);
          break;
        }
      }
    });

    ws.on('close', detach);
  });

  // Clean up idle rooms older than 6 hours every 30 minutes
  setInterval(() => {
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      if (room.state.createdAt < cutoff && room.sockets.size === 0) {
        clearAllTimers(room);
        rooms.delete(code);
      }
    }
  }, 30 * 60 * 1000);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`GASKEUN KPI server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
