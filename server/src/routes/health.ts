import { Router } from 'express';
import type { DbAdapter } from '../db/client.js';
import type { RoomManager } from '../game/roomManager.js';

export function createHealthRouter(db: DbAdapter, roomManager: RoomManager): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({
        status: 'ok',
        service: 'leilao-da-resenha',
        db: db.driver,
        activeRooms: roomManager.getActiveRoomCount(),
        uptimeSec: Math.round(process.uptime()),
      });
    } catch (err) {
      res.status(503).json({
        status: 'error',
        error: err instanceof Error ? err.message : 'Database unavailable',
      });
    }
  });

  return router;
}
