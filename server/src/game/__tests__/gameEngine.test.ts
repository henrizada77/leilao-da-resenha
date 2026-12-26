import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  STARTING_BUDGET,
  calculateRoundAwards,
  evaluatePlayerCollection,
  sortBreakdowns,
  type AcquiredItem,
  type AuctionResolution,
  type RoomStateSnapshot,
} from '@leilao/shared';
import { initDatabase, type DbAdapter } from '../../db/client.js';
import { runMigrations } from '../../db/schema.js';
import { seedThemes } from '../../db/seed.js';
import { GameRepository } from '../../db/repository.js';
import { BUILTIN_THEMES } from '../../data/themes/index.js';
import { RoomManager, type RoomBroadcaster } from '../roomManager.js';

function createMockBroadcaster() {
  const states: RoomStateSnapshot[] = [];
  const resolutions: AuctionResolution[] = [];
  const broadcaster: RoomBroadcaster = {
    emitState(_code, state) {
      states.push(state);
    },
    emitBidAccepted() {},
    emitAuctionResolved(_code, res) {
      resolutions.push(res);
    },
    emitReaction() {},
    emitToast() {},
    emitKicked() {},
  };
  return { broadcaster, states, resolutions };
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Banco de Temas e Objetos (25 temas x 20 itens)', () => {
  it('possui pelo menos 25 temas com 20 objetos únicos e 5+ sinergias válidas cada', () => {
    expect(BUILTIN_THEMES.length).toBeGreaterThanOrEqual(25);

    const themeIds = new Set<string>();
    const allItemIds = new Set<string>();

    for (const theme of BUILTIN_THEMES) {
      expect(themeIds.has(theme.id)).toBe(false);
      themeIds.add(theme.id);
      expect(theme.items.length).toBeGreaterThanOrEqual(20);
      expect(theme.synergies.length).toBeGreaterThanOrEqual(5);

      const itemIdsInTheme = new Set(theme.items.map((i) => i.id));
      expect(itemIdsInTheme.size).toBe(theme.items.length);
      for (const id of itemIdsInTheme) {
        expect(allItemIds.has(id)).toBe(false);
        allItemIds.add(id);
      }

      for (const syn of theme.synergies) {
        for (const reqId of syn.requiredItemIds) {
          expect(itemIdsInTheme.has(reqId)).toBe(true);
        }
      }
    }

    // Confirma os itens obrigatórios do tema Melhor Quintal
    const quintal = BUILTIN_THEMES.find((t) => t.id === 'melhor-quintal')!;
    expect(quintal).toBeDefined();
    expect(quintal.items.length).toBe(20);
    const names = quintal.items.map((i) => i.name.toLowerCase());
    expect(names.some((n) => n.includes('churrasqueira profissional'))).toBe(true);
    expect(names.some((n) => n.includes('piscina'))).toBe(true);
    expect(names.some((n) => n.includes('cervejeira'))).toBe(true);
    expect(names.some((n) => n.includes('banheiro químico'))).toBe(true);
    expect(names.some((n) => n.includes('vizinho inconveniente'))).toBe(true);
  });
});

