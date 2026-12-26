import type { MatchResultSnapshot } from '@leilao/shared';

export function buildShareText(result: MatchResultSnapshot): string {
  const medals = ['🥇', '🥈', '🥉'];
  const themesText = result.rounds.map((r) => `${r.themeIcon} ${r.themeTitle}`).join(' | ');
  const lines: string[] = [
    `🔨 *LEILÃO DA RESENHA* — Resultado Final (${result.mode})`,
    `🎯 ${themesText}`,
    '',
    '🏆 *RANKING DA PARTIDA:*',
  ];

  result.finalRankings.slice(0, 6).forEach((p, idx) => {
    const badge = medals[idx] ?? `${idx + 1}º`;
    lines.push(
      `${badge} ${p.avatar} *${p.nickname}* — ${p.totalScore} pts (${p.itemsCount} itens • sobrou R$ ${p.totalRemaining})`
    );
  });

  lines.push('');
  if (result.awards.bestPurchase) {
    lines.push(
      `💎 Melhor compra: ${result.awards.bestPurchase.playerName} (${result.awards.bestPurchase.subtitle})`
    );
  }
  if (result.awards.mostContested) {
    lines.push(
      `🔥 Mais disputado: ${result.awards.mostContested.itemName} (${result.awards.mostContested.metricLabel})`
    );
  }
  if (result.awards.highestBid) {
    lines.push(
      `💰 Maior lance: ${result.awards.highestBid.playerName} — ${result.awards.highestBid.metricLabel}`
    );
  }
  if (result.awards.biggestSaver) {
    lines.push(
      `🐷 Economizou mais: ${result.awards.biggestSaver.playerName} (${result.awards.biggestSaver.metricLabel})`
    );
  }

  lines.push('');
  lines.push(`🔥 Jogue também com seus amigos: ${window.location.origin}`);
  return lines.join('\n');
}

export function openWhatsAppShare(text: string): void {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Generates a crisp high-res PNG scorecard directly on HTML5 Canvas (zero external services)
 */
export function downloadResultCardPng(result: MatchResultSnapshot): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#0B1328');
  bg.addColorStop(1, '#050811');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  // Subtle top neon-lime spotlight
  const spot = ctx.createRadialGradient(540, 120, 40, 540, 120, 540);
  spot.addColorStop(0, 'rgba(132, 255, 0, 0.22)');
  spot.addColorStop(1, 'rgba(132, 255, 0, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, 1080, 700);

  // Header
  ctx.fillStyle = '#84FF00';
  ctx.font = 'bold 62px "Lilita One", Rubik, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEILÃO DA RESENHA', 540, 96);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 28px Figtree, sans-serif';
  const themeLabel = result.rounds.map((r) => r.themeTitle).join(' • ').slice(0, 62);
  ctx.fillText(`${result.mode}  •  SALA ${result.roomCode}`, 540, 142);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 32px Figtree, sans-serif';
  ctx.fillText(themeLabel, 540, 192);

  // Champion card
  const champ = result.finalRankings[0];
  if (champ) {
    ctx.fillStyle = '#121E38';
    roundRect(ctx, 80, 235, 920, 220, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 184, 0, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#FFB800';
    ctx.font = 'bold 28px Figtree, sans-serif';
    ctx.fillText('🏆 CAMPEÃO DA RESENHA', 540, 285);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 64px "Barlow Condensed", sans-serif';
    ctx.fillText(`${champ.avatar} ${champ.nickname.toUpperCase()}`, 540, 360);

    ctx.fillStyle = '#84FF00';
    ctx.font = 'bold 40px Rubik, sans-serif';
    ctx.fillText(
      `${champ.totalScore} PONTOS  •  ${champ.itemsCount} ITENS  •  SOBROU R$ ${champ.totalRemaining}`,
      540,
      420
    );
  }

  // Ranking list
  ctx.textAlign = 'left';
  const medals = ['🥇', '🥈', '🥉'];
  result.finalRankings.slice(0, 6).forEach((p, idx) => {
    const y = 505 + idx * 96;
    ctx.fillStyle = idx === 0 ? 'rgba(0, 230, 118, 0.12)' : '#0D1526';
    roundRect(ctx, 80, y, 920, 80, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 32px Figtree, sans-serif';
    ctx.fillText(`${medals[idx] ?? `${idx + 1}º`}  ${p.avatar} ${p.nickname}`, 112, y + 51);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#00E676';
    ctx.font = 'bold 38px "Barlow Condensed", sans-serif';
    ctx.fillText(`${p.totalScore} PTS`, 968, y + 52);
    ctx.textAlign = 'left';
  });

  // Awards strip
  const awards = [
    result.awards.bestPurchase,
    result.awards.mostContested,
    result.awards.highestBid,
    result.awards.biggestSaver,
  ].filter(Boolean);

  awards.slice(0, 4).forEach((aw, i) => {
    if (!aw) return;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 80 + col * 470;
    const y = 1105 + row * 95;
    ctx.fillStyle = '#111B33';
    roundRect(ctx, x, y, 450, 80, 16);
    ctx.fill();

    ctx.fillStyle = '#FFB800';
    ctx.font = '700 20px Figtree, sans-serif';
    ctx.fillText(aw.title.toUpperCase(), x + 20, y + 32);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 22px Figtree, sans-serif';
    ctx.fillText(`${aw.playerAvatar} ${aw.playerName} • ${aw.metricLabel}`.slice(0, 34), x + 20, y + 62);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 22px Figtree, sans-serif';
  ctx.fillText('leilaodaresenha • R$ 100 fictícios para montar a melhor coleção', 540, 1320);

  const link = document.createElement('a');
  link.download = `leilao-da-resenha-${result.roomCode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
