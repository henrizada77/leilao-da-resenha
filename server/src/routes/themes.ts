import { Router } from 'express';
import type { CreateThemeInput, CreateThemeItemInput } from '@leilao/shared';
import type { GameRepository } from '../db/repository.js';

export function createThemesRouter(repo: GameRepository): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    try {
      const includeItems = req.query.includeItems === 'true';
      if (includeItems) {
        const themes = await repo.listAllThemesWithItems();
        res.json({ themes });
        return;
      }
      const themes = await repo.listThemeSummaries();
      res.json({ themes });
    } catch (err) {
      console.error('GET /api/themes error:', err);
      res.status(500).json({ error: 'Erro ao carregar temas.' });
    }
  });

  router.get('/:id', async (req, res) => {
    try {
      const theme = await repo.getThemeById(req.params.id);
      if (!theme) {
        res.status(404).json({ error: 'Tema não encontrado.' });
        return;
      }
      res.json({ theme });
    } catch (err) {
      console.error('GET /api/themes/:id error:', err);
      res.status(500).json({ error: 'Erro ao buscar tema.' });
    }
  });

  router.post('/', async (req, res) => {
    try {
      const body = req.body as Partial<CreateThemeInput>;
      if (!body?.title || body.title.trim().length < 4) {
        res.status(400).json({ error: 'Título do tema deve ter pelo menos 4 caracteres.' });
        return;
      }
      if (!body?.description || body.description.trim().length < 6) {
        res.status(400).json({ error: 'Descrição do tema deve ter pelo menos 6 caracteres.' });
        return;
      }

      const criteria =
        Array.isArray(body.criteria) && body.criteria.length >= 4
          ? body.criteria
          : [
              { key: 'qualidade', label: 'Qualidade', icon: '⭐', weight: 1 },
              { key: 'diversao', label: 'Diversão', icon: '🎉', weight: 1 },
              { key: 'impacto', label: 'Impacto', icon: '🔥', weight: 1 },
              { key: 'criatividade', label: 'Criatividade', icon: '✨', weight: 1 },
              { key: 'combinacao', label: 'Combinação', icon: '🔗', weight: 1 },
            ];

      const created = await repo.createCustomTheme({
        title: body.title,
        shortTitle: body.shortTitle,
        description: body.description,
        icon: body.icon || '🎯',
        accentColor: body.accentColor || '#00E676',
        criteria,
        synergies: body.synergies ?? [],
        items: body.items ?? [],
      });

      res.status(201).json({ theme: created });
    } catch (err) {
      console.error('POST /api/themes error:', err);
      res.status(500).json({ error: 'Erro ao criar tema personalizado.' });
    }
  });

  router.post('/:id/items', async (req, res) => {
    try {
      const theme = await repo.getThemeById(req.params.id);
      if (!theme) {
        res.status(404).json({ error: 'Tema não encontrado.' });
        return;
      }

      const body = req.body as Partial<CreateThemeItemInput>;
      if (!body?.name || body.name.trim().length < 2) {
        res.status(400).json({ error: 'Nome do objeto é obrigatório.' });
        return;
      }
      if (!body?.description || body.description.trim().length < 4) {
        res.status(400).json({ error: 'Descrição do objeto é obrigatória.' });
        return;
      }

      const baseCriteria = theme.criteria.filter((c) => c.key !== 'combinacao');
      const normalizedScores: Record<string, number> = {};
      for (const c of baseCriteria) {
        const raw = Number(body.scores?.[c.key] ?? 6);
        normalizedScores[c.key] = Math.max(-10, Math.min(10, Number.isFinite(raw) ? raw : 6));
      }

      const item = await repo.addItemToTheme(theme.id, {
        name: body.name,
        description: body.description,
        category: body.category || 'geral',
        rarity:
          body.rarity && ['comum', 'raro', 'lendario', 'cilada'].includes(body.rarity)
            ? body.rarity
            : 'comum',
        emoji: body.emoji || '📦',
        suggestedValue: Number(body.suggestedValue) || 15,
        scores: normalizedScores,
        penalty: body.rarity === 'cilada' ? Math.max(8, Number(body.penalty) || 12) : Number(body.penalty) || 0,
        tagLine: body.tagLine || 'Adicionado pela galera',
        mysteryHint: body.mysteryHint,
      });

      res.status(201).json({ item });
    } catch (err) {
      console.error('POST /api/themes/:id/items error:', err);
      res.status(500).json({ error: 'Erro ao adicionar objeto ao tema.' });
    }
  });

  return router;
}
