export type GameMode = 'MD1' | 'MD3';
export type ThemeSelectionMode = 'random' | 'manual';
export type WinnerMode = 'hybrid' | 'vote_only' | 'auto';

export type RoomPhase =
  | 'LOBBY'
  | 'THEME_DRAW'
  | 'EVENT_BANNER'
  | 'AUCTION_ACTIVE'
  | 'AUCTION_SOLD'
  | 'VOTING'
  | 'ROUND_RESULTS'
  | 'MATCH_RESULTS';

export type ItemRarity = 'comum' | 'raro' | 'lendario' | 'cilada' | 'misterioso';
export type ConcreteRarity = Exclude<ItemRarity, 'misterioso'>;

export interface ThemeCriterion {
  key: string;
  label: string;
  icon: string;
  weight: number;
}

export interface ThemeSynergy {
  id: string;
  name: string;
  description: string;
  requiredItemIds: string[];
  bonusPoints: number;
  badgeEmoji: string;
}

export interface ThemeItem {
  id: string;
  themeId: string;
  name: string;
  description: string;
  category: string;
  rarity: ConcreteRarity;
  emoji: string;
  artSeed: string;
  suggestedValue: number;
  scores: Record<string, number>;
  penalty: number;
  tagLine: string;
  mysteryHint?: string;
}

export interface MaskedMysteryItem {
  id: 'mystery-box';
  themeId: string;
  name: string;
  description: string;
  category: string;
  rarity: 'misterioso';
  emoji: string;
  artSeed: string;
  tagLine: string;
  isMysteryMasked: true;
}

export type PublicAuctionItem =
  | (ThemeItem & { isMysteryMasked?: false })
  | MaskedMysteryItem;

export interface ThemeDefinition {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  icon: string;
  accentColor: string;
  criteria: ThemeCriterion[];
  synergies: ThemeSynergy[];
  items: ThemeItem[];
  isCustom?: boolean;
}

export interface ThemeSummary {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  icon: string;
  accentColor: string;
  criteria: ThemeCriterion[];
  synergies: ThemeSynergy[];
  itemCount: number;
  isCustom?: boolean;
}

export interface AcquiredItem {
  item: ThemeItem;
  paidPrice: number;
  bidCount: number;
  roundNumber: number;
  wasMystery: boolean;
  wasLightning: boolean;
  scoreMultiplier: number;
  surpriseBonus: number;
  wonAt: number;
}

export interface PlayerState {
  id: string;
  nickname: string;
  avatar: string;
  isHost: boolean;
  isSpectator: boolean;
  connected: boolean;
  budget: number;
  collection: AcquiredItem[];
  totalScore: number;
  roundScores: number[];
  hasVoted: boolean;
}

export interface RoomSettings {
  mode: GameMode;
  themeSelection: ThemeSelectionMode;
  selectedThemeIds: string[];
  itemsPerRound: 6 | 10 | 12 | 16 | 20;
  bidTimerSeconds: 5 | 7 | 10;
  winnerMode: WinnerMode;
  votingEnabled: boolean;
  chaosEnabled: boolean;
}

export interface BidEntry {
  playerId: string;
  nickname: string;
  avatar: string;
  amount: number;
  timestamp: number;
}

export interface ActiveAuctionSnapshot {
  sequenceId: number;
  itemIndex: number;
  totalItems: number;
  item: PublicAuctionItem;
  isMystery: boolean;
  isLightning: boolean;
  isSurprise: boolean;
  scoreMultiplier: number;
  cashback: number;
  currentBid: number;
  nextBidAmount: number;
  highestBidderId: string | null;
  highestBidderNickname: string | null;
  highestBidderAvatar: string | null;
  passedPlayerIds: string[];
  bidHistory: BidEntry[];
  startedAt: number;
  endsAt: number;
  durationMs: number;
  uncontested: boolean;
  resolved: boolean;
}

export interface AuctionResolution {
  sold: boolean;
  item: ThemeItem;
  winnerId: string | null;
  winnerNickname: string | null;
  winnerAvatar: string | null;
  finalPrice: number;
  bidCount: number;
  wasMystery: boolean;
  wasLightning: boolean;
  cashbackApplied: number;
  surpriseBonus: number;
  scoreMultiplier: number;
  serverNow: number;
}

export interface SpecialEventBanner {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  accent: 'emerald' | 'gold' | 'crimson' | 'cyan';
  endsAt: number;
}

export interface ThemeDrawState {
  roundNumber: number;
  totalRounds: number;
  candidates: Array<{
    id: string;
    title: string;
    shortTitle: string;
    icon: string;
    accentColor: string;
  }>;
  selectedTheme: ThemeSummary;
  endsAt: number;
}