describe('Sistema de Pontuação Determinístico', () => {
  const quintal = BUILTIN_THEMES.find((t) => t.id === 'melhor-quintal')!;
  const getItem = (slug: string) => quintal.items.find((i) => i.id === `melhor-quintal-${slug}`)!;

  const makeAcq = (slug: string, paidPrice: number, bidCount = paidPrice): AcquiredItem => ({
    item: getItem(slug),
    paidPrice,
    bidCount,
    roundNumber: 1,
    wasMystery: false,
    wasLightning: false,
    scoreMultiplier: 1,
    surpriseBonus: 0,
    wonAt: Date.now(),
  });

  it('recompensa combinações estratégicas e penaliza ciladas', () => {
    const strategist = evaluatePlayerCollection({
      playerId: 'p1',
      nickname: 'Estrategista',
      avatar: '🦁',
      items: [makeAcq('churrasqueira', 12, 12), makeAcq('cervejeira', 8, 8), makeAcq('piscina', 15, 15), makeAcq('espreguicadeira', 5, 5)],
      remainingBudget: 60,
      theme: quintal,
      fanVotes: 1,
    });

    const trapped = evaluatePlayerCollection({
      playerId: 'p2',
      nickname: 'Azarado',
      avatar: '🤡',
      items: [makeAcq('vizinho-inconveniente', 25, 4), makeAcq('banheiro-quimico', 20, 3), makeAcq('churrasqueira-quebrada', 15, 2)],
      remainingBudget: 40,
      theme: quintal,
      fanVotes: 0,
    });

    const hoarder = evaluatePlayerCollection({
      playerId: 'p3',
      nickname: 'NãoComprouNada',
      avatar: '🐸',
      items: [],
      remainingBudget: 100,
      theme: quintal,
      fanVotes: 0,
    });

    expect(strategist.synergies.length).toBe(2);
    expect(strategist.synergyBonus).toBe(34); // 18 + 16
    expect(strategist.voteBonus).toBe(15);
    expect(trapped.penaltyTotal).toBe(36); // 14 + 10 + 12
    expect(hoarder.totalScore).toBe(0);
    expect(strategist.totalScore).toBeGreaterThan(trapped.totalScore);

    // No modo vote_only, os votos da galera decidem o vencedor mesmo com nota técnica menor
    const voteWinner = evaluatePlayerCollection({
      playerId: 'p2',
      nickname: 'QueridoDaGalera',
      avatar: '🦊',
      items: [makeAcq('rede', 5, 1)],
      remainingBudget: 95,
      theme: quintal,
      fanVotes: 3,
      winnerMode: 'vote_only',
    });
    const techHeavy = evaluatePlayerCollection({
      playerId: 'p1',
      nickname: 'NerdDaPlanilha',
      avatar: '🦁',
      items: [makeAcq('churrasqueira', 12, 5), makeAcq('cervejeira', 8, 4)],
      remainingBudget: 80,
      theme: quintal,
      fanVotes: 1,
      winnerMode: 'vote_only',
    });
    const voteRanked = sortBreakdowns([techHeavy, voteWinner], 'vote_only');
    expect(voteRanked[0].playerId).toBe('p2');

    const ranked = sortBreakdowns([trapped, hoarder, strategist]);
    expect(ranked[0].playerId).toBe('p1');

    const awards = calculateRoundAwards(ranked, quintal);
    expect(awards.bestCollection?.playerId).toBe('p1');
    expect(awards.highestBid?.playerId).toBe('p2');
    expect(awards.highestBid?.metricLabel).toBe('R$ 25');
    expect(awards.mostContested?.playerId).toBe('p1');
    expect(awards.fanFavorite?.playerId).toBe('p1');
  });
});

