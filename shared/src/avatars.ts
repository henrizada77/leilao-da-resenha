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

export const LIVE_TAUNTS = [
  { emoji: '💸', text: 'Vai pagar caro nisso?!' },
  { emoji: '🤡', text: 'Caiu na cilada!' },
  { emoji: '🔥', text: 'Briga boa, sobe mais!' },
  { emoji: '🐷', text: 'Mão de vaca detectado!' },
  { emoji: '⚡', text: 'Bate logo esse martelo!' },
  { emoji: '👑', text: 'Esse já tem dono!' },
] as const;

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
