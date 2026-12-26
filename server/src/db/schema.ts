import type { DbAdapter } from './client.js';

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS themes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  short_title TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#00E676',
  criteria JSONB NOT NULL,
  synergies JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS theme_items (
  id TEXT PRIMARY KEY,
  theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  rarity TEXT NOT NULL DEFAULT 'comum',
  emoji TEXT NOT NULL,
  art_seed TEXT NOT NULL,
  suggested_value INTEGER NOT NULL DEFAULT 15,
  scores JSONB NOT NULL,
  penalty INTEGER NOT NULL DEFAULT 0,
  tag_line TEXT NOT NULL DEFAULT '',
  mystery_hint TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_theme_items_theme_id ON theme_items(theme_id);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'finished',
  winner_name TEXT NOT NULL DEFAULT '',
  winner_avatar TEXT NOT NULL DEFAULT '🏆',
  winner_score INTEGER NOT NULL DEFAULT 0,
  themes_played JSONB NOT NULL DEFAULT '[]'::jsonb,
  players_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  highlights JSONB NOT NULL DEFAULT '{}'::jsonb,
  rounds_detail JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_matches_finished_at ON matches(finished_at DESC);

CREATE TABLE IF NOT EXISTS active_rooms (
  room_code TEXT PRIMARY KEY,
  state_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export async function runMigrations(db: DbAdapter): Promise<void> {
  await db.exec(SCHEMA_SQL);
}
