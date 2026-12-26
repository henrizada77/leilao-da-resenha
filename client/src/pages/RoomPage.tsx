import React, { useEffect, useState } from 'react';
import { ArrowLeft, Dice5, Eye, Users } from 'lucide-react';
import {
  AVATAR_EMOJIS,
  pickRandomAvatar,
  pickRandomNickname,
  type ReactionBroadcast,
  type RoomSettings,
  type RoomStateSnapshot,
} from '@leilao/shared';
import { apiGetRoomInfo, type RoomPublicInfo } from '../services/api';
import { LobbyView } from './LobbyView';
import { ThemeDrawView } from './ThemeDrawView';
import { AuctionView } from './AuctionView';
import { VotingView } from './VotingView';
import { ResultsView } from './ResultsView';
import { soundEngine } from '../utils/soundEngine';

interface RoomPageProps {
  routeCode: string;
  room: RoomStateSnapshot | null;
  myPlayerId: string | null;
  nickname: string;
  avatar: string;
  reactions: ReactionBroadcast[];
  biddingPending: boolean;
  startingGame: boolean;
  onChangeProfile: (nickname: string, avatar: string) => void;
  onJoinRoom: (roomCode: string, asSpectator: boolean) => Promise<void>;
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onToggleSpectator: () => void;
  onKickPlayer: (targetId: string) => void;
  onLeave: () => void;
  onPlaceBid: (amount: number, expectedCurrentBid: number) => void;
  onPassItem: () => void;
  onSkipItem: () => void;
  onVote: (targetPlayerId: string) => void;
  onSkipVote: () => void;
  onExtendVoting: () => void;
  onEndVotingEarly: () => void;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onSendReaction: (emoji: string, text?: string) => void;
  onNavigate: (path: string) => void;
}

