import type {
  AcquiredItem,
  AwardHighlight,
  FinalPlayerRanking,
  MatchAwards,
  PlayerScoreBreakdown,
  RoundResultSnapshot,
  SynergyTriggered,
  ThemeDefinition,
  ThemeSummary,
  WinnerMode,
} from './types.js';

export const STARTING_BUDGET = 100;
export const VOTE_POINTS_PER_VOTE = 15;

export function computeItemEffectiveScore(
  acquired: AcquiredItem,
  theme: Pick<ThemeDefinition | ThemeSummary, 'criteria'>
): number {
  const { item, scoreMultiplier, surpriseBonus } = acquired;
  let weightedSum = 0;
  for (const criterion of theme.criteria) {
    if (criterion.key === 'combinacao') continue;
    const raw = item.scores[criterion.key] ?? 0;
    weightedSum += raw * (criterion.weight || 1);
  }

  // Only multiply positive items on Turbo rounds so trap items don't get weirdly inverted
  const multiplied =
    weightedSum > 0 ? Math.round(weightedSum * (scoreMultiplier || 1)) : Math.round(weightedSum);

  return multiplied - Math.abs(item.penalty || 0) + (surpriseBonus || 0);
}

export function evaluatePlayerCollection(params: {
  playerId: string;
  nickname: string;
  avatar: string;
  items: AcquiredItem[];
  remainingBudget: number;
  theme: Pick<ThemeDefinition | ThemeSummary, 'criteria' | 'synergies'>;
  fanVotes?: number;
  winnerMode?: WinnerMode;
}): PlayerScoreBreakdown {
  const {
    playerId,
    nickname,
    avatar,
    items,
    remainingBudget,
    theme,
    fanVotes = 0,
    winnerMode = 'hybrid',
  } = params;

  const criteriaTotals: Record<string, number> = {};
  for (const c of theme.criteria) {
    criteriaTotals[c.key] = 0;
  }

  let baseScore = 0;
  let penaltyTotal = 0;
  let surpriseBonus = 0;
  const nonTrapCategories = new Set<string>();
  const ownedItemIds = new Set<string>();

  for (const acq of items) {
    ownedItemIds.add(acq.item.id);
    if (acq.item.rarity !== 'cilada') {
      nonTrapCategories.add(acq.item.category);
    }

    let itemCriteriaSum = 0;
    for (const c of theme.criteria) {
      if (c.key === 'combinacao') continue;
      const val = acq.item.scores[c.key] ?? 0;
      const weighted = val * (c.weight || 1);
      criteriaTotals[c.key] = (criteriaTotals[c.key] ?? 0) + Math.round(weighted);
      itemCriteriaSum += weighted;
    }

    const effectiveCriteria =
      itemCriteriaSum > 0
        ? Math.round(itemCriteriaSum * (acq.scoreMultiplier || 1))
        : Math.round(itemCriteriaSum);

    baseScore += effectiveCriteria;
    penaltyTotal += Math.abs(acq.item.penalty || 0);
    surpriseBonus += acq.surpriseBonus || 0;
  }

  // Evaluate synergies
  const synergies: SynergyTriggered[] = [];
  let synergyBonus = 0;
  for (const syn of theme.synergies) {
    const matched = syn.requiredItemIds.every((id) => ownedItemIds.has(id));
    if (matched) {
      synergies.push({
        id: syn.id,
        name: syn.name,
        description: syn.description,
        bonusPoints: syn.bonusPoints,
        badgeEmoji: syn.badgeEmoji,
        itemIds: [...syn.requiredItemIds],
      });
      synergyBonus += syn.bonusPoints;
    }
  }

  // Diversity bonus rewards well-rounded collections across categories
  let diversityBonus = 0;
  if (nonTrapCategories.size >= 4) {
    diversityBonus = 15;
  } else if (nonTrapCategories.size >= 3) {
    diversityBonus = 8;
  }

  // Record combination/synergy criterion total for UI display
  if ('combinacao' in criteriaTotals) {
    criteriaTotals.combinacao = synergyBonus + diversityBonus;
  }

  // Smart thrift bonus — requires at least 2 items so hoarding R$ 100 never wins
  const efficiencyBonus =
    items.length >= 2 ? Math.min(8, Math.floor(Math.max(0, remainingBudget) / 10)) : 0;

  const spent = items.reduce((acc, a) => acc + a.paidPrice, 0);
  const technicalScore = Math.max(
    0,
    baseScore + synergyBonus + diversityBonus + efficiencyBonus + surpriseBonus - penaltyTotal
  );
  const voteBonus =
    winnerMode === 'auto'
      ? 0
      : winnerMode === 'vote_only'
        ? fanVotes * 25
        : fanVotes * VOTE_POINTS_PER_VOTE;
  const totalScore =
    winnerMode === 'vote_only'
      ? Math.max(0, voteBonus + Math.round(technicalScore / 10))
      : items.length === 0 && fanVotes === 0
        ? 0
        : Math.max(0, technicalScore + voteBonus);

  return {
    playerId,
    nickname,
    avatar,
    items,
    criteriaTotals,
    baseScore,
    synergies,
    synergyBonus,
    diversityBonus,
    efficiencyBonus,
    surpriseBonus,
    penaltyTotal,
    fanVotes,
    voteBonus,
    technicalScore,
    totalScore,
    spent,
    remaining: remainingBudget,
  };
}