export interface VotingState {
  endsAt: number;
  durationMs: number;
  winnerMode: WinnerMode;
  totalVoters: number;
  votedCount: number;
  votesByTarget: Record<string, number>;
}

export interface SynergyTriggered {
  id: string;
  name: string;
  description: string;
  bonusPoints: number;
  badgeEmoji: string;
  itemIds: string[];
}

export interface PlayerScoreBreakdown {
  playerId: string;
  nickname: string;
  avatar: string;
  items: AcquiredItem[];
  criteriaTotals: Record<string, number>;
  baseScore: number;
  synergies: SynergyTriggered[];
  synergyBonus: number;
  diversityBonus: number;
  efficiencyBonus: number;
  surpriseBonus: number;
  penaltyTotal: number;
  fanVotes: number;
  voteBonus: number;
  technicalScore: number;
  totalScore: number;
  spent: number;
  remaining: number;
}

export interface AwardHighlight {
  title: string;
  subtitle: string;
  playerId: string;
  playerName: string;
  playerAvatar: string;
  itemName?: string;
  itemEmoji?: string;
  metricLabel: string;
}

export interface MatchAwards {
  bestCollection: AwardHighlight | null;
  bestPurchase: AwardHighlight | null;
  mostContested: AwardHighlight | null;
  highestBid: AwardHighlight | null;
  biggestSaver: AwardHighlight | null;
  fanFavorite: AwardHighlight | null;
}

export interface RoundResultSnapshot {
  roundNumber: number;
  themeId: string;
  themeTitle: string;
  themeIcon: string;
  winnerMode: WinnerMode;
  rankings: PlayerScoreBreakdown[];
  awards: MatchAwards;
  unsoldItems: ThemeItem[];
}

export interface FinalPlayerRanking {
  rank: number;
  playerId: string;
  nickname: string;
  avatar: string;
  totalScore: number;
  technicalScore: number;
  voteBonus: number;
  fanVotes: number;
  totalSpent: number;
  totalRemaining: number;
  itemsCount: number;
  allItems: AcquiredItem[];
  synergiesUnlocked: SynergyTriggered[];
  roundScores: number[];
  latestBreakdown: PlayerScoreBreakdown;
}

export interface MatchResultSnapshot {
  matchId: string;
  roomCode: string;
  mode: GameMode;
  winnerMode: WinnerMode;
  finishedAt: string;
  rounds: RoundResultSnapshot[];
  finalRankings: FinalPlayerRanking[];
  awards: MatchAwards;
}

export interface MatchHistorySummary {
  id: string;
  roomCode: string;
  mode: GameMode;
  status: string;
  winnerName: string;
  winnerAvatar: string;
  winnerScore: number;
  themesPlayed: Array<{
    round: number;
    themeId: string;
    themeTitle: string;
    icon: string;
  }>;
  playersSummary: Array<{
    rank: number;
    nickname: string;
    avatar: string;
    totalScore: number;
    itemsCount: number;
    spent: number;
    remaining: number;
    fanVotes: number;
  }>;
  highlights: MatchAwards;
  startedAt: string;
  finishedAt: string;
}

export interface MatchHistoryDetail extends MatchHistorySummary {
  roundsDetail: RoundResultSnapshot[];
}

export interface RoomStateSnapshot {
  roomCode: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: PlayerState[];
  currentRound: number;
  totalRounds: number;
  currentTheme: ThemeSummary | null;
  themeDraw: ThemeDrawState | null;
  eventBanner: SpecialEventBanner | null;
  auction: ActiveAuctionSnapshot | null;
  lastResolution: AuctionResolution | null;
  voting: VotingState | null;
  roundResults: RoundResultSnapshot[];
  matchResult: MatchResultSnapshot | null;
  nextRoundAutoAt: number | null;
  serverNow: number;
}

export interface ReactionBroadcast {
  id: string;
  emoji: string;
  text?: string;
  nickname: string;
  avatar: string;
  timestamp: number;
}

export interface CreateThemeInput {
  title: string;
  shortTitle?: string;
  description: string;
  icon: string;
  accentColor?: string;
  criteria: ThemeCriterion[];
  synergies?: ThemeSynergy[];
  items?: Array<Omit<ThemeItem, 'id' | 'themeId' | 'artSeed'>>;
}

export interface CreateThemeItemInput {
  name: string;
  description: string;
  category: string;
  rarity: ConcreteRarity;
  emoji: string;
  suggestedValue: number;
  scores: Record<string, number>;
  penalty?: number;
  tagLine?: string;
  mysteryHint?: string;
}
