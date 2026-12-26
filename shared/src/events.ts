import type {
  AuctionResolution,
  ReactionBroadcast,
  RoomSettings,
  RoomStateSnapshot,
} from './types.js';

export interface AckResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface RoomJoinResult {
  roomCode: string;
  playerId: string;
  reconnected: boolean;
  state: RoomStateSnapshot;
}

export interface BidAcceptedEvent {
  amount: number;
  bidderId: string;
  bidderNickname: string;
  bidderAvatar: string;
  endsAt: number;
  uncontested: boolean;
  serverNow: number;
}

export interface ToastEvent {
  type: 'info' | 'warning' | 'success' | 'error';
  message: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: {
      nickname: string;
      avatar: string;
      playerToken: string;
      settings?: Partial<RoomSettings>;
    },
    ack: (res: AckResponse<RoomJoinResult>) => void
  ) => void;

  'room:join': (
    payload: {
      roomCode: string;
      nickname: string;
      avatar: string;
      playerToken: string;
      asSpectator?: boolean;
    },
    ack: (res: AckResponse<RoomJoinResult>) => void
  ) => void;

  'room:reconnect': (
    payload: {
      roomCode: string;
      playerToken: string;
    },
    ack: (res: AckResponse<RoomJoinResult>) => void
  ) => void;

  'room:updateSettings': (
    payload: {
      roomCode: string;
      settings: Partial<RoomSettings>;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'room:kickPlayer': (
    payload: {
      roomCode: string;
      targetPlayerId: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'room:toggleSpectator': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'room:leave': (
    payload: {
      roomCode: string;
    },
    ack?: (res: AckResponse) => void
  ) => void;

  'game:start': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'auction:bid': (
    payload: {
      roomCode: string;
      amount: number;
      expectedCurrentBid?: number;
    },
    ack: (res: AckResponse<{ amount: number }>) => void
  ) => void;

  'auction:pass': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'auction:skipItem': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'game:vote': (
    payload: {
      roomCode: string;
      targetPlayerId: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'game:skipVote': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'game:extendVoting': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'game:endVotingEarly': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'game:nextRound': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'game:playAgain': (
    payload: {
      roomCode: string;
    },
    ack: (res: AckResponse) => void
  ) => void;

  'room:react': (
    payload: {
      roomCode: string;
      emoji: string;
      text?: string;
    },
    ack?: (res: AckResponse) => void
  ) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomStateSnapshot) => void;
  'auction:bidAccepted': (payload: BidAcceptedEvent) => void;
  'auction:resolved': (payload: AuctionResolution) => void;
  'room:reaction': (payload: ReactionBroadcast) => void;
  'room:toast': (payload: ToastEvent) => void;
  'room:kicked': (payload: { reason: string }) => void;
}