export function sortBreakdowns(
  breakdowns: PlayerScoreBreakdown[],
  winnerMode: WinnerMode = 'hybrid'
): PlayerScoreBreakdown[] {
  return [...breakdowns].sort((a, b) => {
    if (winnerMode === 'vote_only') {
      if (b.fanVotes !== a.fanVotes) return b.fanVotes - a.fanVotes;
      if (b.technicalScore !== a.technicalScore) return b.technicalScore - a.technicalScore;
      if (b.remaining !== a.remaining) return b.remaining - a.remaining;
      return b.items.length - a.items.length;
    }
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.synergyBonus !== a.synergyBonus) return b.synergyBonus - a.synergyBonus;
    if (b.remaining !== a.remaining) return b.remaining - a.remaining;
    return b.items.length - a.items.length;
  });
}

export function calculateRoundAwards(
  rankings: PlayerScoreBreakdown[],
  theme: Pick<ThemeDefinition | ThemeSummary, 'criteria'>
): MatchAwards {
  if (rankings.length === 0) {
    return {
      bestCollection: null,
      bestPurchase: null,
      mostContested: null,
      highestBid: null,
      biggestSaver: null,
      fanFavorite: null,
    };
  }

  const top = rankings[0];
  const bestCollection: AwardHighlight = {
    title: 'Melhor Coleção',
    subtitle: `${top.items.length} itens • ${top.synergies.length} combo(s)`,
    playerId: top.playerId,
    playerName: top.nickname,
    playerAvatar: top.avatar,
    metricLabel: `${top.totalScore} pts`,
  };

  let bestPurchase: AwardHighlight | null = null;
  let bestPurchaseRatio = -Infinity;

  let mostContested: AwardHighlight | null = null;
  let maxBidCount = 0;

  let highestBid: AwardHighlight | null = null;
  let maxPrice = 0;

  for (const player of rankings) {
    for (const acq of player.items) {
      const effectiveScore = computeItemEffectiveScore(acq, theme);
      if (effectiveScore > 0 && acq.paidPrice > 0) {
        const ratio = effectiveScore / acq.paidPrice;
        if (ratio > bestPurchaseRatio) {
          bestPurchaseRatio = ratio;
          bestPurchase = {
            title: 'Melhor Compra',
            subtitle: `${acq.item.name} por apenas R$ ${acq.paidPrice}`,
            playerId: player.playerId,
            playerName: player.nickname,
            playerAvatar: player.avatar,
            itemName: acq.item.name,
            itemEmoji: acq.item.emoji,
            metricLabel: `${ratio.toFixed(1)} pts/R$`,
          };
        }
      }

      if (acq.bidCount > maxBidCount) {
        maxBidCount = acq.bidCount;
        mostContested = {
          title: 'Item Mais Disputado',
          subtitle: `${acq.item.name} (${acq.bidCount} lances)`,
          playerId: player.playerId,
          playerName: player.nickname,
          playerAvatar: player.avatar,
          itemName: acq.item.name,
          itemEmoji: acq.item.emoji,
          metricLabel: `${acq.bidCount} lances`,
        };
      }

      if (acq.paidPrice > maxPrice) {
        maxPrice = acq.paidPrice;
        highestBid = {
          title: 'Maior Lance',
          subtitle: `${acq.item.name}`,
          playerId: player.playerId,
          playerName: player.nickname,
          playerAvatar: player.avatar,
          itemName: acq.item.name,
          itemEmoji: acq.item.emoji,
          metricLabel: `R$ ${acq.paidPrice}`,
        };
      }
    }
  }

  // Biggest saver prefers someone who actually participated (bought >= 1 item)
  const buyers = rankings.filter((r) => r.items.length > 0);
  const saverPool = buyers.length > 0 ? buyers : rankings;
  const saver = [...saverPool].sort((a, b) => b.remaining - a.remaining)[0];
  const biggestSaver: AwardHighlight | null = saver
    ? {
        title: 'Economizou Mais',
        subtitle: `Sobrou R$ ${saver.remaining} no bolso`,
        playerId: saver.playerId,
        playerName: saver.nickname,
        playerAvatar: saver.avatar,
        metricLabel: `R$ ${saver.remaining}`,
      }
    : null;

  const topVoted = [...rankings].sort((a, b) => b.fanVotes - a.fanVotes)[0];
  const fanFavorite: AwardHighlight | null =
    topVoted && topVoted.fanVotes > 0
      ? {
          title: 'Favorito da Galera',
          subtitle: `Eleito na votação dos jogadores`,
          playerId: topVoted.playerId,
          playerName: topVoted.nickname,
          playerAvatar: topVoted.avatar,
          metricLabel: `${topVoted.fanVotes} voto${topVoted.fanVotes > 1 ? 's' : ''}`,
        }
      : null;

  return {
    bestCollection,
    bestPurchase,
    mostContested,
    highestBid,
    biggestSaver,
    fanFavorite,
  };
}

