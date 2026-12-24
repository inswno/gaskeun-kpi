export type TileType =
  | 'START'
  | 'KUIS_KEU_PAJAK'
  | 'KUIS_PROCUREMENT'
  | 'KUIS_UMUM'
  | 'KUIS_MATEMATIKA'
  | 'KUIS_ISLAM'
  | 'KUIS_POP'
  | 'KUIS_KARIER'
  | 'BONUS'
  | 'TENDER'
  | 'AUDIT'
  | 'REIMBURSE'
  | 'CHALLENGE';

export type QuizCategory =
  | 'KEU_PAJAK'
  | 'PROCUREMENT'
  | 'UMUM'
  | 'MATEMATIKA'
  | 'AGAMA_ISLAM'
  | 'POP_CULTURE'
  | 'KARIER_GENZ';

export interface QuizCategoryMeta {
  id: QuizCategory;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
}

export type GameMode = 'INDIVIDUAL' | 'TEAM';
export type PlayStyle = 'ONLINE' | 'LOCAL';

export type PowerUpType = 'DADU_X2' | 'TAMENG_AUDIT' | 'BONUS_KUIS';

export interface BoardTile {
  id: number;
  type: TileType;
  label: string;
  shortLabel: string;
  gridCol: number; // 1-7
  gridRow: number; // 1-7
}

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: 'MUDAH' | 'SEDANG' | 'MENANTANG';
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface TenderVendor {
  id: string;
  name: string;
  priceJt: number;
  leadTimeDays: number;
  slaPercent: number;
  paymentTerm: string;
  note: string;
  isBest: boolean;
  outcomeText: string;
  pointsReward: number;
}

export interface TenderScenario {
  id: string;
  title: string;
  context: string;
  budgetJt: number;
  vendors: [TenderVendor, TenderVendor, TenderVendor];
}

export interface ReimburseCard {
  id: string;
  title: string;
  description: string;
  effect:
    | 'CASH_200'
    | 'CASH_300'
    | 'STEAL_150'
    | 'ADVANCE_3'
    | 'POWER_DADU_X2'
    | 'POWER_TAMENG'
    | 'POWER_BONUS_KUIS'
    | 'SWAP_LEADER';
}

export interface TeamMeta {
  id: string;
  name: string;
  color: string;
  bgSoft: string;
}

export interface PlayerStats {
  correctAnswers: number;
  totalQuestions: number;
  tendersWon: number;
  auditsDodged: number;
  challengesCompleted: number;
  cashEarned: number;
  maxStreak: number;
}

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  tokenShape: 'crown' | 'gem' | 'hex' | 'shield' | 'star' | 'coin';
  teamId: string;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  position: number;
  score: number;
  streak: number;
  redemptionActive: boolean;
  powerUps: PowerUpType[];
  stats: PlayerStats;
  lastDelta: number;
  earnedTitle?: string;
}

export interface RoomSettings {
  mode: GameMode;
  playStyle: PlayStyle;
  totalRounds: number;
  selectedCategories: QuizCategory[];
  rewards: [string, string, string];
  challenges: string[];
  quizTimerSec: number;
}

export type GamePhase =
  | 'LOBBY'
  | 'TURN_WAIT'
  | 'ROLLING'
  | 'TILE_QUIZ'
  | 'TILE_TENDER'
  | 'TILE_AUDIT'
  | 'TILE_REIMBURSE'
  | 'TILE_CHALLENGE'
  | 'TILE_RESULT'
  | 'BLITZ_QUIZ'
  | 'BLITZ_RESULT'
  | 'FINAL_PODIUM'
  | 'FINAL_WHEEL';

export interface ActiveQuizState {
  question: QuizQuestion;
  targetPlayerId: string | null; // null => blitz for everyone
  deadlineMs: number;
  startedAtMs: number;
  answers: Record<string, { choiceIndex: number; answeredAtMs: number; isCorrect: boolean; pointsAwarded: number }>;
  revealed: boolean;
}

export interface ActiveTenderState {
  scenario: TenderScenario;
  deadlineMs: number;
  picks: Record<string, { vendorId: string; pointsAwarded: number }>;
  revealed: boolean;
}

export interface ActiveReimburseState {
  playerId: string;
  choices: ReimburseCard[];
  pickedCardId: string | null;
}

export interface ActiveAuditState {
  playerId: string;
  promptText: string;
  penalty: number;
  verificationQuestion: QuizQuestion;
  answered: boolean;
  dodged: boolean;
}

export interface ActiveChallengeState {
  playerId: string;
  challengeText: string;
  timerSec: number;
  deadlineMs: number | null;
  status: 'PENDING' | 'DONE' | 'SKIPPED';
}

export interface ResultSummary {
  title: string;
  subtitle: string;
  categoryLabel: string;
  explanation?: string;
  deltas: { playerId: string; playerName: string; delta: number; note?: string }[];
  nextAction: 'NEXT_TURN' | 'START_BLITZ' | 'NEXT_ROUND' | 'FINISH_GAME';
}

export interface WheelState {
  targetPlayerId: string;
  options: string[];
  spinning: boolean;
  spinNonce: number;
  selectedIndex: number | null;
  timerStartedAtMs: number | null;
  timerDurationSec: number;
  completed: boolean;
}

export interface RoomEventLog {
  id: string;
  text: string;
  tone: 'neutral' | 'good' | 'warn' | 'bad';
  timestamp: number;
}

export interface RoomState {
  code: string;
  createdAt: number;
  phase: GamePhase;
  round: number;
  activePlayerIndex: number;
  settings: RoomSettings;
  players: PlayerState[];
  lastDice: [number, number] | null;
  usedPowerUpThisTurn: PowerUpType | null;
  activeQuiz: ActiveQuizState | null;
  activeTender: ActiveTenderState | null;
  activeReimburse: ActiveReimburseState | null;
  activeAudit: ActiveAuditState | null;
  activeChallenge: ActiveChallengeState | null;
  resultSummary: ResultSummary | null;
  wheel: WheelState | null;
  eventLog: RoomEventLog[];
  serverTimeMs: number;
}
