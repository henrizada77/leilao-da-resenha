import type {
  ConcreteRarity,
  CreateThemeInput,
  CreateThemeItemInput,
  MatchHistoryDetail,
  MatchHistorySummary,
  MatchResultSnapshot,
  ThemeCriterion,
  ThemeDefinition,
  ThemeItem,
  ThemeSummary,
  ThemeSynergy,
} from '@leilao/shared';
import type { DbAdapter } from './client.js';

interface ThemeRow {
  id: string;
  title: string;
  short_title: string;
  description: string;
  icon: string;
  accent_color: string;
  criteria: ThemeCriterion[];
  synergies: ThemeSynergy[];
  is_custom: boolean;
  item_count?: string | number;
}

interface ThemeItemRow {
  id: string;
  theme_id: string;
  name: string;
  description: string;
  category: string;
  rarity: ConcreteRarity;
  emoji: string;
  art_seed: string;
  suggested_value: number;
  scores: Record<string, number>;
  penalty: number;
  tag_line: string;
  mystery_hint: string;
}

interface MatchRow {
  id: string;
  room_code: string;
  mode: 'MD1' | 'MD3';
  status: string;
  winner_name: string;
  winner_avatar: string;
  winner_score: number;
  themes_played: MatchHistorySummary['themesPlayed'];
  players_summary: MatchHistorySummary['playersSummary'];
  highlights: MatchHistorySummary['highlights'];
  rounds_detail: MatchHistoryDetail['roundsDetail'];
  started_at: string | Date;
  finished_at: string | Date;
}