export function aggregateMatchResults(
  rounds: RoundResultSnapshot[],
  themesById: Map<string, Pick<ThemeDefinition | ThemeSummary, 'criteria'>>,
  winnerMode: WinnerMode = 'hybrid'
): { finalRankings: FinalPlayerRanking[]; awards: MatchAwards } {
  const byPlayer = new Map<
    string,
    {
      playerId: string;
      nickname: string;
      avatar: string;
      totalScore: number;
      technicalScore: number;
      voteBonus: number;
      fanVotes: number;
      totalSpent: number;
      totalRemaining: number;
      allItems: AcquiredItem[];
      synergiesUnlocked: SynergyTriggered[];
      roundScores: number[];
      latestBreakdown: PlayerScoreBreakdown;
    }
  >();

  let bestPurchase: AwardHighlight | null = null;
  let bestPurchaseRatio = -Infinity;
  let mostContested: AwardHighlight | null = null;
  let maxBidCount = 0;
  let highestBid: AwardHighlight | null = null;
  let maxPrice = 0;

  for (const round of rounds) {
    const theme = themesById.get(round.themeId);
    for (const r of round.rankings) {
      const existing = byPlayer.get(r.playerId);
      if (!existing) {
        byPlayer.set(r.playerId, {
          playerId: r.playerId,
          nickname: r.nickname,
          avatar: r.avatar,
          totalScore: r.totalScore,
          technicalScore: r.technicalScore,
          voteBonus: r.voteBonus,
          fanVotes: r.fanVotes,
          totalSpent: r.spent,
          totalRemaining: r.remaining,
          allItems: [...r.items],
          synergiesUnlocked: [...r.synergies],
          roundScores: [r.totalScore],
          latestBreakdown: r,
        });
      } else {
        existing.nickname = r.nickname;
        existing.avatar = r.avatar;
        existing.totalScore += r.totalScore;
        existing.technicalScore += r.technicalScore;
        existing.voteBonus += r.voteBonus;
        existing.fanVotes += r.fanVotes;
        existing.totalSpent += r.spent;
        existing.totalRemaining += r.remaining;
        existing.allItems.push(...r.items);
        existing.synergiesUnlocked.push(...r.synergies);
        existing.roundScores.push(r.totalScore);
        existing.latestBreakdown = r;
      }

      for (const acq of r.items) {
        if (theme) {
          const eff = computeItemEffectiveScore(acq, theme);
          if (eff > 0 && acq.paidPrice > 0) {
            const ratio = eff / acq.paidPrice;
            if (ratio > bestPurchaseRatio) {
              bestPurchaseRatio = ratio;
              bestPurchase = {
                title: 'Melhor Compra',
                subtitle: `${acq.item.name} por R$ ${acq.paidPrice}`,
                playerId: r.playerId,
                playerName: r.nickname,
                playerAvatar: r.avatar,
                itemName: acq.item.name,
                itemEmoji: acq.item.emoji,
                metricLabel: `${ratio.toFixed(1)} pts/R$`,
              };
            }
          }
        }
        if (acq.bidCount > maxBidCount) {
          maxBidCount = acq.bidCount;
          mostContested = {
            title: 'Item Mais Disputado',
            subtitle: `${acq.item.name}`,
            playerId: r.playerId,
            playerName: r.nickname,
            playerAvatar: r.avatar,
            itemName: acq.item.name,
            itemEmoji: acq.item.emoji,
            metricLabel: `${acq.bidCount} lances`,
          };
        }
        if (acq.paidPrice > maxPrice) {
          maxPrice = acq.paidPrice;
          highestBid = {
            title: 'Maior Lance',
            subtitle: `${acq.item.name}`,
            playerId: r.playerId,
            playerName: r.nickname,
            playerAvatar: r.avatar,
            itemName: acq.item.name,
            itemEmoji: acq.item.emoji,
            metricLabel: `R$ ${acq.paidPrice}`,
          };
        }
      }
    }
  }

  const sorted = [...byPlayer.values()].sort((a, b) => {
    if (winnerMode === 'vote_only') {
      if (b.fanVotes !== a.fanVotes) return b.fanVotes - a.fanVotes;
      if (b.technicalScore !== a.technicalScore) return b.technicalScore - a.technicalScore;
      if (b.totalRemaining !== a.totalRemaining) return b.totalRemaining - a.totalRemaining;
      return b.allItems.length - a.allItems.length;
    }
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.technicalScore !== a.technicalScore) return b.technicalScore - a.technicalScore;
    if (b.totalRemaining !== a.totalRemaining) return b.totalRemaining - a.totalRemaining;
    return b.allItems.length - a.allItems.length;
  });

  const finalRankings: FinalPlayerRanking[] = sorted.map((p, idx) => ({
    rank: idx + 1,
    playerId: p.playerId,
    nickname: p.nickname,
    avatar: p.avatar,
    totalScore: p.totalScore,
    technicalScore: p.technicalScore,
    voteBonus: p.voteBonus,
    fanVotes: p.fanVotes,
    totalSpent: p.totalSpent,
    totalRemaining: p.totalRemaining,
    itemsCount: p.allItems.length,
    allItems: p.allItems,
    synergiesUnlocked: p.synergiesUnlocked,
    roundScores: p.roundScores,
    latestBreakdown: p.latestBreakdown,
  }));

  const winner = finalRankings[0];
  const bestCollection: AwardHighlight | null = winner
    ? {
        title: 'Melhor Coleção',
        subtitle: `${winner.itemsCount} itens • ${winner.synergiesUnlocked.length} combo(s)`,
        playerId: winner.playerId,
        playerName: winner.nickname,
        playerAvatar: winner.avatar,
        metricLabel: `${winner.totalScore} pts`,
      }
    : null;

  const buyers = finalRankings.filter((p) => p.itemsCount > 0);
  const saverPool = buyers.length > 0 ? buyers : finalRankings;
  const saver = [...saverPool].sort((a, b) => b.totalRemaining - a.totalRemaining)[0];
  const biggestSaver: AwardHighlight | null = saver
    ? {
        title: 'Economizou Mais',
        subtitle: `Guardou R$ ${saver.totalRemaining} no total`,
        playerId: saver.playerId,
        playerName: saver.nickname,
        playerAvatar: saver.avatar,
        metricLabel: `R$ ${saver.totalRemaining}`,
      }
    : null;

  const topVoted = [...finalRankings].sort((a, b) => b.fanVotes - a.fanVotes)[0];
  const fanFavorite: AwardHighlight | null =
    topVoted && topVoted.fanVotes > 0
      ? {
          title: 'Favorito da Galera',
          subtitle: `Coleção mais votada pela resenha`,
          playerId: topVoted.playerId,
          playerName: topVoted.nickname,
          playerAvatar: topVoted.avatar,
          metricLabel: `${topVoted.fanVotes} voto${topVoted.fanVotes > 1 ? 's' : ''}`,
        }
      : null;

  return {
    finalRankings,
    awards: {
      bestCollection,
      bestPurchase,
      mostContested,
      highestBid,
      biggestSaver,
      fanFavorite,
    },
  };
}
