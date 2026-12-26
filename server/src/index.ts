import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@leilao/shared';
import { initDatabase } from './db/client.js';
import { runMigrations } from './db/schema.js';
import { seedThemes } from './db/seed.js';
import { GameRepository } from './db/repository.js';
import { RoomManager } from './game/roomManager.js';
import { createSocketBroadcaster, registerSocketHandlers } from './socket/handlers.js';
import { createHealthRouter } from './routes/health.js';
import { createThemesRouter } from './routes/themes.js';
import { createRoomsRouter } from './routes/rooms.js';
import { createMatchesRouter } from './routes/matches.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap(): Promise<void> {
  const PORT = Number(process.env.PORT) || 3001;
  const HOST = process.env.HOST || '0.0.0.0';
  const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN?.trim() || '*';

  const db = await initDatabase();
  await runMigrations(db);
  const seeded = await seedThemes(db);
  console.log(
    `[DB] Driver: ${db.driver} | ${seeded.themeCount} temas padrão (${seeded.itemCount} objetos) prontos.`
  );

  const repo = new GameRepository(db);
  const app = express();
  const httpServer = http.createServer(app);

  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 20000,
    transports: ['websocket', 'polling'],
  });

  const broadcaster = createSocketBroadcaster(io);
  const roomManager = new RoomManager(repo, broadcaster);
  registerSocketHandlers(io, roomManager);

  app.use(
    cors({
      origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', createHealthRouter(db, roomManager));
  app.use('/api/themes', createThemesRouter(repo));
  app.use('/api/rooms', createRoomsRouter(roomManager));
  app.use('/api/matches', createMatchesRouter(repo));

  // Serve Vite production bundle when present (Render Web Service / npm start)
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(
      express.static(clientDistPath, {
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        service: 'Leilão da Resenha API',
        status: 'running',
        hint: 'Execute npm run build para servir o frontend ou npm run dev para desenvolvimento.',
      });
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`[SERVER] Leilão da Resenha rodando em http://${HOST}:${PORT}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[SERVER] Recebido ${signal}. Encerrando graciosamente...`);
    roomManager.shutdown();
    io.close();
    httpServer.close(async () => {
      await db.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 4000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[FATAL] Falha ao iniciar servidor:', err);
  process.exit(1);
});