function parseJson<T>(val: unknown): T {
  if (typeof val === 'string') {
    return JSON.parse(val) as T;
  }
  return val as T;
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function mapThemeItem(row: ThemeItemRow): ThemeItem {
  return {
    id: row.id,
    themeId: row.theme_id,
    name: row.name,
    description: row.description,
    category: row.category,
    rarity: row.rarity,
    emoji: row.emoji,
    artSeed: row.art_seed,
    suggestedValue: Number(row.suggested_value),
    scores: parseJson<Record<string, number>>(row.scores),
    penalty: Number(row.penalty ?? 0),
    tagLine: row.tag_line ?? '',
    mysteryHint: row.mystery_hint || undefined,
  };
}

export class GameRepository {
  constructor(private readonly db: DbAdapter) {}

  async listThemeSummaries(): Promise<ThemeSummary[]> {
    const { rows } = await this.db.query<ThemeRow>(
      `SELECT t.*, COUNT(ti.id)::int AS item_count
       FROM themes t
       LEFT JOIN theme_items ti ON ti.theme_id = t.id
       GROUP BY t.id
       ORDER BY t.is_custom ASC, t.created_at ASC, t.title ASC`
    );

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      shortTitle: row.short_title,
      description: row.description,
      icon: row.icon,
      accentColor: row.accent_color,
      criteria: parseJson<ThemeCriterion[]>(row.criteria),
      synergies: parseJson<ThemeSynergy[]>(row.synergies),
      itemCount: Number(row.item_count ?? 0),
      isCustom: Boolean(row.is_custom),
    }));
  }

  async listAllThemesWithItems(): Promise<ThemeDefinition[]> {
    const { rows: themeRows } = await this.db.query<ThemeRow>(
      `SELECT * FROM themes ORDER BY is_custom ASC, created_at ASC, title ASC`
    );
    const { rows: itemRows } = await this.db.query<ThemeItemRow>(
      `SELECT * FROM theme_items ORDER BY id ASC`
    );

    const itemsByTheme = new Map<string, ThemeItem[]>();
    for (const row of itemRows) {
      const list = itemsByTheme.get(row.theme_id) ?? [];
      list.push(mapThemeItem(row));
      itemsByTheme.set(row.theme_id, list);
    }

    return themeRows.map((row) => ({
      id: row.id,
      title: row.title,
      shortTitle: row.short_title,
      description: row.description,
      icon: row.icon,
      accentColor: row.accent_color,
      criteria: parseJson<ThemeCriterion[]>(row.criteria),
      synergies: parseJson<ThemeSynergy[]>(row.synergies),
      items: itemsByTheme.get(row.id) ?? [],
      isCustom: Boolean(row.is_custom),
    }));
  }

  async getThemeById(themeId: string): Promise<ThemeDefinition | null> {
    const { rows } = await this.db.query<ThemeRow>(`SELECT * FROM themes WHERE id = $1`, [themeId]);
    if (rows.length === 0) return null;
    const row = rows[0];
    const { rows: itemRows } = await this.db.query<ThemeItemRow>(
      `SELECT * FROM theme_items WHERE theme_id = $1 ORDER BY id ASC`,
      [themeId]
    );
    return {
      id: row.id,
      title: row.title,
      shortTitle: row.short_title,
      description: row.description,
      icon: row.icon,
      accentColor: row.accent_color,
      criteria: parseJson<ThemeCriterion[]>(row.criteria),
      synergies: parseJson<ThemeSynergy[]>(row.synergies),
      items: itemRows.map(mapThemeItem),
      isCustom: Boolean(row.is_custom),
    };
  }

  async createCustomTheme(input: CreateThemeInput): Promise<ThemeDefinition> {
    const baseSlug = slugify(input.title) || 'tema-custom';
    const id = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    const shortTitle = (input.shortTitle?.trim() || input.title.trim()).slice(0, 32);
    const accentColor = input.accentColor?.trim() || '#00E676';

    await this.db.query(
      `INSERT INTO themes (id, title, short_title, description, icon, accent_color, criteria, synergies, is_custom)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, TRUE)`,
      [
        id,
        input.title.trim(),
        shortTitle,
        input.description.trim(),
        input.icon.trim() || '🎯',
        accentColor,
        JSON.stringify(input.criteria),
        JSON.stringify(input.synergies ?? []),
      ]
    );

    if (input.items && input.items.length > 0) {
      for (const item of input.items) {
        await this.addItemToTheme(id, item);
      }
    }

    const created = await this.getThemeById(id);
    if (!created) throw new Error('Falha ao criar tema');
    return created;
  }

  async addItemToTheme(themeId: string, input: CreateThemeItemInput): Promise<ThemeItem> {
    const itemSlug = slugify(input.name) || 'item';
    const id = `${themeId}-${itemSlug}-${Date.now().toString(36).slice(-4)}`;
    const artSeed = `${themeId}:${itemSlug}:${input.category}`;

    await this.db.query(
      `INSERT INTO theme_items (id, theme_id, name, description, category, rarity, emoji, art_seed, suggested_value, scores, penalty, tag_line, mystery_hint)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13)`,
      [
        id,
        themeId,
        input.name.trim(),
        input.description.trim(),
        input.category.trim() || 'geral',
        input.rarity || 'comum',
        input.emoji.trim() || '📦',
        artSeed,
        Math.max(1, Math.min(100, Math.round(input.suggestedValue || 15))),
        JSON.stringify(input.scores ?? {}),
        Math.max(0, Math.round(input.penalty ?? 0)),
        input.tagLine?.trim() || 'Item da galera',
        input.mysteryHint?.trim() || 'Um mistério adicionado pela resenha...',
      ]
    );

    return {
      id,
      themeId,
      name: input.name.trim(),
      description: input.description.trim(),
      category: input.category.trim() || 'geral',
      rarity: input.rarity || 'comum',
      emoji: input.emoji.trim() || '📦',
      artSeed,
      suggestedValue: Math.max(1, Math.min(100, Math.round(input.suggestedValue || 15))),
      scores: input.scores ?? {},
      penalty: Math.max(0, Math.round(input.penalty ?? 0)),
      tagLine: input.tagLine?.trim() || 'Item da galera',
      mysteryHint: input.mysteryHint?.trim() || 'Um mistério adicionado pela resenha...',
    };
  }

  async saveMatchResult(result: MatchResultSnapshot, startedAt: Date): Promise<void> {
    const winner = result.finalRankings[0];
    const themesPlayed = result.rounds.map((r) => ({
      round: r.roundNumber,
      themeId: r.themeId,
      themeTitle: r.themeTitle,
      icon: r.themeIcon,
    }));

    const playersSummary = result.finalRankings.map((p) => ({
      rank: p.rank,
      nickname: p.nickname,
      avatar: p.avatar,
      totalScore: p.totalScore,
      itemsCount: p.itemsCount,
      spent: p.totalSpent,
      remaining: p.totalRemaining,
      fanVotes: p.fanVotes,
    }));

    await this.db.query(
      `INSERT INTO matches (id, room_code, mode, status, winner_name, winner_avatar, winner_score, themes_played, players_summary, highlights, rounds_detail, started_at, finished_at)
       VALUES ($1, $2, $3, 'finished', $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         status = 'finished',
         winner_name = EXCLUDED.winner_name,
         winner_avatar = EXCLUDED.winner_avatar,
         winner_score = EXCLUDED.winner_score,
         themes_played = EXCLUDED.themes_played,
         players_summary = EXCLUDED.players_summary,
         highlights = EXCLUDED.highlights,
         rounds_detail = EXCLUDED.rounds_detail,
         finished_at = EXCLUDED.finished_at`,
      [
        result.matchId,
        result.roomCode,
        result.mode,
        winner?.nickname ?? 'Empate',
        winner?.avatar ?? '🏆',
        winner?.totalScore ?? 0,
        JSON.stringify(themesPlayed),
        JSON.stringify(playersSummary),
        JSON.stringify(result.awards),
        JSON.stringify(result.rounds),
        startedAt.toISOString(),
        result.finishedAt,
      ]
    );
  }

  async listMatches(options?: { limit?: number; mode?: string; q?: string }): Promise<MatchHistorySummary[]> {
    const limit = Math.min(100, Math.max(1, options?.limit ?? 30));
    const params: unknown[] = [];
    const conditions: string[] = [];

    if (options?.mode === 'MD1' || options?.mode === 'MD3') {
      params.push(options.mode);
      conditions.push(`mode = $${params.length}`);
    }

    if (options?.q && options.q.trim()) {
      params.push(`%${options.q.trim().toLowerCase()}%`);
      conditions.push(`(LOWER(room_code) LIKE $${params.length} OR LOWER(winner_name) LIKE $${params.length})`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit);

    const { rows } = await this.db.query<MatchRow>(
      `SELECT id, room_code, mode, status, winner_name, winner_avatar, winner_score, themes_played, players_summary, highlights, started_at, finished_at
       FROM matches
       ${where}
       ORDER BY finished_at DESC
       LIMIT $${params.length}`,
      params
    );

    return rows.map((row) => ({
      id: row.id,
      roomCode: row.room_code,
      mode: row.mode,
      status: row.status,
      winnerName: row.winner_name,
      winnerAvatar: row.winner_avatar,
      winnerScore: Number(row.winner_score),
      themesPlayed: parseJson<MatchHistorySummary['themesPlayed']>(row.themes_played),
      playersSummary: parseJson<MatchHistorySummary['playersSummary']>(row.players_summary),
      highlights: parseJson<MatchHistorySummary['highlights']>(row.highlights),
      startedAt: new Date(row.started_at).toISOString(),
      finishedAt: new Date(row.finished_at).toISOString(),
    }));
  }

  async getMatchById(id: string): Promise<MatchHistoryDetail | null> {
    const { rows } = await this.db.query<MatchRow>(`SELECT * FROM matches WHERE id = $1`, [id]);
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      id: row.id,
      roomCode: row.room_code,
      mode: row.mode,
      status: row.status,
      winnerName: row.winner_name,
      winnerAvatar: row.winner_avatar,
      winnerScore: Number(row.winner_score),
      themesPlayed: parseJson<MatchHistorySummary['themesPlayed']>(row.themes_played),
      playersSummary: parseJson<MatchHistorySummary['playersSummary']>(row.players_summary),
      highlights: parseJson<MatchHistorySummary['highlights']>(row.highlights),
      roundsDetail: parseJson<MatchHistoryDetail['roundsDetail']>(row.rounds_detail),
      startedAt: new Date(row.started_at).toISOString(),
      finishedAt: new Date(row.finished_at).toISOString(),
    };
  }

  async saveRoomSnapshot(roomCode: string, state: unknown): Promise<void> {
    await this.db.query(
      `INSERT INTO active_rooms (room_code, state_json, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (room_code) DO UPDATE SET
         state_json = EXCLUDED.state_json,
         updated_at = NOW()`,
      [roomCode, JSON.stringify(state)]
    );
  }

  async deleteRoomSnapshot(roomCode: string): Promise<void> {
    await this.db.query(`DELETE FROM active_rooms WHERE room_code = $1`, [roomCode]);
  }
}
