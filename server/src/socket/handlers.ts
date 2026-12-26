import type { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@leilao/shared';
import type { RoomBroadcaster, RoomManager } from '../game/roomManager.js';

export type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;

export function createSocketBroadcaster(io: TypedIO): RoomBroadcaster {
  return {
    emitState(roomCode, state) {
      io.to(roomCode).emit('room:state', state);
    },
    emitBidAccepted(roomCode, payload) {
      io.to(roomCode).emit('auction:bidAccepted', payload);
    },
    emitAuctionResolved(roomCode, payload) {
      io.to(roomCode).emit('auction:resolved', payload);
    },
    emitReaction(roomCode, payload) {
      io.to(roomCode).emit('room:reaction', payload);
    },
    emitToast(roomCode, payload) {
      io.to(roomCode).emit('room:toast', payload);
    },
    emitKicked(socketId, reason) {
      io.to(socketId).emit('room:kicked', { reason });
    },
  };
}

export function registerSocketHandlers(io: TypedIO, roomManager: RoomManager): void {
  io.on('connection', (socket) => {
    socket.on('room:create', (payload, ack) => {
      const result = roomManager.createRoom({
        socketId: socket.id,
        nickname: payload?.nickname ?? '',
        avatar: payload?.avatar ?? '',
        playerToken: payload?.playerToken ?? '',
        settings: payload?.settings,
      });
      if (result.ok && result.data) {
        void socket.join(result.data.roomCode);
      }
      ack?.(result);
    });

    socket.on('room:join', (payload, ack) => {
      const result = roomManager.joinRoom({
        socketId: socket.id,
        roomCode: payload?.roomCode ?? '',
        nickname: payload?.nickname ?? '',
        avatar: payload?.avatar ?? '',
        playerToken: payload?.playerToken ?? '',
        asSpectator: payload?.asSpectator,
      });
      if (result.ok && result.data) {
        void socket.join(result.data.roomCode);
      }
      ack?.(result);
    });

    socket.on('room:reconnect', (payload, ack) => {
      const result = roomManager.reconnectPlayer({
        socketId: socket.id,
        roomCode: payload?.roomCode ?? '',
        playerToken: payload?.playerToken ?? '',
      });
      if (result.ok && result.data) {
        void socket.join(result.data.roomCode);
      }
      ack?.(result);
    });

    socket.on('room:updateSettings', (payload, ack) => {
      const result = roomManager.updateSettings(socket.id, payload?.settings ?? {});
      ack?.(result);
    });

    socket.on('room:kickPlayer', (payload, ack) => {
      const result = roomManager.kickPlayer(socket.id, payload?.targetPlayerId ?? '');
      ack?.(result);
    });

    socket.on('room:toggleSpectator', (_payload, ack) => {
      const result = roomManager.toggleSpectator(socket.id);
      ack?.(result);
    });

    socket.on('room:leave', (_payload, ack) => {
      const ctx = roomManager.getSocketContext(socket.id);
      const result = roomManager.leaveRoom(socket.id);
      if (ctx) {
        void socket.leave(ctx.roomCode);
      }
      ack?.(result);
    });

    socket.on('game:start', async (_payload, ack) => {
      try {
        const result = await roomManager.startGame(socket.id);
        ack?.(result);
      } catch (err) {
        console.error('Erro ao iniciar partida:', err);
        ack?.({ ok: false, error: 'Erro interno ao iniciar a partida.' });
      }
    });

    socket.on('auction:bid', (payload, ack) => {
      const result = roomManager.placeBid(
        socket.id,
        payload?.amount,
        payload?.expectedCurrentBid
      );
      ack?.(result);
    });

    socket.on('auction:pass', (_payload, ack) => {
      const result = roomManager.passItem(socket.id);
      ack?.(result);
    });

    socket.on('auction:skipItem', (_payload, ack) => {
      const result = roomManager.skipItemAsHost(socket.id);
      ack?.(result);
    });

    socket.on('game:vote', (payload, ack) => {
      const result = roomManager.castVote(socket.id, payload?.targetPlayerId ?? '');
      ack?.(result);
    });

    socket.on('game:skipVote', (_payload, ack) => {
      const result = roomManager.skipVote(socket.id);
      ack?.(result);
    });

    socket.on('game:extendVoting', (_payload, ack) => {
      const result = roomManager.extendVoting(socket.id);
      ack?.(result);
    });

    socket.on('game:endVotingEarly', (_payload, ack) => {
      const result = roomManager.endVotingEarly(socket.id);
      ack?.(result);
    });

    socket.on('game:nextRound', (_payload, ack) => {
      const result = roomManager.nextRound(socket.id);
      ack?.(result);
    });

    socket.on('game:playAgain', (_payload, ack) => {
      const result = roomManager.playAgain(socket.id);
      ack?.(result);
    });

    socket.on('room:react', (payload, ack) => {
      const result = roomManager.sendReaction(socket.id, payload?.emoji ?? '🔥', payload?.text);
      ack?.(result);
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });
}
