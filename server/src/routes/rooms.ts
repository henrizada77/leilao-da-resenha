import { Router } from 'express';
import type { RoomManager } from '../game/roomManager.js';

export function createRoomsRouter(roomManager: RoomManager): Router {
  const router = Router();

  router.get('/:code', (req, res) => {
    const info = roomManager.getRoomPublicInfo(req.params.code);
    if (!info) {
      res.status(404).json({ error: 'Sala não encontrada ou já encerrada.' });
      return;
    }
    res.json({ room: info });
  });

  return router;
}
