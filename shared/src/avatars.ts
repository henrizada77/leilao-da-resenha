export const AVATAR_EMOJIS = [
  '🦁',
  '🦊',
  '🐺',
  '🦅',
  '🦈',
  '🦍',
  '🐯',
  '🐼',
  '🐸',
  '🐙',
  '🦖',
  '🦄',
  '🤠',
  '😎',
  '🤖',
  '👽',
  '🚀',
  '🧙',
  '👑',
  '🔥',
  '⚽',
  '🎸',
  '🍕',
  '💎',
] as const;

export const LIVE_REACTIONS = ['🔥', '😂', '💸', '😱', '🤡', '👏'] as const;

export const RANDOM_NICKNAMES = [
  'ReiDoLance',
  'MãoDeVaca',
  'ChefDoChurras',
  'BilionárioFake',
  'FuraOlho',
  'Catedrático',
  'Zagueirão',
  'Magnata',
  'CaçaPecha',
  'Resenheiro',
  'TubarãoBR',
  'SniperDoR$1',
] as const;

export function pickRandomAvatar(): string {
  return AVATAR_EMOJIS[Math.floor(Math.random() * AVATAR_EMOJIS.length)];
}

export function pickRandomNickname(): string {
  return RANDOM_NICKNAMES[Math.floor(Math.random() * RANDOM_NICKNAMES.length)];
}
