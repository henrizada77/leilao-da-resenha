import { v4 as uuidv4 } from 'uuid';
import {
  AVATAR_EMOJIS,
  LIVE_REACTIONS,
  LIVE_TAUNTS,
  STARTING_BUDGET,
  aggregateMatchResults,
  calculateRoundAwards,
  evaluatePlayerCollection,
  sortBreakdowns,
  type AckResponse,
  type AcquiredItem,
  type ActiveAuctionSnapshot,
  type AuctionResolution,
  type BidAcceptedEvent,
  type BidEntry,
  type MaskedMysteryItem,
  type MatchResultSnapshot,
  type PlayerState,
  type PublicAuctionItem,
  type ReactionBroadcast,
  type RoomJoinResult,
  type RoomPhase,
  type RoomSettings,
  type RoomStateSnapshot,
  type RoundResultSnapshot,
  type SpecialEventBanner,
  type ThemeDefinition,
  type ThemeDrawState,
  type ThemeItem,
  type ThemeSummary,
  type ToastEvent,
  type VotingState,
} from '@leilao/shared';
import type { GameRepository } from '../db/repository.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 12;
const MIN_PLAYERS = 2;

export interface EngineTimings {
  themeDrawMs: number;
  eventBannerMs: number;
  auctionSoldMs: number;
  mysterySoldMs: number;
  votingMs: number;
  nextRoundAutoMs: number;
  uncontestedMs: number;
  bidCooldownMs: number;
  hostMigrateGraceMs: number;
}

export const DEFAULT_TIMINGS: EngineTimings = {
  themeDrawMs: 4000,
  eventBannerMs: 2800,
  auctionSoldMs: 3000,
  mysterySoldMs: 3800,
  votingMs: 45000,
  nextRoundAutoMs: 14000,
  uncontestedMs: 2200,
  bidCooldownMs: 150,
  hostMigrateGraceMs: 15000,
};

interface InternalPlayer extends PlayerState {
  token: string;
  socketId: string | null;
  lastBidAt: number;
  lastReactionAt: number;
}

interface ScheduledAuctionItem {
  item: ThemeItem;
  isMystery: boolean;
  isLightning: boolean;
  isSurprise: boolean;
  scoreMultiplier: number;
  cashback: number;
  preBanner?: {
    id: string;
    title: string;
    subtitle: string;
    emoji: string;
    accent: 'emerald' | 'gold' | 'crimson' | 'cyan';
    bolsaResenhaBonus?: number;
  };
}

interface InternalAuction {
  sequenceId: number;
  itemIndex: number;
  totalItems: number;
  realItem: ThemeItem;
  isMystery: boolean;
  isLightning: boolean;
  isSurprise: boolean;
  scoreMultiplier: number;
  cashback: number;
  currentBid: number;
  highestBidderId: string | null;
  passedPlayerIds: Set<string>;
  bidHistory: BidEntry[];
  startedAt: number;
  endsAt: number;
  durationMs: number;
  uncontested: boolean;
  resolved: boolean;
}

interface InternalRoom {
  roomCode: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: InternalPlayer[];
  matchId: string;
  matchStartedAt: Date;
  currentRound: number;
  totalRounds: number;
  plannedThemes: ThemeDefinition[];
  themesById: Map<string, ThemeDefinition>;
  currentTheme: ThemeDefinition | null;
  themeDraw: ThemeDrawState | null;
  eventBanner: SpecialEventBanner | null;
  itemQueue: ScheduledAuctionItem[];
  currentItemIndex: number;
  auction: InternalAuction | null;
  auctionSeqCounter: number;
  lastResolution: AuctionResolution | null;
  roundUnsoldItems: ThemeItem[];
  votes: Map<string, string | null>; // voterId -> targetId (null = skipped)
  votingEndsAt: number;
  roundResults: RoundResultSnapshot[];
  matchResult: MatchResultSnapshot | null;
  nextRoundAutoAt: number | null;
  phaseTimer: NodeJS.Timeout | null;
  hostMigrateTimer: NodeJS.Timeout | null;
  lastActivityAt: number;
}

export interface RoomBroadcaster {
  emitState(roomCode: string, state: RoomStateSnapshot): void;
  emitBidAccepted(roomCode: string, payload: BidAcceptedEvent): void;
  emitAuctionResolved(roomCode: string, payload: AuctionResolution): void;
  emitReaction(roomCode: string, payload: ReactionBroadcast): void;
  emitToast(roomCode: string, payload: ToastEvent): void;
  emitKicked(socketId: string, reason: string): void;
}

function shuffle<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sanitizeNickname(raw: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 20);
  return cleaned.length >= 2 ? cleaned : `Jogador${Math.floor(100 + Math.random() * 899)}`;
}

function sanitizeAvatar(raw: string): string {
  const str = String(raw ?? '').trim();
  if ((AVATAR_EMOJIS as readonly string[]).includes(str)) {
    return str;
  }
  return str.length > 0 && str.length <= 4 ? str : AVATAR_EMOJIS[0];
}

function toThemeSummary(theme: ThemeDefinition): ThemeSummary {
  return {
    id: theme.id,
    title: theme.title,
    shortTitle: theme.shortTitle,
    description: theme.description,
    icon: theme.icon,
    accentColor: theme.accentColor,
    criteria: theme.criteria,
    synergies: theme.synergies,
    itemCount: theme.items.length,
    isCustom: theme.isCustom,
  };
}

