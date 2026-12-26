import type {
  CreateThemeInput,
  CreateThemeItemInput,
  MatchHistoryDetail,
  MatchHistorySummary,
  RoomPhase,
  ThemeDefinition,
  ThemeItem,
  ThemeSummary,
} from '@leilao/shared';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Erro HTTP ${res.status}`);
  }
  return data as T;
}

export async function apiListThemes(): Promise<ThemeSummary[]> {
  const data = await fetchJson<{ themes: ThemeSummary[] }>('/api/themes');
  return data.themes;
}

export async function apiListThemesWithItems(): Promise<ThemeDefinition[]> {
  const data = await fetchJson<{ themes: ThemeDefinition[] }>('/api/themes?includeItems=true');
  return data.themes;
}

export async function apiGetTheme(id: string): Promise<ThemeDefinition> {
  const data = await fetchJson<{ theme: ThemeDefinition }>(`/api/themes/${encodeURIComponent(id)}`);
  return data.theme;
}

export async function apiCreateTheme(input: CreateThemeInput): Promise<ThemeDefinition> {
  const data = await fetchJson<{ theme: ThemeDefinition }>('/api/themes', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.theme;
}

export async function apiAddItemToTheme(
  themeId: string,
  input: CreateThemeItemInput
): Promise<ThemeItem> {
  const data = await fetchJson<{ item: ThemeItem }>(
    `/api/themes/${encodeURIComponent(themeId)}/items`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
  return data.item;
}

export interface RoomPublicInfo {
  roomCode: string;
  phase: RoomPhase;
  mode: 'MD1' | 'MD3';
  playerCount: number;
  spectatorCount: number;
  maxPlayers: number;
  canJoinAsPlayer: boolean;
}

export async function apiGetRoomInfo(code: string): Promise<RoomPublicInfo> {
  const data = await fetchJson<{ room: RoomPublicInfo }>(
    `/api/rooms/${encodeURIComponent(code.toUpperCase())}`
  );
  return data.room;
}

export async function apiListMatches(params?: {
  mode?: string;
  q?: string;
  limit?: number;
}): Promise<MatchHistorySummary[]> {
  const query = new URLSearchParams();
  if (params?.mode && params.mode !== 'ALL') query.set('mode', params.mode);
  if (params?.q) query.set('q', params.q);
  if (params?.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  const data = await fetchJson<{ matches: MatchHistorySummary[] }>(
    `/api/matches${qs ? `?${qs}` : ''}`
  );
  return data.matches;
}

export async function apiGetMatchDetail(id: string): Promise<MatchHistoryDetail> {
  const data = await fetchJson<{ match: MatchHistoryDetail }>(
    `/api/matches/${encodeURIComponent(id)}`
  );
  return data.match;
}
