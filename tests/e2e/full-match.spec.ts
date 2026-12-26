import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { chromium, expect, test, type Browser, type Page } from '@playwright/test';

const SERVER_PORT = 3101;
const BASE_URL = `http://127.0.0.1:${SERVER_PORT}`;
const E2E_DB_DIR = path.resolve(process.cwd(), 'data', 'pglite-e2e');
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'test-results', 'screenshots');

function findBrowserExecutable(): string | undefined {
  const candidates = [
    'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    'C:\\Program Files (x86)\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

async function waitForHealth(url: string, timeoutMs = 25000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Servidor não respondeu em ${url}/api/health após ${timeoutMs}ms`);
}

async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detectado em ${label}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`
  ).toBeLessThanOrEqual(metrics.clientWidth + 2);
}

test.describe('Leilão da Resenha — Partida Completa 3 Jogadores + Espectador', () => {
  let serverProc: ChildProcess | null = null;
  let browser: Browser;

  test.beforeAll(async () => {
    fs.rmSync(E2E_DB_DIR, { recursive: true, force: true });
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    serverProc = spawn(process.execPath, [path.resolve(process.cwd(), 'server/dist/index.js')], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PORT: String(SERVER_PORT),
        HOST: '127.0.0.1',
        NODE_ENV: 'production',
        DATABASE_URL: '',
        PGLITE_DATA_DIR: E2E_DB_DIR,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProc.stderr?.on('data', (chunk) => {
      process.stderr.write(`[SERVER ERR] ${chunk.toString()}`);
    });

    await waitForHealth(BASE_URL);

    // Prefer Playwright bundled Chromium; fallback to system Chromium/Brave if needed
    try {
      browser = await chromium.launch({ headless: true });
    } catch {
      const execPath = findBrowserExecutable();
      if (!execPath) throw new Error('Nenhum navegador Chromium disponível para E2E.');
      browser = await chromium.launch({ headless: true, executablePath: execPath });
    }
  });

  test.afterAll(async () => {
    if (browser) await browser.close();
    if (serverProc && !serverProc.killed) {
      serverProc.kill('SIGTERM');
    }
  });

  test('executa partida completa com 3 jogadores em navegadores distintos, lances +1/+5/+10/digitado, reconexão, votação e histórico', async () => {
    const errors: string[] = [];
    const trackErrors = (page: Page, who: string) => {
      page.on('pageerror', (err) => errors.push(`[${who} pageerror] ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          errors.push(`[${who} console.error] ${msg.text()}`);
        }
      });
    };

    // 3 jogadores independentes (2 desktop + 1 mobile) + 1 espectador
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const ctxSpec = await browser.newContext({ viewport: { width: 1280, height: 820 } });

    const p1 = await ctx1.newPage();
    const p2 = await ctx2.newPage();
    const p3 = await ctx3.newPage();
    const pSpec = await ctxSpec.newPage();

    trackErrors(p1, 'Thiago');
    trackErrors(p2, 'Camila');
    trackErrors(p3, 'Lucas-Mobile');
    trackErrors(pSpec, 'Espectador');

    try {
      // 1. Página Inicial & Menu (Jogador 1 cria a sala)
      await p1.goto(BASE_URL);
      await expect(p1.getByTestId('home-play-btn')).toBeVisible();
      await assertNoHorizontalOverflow(p1, 'Home Desktop');
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '01-home-desktop.png') });

      await p1.getByTestId('home-play-btn').click();
      await p1.getByTestId('input-nickname').fill('Thiago');
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '02-menu-desktop.png') });
      await p1.getByTestId('btn-create-room').click();

      await expect(p1.getByTestId('lobby-room-code')).toBeVisible();
      const roomCode = (await p1.getByTestId('lobby-room-code').innerText()).trim().toUpperCase();
      expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

      // Configura partida rápida para o E2E: 6 objetos, 5s, Misto (Pontos + Voto), Caos ON
      await p1.getByTestId('setting-items-6').click();
      await p1.getByTestId('setting-timer-5').click();

      // 2. Jogador 2 entra pelo link direto compartilhável (/sala/CODE)
      await p2.goto(`${BASE_URL}/sala/${roomCode}`);
      await p2.getByTestId('invite-input-nickname').fill('Camila');
      await p2.getByTestId('invite-btn-join').click();
      await expect(p2.getByTestId('lobby-room-code')).toBeVisible();

      // 3. Jogador 3 entra no MOBILE pelo Menu digitando o código da sala
      await p3.goto(`${BASE_URL}/menu`);
      await assertNoHorizontalOverflow(p3, 'Menu Mobile');
      await p3.getByTestId('input-nickname').fill('Lucas');
      await p3.getByTestId('input-room-code').fill(roomCode);
      await p3.getByTestId('btn-join-room').click();
      await expect(p3.getByTestId('lobby-room-code')).toBeVisible();

      // 4. Espectador entra pelo link marcando espectador
      await pSpec.goto(`${BASE_URL}/sala/${roomCode}`);
      await pSpec.getByTestId('invite-input-nickname').fill('Plateia');
      await pSpec.locator('input[type="checkbox"]').check();
      await pSpec.getByTestId('invite-btn-join').click();
      await expect(pSpec.getByTestId('lobby-room-code')).toBeVisible();

      // Verifica sincronização em tempo real no lobby nos 3 navegadores
      for (const page of [p1, p2, p3]) {
        await expect(page.getByTestId('lobby-player-Thiago')).toBeVisible();
        await expect(page.getByTestId('lobby-player-Camila')).toBeVisible();
        await expect(page.getByTestId('lobby-player-Lucas')).toBeVisible();
      }
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '03-lobby-desktop.png') });

      // 5. Admin inicia a partida -> Sorteio do Tema
      await p1.getByTestId('btn-start-game').click();
      await expect(p1.getByTestId('theme-draw-view')).toBeVisible();
      await expect(p2.getByTestId('theme-draw-view')).toBeVisible();
      await expect(p3.getByTestId('theme-draw-view')).toBeVisible();
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '04-theme-draw.png') });

      // 6. Aguarda entrar no 1º Leilão ao vivo
      await expect(p1.getByTestId('auction-item-counter')).toContainText('Item 1/6', {
        timeout: 15000,
      });
      await assertNoHorizontalOverflow(p1, 'Auction Desktop');
      await assertNoHorizontalOverflow(p3, 'Auction Mobile');

      // ITEM 1: Lance inicial DIGITADO (R$ 5) -> +5 (R$ 10) -> +10 (R$ 20) -> +1 (R$ 21)
      await p1.getByTestId('input-custom-bid').fill('5');
      await p1.getByTestId('btn-submit-custom-bid').click();
      await expect(p2.getByTestId('auction-current-bid')).toContainText('R$ 5');
      await expect(p3.getByTestId('auction-current-bid')).toContainText('R$ 5');

      // Camila dá +R$ 5 -> vai a R$ 10
      await p2.getByTestId('btn-bid-plus-5').click();
      await expect(p1.getByTestId('auction-current-bid')).toContainText('R$ 10');

      // Lucas (mobile) dá +R$ 10 -> vai a R$ 20
      await p3.getByTestId('btn-bid-plus-10').click();
      await expect(p1.getByTestId('auction-current-bid')).toContainText('R$ 20');

      // Thiago dá +R$ 1 -> vai a R$ 21 e fica bloqueado como líder
      await p1.getByTestId('btn-place-bid').click();
      await expect(p2.getByTestId('auction-current-bid')).toContainText('R$ 21');
      await expect(p1.getByTestId('btn-place-bid')).toContainText('Você está liderando');

      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '05-auction-desktop.png') });
      await p3.screenshot({ path: path.join(SCREENSHOT_DIR, '05-auction-mobile.png') });

      // Aguarda martelo bater no Item 1 -> saldo do Thiago cai de R$ 100 para R$ 79
      await expect(p1.getByTestId('auction-resolution-overlay')).toBeVisible({ timeout: 12000 });
      await expect(p1.getByTestId('nav-budget')).toContainText('R$ 79');

      // Abre modal "Minha Coleção" para validar visualização da coleção
      await p1.getByTestId('btn-my-collection').click();
      await expect(p1.getByRole('heading', { name: 'Minha Coleção' })).toBeVisible();
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '06-collection-modal.png') });
      await p1.getByRole('button', { name: 'Fechar coleção' }).click();

      // ITEM 2: Deixa sem lance (ninguém oferta) -> valida retirada sem vencedor!
      await expect(p1.getByTestId('auction-item-counter')).toContainText('Item 2/6', {
        timeout: 15000,
      });
      await expect(p1.getByTestId('auction-resolution-overlay')).toContainText('encalhou', {
        timeout: 15000,
      });

      // Testa RECONEXÃO AUTOMÁTICA no meio da partida: recarrega navegador mobile do Lucas!
      await p3.reload();
      await expect(p3.getByTestId('auction-view')).toBeVisible({ timeout: 15000 });
      await expect(p3.getByTestId('nav-budget')).toContainText('R$ 100');

      // ITEMS 3 a 6: disputa alternada até chegar na Votação da Galera
      let lastBidItem = '';
      for (let guard = 0; guard < 90; guard++) {
        if (await p1.getByTestId('voting-view').isVisible().catch(() => false)) {
          break;
        }
        const counterText = await p1
          .getByTestId('auction-item-counter')
          .innerText()
          .catch(() => '');
        if (counterText && counterText !== lastBidItem && !counterText.includes('Item 1/6') && !counterText.includes('Item 2/6')) {
          const resolutionVisible = await p1
            .getByTestId('auction-resolution-overlay')
            .isVisible()
            .catch(() => false);
          if (!resolutionVisible) {
            lastBidItem = counterText;
            const itemNum = parseInt(counterText.replace(/[^0-9]/g, ''), 10) || 3;
            const bidder = itemNum % 3 === 0 ? p2 : itemNum % 3 === 1 ? p3 : p1;
            const btn = bidder.getByTestId('btn-place-bid');
            if ((await btn.isVisible().catch(() => false)) && (await btn.isEnabled().catch(() => false))) {
              await btn.click().catch(() => {});
            }
          }
        }
        await p1.waitForTimeout(700);
      }

      // 7. Votação da Galera: bloqueio de auto-voto + votos dos 3 jogadores
      await expect(p1.getByTestId('voting-view')).toBeVisible({ timeout: 25000 });
      await expect(p2.getByTestId('voting-view')).toBeVisible();
      await expect(p3.getByTestId('voting-view')).toBeVisible();

      // Auto-voto bloqueado
      await expect(p1.getByTestId('btn-vote-self')).toBeDisabled();
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '07-voting-desktop.png') });

      await p1.getByTestId('btn-vote-Camila').click();
      await p2.getByTestId('btn-vote-Lucas').click();
      await p3.getByTestId('btn-vote-Thiago').click();

      // 8. Tela de Resultados (Pódio, Prêmios, Compartilhar)
      await expect(p1.getByTestId('results-view')).toBeVisible({ timeout: 15000 });
      await expect(p2.getByTestId('results-view')).toBeVisible();
      await expect(p3.getByTestId('results-view')).toBeVisible();
      await expect(p1.getByTestId('champion-name')).toBeVisible();
      await expect(p1.getByTestId('btn-share-result')).toBeVisible();
      await assertNoHorizontalOverflow(p1, 'Results Desktop');
      await assertNoHorizontalOverflow(p3, 'Results Mobile');
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '08-results-desktop.png'), fullPage: true });

      // 9. Histórico de Partidas salvo no PostgreSQL!
      await p1.getByTestId('btn-go-history').click();
      await expect(p1.getByTestId('history-page')).toBeVisible();
      await expect(p1.getByTestId(`history-match-${roomCode}`)).toBeVisible({ timeout: 10000 });
      await p1.screenshot({ path: path.join(SCREENSHOT_DIR, '09-history-desktop.png') });

      expect(errors, `Erros no console/página encontrados:\n${errors.join('\n')}`).toEqual([]);
    } finally {
      await ctx1.close();
      await ctx2.close();
      await ctx3.close();
      await ctxSpec.close();
    }
  });
});
