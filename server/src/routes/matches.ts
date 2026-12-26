import { Router } from 'express';
import type { GameRepository } from '../db/repository.js';

export function createMatchesRouter(repo: GameRepository): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    try {
      const limit = Number(req.query.limit) || 30;
      const mode = typeof req.query.mode === 'string' ? req.query.mode : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const matches = await repo.listMatches({ limit, mode, q });
      res.json({ matches });
    } catch (err) {
      console.error('GET /api/matches error:', err);
      res.status(500).json({ error: 'Erro ao carregar histórico de partidas.' });
    }
  });

  router.get('/:id', async (req, res) => {
    try {
      const match = await repo.getMatchById(req.params.id);
      if (!match) {
        res.status(404).json({ error: 'Partida não encontrada.' });
        return;
      }
      res.json({ match });
    } catch (err) {
      console.error('GET /api/matches/:id error:', err);
      res.status(500).json({ error: 'Erro ao buscar detalhes da partida.' });
    }
  });

  return router;
}
