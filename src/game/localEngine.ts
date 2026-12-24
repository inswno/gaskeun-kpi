import { BOARD_SIZE, BOARD_TILES, BOT_NAMES, PLAYER_COLORS, TEAMS, TOKEN_SHAPES } from './board';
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
} from './data';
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
} from './types';

function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function createPlayer(
  name: string,
  index: number,
  opts: { isHost?: boolean; isBot?: boolean; teamId?: string } = {}
): PlayerState {
  return {
    id: makeId('p'),
    name: name.trim().slice(0, 18) || `Pemain ${index + 1}`,
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    tokenShape: TOKEN_SHAPES[index % TOKEN_SHAPES.length],
    teamId: opts.teamId || TEAMS[index % TEAMS.length].id,
    isHost: Boolean(opts.isHost),
    isBot: Boolean(opts.isBot),
    connected: true,
    position: 0,
    score: 500,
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

function getRanked(players: PlayerState[]): PlayerState[] {
  return [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.stats.correctAnswers - a.stats.correctAnswers;
  });
}

function addScore(p: PlayerState, delta: number): void {
  p.score = Math.max(0, p.score + delta);
  p.lastDelta = delta;
  if (delta > 0) p.stats.cashEarned += delta;
}

// Client-side engine used automatically on static hosts (like GitHub Pages) when no WebSocket server is available
export class LocalGameEngine {
  private state: RoomState;
  private hostId: string;
  private usedQuestionIds = new Set<string>();
  private usedTenderIds = new Set<string>();
  private timers: number[] = [];
  private intervals: number[] = [];
  private botToken = 0;
  private onChange: (state: RoomState) => void;

  constructor(
    hostName: string,
    mode: GameMode,
    onChange: (state: RoomState) => void,
    options?: { playStyle?: PlayStyle; code?: string }
  ) {
    this.onChange = onChange;
    const playStyle: PlayStyle = options?.playStyle === 'ONLINE' ? 'ONLINE' : 'LOCAL';
    const roomCode = (options?.code || makeRoomCode()).toUpperCase().slice(0, 4);
    const host = createPlayer(hostName || 'Kapten Tim', 0, { isHost: true, teamId: TEAMS[0].id });
    this.hostId = host.id;
    const players: PlayerState[] =
      playStyle === 'LOCAL'
        ? [
            host,
            createPlayer('Teman 2', 1, { teamId: TEAMS[1].id }),
            createPlayer(BOT_NAMES[0], 2, { isBot: true, teamId: TEAMS[2].id }),
            createPlayer(BOT_NAMES[1], 3, { isBot: true, teamId: TEAMS[3].id }),
          ]
        : [host];

    this.state = {
      code: roomCode,
      createdAt: Date.now(),
      phase: 'LOBBY',
      round: 1,
      activePlayerIndex: 0,
      settings: {
        mode,
        playStyle,
        totalRounds: 6,
        selectedCategories: [...ALL_QUIZ_CATEGORY_IDS],
        rewards: [...DEFAULT_REWARDS] as [string, string, string],
        challenges: [...DEFAULT_CHALLENGES],
        quizTimerSec: 18,
      },
      players,
      lastDice: null,
      usedPowerUpThisTurn: null,
      activeQuiz: null,
      activeTender: null,
      activeReimburse: null,
      activeAudit: null,
      activeChallenge: null,
      resultSummary: null,
      wheel: null,
      eventLog: [
        {
          id: makeId('log'),
          text:
            playStyle === 'ONLINE'
              ? `${host.name} membuka room online GASKEUN KPI (Kode: ${roomCode}). Bagikan link atau kode ke teman!`
              : `${host.name} membuka meja GASKEUN KPI (Mode Lokal 1 Layar).`,
          tone: 'good',
          timestamp: Date.now(),
        },
      ],
      serverTimeMs: Date.now(),
    };
  }

  public getCode(): string {
    return this.state.code;
  }

  public getHostId(): string {
    return this.hostId;
  }

  public getState(): RoomState {
    return structuredClone(this.state);
  }

  public joinRemotePlayer(name: string, reconnectId?: string): { playerId: string } | { error: string } {
    if (reconnectId) {
      const existing = this.state.players.find((p) => p.id === reconnectId);
      if (existing) {
        existing.connected = true;
        this.emit();
        return { playerId: existing.id };
      }
    }
    if (this.state.players.length >= 8) {
      return { error: 'Room sudah penuh (maksimal 8 pemain).' };
    }
    const cleanName = String(name || '').trim().slice(0, 18) || `Pemain ${this.state.players.length + 1}`;
    const newPlayer = createPlayer(cleanName, this.state.players.length, {
      teamId: TEAMS[this.state.players.length % TEAMS.length].id,
    });
    this.state.players.push(newPlayer);
    this.log(`${newPlayer.name} bergabung ke meja!`, 'good');
    this.emit();
    return { playerId: newPlayer.id };
  }

  public setPlayerConnected(playerId: string, connected: boolean): void {
    const p = this.state.players.find((x) => x.id === playerId);
    if (p && !p.isBot && p.connected !== connected) {
      p.connected = connected;
      this.emit();
    }
  }

  private canActAs(actorId: string | undefined, targetId: string | undefined): boolean {
    if (this.state.settings.playStyle === 'LOCAL') return true;
    if (!actorId || !targetId) return false;
    if (actorId === targetId) return true;
    const target = this.state.players.find((p) => p.id === targetId);
    return actorId === this.hostId && Boolean(target?.isBot);
  }

  private isHostActor(actorId?: string): boolean {
    if (this.state.settings.playStyle === 'LOCAL') return true;
    return !actorId || actorId === this.hostId;
  }

  public destroy(): void {
    this.clearTimers();
    this.botToken += 1;
  }

  private clearTimers(): void {
    this.timers.forEach((t) => window.clearTimeout(t));
    this.intervals.forEach((i) => window.clearInterval(i));
    this.timers = [];
    this.intervals = [];
  }

  private later(fn: () => void, ms: number): void {
    const t = window.setTimeout(() => {
      this.timers = this.timers.filter((x) => x !== t);
      fn();
    }, ms);
    this.timers.push(t);
  }

  private emit(): void {
    this.state.serverTimeMs = Date.now();
    this.onChange(structuredClone(this.state));
  }

  private log(text: string, tone: 'neutral' | 'good' | 'warn' | 'bad' = 'neutral'): void {
    this.state.eventLog.unshift({ id: makeId('log'), text, tone, timestamp: Date.now() });
    if (this.state.eventLog.length > 25) this.state.eventLog = this.state.eventLog.slice(0, 25);
  }

  private activePlayer(): PlayerState | undefined {
    return this.state.players[this.state.activePlayerIndex];
  }

  private pickQuestion(preferredCategory?: QuizCategory): QuizQuestion {
    const allowed =
      this.state.settings.selectedCategories.length > 0
        ? this.state.settings.selectedCategories
        : ALL_QUIZ_CATEGORY_IDS;
    const targetPool =
      preferredCategory && allowed.includes(preferredCategory)
        ? QUIZ_BANK.filter((q) => q.category === preferredCategory)
        : QUIZ_BANK.filter((q) => allowed.includes(q.category));
    const pool = targetPool.length > 0 ? targetPool : QUIZ_BANK;
    let unused = pool.filter((q) => !this.usedQuestionIds.has(q.id));
    if (unused.length === 0) {
      for (const q of pool) this.usedQuestionIds.delete(q.id);
      unused = pool;
    }
    const picked = unused[Math.floor(Math.random() * unused.length)];
    this.usedQuestionIds.add(picked.id);
    return picked;
  }

  private pickTenderScenario(): TenderScenario {
    let unused = TENDER_SCENARIOS.filter((t) => !this.usedTenderIds.has(t.id));
    if (unused.length === 0) {
      this.usedTenderIds.clear();
      unused = TENDER_SCENARIOS;
    }
    const picked = unused[Math.floor(Math.random() * unused.length)];
    this.usedTenderIds.add(picked.id);
    return picked;
  }

  private nextAfterTile(): 'NEXT_TURN' | 'START_BLITZ' | 'FINISH_GAME' {
    const last = this.state.activePlayerIndex >= this.state.players.length - 1;
    if (!last) return 'NEXT_TURN';
    return this.state.round >= this.state.settings.totalRounds ? 'FINISH_GAME' : 'START_BLITZ';
  }

  private assignTitles(): void {
    const ranked = getRanked(this.state.players);
    if (ranked.length === 0) return;
    const used = new Set<string>();
    ranked[0].earnedTitle = 'CEO Vibes';
    used.add(ranked[0].id);

    const tender = [...this.state.players].sort((a, b) => b.stats.tendersWon - a.stats.tendersWon)[0];
    if (tender && tender.stats.tendersWon > 0 && !used.has(tender.id)) {
      tender.earnedTitle = 'Sultan Tender';
      used.add(tender.id);
    }
    const audit = [...this.state.players].sort((a, b) => b.stats.auditsDodged - a.stats.auditsDodged)[0];
    if (audit && audit.stats.auditsDodged > 0 && !used.has(audit.id)) {
      audit.earnedTitle = 'Anti Audit Club';
      used.add(audit.id);
    }
    const quiz = [...this.state.players].sort((a, b) => b.stats.correctAnswers - a.stats.correctAnswers)[0];
    if (quiz && quiz.stats.correctAnswers > 0 && !used.has(quiz.id)) {
      quiz.earnedTitle = 'Main Character';
      used.add(quiz.id);
    }
    const bottom = ranked[ranked.length - 1];
    if (bottom && !used.has(bottom.id)) {
      bottom.earnedTitle = 'Kandidat Comeback';
      used.add(bottom.id);
    }
    for (const p of this.state.players) {
      if (!p.earnedTitle) p.earnedTitle = 'Bestie Tim';
    }
  }

  public addPlayer(name: string, isBot: boolean, actorId?: string): void {
    if (!this.isHostActor(actorId)) return;
    if (this.state.phase !== 'LOBBY' || this.state.players.length >= 8) return;
    const defaultBot = BOT_NAMES.find((b) => !this.state.players.some((p) => p.name === b)) || `Bot ${this.state.players.length + 1}`;
    const p = createPlayer(name.trim() || (isBot ? defaultBot : `Pemain ${this.state.players.length + 1}`), this.state.players.length, {
      isBot,
      teamId: TEAMS[this.state.players.length % TEAMS.length].id,
    });
    this.state.players.push(p);
    this.log(`${p.name}${isBot ? ' (Bot)' : ''} ditambahkan.`, 'neutral');
    this.emit();
  }

  public removePlayer(id: string, actorId?: string): void {
    if (!this.isHostActor(actorId)) return;
    if (this.state.phase !== 'LOBBY') return;
    const idx = this.state.players.findIndex((p) => p.id === id && !p.isHost);
    if (idx !== -1) {
      const removed = this.state.players.splice(idx, 1)[0];
      this.log(`${removed.name} keluar dari lobi.`, 'neutral');
      this.emit();
    }
  }

  public setTeam(playerId: string, teamId: string, actorId?: string): void {
    if (this.state.settings.playStyle === 'ONLINE' && actorId && actorId !== this.hostId && actorId !== playerId) return;
    const p = this.state.players.find((x) => x.id === playerId);
    if (p && TEAMS.some((t) => t.id === teamId)) {
      p.teamId = teamId;
      this.emit();
    }
  }

  public updateSettings(patch: Partial<RoomSettings>, actorId?: string): void {
    if (!this.isHostActor(actorId)) return;
    if (this.state.phase !== 'LOBBY') return;
    if (patch.mode === 'INDIVIDUAL' || patch.mode === 'TEAM') this.state.settings.mode = patch.mode;
    if (typeof patch.totalRounds === 'number' && [4, 6, 10, 14].includes(patch.totalRounds)) {
      this.state.settings.totalRounds = patch.totalRounds;
    }
    if (typeof patch.quizTimerSec === 'number' && patch.quizTimerSec >= 10 && patch.quizTimerSec <= 40) {
      this.state.settings.quizTimerSec = patch.quizTimerSec;
    }
    if (Array.isArray(patch.selectedCategories)) {
      const valid = Array.from(
        new Set(
          patch.selectedCategories.filter((c): c is QuizCategory =>
            ALL_QUIZ_CATEGORY_IDS.includes(c as QuizCategory)
          )
        )
      );
      if (valid.length >= 1) this.state.settings.selectedCategories = valid;
    }
    if (Array.isArray(patch.rewards) && patch.rewards.length === 3) {
      this.state.settings.rewards = patch.rewards.map((r) => String(r).slice(0, 80)) as [string, string, string];
    }
    if (Array.isArray(patch.challenges) && patch.challenges.length >= 2) {
      this.state.settings.challenges = patch.challenges.map((c) => String(c).trim().slice(0, 140)).filter(Boolean).slice(0, 20);
    }
    this.emit();
  }

  public startGame(actorId?: string): void {
    if (!this.isHostActor(actorId)) return;
    if (this.state.phase !== 'LOBBY') return;
    if (this.state.players.length < 2) {
      this.state.players.push(createPlayer(BOT_NAMES[0], this.state.players.length, { isBot: true }));
    }
    this.state.players = shuffle(this.state.players);
    this.state.phase = 'TURN_WAIT';
    this.state.round = 1;
    this.state.activePlayerIndex = 0;
    const orderText = this.state.players.map((p) => p.name).join(' → ');
    this.log(`Urutan main diacak: ${orderText}.`, 'good');
    this.log('Game dimulai! Work smart, slay KPI, jangan lupa ngopi.', 'good');
    this.emit();
    this.maybeBotTurn();
  }

  public usePowerUp(powerUp: PowerUpType, actorId?: string): void {
    const active = this.activePlayer();
    if (!active || this.state.phase !== 'TURN_WAIT' || powerUp === 'TAMENG_AUDIT' || this.state.usedPowerUpThisTurn) return;
    if (actorId !== undefined && !this.canActAs(actorId, active.id)) return;
    const idx = active.powerUps.indexOf(powerUp);
    if (idx === -1) return;
    active.powerUps.splice(idx, 1);
    this.state.usedPowerUpThisTurn = powerUp;
    if (powerUp === 'BONUS_KUIS') active.redemptionActive = true;
    this.emit();
  }

  public rollDice(actorId?: string): void {
    const active = this.activePlayer();
    if (!active || this.state.phase !== 'TURN_WAIT') return;
    if (actorId !== undefined && !this.canActAs(actorId, active.id)) return;
    const dieVal = Math.floor(Math.random() * 6) + 1;
    const doubled = this.state.usedPowerUpThisTurn === 'DADU_X2';
    const total = doubled ? dieVal * 2 : dieVal;
    this.state.lastDice = [dieVal, doubled ? 2 : 0];
    this.state.usedPowerUpThisTurn = null;
    this.state.phase = 'ROLLING';
    this.log(`${active.name} melempar dadu: ${dieVal}${doubled ? ` ×2 = ${total}` : ''}!`, 'neutral');
    this.emit();

    let stepsLeft = total;
    let passedStart = false;
    const iv = window.setInterval(() => {
      if (stepsLeft > 0) {
        active.position = (active.position + 1) % BOARD_SIZE;
        if (active.position === 0 && stepsLeft > 1) {
          passedStart = true;
          addScore(active, 250);
        }
        stepsLeft -= 1;
        this.emit();
      } else {
        window.clearInterval(iv);
        this.intervals = this.intervals.filter((x) => x !== iv);
        this.resolveTile(active, passedStart);
      }
    }, 200);
    this.intervals.push(iv);
  }

  private resolveTile(player: PlayerState, passedStart: boolean): void {
    const tile = BOARD_TILES[player.position];
    if (tile.type === 'START') {
      addScore(player, 200);
      this.state.resultSummary = {
        title: 'Tepat di Petak Gajian!',
        subtitle: `${player.name} mendapat bonus kas ekstra.`,
        categoryLabel: 'Gajian',
        deltas: [{ playerId: player.id, playerName: player.name, delta: 200 + (passedStart ? 250 : 0) }],
        nextAction: this.nextAfterTile(),
      };
      this.state.phase = 'TILE_RESULT';
      this.emit();
      return;
    }

    if (tile.type === 'BONUS') {
      const bonus = [150, 200, 250, 300][Math.floor(Math.random() * 4)];
      addScore(player, bonus);
      this.state.resultSummary = {
        title: tile.label,
        subtitle: 'Penagihan piutang lancar, arus kas mengalir deras!',
        categoryLabel: 'Kas Masuk',
        deltas: [{ playerId: player.id, playerName: player.name, delta: bonus }],
        nextAction: this.nextAfterTile(),
      };
      this.state.phase = 'TILE_RESULT';
      this.emit();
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
      const question = this.pickQuestion(cat);
      const catName = getCategoryMeta(question.category).label;
      const now = Date.now();
      this.state.activeQuiz = {
        question,
        targetPlayerId: player.id,
        startedAtMs: now,
        deadlineMs: now + this.state.settings.quizTimerSec * 1000,
        answers: {},
        revealed: false,
      };
      this.state.phase = 'TILE_QUIZ';
      this.log(`${player.name} menghadapi kuis ${catName}.`, 'neutral');
      this.emit();
      this.maybeBotTurn();
      this.later(() => {
        if (this.state.phase === 'TILE_QUIZ' && this.state.activeQuiz?.question.id === question.id && !this.state.activeQuiz.revealed) {
          this.finalizeSingleQuiz();
        }
      }, this.state.settings.quizTimerSec * 1000 + 300);
      return;
    }

    if (tile.type === 'TENDER') {
      const scenario = this.pickTenderScenario();
      this.state.activeTender = {
        scenario,
        deadlineMs: Date.now() + 18000,
        picks: {},
        revealed: false,
      };
      this.state.phase = 'TILE_TENDER';
      this.emit();
      this.maybeBotTurn();
      this.later(() => {
        if (this.state.phase === 'TILE_TENDER' && this.state.activeTender?.scenario.id === scenario.id && !this.state.activeTender.revealed) {
          this.finalizeTender();
        }
      }, 18300);
      return;
    }

    if (tile.type === 'AUDIT') {
      const shieldIdx = player.powerUps.indexOf('TAMENG_AUDIT');
      if (shieldIdx !== -1) {
        player.powerUps.splice(shieldIdx, 1);
        player.stats.auditsDodged += 1;
        this.state.resultSummary = {
          title: 'Tameng Audit Aktif!',
          subtitle: `${player.name} langsung lolos pemeriksaan tanpa potongan kas.`,
          categoryLabel: 'Audit Mendadak',
          deltas: [{ playerId: player.id, playerName: player.name, delta: 0, note: 'Lolos pakai tameng' }],
          nextAction: this.nextAfterTile(),
        };
        this.state.phase = 'TILE_RESULT';
        this.emit();
        return;
      }
      this.state.activeAudit = {
        playerId: player.id,
        promptText: AUDIT_PROMPTS[Math.floor(Math.random() * AUDIT_PROMPTS.length)],
        penalty: 120,
        verificationQuestion: this.pickQuestion(),
        answered: false,
        dodged: false,
      };
      this.state.phase = 'TILE_AUDIT';
      this.emit();
      this.maybeBotTurn();
      return;
    }

    if (tile.type === 'REIMBURSE') {
      this.state.activeReimburse = {
        playerId: player.id,
        choices: shuffle(REIMBURSE_CARDS).slice(0, 3),
        pickedCardId: null,
      };
      this.state.phase = 'TILE_REIMBURSE';
      this.emit();
      this.maybeBotTurn();
      return;
    }

    const pool = this.state.settings.challenges.length > 0 ? this.state.settings.challenges : DEFAULT_CHALLENGES;
    this.state.activeChallenge = {
      playerId: player.id,
      challengeText: pool[Math.floor(Math.random() * pool.length)],
      timerSec: 45,
      deadlineMs: Date.now() + 45000,
      status: 'PENDING',
    };
    this.state.phase = 'TILE_CHALLENGE';
    this.log(`Misi Kedekatan Tim untuk ${player.name}!`, 'warn');
    this.emit();
    this.maybeBotTurn();
  }

  public answerQuiz(choiceIndex: number, actorId?: string): void {
    const q = this.state.activeQuiz;
    if (!q || q.revealed || choiceIndex < 0 || choiceIndex > 3) return;
    if (this.state.phase === 'TILE_QUIZ') {
      const targetId = q.targetPlayerId!;
      if (actorId !== undefined && !this.canActAs(actorId, targetId)) return;
      if (q.answers[targetId]) return;
      q.answers[targetId] = {
        choiceIndex,
        answeredAtMs: Date.now(),
        isCorrect: choiceIndex === q.question.correctIndex,
        pointsAwarded: 0,
      };
      this.finalizeSingleQuiz();
    } else if (this.state.phase === 'BLITZ_QUIZ') {
      const pid = actorId || this.hostId;
      if (!this.state.players.some((p) => p.id === pid)) return;
      if (q.answers[pid]) return;
      q.answers[pid] = {
        choiceIndex,
        answeredAtMs: Date.now(),
        isCorrect: choiceIndex === q.question.correctIndex,
        pointsAwarded: 0,
      };
      this.emit();
      if (this.state.players.every((p) => Boolean(q.answers[p.id]))) {
        this.finalizeBlitzQuiz();
      }
    }
  }

  private finalizeSingleQuiz(): void {
    const q = this.state.activeQuiz;
    if (!q || q.revealed) return;
    q.revealed = true;
    const target = this.state.players.find((p) => p.id === q.targetPlayerId);
    if (!target) return;
    target.stats.totalQuestions += 1;
    const ans = q.answers[target.id];
    let delta = -50;
    let title = 'Waktu Habis!';
    let note = 'Tidak sempat menjawab';

    if (ans) {
      if (ans.isCorrect) {
        target.streak += 1;
        target.stats.correctAnswers += 1;
        if (target.streak > target.stats.maxStreak) target.stats.maxStreak = target.streak;
        const base = q.question.difficulty === 'MENANTANG' ? 300 : q.question.difficulty === 'SEDANG' ? 240 : 200;
        const mult = (target.streak >= 3 ? 1.5 : 1) * (target.redemptionActive ? 2 : 1);
        delta = Math.round(base * mult);
        title = 'Jawaban Tepat!';
        note = target.redemptionActive ? 'Bonus 2x' : target.streak >= 3 ? `Streak ${target.streak}x` : 'Mantap!';
        target.redemptionActive = false;
      } else {
        target.streak = 0;
        target.redemptionActive = false;
        delta = -40;
        title = 'Belum Tepat';
        note = 'Koreksi -40 poin';
      }
    } else {
      target.streak = 0;
    }
    addScore(target, delta);
    this.emit();

    this.later(() => {
      if (this.state.phase !== 'TILE_QUIZ') return;
      this.state.activeQuiz = null;
      this.state.resultSummary = {
        title,
        subtitle: `${target.name} — Jawaban benar: ${String.fromCharCode(65 + q.question.correctIndex)}. ${q.question.options[q.question.correctIndex]}`,
        categoryLabel: `Kuis ${getCategoryMeta(q.question.category).label}`,
        explanation: q.question.explanation,
        deltas: [{ playerId: target.id, playerName: target.name, delta, note }],
        nextAction: this.nextAfterTile(),
      };
      this.state.phase = 'TILE_RESULT';
      this.emit();
    }, 1500);
  }

  private finalizeBlitzQuiz(): void {
    const q = this.state.activeQuiz;
    if (!q || q.revealed) return;
    q.revealed = true;
    const correctList = this.state.players
      .map((p) => ({ p, ans: q.answers[p.id] }))
      .filter((x) => x.ans?.isCorrect)
      .sort((a, b) => (a.ans?.answeredAtMs || 0) - (b.ans?.answeredAtMs || 0));

    const deltas = this.state.players.map((p) => {
      p.stats.totalQuestions += 1;
      const ans = q.answers[p.id];
      if (ans?.isCorrect) {
        p.streak += 1;
        p.stats.correctAnswers += 1;
        const r = correctList.findIndex((x) => x.p.id === p.id);
        const delta = (200 + (r === 0 ? 150 : r === 1 ? 80 : 30)) * (p.redemptionActive ? 2 : 1);
        addScore(p, delta);
        p.redemptionActive = false;
        return { playerId: p.id, playerName: p.name, delta, note: r === 0 ? 'Tercepat!' : 'Benar' };
      }
      p.streak = 0;
      const delta = ans ? -30 : 0;
      if (delta) addScore(p, delta);
      return { playerId: p.id, playerName: p.name, delta, note: ans ? 'Salah' : 'Tidak jawab' };
    });

    const ranked = getRanked(this.state.players);
    if (ranked.length > 1) ranked[ranked.length - 1].redemptionActive = true;
    this.emit();

    this.later(() => {
      if (this.state.phase !== 'BLITZ_QUIZ') return;
      this.state.activeQuiz = null;
      this.state.resultSummary = {
        title: `Hasil Kuis Rebutan Ronde ${this.state.round}`,
        subtitle: `Jawaban benar: ${String.fromCharCode(65 + q.question.correctIndex)}. ${q.question.options[q.question.correctIndex]}`,
        categoryLabel: `Kuis Serentak · ${getCategoryMeta(q.question.category).label}`,
        explanation: q.question.explanation,
        deltas: deltas.sort((a, b) => b.delta - a.delta),
        nextAction: 'NEXT_ROUND',
      };
      this.state.phase = 'BLITZ_RESULT';
      this.emit();
    }, 1700);
  }

  public pickTender(vendorId: string, actorId?: string): void {
    const t = this.state.activeTender;
    if (!t || t.revealed || this.state.phase !== 'TILE_TENDER') return;
    const pid = actorId || this.hostId;
    if (!this.state.players.some((p) => p.id === pid)) return;
    if (t.picks[pid]) return;
    t.picks[pid] = { vendorId, pointsAwarded: 0 };
    this.emit();
    if (this.state.players.every((p) => Boolean(t.picks[p.id]))) this.finalizeTender();
  }

  private finalizeTender(): void {
    const t = this.state.activeTender;
    if (!t || t.revealed) return;
    t.revealed = true;
    const deltas = this.state.players.map((p) => {
      const pick = t.picks[p.id];
      const v = pick ? t.scenario.vendors.find((x) => x.id === pick.vendorId) : undefined;
      if (!v) return { playerId: p.id, playerName: p.name, delta: 0, note: 'Tidak ikut' };
      addScore(p, v.pointsReward);
      if (v.isBest) p.stats.tendersWon += 1;
      return { playerId: p.id, playerName: p.name, delta: v.pointsReward, note: v.name };
    });
    const best = t.scenario.vendors.find((v) => v.isBest)!;
    this.emit();

    this.later(() => {
      if (this.state.phase !== 'TILE_TENDER') return;
      this.state.activeTender = null;
      this.state.resultSummary = {
        title: `Pemenang Tender: ${best.name}`,
        subtitle: best.outcomeText,
        categoryLabel: 'Evaluasi Tender',
        deltas: deltas.sort((a, b) => b.delta - a.delta),
        nextAction: this.nextAfterTile(),
      };
      this.state.phase = 'TILE_RESULT';
      this.emit();
    }, 1800);
  }

  public answerAudit(choiceIndex: number, actorId?: string): void {
    const a = this.state.activeAudit;
    if (!a || a.answered || this.state.phase !== 'TILE_AUDIT') return;
    const target = this.state.players.find((p) => p.id === a.playerId);
    if (!target) return;
    if (actorId !== undefined && !this.canActAs(actorId, target.id)) return;
    a.answered = true;
    target.stats.totalQuestions += 1;
    a.dodged = choiceIndex === a.verificationQuestion.correctIndex;
    if (a.dodged) {
      target.stats.auditsDodged += 1;
      addScore(target, 100);
      this.log(`${target.name} lolos audit mendadak (+100)!`, 'good');
    } else {
      addScore(target, -a.penalty);
      this.log(`${target.name} kena koreksi audit (-${a.penalty}).`, 'bad');
    }
    this.emit();

    this.later(() => {
      if (this.state.phase !== 'TILE_AUDIT') return;
      this.state.activeAudit = null;
      this.state.resultSummary = {
        title: a.dodged ? 'Lolos Audit!' : 'Kena Koreksi Audit!',
        subtitle: a.dodged ? `${target.name} berhasil verifikasi (+100).` : `${target.name} kena penyesuaian (-${a.penalty}).`,
        categoryLabel: 'Audit Mendadak',
        explanation: a.verificationQuestion.explanation,
        deltas: [{ playerId: target.id, playerName: target.name, delta: a.dodged ? 100 : -a.penalty }],
        nextAction: this.nextAfterTile(),
      };
      this.state.phase = 'TILE_RESULT';
      this.emit();
    }, 1200);
  }

  public pickReimburse(cardId: string, actorId?: string): void {
    const rb = this.state.activeReimburse;
    if (!rb || rb.pickedCardId || this.state.phase !== 'TILE_REIMBURSE') return;
    const target = this.state.players.find((p) => p.id === rb.playerId);
    const card = rb.choices.find((c) => c.id === cardId);
    if (!target || !card) return;
    if (actorId !== undefined && !this.canActAs(actorId, target.id)) return;
    rb.pickedCardId = card.id;
    const leader = getRanked(this.state.players).find((p) => p.id !== target.id);
    const deltas: { playerId: string; playerName: string; delta: number; note?: string }[] = [];

    if (card.effect === 'CASH_200') { addScore(target, 200); deltas.push({ playerId: target.id, playerName: target.name, delta: 200 }); }
    else if (card.effect === 'CASH_300') { addScore(target, 300); deltas.push({ playerId: target.id, playerName: target.name, delta: 300 }); }
    else if (card.effect === 'STEAL_150') {
      const stolen = leader ? Math.min(150, leader.score) : 0;
      if (leader && stolen > 0) {
        addScore(leader, -stolen);
        addScore(target, stolen);
        deltas.push({ playerId: target.id, playerName: target.name, delta: stolen });
        deltas.push({ playerId: leader.id, playerName: leader.name, delta: -stolen });
      } else {
        addScore(target, 150);
        deltas.push({ playerId: target.id, playerName: target.name, delta: 150 });
      }
    } else if (card.effect === 'POWER_DADU_X2') { target.powerUps.push('DADU_X2'); deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: 'Dadu x2' }); }
    else if (card.effect === 'POWER_TAMENG') { target.powerUps.push('TAMENG_AUDIT'); deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: 'Tameng Audit' }); }
    else if (card.effect === 'POWER_BONUS_KUIS') { target.powerUps.push('BONUS_KUIS'); deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: 'Kuis 2x' }); }
    else if (card.effect === 'ADVANCE_3') {
      const old = target.position;
      target.position = (target.position + 3) % BOARD_SIZE;
      const b = target.position < old ? 250 : 0;
      if (b) addScore(target, b);
      deltas.push({ playerId: target.id, playerName: target.name, delta: b, note: 'Maju +3' });
    } else if (card.effect === 'SWAP_LEADER' && leader) {
      const tmp = target.position;
      target.position = leader.position;
      leader.position = tmp;
      deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: `Tukar dgn ${leader.name}` });
    }

    this.state.activeReimburse = null;
    this.state.resultSummary = {
      title: card.title,
      subtitle: card.description,
      categoryLabel: 'Kartu Klaim',
      deltas,
      nextAction: this.nextAfterTile(),
    };
    this.state.phase = 'TILE_RESULT';
    this.emit();
  }

  public resolveChallenge(done: boolean): void {
    const ch = this.state.activeChallenge;
    if (!ch || this.state.phase !== 'TILE_CHALLENGE') return;
    const target = this.state.players.find((p) => p.id === ch.playerId);
    if (!target) return;
    const delta = done ? 180 : -80;
    if (done) target.stats.challengesCompleted += 1;
    addScore(target, delta);
    this.state.activeChallenge = null;
    this.state.resultSummary = {
      title: done ? 'Misi Kompak Selesai!' : 'Misi Dilewati',
      subtitle: done ? `Mantap ${target.name}, makin akrab nih!` : 'Tidak apa-apa, lanjut giliran berikutnya.',
      categoryLabel: 'Misi Kedekatan Tim',
      deltas: [{ playerId: target.id, playerName: target.name, delta }],
      nextAction: this.nextAfterTile(),
    };
    this.state.phase = 'TILE_RESULT';
    this.emit();
  }

  public continueGame(): void {
    const action = this.state.resultSummary?.nextAction;
    if (!action) return;
    this.state.resultSummary = null;
    this.state.usedPowerUpThisTurn = null;

    if (action === 'START_BLITZ') {
      const q = this.pickQuestion();
      const now = Date.now();
      this.state.activeQuiz = {
        question: q,
        targetPlayerId: null,
        startedAtMs: now,
        deadlineMs: now + this.state.settings.quizTimerSec * 1000,
        answers: {},
        revealed: false,
      };
      this.state.phase = 'BLITZ_QUIZ';
      this.log(`BABAK KUIS REBUTAN Ronde ${this.state.round}! Semua pemain ikut jawab!`, 'warn');
      this.emit();
      this.maybeBotTurn();
      this.later(() => {
        if (this.state.phase === 'BLITZ_QUIZ' && this.state.activeQuiz?.question.id === q.id && !this.state.activeQuiz.revealed) {
          this.finalizeBlitzQuiz();
        }
      }, this.state.settings.quizTimerSec * 1000 + 300);
      return;
    }

    if (action === 'NEXT_ROUND') {
      this.state.round += 1;
      this.state.activePlayerIndex = 0;
      this.state.phase = 'TURN_WAIT';
      this.log(`Ronde ${this.state.round} dimulai!`, 'neutral');
      this.emit();
      this.maybeBotTurn();
      return;
    }

    if (action === 'FINISH_GAME') {
      this.assignTitles();
      const ranked = getRanked(this.state.players);
      const bottom = ranked[ranked.length - 1];
      this.state.wheel = {
        targetPlayerId: bottom.id,
        options: this.state.settings.challenges.length > 0 ? [...this.state.settings.challenges] : [...DEFAULT_CHALLENGES],
        spinning: false,
        spinNonce: 0,
        selectedIndex: null,
        timerStartedAtMs: null,
        timerDurationSec: 30,
        completed: false,
      };
      this.state.phase = 'FINAL_PODIUM';
      this.log(`Permainan selesai! Juara 1: ${ranked[0].name}!`, 'good');
      this.emit();
      return;
    }

    this.state.activePlayerIndex = (this.state.activePlayerIndex + 1) % this.state.players.length;
    this.state.phase = 'TURN_WAIT';
    this.emit();
    this.maybeBotTurn();
  }

  public openWheel(): void {
    if (this.state.phase === 'FINAL_PODIUM') {
      this.state.phase = 'FINAL_WHEEL';
      this.emit();
    }
  }

  public spinWheel(): void {
    const w = this.state.wheel;
    if (!w) return;
    w.spinning = true;
    w.spinNonce += 1;
    w.selectedIndex = Math.floor(Math.random() * w.options.length);
    w.timerStartedAtMs = null;
    w.completed = false;
    this.state.phase = 'FINAL_WHEEL';
    this.emit();
    const nonce = w.spinNonce;
    this.later(() => {
      if (!this.state.wheel || this.state.wheel.spinNonce !== nonce) return;
      this.state.wheel.spinning = false;
      this.state.wheel.timerStartedAtMs = Date.now();
      this.emit();
    }, 4200);
  }

  public completeWheel(): void {
    if (this.state.wheel) {
      this.state.wheel.completed = true;
      const target = this.state.players.find((p) => p.id === this.state.wheel?.targetPlayerId);
      if (target) {
        target.stats.challengesCompleted += 1;
        this.log(`${target.name} menyelesaikan tantangan juru kunci dengan sportif!`, 'good');
      }
      this.emit();
    }
  }

  public resetRoom(): void {
    this.clearTimers();
    this.botToken += 1;
    this.state.phase = 'LOBBY';
    this.state.round = 1;
    this.state.activePlayerIndex = 0;
    this.state.lastDice = null;
    this.state.usedPowerUpThisTurn = null;
    this.state.activeQuiz = null;
    this.state.activeTender = null;
    this.state.activeReimburse = null;
    this.state.activeAudit = null;
    this.state.activeChallenge = null;
    this.state.resultSummary = null;
    this.state.wheel = null;
    for (const p of this.state.players) {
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
    this.log('Meja di-reset. Siap main ronde baru!', 'good');
    this.emit();
  }

  private maybeBotTurn(): void {
    const token = ++this.botToken;
    const active = this.activePlayer();
    if (this.state.phase === 'TURN_WAIT' && active?.isBot) {
      this.later(() => {
        if (token !== this.botToken || this.state.phase !== 'TURN_WAIT') return;
        if (active.powerUps.includes('DADU_X2')) this.usePowerUp('DADU_X2');
        this.rollDice();
      }, 950);
    } else if (this.state.phase === 'TILE_QUIZ' && this.state.activeQuiz) {
      const target = this.state.players.find((p) => p.id === this.state.activeQuiz?.targetPlayerId);
      if (target?.isBot) {
        this.later(() => {
          if (token !== this.botToken || !this.state.activeQuiz || this.state.phase !== 'TILE_QUIZ') return;
          const correct = this.state.activeQuiz.question.correctIndex;
          const choice = Math.random() < 0.65 ? correct : (correct + 1 + Math.floor(Math.random() * 3)) % 4;
          this.answerQuiz(choice, target.id);
        }, 1250);
      }
    } else if (this.state.phase === 'TILE_TENDER' && this.state.activeTender) {
      for (const p of this.state.players.filter((x) => x.isBot)) {
        this.later(() => {
          if (this.state.phase !== 'TILE_TENDER' || !this.state.activeTender) return;
          const vs = this.state.activeTender.scenario.vendors;
          const pick = Math.random() < 0.55 ? vs.find((v) => v.isBest) || vs[0] : vs[Math.floor(Math.random() * vs.length)];
          this.pickTender(pick.id, p.id);
        }, 1000 + Math.random() * 1400);
      }
    } else if (this.state.phase === 'TILE_AUDIT' && this.state.activeAudit) {
      const target = this.state.players.find((p) => p.id === this.state.activeAudit?.playerId);
      if (target?.isBot) {
        this.later(() => {
          if (token !== this.botToken || !this.state.activeAudit) return;
          const c = this.state.activeAudit.verificationQuestion.correctIndex;
          this.answerAudit(Math.random() < 0.65 ? c : (c + 1) % 4, target.id);
        }, 1200);
      }
    } else if (this.state.phase === 'TILE_REIMBURSE' && this.state.activeReimburse) {
      const target = this.state.players.find((p) => p.id === this.state.activeReimburse?.playerId);
      if (target?.isBot) {
        this.later(() => {
          if (token !== this.botToken || !this.state.activeReimburse) return;
          const cs = this.state.activeReimburse.choices;
          this.pickReimburse(cs[Math.floor(Math.random() * cs.length)].id, target.id);
        }, 1100);
      }
    } else if (this.state.phase === 'TILE_CHALLENGE' && this.state.activeChallenge) {
      const target = this.state.players.find((p) => p.id === this.state.activeChallenge?.playerId);
      if (target?.isBot) {
        this.later(() => {
          if (token !== this.botToken || this.state.phase !== 'TILE_CHALLENGE') return;
          this.resolveChallenge(true);
        }, 1500);
      }
    } else if (this.state.phase === 'BLITZ_QUIZ' && this.state.activeQuiz) {
      for (const p of this.state.players.filter((x) => x.isBot)) {
        this.later(() => {
          if (this.state.phase !== 'BLITZ_QUIZ' || !this.state.activeQuiz) return;
          const c = this.state.activeQuiz.question.correctIndex;
          this.answerQuiz(Math.random() < 0.65 ? c : (c + 1 + Math.floor(Math.random() * 3)) % 4, p.id);
        }, 1100 + Math.random() * 2600);
      }
    }
  }
}