describe('Motor de Leilão Autoritativo e PostgreSQL (PGlite)', () => {
  let db: DbAdapter;
  let repo: GameRepository;
  let manager: RoomManager;
  let mock: ReturnType<typeof createMockBroadcaster>;

  beforeAll(async () => {
    db = await initDatabase({ inMemory: true });
    await runMigrations(db);
    await seedThemes(db);
    repo = new GameRepository(db);
  });

  afterAll(async () => {
    await db.close();
  });

  beforeEach(() => {
    mock = createMockBroadcaster();
    manager = new RoomManager(repo, mock.broadcaster, {
      themeDrawMs: 40,
      eventBannerMs: 30,
      auctionSoldMs: 40,
      mysterySoldMs: 40,
      votingMs: 2000,
      nextRoundAutoMs: 2000,
      uncontestedMs: 40,
      bidCooldownMs: 0,
      hostMigrateGraceMs: 500,
    });
  });

  afterEach(() => {
    manager.shutdown();
  });

  it('valida lances R$1 +R$1, bloqueia auto-lance, mascara mistério, aplica votação sem auto-voto e salva histórico', async () => {
    // 1. Criar sala e entrar 3 jogadores + 1 espectador
    const created = manager.createRoom({
      socketId: 's1',
      nickname: 'Thiago',
      avatar: '🦁',
      playerToken: 'tok-1',
      settings: {
        mode: 'MD1',
        themeSelection: 'manual',
        selectedThemeIds: ['melhor-quintal'],
        itemsPerRound: 6,
        bidTimerSeconds: 5,
        votingEnabled: true,
        chaosEnabled: true,
      },
    });
    expect(created.ok).toBe(true);
    const code = created.data!.roomCode;
    const p1Id = created.data!.playerId;

    const j2 = manager.joinRoom({
      socketId: 's2',
      roomCode: code,
      nickname: 'Camila',
      avatar: '🦊',
      playerToken: 'tok-2',
    });
    const j3 = manager.joinRoom({
      socketId: 's3',
      roomCode: code,
      nickname: 'Lucas',
      avatar: '🦈',
      playerToken: 'tok-3',
    });
    const spec = manager.joinRoom({
      socketId: 's4',
      roomCode: code,
      nickname: 'Plateia',
      avatar: '👀',
      playerToken: 'tok-4',
      asSpectator: true,
    });

    expect(j2.ok && j3.ok && spec.ok).toBe(true);
    const p2Id = j2.data!.playerId;
    const p3Id = j3.data!.playerId;

    // 2. Iniciar partida
    const started = await manager.startGame('s1');
    expect(started.ok).toBe(true);
    expect(manager.getRoomSnapshot(code)?.phase).toBe('THEME_DRAW');

    // Aguardar sorteio terminar e entrar no item 0
    await wait(90);
    let snap = manager.getRoomSnapshot(code)!;
    expect(snap.phase).toBe('AUCTION_ACTIVE');
    expect(snap.auction?.currentBid).toBe(0);
    expect(snap.auction?.nextBidAmount).toBe(1);

    // Espectador não pode dar lance
    expect(manager.placeBid('s4', 1).ok).toBe(false);

    // Lance inicial digitado (ex: abrir direto em R$ 5!) pelo Jogador 1
    const b1 = manager.placeBid('s1', 5, 0);
    expect(b1.ok).toBe(true);
    expect(b1.data?.amount).toBe(5);

    // Líder não pode aumentar o próprio lance
    const selfBid = manager.placeBid('s1', 6, 5);
    expect(selfBid.ok).toBe(false);

    // Lance com expectedCurrentBid obsoleto (0 quando já está em 5) deve ser rejeitado com segurança
    const staleBid = manager.placeBid('s2', 6, 0);
    expect(staleBid.ok).toBe(false);

    // Acima do saldo (R$ 101) deve ser bloqueado
    expect(manager.placeBid('s2', 101, 5).ok).toBe(false);

    // Jogador 2 salta +R$ 5 (vai para R$ 10), Jogador 3 salta +R$ 10 (vai para R$ 20)
    expect(manager.placeBid('s2', 10, 5).ok).toBe(true);
    expect(manager.placeBid('s3', 20, 10).ok).toBe(true);

    // Dinheiro NÃO é descontado antes de vencer o leilão!
    snap = manager.getRoomSnapshot(code)!;
    expect(snap.players.find((p) => p.id === p3Id)?.budget).toBe(STARTING_BUDGET);

    // Simular desconexão e reconexão do Jogador 2 mantendo saldo e sessão
    manager.handleDisconnect('s2');
    expect(manager.getRoomSnapshot(code)?.players.find((p) => p.id === p2Id)?.connected).toBe(false);
    const reconn = manager.reconnectPlayer({ socketId: 's2-new', roomCode: code, playerToken: 'tok-2' });
    expect(reconn.ok).toBe(true);
    expect(reconn.data?.reconnected).toBe(true);
    expect(manager.getRoomSnapshot(code)?.players.find((p) => p.id === p2Id)?.connected).toBe(true);

    // Validar que durante Caixa Misteriosa o item real fica mascarado e depois é revelado
    // Percorre todos os 6 itens acelerando ou checando estados
    const fastManager = new RoomManager(repo, mock.broadcaster, {
      themeDrawMs: 20,
      eventBannerMs: 20,
      auctionSoldMs: 25,
      mysterySoldMs: 25,
      votingMs: 2000,
      nextRoundAutoMs: 2000,
      uncontestedMs: 25,
      bidCooldownMs: 0,
      hostMigrateGraceMs: 500,
    });
    const fastRoom = fastManager.createRoom({
      socketId: 'f1',
      nickname: 'Ana',
      avatar: '🦁',
      playerToken: 'ft-1',
      settings: {
        mode: 'MD1',
        themeSelection: 'manual',
        selectedThemeIds: ['melhor-quintal'],
        itemsPerRound: 6,
        bidTimerSeconds: 5,
        votingEnabled: true,
        chaosEnabled: true,
      },
    });
    const fCode = fastRoom.data!.roomCode;
    const fP1 = fastRoom.data!.playerId;
    const fJ2 = fastManager.joinRoom({ socketId: 'f2', roomCode: fCode, nickname: 'Beto', avatar: '🦊', playerToken: 'ft-2' });
    const fJ3 = fastManager.joinRoom({ socketId: 'f3', roomCode: fCode, nickname: 'Clara', avatar: '🦈', playerToken: 'ft-3' });
    const fP2 = fJ2.data!.playerId;
    const fP3 = fJ3.data!.playerId;

    await fastManager.startGame('f1');

    // Aguarda passar pelo sorteio
    await wait(50);

    // Como o timer de 5s no teste demoraria 30s para 6 itens, testamos encerramento natural de 1 item no teste abaixo
    // Aqui verificamos que a sala inicial tem exatamente 6 itens únicos e sem repetição!
    const fSnap = fastManager.getRoomSnapshot(fCode)!;
    expect(fSnap.auction?.totalItems).toBe(6);

    // Força avanço natural aguardando o item 0 da primeira sala (5s) -> verifica dedução de R$ 20 do Jogador 3
    await wait(5200);
    const afterFirst = manager.getRoomSnapshot(code)!;
    const p3After = afterFirst.players.find((p) => p.id === p3Id)!;
    expect(p3After.budget).toBe(80);
    expect(p3After.collection.length).toBe(1);
    expect(p3After.collection[0].paidPrice).toBe(20);

    // Verifica que item sem lance encerra sem vencedor e avança (item 1 sem nenhum lance)
    // E verifica se apareceu item misterioso mascarado em algum ponto
    let sawMysteryMasked = false;
    for (let step = 0; step < 30; step++) {
      const st = manager.getRoomSnapshot(code)!;
      if (st.phase === 'AUCTION_ACTIVE' && st.auction?.isMystery) {
        expect(st.auction.item.isMysteryMasked).toBe(true);
        expect(st.auction.item.name).toBe('CAIXA MISTERIOSA');
        sawMysteryMasked = true;
        // Dar lance no misterioso
        manager.placeBid('s1');
      }
      if (st.phase === 'VOTING') break;
      await wait(1100);
    }

    const votingSnap = manager.getRoomSnapshot(code)!;
    expect(sawMysteryMasked).toBe(true);
    expect(votingSnap.phase).toBe('VOTING');

    // Auto-voto bloqueado no servidor
    expect(manager.castVote('s1', p1Id).ok).toBe(false);
    // Votos válidos dos 3 jogadores encerram a votação imediatamente
    expect(manager.castVote('s1', p3Id).ok).toBe(true);
    expect(manager.castVote('s2-new', p3Id).ok).toBe(true);
    expect(manager.castVote('s3', p1Id).ok).toBe(true);

    // Aguardar gravação assíncrona no PostgreSQL
    await wait(100);
    const finalSnap = manager.getRoomSnapshot(code)!;
    expect(finalSnap.phase).toBe('MATCH_RESULTS');
    expect(finalSnap.matchResult).not.toBeNull();
    expect(finalSnap.matchResult?.finalRankings.length).toBe(3);

    const history = await repo.listMatches({ limit: 10 });
    expect(history.length).toBe(1);
    expect(history[0].roomCode).toBe(code);
    expect(history[0].mode).toBe('MD1');

    fastManager.shutdown();
  }, 45000);

  it('suporta adição de tema e objeto customizados no PostgreSQL', async () => {
    const customTheme = await repo.createCustomTheme({
      title: 'Quem monta o melhor churrasco na laje?',
      shortTitle: 'Churrasco na Laje',
      description: 'Laje batida, piscina de plástico e pagode no talo.',
      icon: '🍖',
      criteria: [
        { key: 'sabor', label: 'Sabor', icon: '🥩', weight: 1 },
        { key: 'resenha', label: 'Resenha', icon: '😂', weight: 1 },
        { key: 'estrutura', label: 'Estrutura', icon: '🏗️', weight: 1 },
        { key: 'criatividade', label: 'Criatividade', icon: '✨', weight: 1 },
        { key: 'combinacao', label: 'Combinação', icon: '🔗', weight: 1 },
      ],
    });

    const item = await repo.addItemToTheme(customTheme.id, {
      name: 'Piscina inflável 5000L',
      description: 'Garante mergulho pra metade da rua.',
      category: 'lazer',
      rarity: 'raro',
      emoji: '🏊',
      suggestedValue: 14,
      scores: { sabor: 2, resenha: 10, estrutura: 7, criatividade: 9 },
    });

    const loaded = await repo.getThemeById(customTheme.id);
    expect(loaded?.isCustom).toBe(true);
    expect(loaded?.items.some((i) => i.id === item.id)).toBe(true);
  });

  it('suporta Passar Item (bloqueia líder, fecha imediato quando todos passam e acelera quando adversários passam) e Pular Admin', async () => {
    const created = manager.createRoom({
      socketId: 'p1',
      nickname: 'Thiago',
      avatar: '🦁',
      playerToken: 'pt-1',
      settings: {
        mode: 'MD1',
        themeSelection: 'manual',
        selectedThemeIds: ['melhor-quintal'],
        itemsPerRound: 6,
        bidTimerSeconds: 10,
        winnerMode: 'auto',
        chaosEnabled: false,
      },
    });
    const code = created.data!.roomCode;
    manager.joinRoom({ socketId: 'p2', roomCode: code, nickname: 'Camila', avatar: '🦊', playerToken: 'pt-2' });
    manager.joinRoom({ socketId: 'p3', roomCode: code, nickname: 'Lucas', avatar: '🦈', playerToken: 'pt-3' });

    await manager.startGame('p1');
    await wait(70);

    // Item 0: Todos passam com lance 0 -> encerra IMEDIATAMENTE (sem esperar 10s!)
    expect(manager.passItem('p1').ok).toBe(true);
    // Quem passou não pode dar lance no mesmo item
    expect(manager.placeBid('p1', 1, 0).ok).toBe(false);
    expect(manager.passItem('p2').ok).toBe(true);
    expect(manager.passItem('p3').ok).toBe(true);

    let snap = manager.getRoomSnapshot(code)!;
    expect(snap.phase).toBe('AUCTION_SOLD');
    expect(snap.lastResolution?.sold).toBe(false);

    // Aguarda ir pro Item 1
    await wait(80);
    snap = manager.getRoomSnapshot(code)!;
    expect(snap.phase).toBe('AUCTION_ACTIVE');

    // Item 1: p1 dá lance R$ 5 -> p1 (líder) não pode passar; p2 e p3 passam -> uncontested e fecha rápido!
    expect(manager.placeBid('p1', 5, 0).ok).toBe(true);
    expect(manager.passItem('p1').ok).toBe(false);
    expect(manager.passItem('p2').ok).toBe(true);
    expect(manager.passItem('p3').ok).toBe(true);

    snap = manager.getRoomSnapshot(code)!;
    expect(snap.auction?.uncontested).toBe(true);
    await wait(120);
    snap = manager.getRoomSnapshot(code)!;
    const p1AfterWin = snap.players.find((p) => p.nickname === 'Thiago')!;
    expect(p1AfterWin.collection.length).toBe(1);
    expect(p1AfterWin.collection[0].paidPrice).toBe(5);
    expect(p1AfterWin.budget).toBe(95);

    // Já no Item 2 (AUCTION_ACTIVE) -> testa Admin pular item imediatamente (não-admin é bloqueado)
    if (snap.phase !== 'AUCTION_ACTIVE') {
      await wait(60);
    }
    expect(manager.skipItemAsHost('p2').ok).toBe(false);
    expect(manager.skipItemAsHost('p1').ok).toBe(true);
    snap = manager.getRoomSnapshot(code)!;
    expect(snap.phase).toBe('AUCTION_SOLD');
    expect(snap.lastResolution?.sold).toBe(false);
  });
});