export const RoomPage: React.FC<RoomPageProps> = ({
  routeCode,
  room,
  myPlayerId,
  nickname,
  avatar,
  reactions,
  biddingPending,
  startingGame,
  onChangeProfile,
  onJoinRoom,
  onUpdateSettings,
  onStartGame,
  onToggleSpectator,
  onKickPlayer,
  onLeave,
  onPlaceBid,
  onPassItem,
  onSkipItem,
  onVote,
  onSkipVote,
  onExtendVoting,
  onEndVotingEarly,
  onNextRound,
  onPlayAgain,
  onSendReaction,
  onNavigate,
}) => {
  const [publicInfo, setPublicInfo] = useState<RoomPublicInfo | null>(null);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [asSpectator, setAsSpectator] = useState(false);

  const isInThisRoom =
    Boolean(room) &&
    Boolean(myPlayerId) &&
    room!.roomCode.toUpperCase() === routeCode.toUpperCase();

  useEffect(() => {
    if (isInThisRoom) return;
    setNotFoundError(null);
    apiGetRoomInfo(routeCode)
      .then((info) => {
        setPublicInfo(info);
        if (!info.canJoinAsPlayer) {
          setAsSpectator(true);
        }
      })
      .catch((err) => {
        setNotFoundError(err instanceof Error ? err.message : 'Sala não encontrada.');
      });
  }, [routeCode, isInThisRoom]);

  if (!isInThisRoom) {
    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (nickname.trim().length < 2) {
        setJoinError('Digite um apelido com pelo menos 2 letras.');
        return;
      }
      setJoinError(null);
      setJoining(true);
      soundEngine.playClick();
      try {
        await onJoinRoom(routeCode, asSpectator);
      } catch (err) {
        setJoinError(err instanceof Error ? err.message : 'Falha ao entrar na sala.');
      } finally {
        setJoining(false);
      }
    };

    return (
      <div className="max-w-lg mx-auto px-4 py-10 sm:py-16">
        <button
          type="button"
          onClick={() => onNavigate('/menu')}
          className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao menu
        </button>

        <div className="card-arena rounded-3xl p-6 sm:p-8 space-y-6 border border-[#84FF00]/30">
          <div className="text-center space-y-2">
            <span className="inline-block px-4 py-1.5 rounded-full bg-[#132B06] border border-[#84FF00]/50 font-mono text-2xl font-bold tracking-[0.18em] text-[#84FF00]">
              #{routeCode.toUpperCase()}
            </span>
            <h1 className="font-display text-3xl font-black text-white">Entrar na Sala</h1>
            {publicInfo && (
              <p className="text-sm text-slate-300 flex items-center justify-center gap-2">
                <Users className="w-4 h-4 text-[#84FF00]" />
                {publicInfo.playerCount}/{publicInfo.maxPlayers} jogadores • Modo {publicInfo.mode}
              </p>
            )}
          </div>

          {notFoundError ? (
            <div className="space-y-4 text-center">
              <div className="rounded-2xl bg-[#2B0C17] border border-[#FF3B5C]/45 p-4 text-sm font-semibold text-[#FFD5DC]">
                {notFoundError}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/menu')}
                className="btn-bid-primary px-6 py-3 rounded-full font-display text-base font-black uppercase"
              >
                Criar ou Buscar Outra Sala
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {joinError && (
                <div className="rounded-2xl bg-[#2B0C17] border border-[#FF3B5C]/45 px-4 py-3 text-sm font-semibold text-[#FFD5DC]">
                  {joinError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="invite-nick"
                    className="text-xs font-bold uppercase tracking-wider text-slate-400"
                  >
                    Seu apelido
                  </label>
                  <button
                    type="button"
                    onClick={() => onChangeProfile(pickRandomNickname(), pickRandomAvatar())}
                    className="text-xs font-bold text-[#84FF00] inline-flex items-center gap-1"
                  >
                    <Dice5 className="w-3.5 h-3.5" />
                    Aleatório
                  </button>
                </div>
                <input
                  id="invite-nick"
                  data-testid="invite-input-nickname"
                  type="text"
                  maxLength={20}
                  value={nickname}
                  onChange={(e) => onChangeProfile(e.target.value, avatar)}
                  placeholder="Como a galera te chama?"
                  className="w-full px-4 py-3 rounded-2xl bg-[#080B13] border border-white/15 text-white font-bold placeholder:text-slate-500 focus:border-[#84FF00] focus:outline-none"
                />
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Escolha seu avatar
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {AVATAR_EMOJIS.slice(0, 18).map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onChangeProfile(nickname, emoji)}
                      className={`h-11 rounded-xl text-2xl border transition ${
                        avatar === emoji
                          ? 'bg-[#132B06] border-[#84FF00]'
                          : 'bg-[#080B13] border-white/8 hover:bg-[#182136]'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asSpectator}
                  disabled={Boolean(publicInfo && !publicInfo.canJoinAsPlayer)}
                  onChange={(e) => setAsSpectator(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#84FF00]"
                />
                <Eye className="w-4 h-4 text-[#38BDF8]" />
                {publicInfo && !publicInfo.canJoinAsPlayer
                  ? 'Partida já iniciada — assistir como espectador'
                  : 'Entrar como espectador'}
              </label>

              <button
                type="submit"
                disabled={joining}
                data-testid="invite-btn-join"
                className="w-full btn-bid-primary py-4 rounded-full font-display text-xl font-black uppercase tracking-wide"
              >
                {joining
                  ? 'Conectando...'
                  : asSpectator
                    ? 'Assistir Partida ao Vivo'
                    : 'Entrar na Resenha'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const currentRoom = room!;
  const playerId = myPlayerId!;

  switch (currentRoom.phase) {
    case 'LOBBY':
      return (
        <LobbyView
          room={currentRoom}
          myPlayerId={playerId}
          reactions={reactions}
          onUpdateSettings={onUpdateSettings}
          onStartGame={onStartGame}
          onToggleSpectator={onToggleSpectator}
          onKickPlayer={onKickPlayer}
          onLeave={onLeave}
          onSendReaction={onSendReaction}
          starting={startingGame}
        />
      );
    case 'THEME_DRAW':
      return currentRoom.themeDraw ? <ThemeDrawView draw={currentRoom.themeDraw} /> : null;
    case 'EVENT_BANNER':
    case 'AUCTION_ACTIVE':
    case 'AUCTION_SOLD':
      return (
        <AuctionView
          room={currentRoom}
          myPlayerId={playerId}
          reactions={reactions}
          onPlaceBid={onPlaceBid}
          onPassItem={onPassItem}
          onSkipItem={onSkipItem}
          onSendReaction={onSendReaction}
          biddingPending={biddingPending}
        />
      );
    case 'VOTING':
      return (
        <VotingView
          room={currentRoom}
          myPlayerId={playerId}
          reactions={reactions}
          onVote={onVote}
          onSkipVote={onSkipVote}
          onExtendVoting={onExtendVoting}
          onEndVotingEarly={onEndVotingEarly}
          onSendReaction={onSendReaction}
        />
      );
    case 'ROUND_RESULTS':
    case 'MATCH_RESULTS':
      return (
        <ResultsView
          room={currentRoom}
          myPlayerId={playerId}
          onNextRound={onNextRound}
          onPlayAgain={onPlayAgain}
          onNavigate={onNavigate}
        />
      );
    default:
      return null;
  }
};
