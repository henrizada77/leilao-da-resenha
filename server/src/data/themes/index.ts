import type { ThemeDefinition } from '@leilao/shared';
import { THEMES_GROUP_1 } from './group1.js';
import { THEMES_GROUP_2 } from './group2.js';
import { THEMES_GROUP_3 } from './group3.js';

export const BUILTIN_THEMES: ThemeDefinition[] = [
  ...THEMES_GROUP_1,
  ...THEMES_GROUP_2,
  ...THEMES_GROUP_3,
];
