import { pickRandomAvatar } from '@leilao/shared';

const PROFILE_KEY = 'leilao_profile_v1';
const TAB_TOKEN_KEY = 'leilao_tab_token_v1';
const LAST_ROOM_KEY = 'leilao_last_room_v1';

export interface PlayerProfile {
  nickname: string;
  avatar: string;
}

export interface StoredRoomSession {
  roomCode: string;
  playerToken: string;
  nickname: string;
  avatar: string;
  savedAt: number;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tok-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Per-tab playerToken kept in sessionStorage:
 * - Survives F5 refresh & Socket.IO network drops on the same tab (automatic reconnect!)
 * - Never hijacks another tab if someone tests multiple players in the same browser!
 */
export function getTabPlayerToken(): string {
  try {
    let token = sessionStorage.getItem(TAB_TOKEN_KEY);
    if (!token) {
      token = generateId();
      sessionStorage.setItem(TAB_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return generateId();
  }
}

export function setTabPlayerToken(token: string): void {
  try {
    sessionStorage.setItem(TAB_TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

export function getSavedProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed.avatar) {
        return {
          nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
          avatar: parsed.avatar,
        };
      }
    }
  } catch {
    // ignore
  }
  return { nickname: '', avatar: pickRandomAvatar() };
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function saveActiveRoomSession(session: Omit<StoredRoomSession, 'savedAt'>): void {
  const full: StoredRoomSession = { ...session, savedAt: Date.now() };
  try {
    sessionStorage.setItem(LAST_ROOM_KEY, JSON.stringify(full));
    localStorage.setItem(LAST_ROOM_KEY, JSON.stringify(full));
  } catch {
    // ignore
  }
}

export function getTabRoomSession(roomCode?: string): StoredRoomSession | null {
  try {
    const raw = sessionStorage.getItem(LAST_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRoomSession;
    if (Date.now() - parsed.savedAt > 3 * 60 * 60 * 1000) return null;
    if (roomCode && parsed.roomCode.toUpperCase() !== roomCode.toUpperCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getLastBrowserRoomSession(): StoredRoomSession | null {
  try {
    const raw = localStorage.getItem(LAST_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRoomSession;
    if (Date.now() - parsed.savedAt > 2 * 60 * 60 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearRoomSession(): void {
  try {
    sessionStorage.removeItem(LAST_ROOM_KEY);
    localStorage.removeItem(LAST_ROOM_KEY);
  } catch {
    // ignore
  }
}
