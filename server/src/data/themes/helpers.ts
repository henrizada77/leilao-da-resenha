import type { ConcreteRarity, ThemeCriterion, ThemeItem } from '@leilao/shared';

export type CompactItemTuple = [
  slug: string,
  name: string,
  emoji: string,
  category: string,
  rarity: ConcreteRarity,
  suggestedValue: number,
  scores: [number, number, number, number],
  penalty: number,
  tagLine: string,
  description: string,
  mysteryHint: string,
];

export function buildItems(
  themeId: string,
  criteria: ThemeCriterion[],
  rows: CompactItemTuple[]
): ThemeItem[] {
  const keys = criteria.filter((c) => c.key !== 'combinacao').map((c) => c.key);
  return rows.map(
    ([slug, name, emoji, category, rarity, suggestedValue, s, penalty, tagLine, description, mysteryHint]) => ({
      id: `${themeId}-${slug}`,
      themeId,
      name,
      description,
      category,
      rarity,
      emoji,
      artSeed: `${themeId}:${slug}:${category}`,
      suggestedValue,
      scores: {
        [keys[0]]: s[0],
        [keys[1]]: s[1],
        [keys[2]]: s[2],
        [keys[3]]: s[3],
      },
      penalty,
      tagLine,
      mysteryHint,
    })
  );
}
