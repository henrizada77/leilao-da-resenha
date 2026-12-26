import type { DbAdapter } from './client.js';
import { BUILTIN_THEMES } from '../data/themes/index.js';

export async function seedThemes(db: DbAdapter): Promise<{ themeCount: number; itemCount: number }> {
  let itemCount = 0;

  for (const theme of BUILTIN_THEMES) {
    await db.query(
      `INSERT INTO themes (id, title, short_title, description, icon, accent_color, criteria, synergies, is_custom)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, FALSE)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         short_title = EXCLUDED.short_title,
         description = EXCLUDED.description,
         icon = EXCLUDED.icon,
         accent_color = EXCLUDED.accent_color,
         criteria = EXCLUDED.criteria,
         synergies = EXCLUDED.synergies
       WHERE themes.is_custom = FALSE`,
      [
        theme.id,
        theme.title,
        theme.shortTitle,
        theme.description,
        theme.icon,
        theme.accentColor,
        JSON.stringify(theme.criteria),
        JSON.stringify(theme.synergies),
      ]
    );

    for (const item of theme.items) {
      itemCount += 1;
      await db.query(
        `INSERT INTO theme_items (id, theme_id, name, description, category, rarity, emoji, art_seed, suggested_value, scores, penalty, tag_line, mystery_hint)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           category = EXCLUDED.category,
           rarity = EXCLUDED.rarity,
           emoji = EXCLUDED.emoji,
           art_seed = EXCLUDED.art_seed,
           suggested_value = EXCLUDED.suggested_value,
           scores = EXCLUDED.scores,
           penalty = EXCLUDED.penalty,
           tag_line = EXCLUDED.tag_line,
           mystery_hint = EXCLUDED.mystery_hint`,
        [
          item.id,
          theme.id,
          item.name,
          item.description,
          item.category,
          item.rarity,
          item.emoji,
          item.artSeed,
          item.suggestedValue,
          JSON.stringify(item.scores),
          item.penalty,
          item.tagLine,
          item.mysteryHint ?? '',
        ]
      );
    }
  }

  return { themeCount: BUILTIN_THEMES.length, itemCount };
}