function defaultSettings(overrides?: Partial<RoomSettings>): RoomSettings {
  const winnerMode =
    overrides?.winnerMode && ['hybrid', 'vote_only', 'auto'].includes(overrides.winnerMode)
      ? overrides.winnerMode
      : overrides?.votingEnabled === false
        ? 'auto'
        : 'hybrid';

  return {
    mode: overrides?.mode === 'MD3' ? 'MD3' : 'MD1',
    themeSelection: overrides?.themeSelection === 'manual' ? 'manual' : 'random',
    selectedThemeIds: Array.isArray(overrides?.selectedThemeIds)
      ? overrides.selectedThemeIds.slice(0, 3)
      : [],
    itemsPerRound:
      overrides?.itemsPerRound && [6, 10, 12, 16, 20].includes(overrides.itemsPerRound)
        ? overrides.itemsPerRound
        : 12,
    bidTimerSeconds:
      overrides?.bidTimerSeconds && [5, 7, 10].includes(overrides.bidTimerSeconds)
        ? overrides.bidTimerSeconds
        : 10,
    winnerMode,
    votingEnabled: winnerMode !== 'auto',
    chaosEnabled: overrides?.chaosEnabled ?? true,
  };
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly socketLookup = new Map<string, { roomCode: string; playerId: string }>();
  private readonly timings: EngineTimings;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly repo: GameRepository,
    private readonly broadcaster: RoomBroadcaster,
    timings?: Partial<EngineTimings>
  ) {
    this.timings = { ...DEFAULT_TIMINGS, ...timings };
    this.cleanupInterval = setInterval(() => this.pruneIdleRooms(), 5 * 60 * 1000);
    this.cleanupInterval.unref?.();
  }

  public getActiveRoomCount(): number {
    return this.rooms.size;
  }

  public getRoomPublicInfo(roomCode: string): {
    roomCode: string;
    phase: RoomPhase;
    mode: RoomSettings['mode'];
    playerCount: number;
    spectatorCount: number;
    maxPlayers: number;
    canJoinAsPlayer: boolean;
  } | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return null;
    const activePlayers = room.players.filter((p) => !p.isSpectator);
    const spectators = room.players.filter((p) => p.isSpectator);
    return {
      roomCode: room.roomCode,
      phase: room.phase,
      mode: room.settings.mode,
      playerCount: activePlayers.length,
      spectatorCount: spectators.length,
      maxPlayers: MAX_PLAYERS,
      canJoinAsPlayer: room.phase === 'LOBBY' && activePlayers.length < MAX_PLAYERS,
    };
  }

  public getRoomSnapshot(roomCode: string): RoomStateSnapshot | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    return room ? this.buildSnapshot(room) : null;
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `R${Date.now().toString(36).toUpperCase().slice(-5)}`;
  }

  public createRoom(params: {
    socketId: string;
    nickname: string;
    avatar: string;
    playerToken: string;
    settings?: Partial<RoomSettings>;
  }): AckResponse<RoomJoinResult> {
    const roomCode = this.generateRoomCode();
    const playerId = uuidv4();
    const hostPlayer: InternalPlayer = {
      id: playerId,
      token: params.playerToken || uuidv4(),
      socketId: params.socketId,
      nickname: sanitizeNickname(params.nickname),
      avatar: sanitizeAvatar(params.avatar),
      isHost: true,
      isSpectator: false,
      connected: true,
      budget: STARTING_BUDGET,
      collection: [],
      totalScore: 0,
      roundScores: [],
      hasVoted: false,
      lastBidAt: 0,
      lastReactionAt: 0,
    };

    const room: InternalRoom = {
      roomCode,
      phase: 'LOBBY',
      settings: defaultSettings(params.settings),
      players: [hostPlayer],
      matchId: uuidv4(),
      matchStartedAt: new Date(),
      currentRound: 0,
      totalRounds: params.settings?.mode === 'MD3' ? 3 : 1,
      plannedThemes: [],
      themesById: new Map(),
      currentTheme: null,
      themeDraw: null,
      eventBanner: null,
      itemQueue: [],
      currentItemIndex: 0,
      auction: null,
      auctionSeqCounter: 0,
      lastResolution: null,
      roundUnsoldItems: [],
      votes: new Map(),
      votingEndsAt: 0,
      roundResults: [],
      matchResult: null,
      nextRoundAutoAt: null,
      phaseTimer: null,
      hostMigrateTimer: null,
      lastActivityAt: Date.now(),
    };

    this.rooms.set(roomCode, room);
    this.socketLookup.set(params.socketId, { roomCode, playerId });
    const snapshot = this.buildSnapshot(room);
    void this.persistSnapshot(room);

    return {
      ok: true,
      data: {
        roomCode,
        playerId,
        reconnected: false,
        state: snapshot,
      },
    };
  }

  public joinRoom(params: {
    socketId: string;
    roomCode: string;
    nickname: string;
    avatar: string;
    playerToken: string;
    asSpectator?: boolean;
  }): AckResponse<RoomJoinResult> {
    const code = String(params.roomCode ?? '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Sala não encontrada. Confira o código e tente novamente.' };
    }

    room.lastActivityAt = Date.now();

    // Check if returning player with same playerToken (seamless reconnection!)
    const existing = room.players.find((p) => p.token === params.playerToken);
    if (existing) {
      if (existing.socketId && existing.socketId !== params.socketId) {
        this.socketLookup.delete(existing.socketId);
      }
      existing.socketId = params.socketId;
      existing.connected = true;
      if (room.phase === 'LOBBY') {
        existing.nickname = sanitizeNickname(params.nickname || existing.nickname);
        existing.avatar = sanitizeAvatar(params.avatar || existing.avatar);
      }
      this.socketLookup.set(params.socketId, { roomCode: code, playerId: existing.id });

      if (existing.isHost && room.hostMigrateTimer) {
        clearTimeout(room.hostMigrateTimer);
        room.hostMigrateTimer = null;
      }

      const snapshot = this.buildSnapshot(room);
      this.broadcaster.emitState(code, snapshot);
      this.broadcaster.emitToast(code, {
        type: 'info',
        message: `${existing.avatar} ${existing.nickname} reconectou na sala!`,
      });
      return {
        ok: true,
        data: {
          roomCode: code,
          playerId: existing.id,
          reconnected: true,
          state: snapshot,
        },
      };
    }

    const wantSpectator = Boolean(params.asSpectator) || room.phase !== 'LOBBY';
    const activePlayers = room.players.filter((p) => !p.isSpectator);

    if (!wantSpectator && activePlayers.length >= MAX_PLAYERS) {
      return {
        ok: false,
        error: `A sala já atingiu o limite de ${MAX_PLAYERS} jogadores. Entre como espectador!`,
      };
    }

    // Deduplicate nickname neatly if same name already exists
    let nick = sanitizeNickname(params.nickname);
    const existingNames = new Set(room.players.map((p) => p.nickname.toLowerCase()));
    if (existingNames.has(nick.toLowerCase())) {
      let suffix = 2;
      while (existingNames.has(`${nick} ${suffix}`.toLowerCase())) {
        suffix += 1;
      }
      nick = `${nick.slice(0, 17)} ${suffix}`;
    }

    const playerId = uuidv4();
    const newPlayer: InternalPlayer = {
      id: playerId,
      token: params.playerToken || uuidv4(),
      socketId: params.socketId,
      nickname: nick,
      avatar: sanitizeAvatar(params.avatar),
      isHost: false,
      isSpectator: wantSpectator,
      connected: true,
      budget: STARTING_BUDGET,
      collection: [],
      totalScore: 0,
      roundScores: [],
      hasVoted: false,
      lastBidAt: 0,
      lastReactionAt: 0,
    };

    room.players.push(newPlayer);
    this.socketLookup.set(params.socketId, { roomCode: code, playerId });
    const snapshot = this.buildSnapshot(room);
    this.broadcaster.emitState(code, snapshot);
    this.broadcaster.emitToast(code, {
      type: 'success',
      message: wantSpectator
        ? `👀 ${newPlayer.nickname} entrou na arquibancada (espectador).`
        : `${newPlayer.avatar} ${newPlayer.nickname} entrou na resenha!`,
    });
    void this.persistSnapshot(room);

    return {
      ok: true,
      data: {
        roomCode: code,
        playerId,
        reconnected: false,
        state: snapshot,
      },
    };
  }

  public reconnectPlayer(params: {
    socketId: string;
    roomCode: string;
    playerToken: string;
  }): AckResponse<RoomJoinResult> {
    const code = String(params.roomCode ?? '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Sala expirada ou encerrada.' };
    }

    const player = room.players.find((p) => p.token === params.playerToken);
    if (!player) {
      return { ok: false, error: 'Sessão não encontrada nesta sala.' };
    }

    if (player.socketId && player.socketId !== params.socketId) {
      this.socketLookup.delete(player.socketId);
    }
    player.socketId = params.socketId;
    player.connected = true;
    room.lastActivityAt = Date.now();
    this.socketLookup.set(params.socketId, { roomCode: code, playerId: player.id });

    if (player.isHost && room.hostMigrateTimer) {
      clearTimeout(room.hostMigrateTimer);
      room.hostMigrateTimer = null;
    }

    const snapshot = this.buildSnapshot(room);
    this.broadcaster.emitState(code, snapshot);

    return {
      ok: true,
      data: {
        roomCode: code,
        playerId: player.id,
        reconnected: true,
        state: snapshot,
      },
    };
  }

  public getSocketContext(socketId: string): { roomCode: string; playerId: string } | undefined {
    return this.socketLookup.get(socketId);
  }

  public handleDisconnect(socketId: string): void {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return;
    this.socketLookup.delete(socketId);

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return;

    const player = room.players.find((p) => p.id === ctx.playerId);
    if (!player) return;

    player.connected = false;
    player.socketId = null;
    room.lastActivityAt = Date.now();

    if (player.isHost) {
      if (room.hostMigrateTimer) clearTimeout(room.hostMigrateTimer);
      room.hostMigrateTimer = setTimeout(() => {
        this.transferHostIfNeeded(room);
      }, this.timings.hostMigrateGraceMs);
    }

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
  }

  public leaveRoom(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: true };
    this.socketLookup.delete(socketId);

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: true };

    const idx = room.players.findIndex((p) => p.id === ctx.playerId);
    if (idx === -1) return { ok: true };

    const leaving = room.players[idx];
    if (room.phase === 'LOBBY') {
      room.players.splice(idx, 1);
      if (room.players.length === 0) {
        this.destroyRoom(room.roomCode);
        return { ok: true };
      }
      if (leaving.isHost) {
        this.assignNextHost(room);
      }
    } else {
      // Mid-match: keep player record so scores/collections stay intact & allow returning
      leaving.connected = false;
      leaving.socketId = null;
      if (leaving.isHost) {
        this.assignNextHost(room);
      }
    }

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    this.broadcaster.emitToast(room.roomCode, {
      type: 'info',
      message: `${leaving.avatar} ${leaving.nickname} saiu da sala.`,
    });
    return { ok: true };
  }

  private transferHostIfNeeded(room: InternalRoom): void {
    room.hostMigrateTimer = null;
    const currentHost = room.players.find((p) => p.isHost);
    if (currentHost && currentHost.connected) return;
    this.assignNextHost(room);
  }

  private assignNextHost(room: InternalRoom): void {
    for (const p of room.players) p.isHost = false;
    const candidate =
      room.players.find((p) => p.connected && !p.isSpectator) ??
      room.players.find((p) => p.connected) ??
      room.players[0];
    if (candidate) {
      candidate.isHost = true;
      this.broadcaster.emitToast(room.roomCode, {
        type: 'info',
        message: `👑 ${candidate.nickname} agora é o admin da sala.`,
      });
      this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    }
  }

  public updateSettings(socketId: string, partial: Partial<RoomSettings>): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) return { ok: false, error: 'Apenas o admin pode alterar as regras.' };
    if (room.phase !== 'LOBBY') {
      return { ok: false, error: 'Configurações só podem ser alteradas na sala de espera.' };
    }

    room.settings = defaultSettings({ ...room.settings, ...partial });
    room.totalRounds = room.settings.mode === 'MD3' ? 3 : 1;
    room.lastActivityAt = Date.now();
    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    void this.persistSnapshot(room);
    return { ok: true };
  }

  public toggleSpectator(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room || room.phase !== 'LOBBY') {
      return { ok: false, error: 'Só é possível trocar de papel na sala de espera.' };
    }

    const player = room.players.find((p) => p.id === ctx.playerId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    if (player.isSpectator) {
      const activeCount = room.players.filter((p) => !p.isSpectator).length;
      if (activeCount >= MAX_PLAYERS) {
        return { ok: false, error: `Sala lotada (${MAX_PLAYERS} jogadores).` };
      }
      player.isSpectator = false;
    } else {
      player.isSpectator = true;
    }

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    return { ok: true };
  }

  public kickPlayer(socketId: string, targetPlayerId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room || room.phase !== 'LOBBY') {
      return { ok: false, error: 'Só é possível remover jogadores na sala de espera.' };
    }

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) return { ok: false, error: 'Apenas o admin pode remover jogadores.' };
    if (targetPlayerId === actor.id) return { ok: false, error: 'Você não pode remover a si mesmo.' };

    const idx = room.players.findIndex((p) => p.id === targetPlayerId);
    if (idx === -1) return { ok: false, error: 'Jogador não encontrado.' };

    const [removed] = room.players.splice(idx, 1);
    if (removed.socketId) {
      this.socketLookup.delete(removed.socketId);
      this.broadcaster.emitKicked(removed.socketId, 'Você foi removido da sala pelo administrador.');
    }

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    return { ok: true };
  }

  public async startGame(socketId: string): Promise<AckResponse> {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) return { ok: false, error: 'Apenas o admin pode iniciar a partida.' };
    if (room.phase !== 'LOBBY') return { ok: false, error: 'A partida já foi iniciada.' };

    const activePlayers = room.players.filter((p) => !p.isSpectator && p.connected);
    if (activePlayers.length < MIN_PLAYERS) {
      return {
        ok: false,
        error: `É preciso pelo menos ${MIN_PLAYERS} jogadores conectados para iniciar.`,
      };
    }

    const allThemes = (await this.repo.listAllThemesWithItems()).filter((t) => t.items.length >= 6);
    if (allThemes.length === 0) {
      return { ok: false, error: 'Nenhum tema disponível no banco de dados.' };
    }

    const totalRounds = room.settings.mode === 'MD3' ? 3 : 1;
    const chosen: ThemeDefinition[] = [];
    const byId = new Map(allThemes.map((t) => [t.id, t]));

    if (room.settings.themeSelection === 'manual' && room.settings.selectedThemeIds.length > 0) {
      for (const tid of room.settings.selectedThemeIds) {
        const found = byId.get(tid);
        if (found && !chosen.some((c) => c.id === found.id)) {
          chosen.push(found);
        }
        if (chosen.length === totalRounds) break;
      }
    }

    const remainingPool = shuffle(allThemes.filter((t) => !chosen.some((c) => c.id === t.id)));
    while (chosen.length < totalRounds && remainingPool.length > 0) {
      chosen.push(remainingPool.shift()!);
    }
    // Fallback if fewer than 3 themes exist in custom DB
    while (chosen.length < totalRounds) {
      chosen.push(allThemes[chosen.length % allThemes.length]);
    }

    room.matchId = uuidv4();
    room.matchStartedAt = new Date();
    room.totalRounds = totalRounds;
    room.plannedThemes = chosen;
    room.themesById = new Map(allThemes.map((t) => [t.id, t]));
    room.roundResults = [];
    room.matchResult = null;
    room.lastResolution = null;
    room.lastActivityAt = Date.now();

    for (const p of room.players) {
      p.totalScore = 0;
      p.roundScores = [];
      p.collection = [];
      p.budget = STARTING_BUDGET;
      p.hasVoted = false;
    }

    this.beginRound(room, 1, allThemes);
    return { ok: true };
  }

  private beginRound(room: InternalRoom, roundNumber: number, allThemesPool?: ThemeDefinition[]): void {
    this.clearPhaseTimer(room);
    const theme = room.plannedThemes[roundNumber - 1];
    if (!theme) return;

    room.currentRound = roundNumber;
    room.currentTheme = theme;
    room.roundUnsoldItems = [];
    room.lastResolution = null;
    room.auction = null;
    room.eventBanner = null;
    room.nextRoundAutoAt = null;
    room.votes.clear();

    // Reset R$ 100 budget & round collection for every round (essential in MD3!)
    for (const p of room.players) {
      p.budget = STARTING_BUDGET;
      p.collection = [];
      p.hasVoted = false;
    }

    // Build randomized non-repeating item queue + special twists
    const shuffledItems = shuffle(theme.items).slice(
      0,
      Math.min(room.settings.itemsPerRound, theme.items.length)
    );
    room.itemQueue = this.scheduleTwists(shuffledItems, room.settings.chaosEnabled);
    room.currentItemIndex = 0;

    // Build roulette candidates for Theme Draw animation
    const pool = allThemesPool ?? [...room.themesById.values()];
    const others = shuffle(pool.filter((t) => t.id !== theme.id)).slice(0, 8);
    const candidates = shuffle([theme, ...others]).map((t) => ({
      id: t.id,
      title: t.title,
      shortTitle: t.shortTitle,
      icon: t.icon,
      accentColor: t.accentColor,
    }));

    const endsAt = Date.now() + this.timings.themeDrawMs;
    room.phase = 'THEME_DRAW';
    room.themeDraw = {
      roundNumber,
      totalRounds: room.totalRounds,
      candidates,
      selectedTheme: toThemeSummary(theme),
      endsAt,
    };

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    void this.persistSnapshot(room);

    room.phaseTimer = setTimeout(() => {
      room.themeDraw = null;
      this.startNextItemOrVoting(room);
    }, this.timings.themeDrawMs);
  }

  private scheduleTwists(items: ThemeItem[], chaosEnabled: boolean): ScheduledAuctionItem[] {
    const scheduled: ScheduledAuctionItem[] = items.map((item) => ({
      item,
      isMystery: false,
      isLightning: false,
      isSurprise: false,
      scoreMultiplier: 1,
      cashback: 0,
    }));

    if (!chaosEnabled || scheduled.length < 4) {
      return scheduled;
    }

    // Pick indices after item 0 so the very first auction teaches the clean core rule!
    const eligible = scheduled.map((_, idx) => idx).slice(1);
    const picked = shuffle(eligible);

    // 1. Mystery Box (prefer 1 on short rounds, 2 on 12+ rounds)
    const mysteryCount = scheduled.length >= 12 ? 2 : 1;
    for (let i = 0; i < mysteryCount && picked.length > 0; i++) {
      const idx = picked.shift()!;
      scheduled[idx].isMystery = true;
      if (i === 0) {
        scheduled[idx].preBanner = {
          id: `evt-mystery-${idx}`,
          title: 'CAIXA MISTERIOSA!',
          subtitle: 'Ninguém sabe o que tem dentro — pode ser item Lendário ou uma Cilada épica!',
          emoji: '🎁',
          accent: 'cyan',
        };
      }
    }

    // 2. Lightning Auction (5s timer)
    const lightningCount = scheduled.length >= 12 ? 2 : 1;
    for (let i = 0; i < lightningCount && picked.length > 0; i++) {
      const idx = picked.shift()!;
      scheduled[idx].isLightning = true;
      if (i === 0) {
        scheduled[idx].preBanner = {
          id: `evt-lightning-${idx}`,
          title: 'LEILÃO RELÂMPAGO!',
          subtitle: 'Cronômetro acelerado para 5 segundos! Piscou, perdeu o martelo!',
          emoji: '⚡',
          accent: 'crimson',
        };
      }
    }

    // 3. Surprise Bonus item (+10 pts)
    if (picked.length > 0) {
      const idx = picked.shift()!;
      scheduled[idx].isSurprise = true;
    }

    // 4. Special Round Turbo 1.5x (pick a non-cilada item if available)
    const turboIdx = picked.find((idx) => scheduled[idx].item.rarity !== 'cilada');
    if (turboIdx !== undefined) {
      picked.splice(picked.indexOf(turboIdx), 1);
      scheduled[turboIdx].scoreMultiplier = 1.5;
      scheduled[turboIdx].preBanner = {
        id: `evt-turbo-${turboIdx}`,
        title: 'RODADA ESPECIAL: PONTOS x1.5!',
        subtitle: 'O próximo objeto vale 50% mais pontos na avaliação final!',
        emoji: '🔥',
        accent: 'gold',
      };
    }

    // 5. Random Event: Cashback + Bolsa-Resenha on mid-late item
    const midIdx = picked.find((idx) => idx >= Math.floor(scheduled.length / 2));
    if (midIdx !== undefined) {
      scheduled[midIdx].cashback = 3;
      scheduled[midIdx].preBanner = {
        id: `evt-cashback-${midIdx}`,
        title: 'EVENTO ALEATÓRIO: BOLSA-RESENHA!',
        subtitle: 'Quem tiver menos itens ganha +R$ 5 agora, e o vencedor deste item recebe R$ 3 de cashback!',
        emoji: '💸',
        accent: 'emerald',
        bolsaResenhaBonus: 5,
      };
    }

    return scheduled;
  }

  private startNextItemOrVoting(room: InternalRoom): void {
    this.clearPhaseTimer(room);

    if (room.currentItemIndex >= room.itemQueue.length) {
      const activePlayers = room.players.filter((p) => !p.isSpectator);
      if (room.settings.winnerMode !== 'auto' && activePlayers.length >= 2) {
        this.beginVoting(room);
      } else {
        void this.finalizeRound(room);
      }
      return;
    }

    const nextScheduled = room.itemQueue[room.currentItemIndex];
    if (nextScheduled.preBanner) {
      // Apply Bolsa-Resenha bonus if present
      if (nextScheduled.preBanner.bolsaResenhaBonus) {
        const active = room.players.filter((p) => !p.isSpectator);
        if (active.length > 0) {
          const minItems = Math.min(...active.map((p) => p.collection.length));
          const recipients = active.filter((p) => p.collection.length === minItems);
          for (const r of recipients) {
            r.budget += nextScheduled.preBanner.bolsaResenhaBonus;
          }
        }
      }

      const endsAt = Date.now() + this.timings.eventBannerMs;
      room.phase = 'EVENT_BANNER';
      room.eventBanner = {
        id: nextScheduled.preBanner.id,
        title: nextScheduled.preBanner.title,
        subtitle: nextScheduled.preBanner.subtitle,
        emoji: nextScheduled.preBanner.emoji,
        accent: nextScheduled.preBanner.accent,
        endsAt,
      };
      this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));

      room.phaseTimer = setTimeout(() => {
        room.eventBanner = null;
        this.beginAuctionForScheduledItem(room, nextScheduled);
      }, this.timings.eventBannerMs);
      return;
    }

    this.beginAuctionForScheduledItem(room, nextScheduled);
  }

  private beginAuctionForScheduledItem(room: InternalRoom, scheduled: ScheduledAuctionItem): void {
    this.clearPhaseTimer(room);
    const baseMs = room.settings.bidTimerSeconds * 1000;
    const durationMs = scheduled.isLightning ? Math.min(5000, baseMs) : baseMs;
    const now = Date.now();
    room.auctionSeqCounter += 1;
    const seq = room.auctionSeqCounter;

    room.auction = {
      sequenceId: seq,
      itemIndex: room.currentItemIndex,
      totalItems: room.itemQueue.length,
      realItem: scheduled.item,
      isMystery: scheduled.isMystery,
      isLightning: scheduled.isLightning,
      isSurprise: scheduled.isSurprise,
      scoreMultiplier: scheduled.scoreMultiplier,
      cashback: scheduled.cashback,
      currentBid: 0,
      highestBidderId: null,
      passedPlayerIds: new Set<string>(),
      bidHistory: [],
      startedAt: now,
      endsAt: now + durationMs,
      durationMs,
      uncontested: false,
      resolved: false,
    };

    room.lastResolution = null;
    room.phase = 'AUCTION_ACTIVE';
    room.lastActivityAt = now;

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));

    room.phaseTimer = setTimeout(() => {
      this.resolveAuction(room, seq);
    }, durationMs);
  }

  public placeBid(
    socketId: string,
    amount?: number,
    expectedCurrentBid?: number
  ): AckResponse<{ amount: number }> {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    if (room.phase !== 'AUCTION_ACTIVE' || !room.auction || room.auction.resolved) {
      return { ok: false, error: 'Nenhum leilão ativo neste momento.' };
    }

    const now = Date.now();
    if (now >= room.auction.endsAt) {
      return { ok: false, error: 'Tempo esgotado! Martelo já está batendo.' };
    }

    const player = room.players.find((p) => p.id === ctx.playerId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };
    if (player.isSpectator) {
      return { ok: false, error: 'Espectadores não podem dar lances.' };
    }
    if (!player.connected) {
      return { ok: false, error: 'Reconecte para participar dos lances.' };
    }

    // Rule: Leader cannot outbid themselves
    if (room.auction.highestBidderId === player.id) {
      return { ok: false, error: 'Você já está liderando este leilão!' };
    }

    // Rule: Passed players cannot bid again on this same item
    if (room.auction.passedPlayerIds.has(player.id)) {
      return { ok: false, error: 'Você já passou este item!' };
    }

    // Anti-double-click guard
    if (now - player.lastBidAt < this.timings.bidCooldownMs) {
      return { ok: false, error: 'Aguarde um instante antes do próximo lance.' };
    }

    // Stale-state guard so nobody accidentally pays more on simultaneous clicks
    if (
      typeof expectedCurrentBid === 'number' &&
      expectedCurrentBid !== room.auction.currentBid
    ) {
      return {
        ok: false,
        error: `O lance mudou para R$ ${room.auction.currentBid}! Confirme seu novo valor.`,
      };
    }

    // Flexible bidding: opening bid can be any integer >= 1 (typed or +1/+5/+10);
    // subsequent bids must strictly beat currentBid (e.g. +1, +5, +10, or custom typed amount)
    const minBid = room.auction.currentBid + 1;
    const bidAmount =
      typeof amount === 'number' && Number.isFinite(amount) ? Math.floor(amount) : minBid;

    if (!Number.isInteger(bidAmount) || bidAmount < minBid) {
      return {
        ok: false,
        error:
          room.auction.currentBid === 0
            ? 'O lance inicial deve ser de pelo menos R$ 1.'
            : `O lance deve ser maior que o atual (mínimo R$ ${minBid}).`,
      };
    }

    // Rule: Cannot bid more than available budget
    if (player.budget < bidAmount) {
      return {
        ok: false,
        error: `Saldo insuficiente! Você tem R$ ${player.budget} e tentou ofertar R$ ${bidAmount}.`,
      };
    }

    // Commit valid bid atomically
    room.auction.currentBid = bidAmount;
    room.auction.highestBidderId = player.id;
    player.lastBidAt = now;
    room.lastActivityAt = now;

    const entry: BidEntry = {
      playerId: player.id,
      nickname: player.nickname,
      avatar: player.avatar,
      amount: bidAmount,
      timestamp: now,
    };
    room.auction.bidHistory.push(entry);

    // Check if any OTHER connected active non-passed player can legally outbid
    const someoneCanOutbid = room.players.some(
      (p) =>
        !p.isSpectator &&
        p.connected &&
        p.id !== player.id &&
        !room.auction!.passedPlayerIds.has(p.id) &&
        p.budget >= bidAmount + 1
    );

    const nextDuration = someoneCanOutbid
      ? room.auction.durationMs
      : Math.min(room.auction.durationMs, this.timings.uncontestedMs);

    room.auction.uncontested = !someoneCanOutbid;
    room.auction.endsAt = now + nextDuration;

    // Reset authoritative server timer cleanly
    this.clearPhaseTimer(room);
    const seq = room.auction.sequenceId;
    room.phaseTimer = setTimeout(() => {
      this.resolveAuction(room, seq);
    }, nextDuration);

    this.broadcaster.emitBidAccepted(room.roomCode, {
      amount: bidAmount,
      bidderId: player.id,
      bidderNickname: player.nickname,
      bidderAvatar: player.avatar,
      endsAt: room.auction.endsAt,
      uncontested: room.auction.uncontested,
      serverNow: now,
    });
    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));

    return { ok: true, data: { amount: bidAmount } };
  }

  public passItem(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    if (room.phase !== 'AUCTION_ACTIVE' || !room.auction || room.auction.resolved) {
      return { ok: false, error: 'Nenhum leilão ativo neste momento.' };
    }

    const player = room.players.find((p) => p.id === ctx.playerId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };
    if (player.isSpectator) {
      return { ok: false, error: 'Espectadores não participam dos lances.' };
    }
    if (!player.connected) {
      return { ok: false, error: 'Reconecte para interagir com o leilão.' };
    }
    if (room.auction.highestBidderId === player.id) {
      return { ok: false, error: 'Você está liderando o leilão e não pode passar!' };
    }
    if (room.auction.passedPlayerIds.has(player.id)) {
      return { ok: true };
    }

    const auction = room.auction;
    auction.passedPlayerIds.add(player.id);
    room.lastActivityAt = Date.now();

    const activeConnected = room.players.filter((p) => !p.isSpectator && p.connected);

    // Case 1: Nobody has bid yet, and everyone eligible has passed (or cannot afford R$ 1) -> withdraw immediately!
    if (auction.currentBid === 0) {
      const anyoneLeftCanOpen = activeConnected.some(
        (p) => !auction.passedPlayerIds.has(p.id) && p.budget >= 1
      );
      if (!anyoneLeftCanOpen) {
        this.broadcaster.emitToast(room.roomCode, {
          type: 'info',
          message: '⏭️ Todos passaram! Objeto retirado do leilão.',
        });
        this.resolveAuction(room, auction.sequenceId);
        return { ok: true };
      }
    } else {
      // Case 2: Someone is leading, and nobody left can outbid them -> shorten timer cleanly!
      const someoneCanOutbid = activeConnected.some(
        (p) =>
          p.id !== auction.highestBidderId &&
          !auction.passedPlayerIds.has(p.id) &&
          p.budget >= auction.currentBid + 1
      );
      if (!someoneCanOutbid && !auction.uncontested) {
        auction.uncontested = true;
        const now = Date.now();
        const remaining = Math.max(0, auction.endsAt - now);
        const fastCloseMs = Math.min(remaining, Math.min(1200, this.timings.uncontestedMs));
        auction.endsAt = now + fastCloseMs;
        this.clearPhaseTimer(room);
        const seq = auction.sequenceId;
        room.phaseTimer = setTimeout(() => {
          this.resolveAuction(room, seq);
        }, fastCloseMs);
        this.broadcaster.emitToast(room.roomCode, {
          type: 'info',
          message: '⏭️ Todos os adversários passaram! Martelo batendo...',
        });
      }
    }

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    return { ok: true };
  }

  public skipItemAsHost(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) {
      return { ok: false, error: 'Apenas o admin pode pular o item imediatamente.' };
    }
    if (room.phase !== 'AUCTION_ACTIVE' || !room.auction || room.auction.resolved) {
      return { ok: false, error: 'Nenhum leilão ativo para pular.' };
    }

    this.broadcaster.emitToast(room.roomCode, {
      type: 'info',
      message: '⏭️ Admin avançou o item atual!',
    });
    this.resolveAuction(room, room.auction.sequenceId);
    return { ok: true };
  }

  private resolveAuction(room: InternalRoom, expectedSeq: number): void {
    if (
      room.phase !== 'AUCTION_ACTIVE' ||
      !room.auction ||
      room.auction.sequenceId !== expectedSeq ||
      room.auction.resolved
    ) {
      return;
    }

    room.auction.resolved = true;
    this.clearPhaseTimer(room);

    const auction = room.auction;
    const now = Date.now();
    let resolution: AuctionResolution;

    if (auction.highestBidderId) {
      const winner = room.players.find((p) => p.id === auction.highestBidderId);
      if (winner) {
        // Deduct money ONLY when winner actually wins the auction!
        winner.budget = Math.max(0, winner.budget - auction.currentBid);
        const cashbackApplied =
          auction.cashback > 0 && auction.currentBid >= 4 ? auction.cashback : 0;
        if (cashbackApplied > 0) {
          winner.budget += cashbackApplied;
        }
        const surpriseBonus = auction.isSurprise ? 10 : 0;

        const acquired: AcquiredItem = {
          item: auction.realItem,
          paidPrice: auction.currentBid,
          bidCount: auction.bidHistory.length,
          roundNumber: room.currentRound,
          wasMystery: auction.isMystery,
          wasLightning: auction.isLightning,
          scoreMultiplier: auction.scoreMultiplier,
          surpriseBonus,
          wonAt: now,
        };
        winner.collection.push(acquired);

        resolution = {
          sold: true,
          item: auction.realItem,
          winnerId: winner.id,
          winnerNickname: winner.nickname,
          winnerAvatar: winner.avatar,
          finalPrice: auction.currentBid,
          bidCount: auction.bidHistory.length,
          wasMystery: auction.isMystery,
          wasLightning: auction.isLightning,
          cashbackApplied,
          surpriseBonus,
          scoreMultiplier: auction.scoreMultiplier,
          serverNow: now,
        };
      } else {
        room.roundUnsoldItems.push(auction.realItem);
        resolution = {
          sold: false,
          item: auction.realItem,
          winnerId: null,
          winnerNickname: null,
          winnerAvatar: null,
          finalPrice: 0,
          bidCount: auction.bidHistory.length,
          wasMystery: auction.isMystery,
          wasLightning: auction.isLightning,
          cashbackApplied: 0,
          surpriseBonus: 0,
          scoreMultiplier: auction.scoreMultiplier,
          serverNow: now,
        };
      }
    } else {
      // No bids -> withdraw without winner
      room.roundUnsoldItems.push(auction.realItem);
      resolution = {
        sold: false,
        item: auction.realItem,
        winnerId: null,
        winnerNickname: null,
        winnerAvatar: null,
        finalPrice: 0,
        bidCount: 0,
        wasMystery: auction.isMystery,
        wasLightning: auction.isLightning,
        cashbackApplied: 0,
        surpriseBonus: 0,
        scoreMultiplier: auction.scoreMultiplier,
        serverNow: now,
      };
    }

    room.phase = 'AUCTION_SOLD';
    room.lastResolution = resolution;
    room.currentItemIndex += 1;
    room.lastActivityAt = now;

    this.broadcaster.emitAuctionResolved(room.roomCode, resolution);
    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    void this.persistSnapshot(room);

    const delayMs = auction.isMystery ? this.timings.mysterySoldMs : this.timings.auctionSoldMs;
    room.phaseTimer = setTimeout(() => {
      this.startNextItemOrVoting(room);
    }, delayMs);
  }

  private beginVoting(room: InternalRoom): void {
    this.clearPhaseTimer(room);
    room.phase = 'VOTING';
    room.auction = null;
    room.lastResolution = null;
    room.votes.clear();
    for (const p of room.players) {
      p.hasVoted = false;
    }
    room.votingEndsAt = Date.now() + this.timings.votingMs;

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    void this.persistSnapshot(room);

    room.phaseTimer = setTimeout(() => {
      void this.finalizeRound(room);
    }, this.timings.votingMs);
  }

  public castVote(socketId: string, targetPlayerId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room || room.phase !== 'VOTING') {
      return { ok: false, error: 'A votação não está aberta.' };
    }

    const voter = room.players.find((p) => p.id === ctx.playerId);
    if (!voter || voter.isSpectator) {
      return { ok: false, error: 'Apenas jogadores participantes podem votar.' };
    }
    if (voter.hasVoted) {
      return { ok: false, error: 'Você já registrou seu voto.' };
    }
    if (targetPlayerId === voter.id) {
      return { ok: false, error: 'Você não pode votar na sua própria coleção!' };
    }

    const target = room.players.find((p) => p.id === targetPlayerId && !p.isSpectator);
    if (!target) {
      return { ok: false, error: 'Coleção escolhida não encontrada.' };
    }

    voter.hasVoted = true;
    room.votes.set(voter.id, target.id);
    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));

    this.checkVotingComplete(room);
    return { ok: true };
  }

  public skipVote(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room || room.phase !== 'VOTING') {
      return { ok: false, error: 'A votação não está aberta.' };
    }

    const voter = room.players.find((p) => p.id === ctx.playerId);
    if (!voter || voter.isSpectator) {
      return { ok: false, error: 'Apenas jogadores podem votar.' };
    }
    if (voter.hasVoted) return { ok: true };

    voter.hasVoted = true;
    room.votes.set(voter.id, null);
    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));

    this.checkVotingComplete(room);
    return { ok: true };
  }

  public extendVoting(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room || room.phase !== 'VOTING') {
      return { ok: false, error: 'Nenhuma votação em andamento.' };
    }

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) return { ok: false, error: 'Apenas o admin pode estender o tempo.' };

    const remaining = Math.max(0, room.votingEndsAt - Date.now());
    const nextMs = Math.min(90000, remaining + 15000);
    room.votingEndsAt = Date.now() + nextMs;
    this.clearPhaseTimer(room);
    room.phaseTimer = setTimeout(() => {
      void this.finalizeRound(room);
    }, nextMs);

    this.broadcaster.emitToast(room.roomCode, {
      type: 'info',
      message: '⏱ +15 segundos adicionados para defender as coleções!',
    });
    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    return { ok: true };
  }

  public endVotingEarly(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room || room.phase !== 'VOTING') {
      return { ok: false, error: 'Nenhuma votação em andamento.' };
    }

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) return { ok: false, error: 'Apenas o admin pode encerrar a votação.' };

    void this.finalizeRound(room);
    return { ok: true };
  }

  private checkVotingComplete(room: InternalRoom): void {
    const eligible = room.players.filter((p) => !p.isSpectator && p.connected);
    if (eligible.length > 0 && eligible.every((p) => p.hasVoted)) {
      void this.finalizeRound(room);
    }
  }

  private async finalizeRound(room: InternalRoom): Promise<void> {
    if (room.phase === 'ROUND_RESULTS' || room.phase === 'MATCH_RESULTS') return;
    this.clearPhaseTimer(room);

    const theme = room.currentTheme;
    if (!theme) return;

    const votesByTarget = new Map<string, number>();
    for (const targetId of room.votes.values()) {
      if (targetId) {
        votesByTarget.set(targetId, (votesByTarget.get(targetId) ?? 0) + 1);
      }
    }

    const activePlayers = room.players.filter((p) => !p.isSpectator);
    const winnerMode = room.settings.winnerMode;
    const breakdowns = activePlayers.map((p) =>
      evaluatePlayerCollection({
        playerId: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        items: p.collection,
        remainingBudget: p.budget,
        theme,
        fanVotes: votesByTarget.get(p.id) ?? 0,
        winnerMode,
      })
    );

    const rankings = sortBreakdowns(breakdowns, winnerMode);
    const awards = calculateRoundAwards(rankings, theme);

    for (const r of rankings) {
      const player = activePlayers.find((p) => p.id === r.playerId);
      if (player) {
        player.roundScores.push(r.totalScore);
        player.totalScore += r.totalScore;
      }
    }

    const roundSnapshot: RoundResultSnapshot = {
      roundNumber: room.currentRound,
      themeId: theme.id,
      themeTitle: theme.title,
      themeIcon: theme.icon,
      winnerMode,
      rankings,
      awards,
      unsoldItems: [...room.roundUnsoldItems],
    };

    room.roundResults.push(roundSnapshot);
    room.auction = null;
    room.lastResolution = null;

    if (room.currentRound < room.totalRounds) {
      room.phase = 'ROUND_RESULTS';
      room.nextRoundAutoAt = Date.now() + this.timings.nextRoundAutoMs;
      this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
      void this.persistSnapshot(room);

      room.phaseTimer = setTimeout(() => {
        if (room.phase === 'ROUND_RESULTS') {
          this.beginRound(room, room.currentRound + 1);
        }
      }, this.timings.nextRoundAutoMs);
      return;
    }

    // Final match results!
    const { finalRankings, awards: matchAwards } = aggregateMatchResults(
      room.roundResults,
      room.themesById,
      winnerMode
    );

    const matchResult: MatchResultSnapshot = {
      matchId: room.matchId,
      roomCode: room.roomCode,
      mode: room.settings.mode,
      winnerMode,
      finishedAt: new Date().toISOString(),
      rounds: room.roundResults,
      finalRankings,
      awards: matchAwards,
    };

    room.matchResult = matchResult;
    room.phase = 'MATCH_RESULTS';
    room.nextRoundAutoAt = null;

    try {
      await this.repo.saveMatchResult(matchResult, room.matchStartedAt);
    } catch (err) {
      console.error('Erro ao salvar histórico da partida:', err);
    }

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    void this.persistSnapshot(room);
  }

  public nextRound(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room || room.phase !== 'ROUND_RESULTS') {
      return { ok: false, error: 'Não há próxima rodada aguardando.' };
    }

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) return { ok: false, error: 'Apenas o admin pode avançar agora.' };

    this.beginRound(room, room.currentRound + 1);
    return { ok: true };
  }

  public playAgain(socketId: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const actor = room.players.find((p) => p.id === ctx.playerId);
    if (!actor?.isHost) return { ok: false, error: 'Apenas o admin pode reiniciar a sala.' };

    this.clearPhaseTimer(room);
    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.currentTheme = null;
    room.themeDraw = null;
    room.eventBanner = null;
    room.auction = null;
    room.lastResolution = null;
    room.itemQueue = [];
    room.currentItemIndex = 0;
    room.roundUnsoldItems = [];
    room.votes.clear();
    room.roundResults = [];
    room.matchResult = null;
    room.nextRoundAutoAt = null;

    // Remove disconnected players when resetting back to lobby
    room.players = room.players.filter((p) => p.connected);
    for (const p of room.players) {
      p.budget = STARTING_BUDGET;
      p.collection = [];
      p.totalScore = 0;
      p.roundScores = [];
      p.hasVoted = false;
    }

    this.broadcaster.emitState(room.roomCode, this.buildSnapshot(room));
    this.broadcaster.emitToast(room.roomCode, {
      type: 'success',
      message: '🔄 Nova partida pronta! Ajustem as regras e bora pro leilão!',
    });
    void this.persistSnapshot(room);
    return { ok: true };
  }

  public sendReaction(socketId: string, emoji: string, text?: string): AckResponse {
    const ctx = this.socketLookup.get(socketId);
    if (!ctx) return { ok: false, error: 'Não está em uma sala.' };

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const player = room.players.find((p) => p.id === ctx.playerId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    const now = Date.now();
    if (now - player.lastReactionAt < 700) {
      return { ok: false, error: 'Devagar com as reações!' };
    }

    const matchedTaunt = text
      ? LIVE_TAUNTS.find((t) => t.text === text)
      : undefined;
    const safeEmoji = matchedTaunt
      ? matchedTaunt.emoji
      : (LIVE_REACTIONS as readonly string[]).includes(emoji)
        ? emoji
        : '🔥';

    player.lastReactionAt = now;

    this.broadcaster.emitReaction(room.roomCode, {
      id: uuidv4(),
      emoji: safeEmoji,
      text: matchedTaunt?.text,
      nickname: player.nickname,
      avatar: player.avatar,
      timestamp: now,
    });
    return { ok: true };
  }

  private buildPublicAuction(room: InternalRoom): ActiveAuctionSnapshot | null {
    const a = room.auction;
    if (!a) return null;

    const leader = a.highestBidderId
      ? room.players.find((p) => p.id === a.highestBidderId)
      : null;

    // Anti-cheat: NEVER reveal the real Mystery Item payload while auction is active!
    let publicItem: PublicAuctionItem;
    if (a.isMystery && !a.resolved) {
      const masked: MaskedMysteryItem = {
        id: 'mystery-box',
        themeId: a.realItem.themeId,
        name: 'CAIXA MISTERIOSA',
        description:
          a.realItem.mysteryHint ||
          'Ninguém sabe o que tem dentro — pode ser um achado lendário ou uma cilada inesquecível!',
        category: 'misterio',
        rarity: 'misterioso',
        emoji: '🎁',
        artSeed: `mystery:${a.sequenceId}:${a.itemIndex}`,
        tagLine: 'Revelado ao bater o martelo',
        isMysteryMasked: true,
      };
      publicItem = masked;
    } else {
      publicItem = { ...a.realItem, isMysteryMasked: false };
    }

    return {
      sequenceId: a.sequenceId,
      itemIndex: a.itemIndex,
      totalItems: a.totalItems,
      item: publicItem,
      isMystery: a.isMystery,
      isLightning: a.isLightning,
      isSurprise: a.isSurprise,
      scoreMultiplier: a.scoreMultiplier,
      cashback: a.cashback,
      currentBid: a.currentBid,
      nextBidAmount: a.currentBid + 1,
      highestBidderId: leader?.id ?? null,
      highestBidderNickname: leader?.nickname ?? null,
      highestBidderAvatar: leader?.avatar ?? null,
      passedPlayerIds: Array.from(a.passedPlayerIds),
      bidHistory: a.bidHistory.slice(-12),
      startedAt: a.startedAt,
      endsAt: a.endsAt,
      durationMs: a.durationMs,
      uncontested: a.uncontested,
      resolved: a.resolved,
    };
  }

  private buildVotingState(room: InternalRoom): VotingState | null {
    if (room.phase !== 'VOTING') return null;
    const activeConnected = room.players.filter((p) => !p.isSpectator && p.connected);
    const votesByTarget: Record<string, number> = {};
    for (const targetId of room.votes.values()) {
      if (targetId) {
        votesByTarget[targetId] = (votesByTarget[targetId] ?? 0) + 1;
      }
    }
    return {
      endsAt: room.votingEndsAt,
      durationMs: this.timings.votingMs,
      winnerMode: room.settings.winnerMode,
      totalVoters: activeConnected.length,
      votedCount: activeConnected.filter((p) => p.hasVoted).length,
      votesByTarget,
    };
  }

  private buildSnapshot(room: InternalRoom): RoomStateSnapshot {
    return {
      roomCode: room.roomCode,
      phase: room.phase,
      settings: room.settings,
      players: room.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        isHost: p.isHost,
        isSpectator: p.isSpectator,
        connected: p.connected,
        budget: p.budget,
        collection: p.collection,
        totalScore: p.totalScore,
        roundScores: p.roundScores,
        hasVoted: p.hasVoted,
      })),
      currentRound: room.currentRound,
      totalRounds: room.totalRounds,
      currentTheme: room.currentTheme ? toThemeSummary(room.currentTheme) : null,
      themeDraw: room.themeDraw,
      eventBanner: room.eventBanner,
      auction: this.buildPublicAuction(room),
      lastResolution: room.lastResolution,
      voting: this.buildVotingState(room),
      roundResults: room.roundResults,
      matchResult: room.matchResult,
      nextRoundAutoAt: room.nextRoundAutoAt,
      serverNow: Date.now(),
    };
  }

  private clearPhaseTimer(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
  }

  private async persistSnapshot(room: InternalRoom): Promise<void> {
    try {
      await this.repo.saveRoomSnapshot(room.roomCode, {
        roomCode: room.roomCode,
        phase: room.phase,
        currentRound: room.currentRound,
        totalRounds: room.totalRounds,
        playerCount: room.players.length,
      });
    } catch {
      // Non-fatal persistence error
    }
  }

  private destroyRoom(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    this.clearPhaseTimer(room);
    if (room.hostMigrateTimer) clearTimeout(room.hostMigrateTimer);
    this.rooms.delete(roomCode);
    void this.repo.deleteRoomSnapshot(roomCode).catch(() => {});
  }

  private pruneIdleRooms(): void {
    const now = Date.now();
    const maxIdleMs = 30 * 60 * 1000;
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && now - room.lastActivityAt > maxIdleMs) {
        this.destroyRoom(code);
      }
    }
  }

  public shutdown(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    for (const room of this.rooms.values()) {
      this.clearPhaseTimer(room);
      if (room.hostMigrateTimer) clearTimeout(room.hostMigrateTimer);
    }
    this.rooms.clear();
    this.socketLookup.clear();
  }
}
