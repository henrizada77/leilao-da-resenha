import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@leilao/shared';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: GameSocket | null = null;
let serverClockOffsetMs = 0;

export function syncServerClock(serverNow: number): void {
  if (!Number.isFinite(serverNow)) return;
  const measured = serverNow - Date.now();
  // Smooth small jitter, snap immediately on large drift
  if (Math.abs(measured - serverClockOffsetMs) > 600 || serverClockOffsetMs === 0) {
    serverClockOffsetMs = measured;
  } else {
    serverClockOffsetMs = Math.round(serverClockOffsetMs * 0.7 + measured * 0.3);
  }
}

export function getSyncedServerNow(): number {
  return Date.now() + serverClockOffsetMs;
}

export function getSocket(): GameSocket {
  if (!socketInstance) {
    socketInstance = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4000,
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}
