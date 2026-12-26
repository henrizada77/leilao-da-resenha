import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import type {
  GameMode,
  ReactionBroadcast,
  RoomSettings,
  RoomStateSnapshot,
} from '@leilao/shared';
import { getSocket, syncServerClock } from './services/socket';
import {
  clearRoomSession,
  getSavedProfile,
  getTabPlayerToken,
  getTabRoomSession,
  saveActiveRoomSession,
  saveProfile,
  setTabPlayerToken,
  type StoredRoomSession,
} from './utils/session';
import { soundEngine } from './utils/soundEngine';
import { TopNav } from './components/TopNav';
import { ToastStack, type UIToast } from './components/ToastStack';
import { CollectionModal } from './components/CollectionModal';
import { ArenaStageBackdrop } from './components/ArenaStageBackdrop';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { RoomPage } from './pages/RoomPage';
import { HistoryPage } from './pages/HistoryPage';
import { ThemesPage } from './pages/ThemesPage';

function parseRoute(pathname: string): { page: 'home' | 'menu' | 'room' | 'history' | 'themes'; roomCode?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'home' };
  if (clean === '/menu') return { page: 'menu' };
  if (clean === '/historico') return { page: 'history' };
  if (clean === '/temas') return { page: 'themes' };
  const match = clean.match(/^\/sala\/([A-Za-z0-9]+)$/);
  if (match) return { page: 'room', roomCode: match[1].toUpperCase() };
  return { page: 'home' };
}

export const App: React.FC = () => {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [connected, setConnected] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [profile, setProfile] = useState(() => getSavedProfile());
  const [room, setRoom] = useState<RoomStateSnapshot | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [reactions, setReactions] = useState<ReactionBroadcast[]>([]);
  const [toasts, setToasts] = useState<UIToast[]>([]);
  const [loadingAction, setLoadingAction] = useState(false);
  const [startingGame, setStartingGame] = useState(false);
  const [biddingPending, setBiddingPending] = useState(false);
  const [showMyCollection, setShowMyCollection] = useState(false);

  const roomRef = useRef<RoomStateSnapshot | null>(null);
  roomRef.current = room;

  const pushToast = useCallback((type: UIToast['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Core Socket.IO wiring + automatic reconnection & session recovery
  useEffect(() => {
    const socket = getSocket();

    const attemptReconnect = () => {
      const route = parseRoute(window.location.pathname);
      const tabSession = getTabRoomSession(route.roomCode);
      const code = roomRef.current?.roomCode ?? tabSession?.roomCode;
      if (!code) return;
      const token = tabSession?.playerToken ?? getTabPlayerToken();
      socket.emit('room:reconnect', { roomCode: code, playerToken: token }, (res) => {
        if (res.ok && res.data) {
          syncServerClock(res.data.state.serverNow);
          setRoom(res.data.state);
          setMyPlayerId(res.data.playerId);
        }
      });
    };

    const onConnect = () => {
      setConnected(true);
      attemptReconnect();
    };
    const onDisconnect = () => {
      setConnected(false);
    };
    const onRoomState = (state: RoomStateSnapshot) => {
      syncServerClock(state.serverNow);
      if (state.phase === 'EVENT_BANNER' && roomRef.current?.phase !== 'EVENT_BANNER') {
        soundEngine.playEventAlert();
      }
      setRoom(state);
    };
    const onBidAccepted = (payload: { amount: number; serverNow: number }) => {
      syncServerClock(payload.serverNow);
      soundEngine.playBid(payload.amount);
    };
    const onAuctionResolved = (payload: { sold: boolean; serverNow: number }) => {
      syncServerClock(payload.serverNow);
      if (payload.sold) {
        soundEngine.playGavelWin();
      } else {
        soundEngine.playNoBid();
      }
    };
    const onReaction = (reaction: ReactionBroadcast) => {
      setReactions((prev) => [...prev.slice(-6), reaction]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 2800);
    };
    const onToast = (toast: { type: UIToast['type']; message: string }) => {
      pushToast(toast.type, toast.message);
    };
    const onKicked = ({ reason }: { reason: string }) => {
      clearRoomSession();
      setRoom(null);
      setMyPlayerId(null);
      pushToast('error', reason);
      navigate('/menu');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('auction:bidAccepted', onBidAccepted);
    socket.on('auction:resolved', onAuctionResolved);
    socket.on('room:reaction', onReaction);
    socket.on('room:toast', onToast);
    socket.on('room:kicked', onKicked);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('auction:bidAccepted', onBidAccepted);
      socket.off('auction:resolved', onAuctionResolved);
      socket.off('room:reaction', onReaction);
      socket.off('room:toast', onToast);
      socket.off('room:kicked', onKicked);
    };
  }, [navigate, pushToast]);

  const handleProfileChange = (nickname: string, avatar: string) => {
    const next = { nickname, avatar };
    setProfile(next);
    saveProfile(next);
  };

  const handleCreateRoom = async (mode: GameMode): Promise<void> => {
    const socket = getSocket();
    const playerToken = getTabPlayerToken();
    setLoadingAction(true);
    return new Promise((resolve, reject) => {
      socket.emit(
        'room:create',
        {
          nickname: profile.nickname,
          avatar: profile.avatar,
          playerToken,
          settings: { mode },
        },
        (res) => {
          setLoadingAction(false);
          if (!res.ok || !res.data) {
            reject(new Error(res.error || 'Erro ao criar sala.'));
            return;
          }
          syncServerClock(res.data.state.serverNow);
          setRoom(res.data.state);
          setMyPlayerId(res.data.playerId);
          saveActiveRoomSession({
            roomCode: res.data.roomCode,
            playerToken,
            nickname: profile.nickname,
            avatar: profile.avatar,
          });
          navigate(`/sala/${res.data.roomCode}`);
          resolve();
        }
      );
    });
  };

  const handleJoinRoom = async (roomCode: string, asSpectator: boolean): Promise<void> => {
    const socket = getSocket();
    const playerToken = getTabPlayerToken();
    setLoadingAction(true);
    return new Promise((resolve, reject) => {
      socket.emit(
        'room:join',
        {
          roomCode: roomCode.toUpperCase(),
          nickname: profile.nickname,
          avatar: profile.avatar,
          playerToken,
          asSpectator,
        },
        (res) => {
          setLoadingAction(false);
          if (!res.ok || !res.data) {
            reject(new Error(res.error || 'Não foi possível entrar na sala.'));
            return;
          }
          syncServerClock(res.data.state.serverNow);
          setRoom(res.data.state);
          setMyPlayerId(res.data.playerId);
          saveActiveRoomSession({
            roomCode: res.data.roomCode,
            playerToken,
            nickname: profile.nickname,
            avatar: profile.avatar,
          });
          navigate(`/sala/${res.data.roomCode}`);
          resolve();
        }
      );
    });
  };

  const handleReconnectFromBanner = (session: StoredRoomSession) => {
    setTabPlayerToken(session.playerToken);
    const socket = getSocket();
    socket.emit(
      'room:reconnect',
      { roomCode: session.roomCode, playerToken: session.playerToken },
      (res) => {
        if (res.ok && res.data) {
          syncServerClock(res.data.state.serverNow);
          setRoom(res.data.state);
          setMyPlayerId(res.data.playerId);
          saveActiveRoomSession(session);
          navigate(`/sala/${res.data.roomCode}`);
        } else {
          clearRoomSession();
          pushToast('warning', res.error || 'A sala anterior já foi encerrada.');
        }
      }
    );
  };

  const handleLeaveRoom = () => {
    const socket = getSocket();
    if (room) {
      socket.emit('room:leave', { roomCode: room.roomCode });
    }
    clearRoomSession();
    setRoom(null);
    setMyPlayerId(null);
    setShowMyCollection(false);
    navigate('/menu');
  };

  const handleUpdateSettings = (settings: Partial<RoomSettings>) => {
    if (!room) return;
    getSocket().emit('room:updateSettings', { roomCode: room.roomCode, settings }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleStartGame = () => {
    if (!room) return;
    setStartingGame(true);
    getSocket().emit('game:start', { roomCode: room.roomCode }, (res) => {
      setStartingGame(false);
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleToggleSpectator = () => {
    if (!room) return;
    getSocket().emit('room:toggleSpectator', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleKickPlayer = (targetPlayerId: string) => {
    if (!room) return;
    getSocket().emit('room:kickPlayer', { roomCode: room.roomCode, targetPlayerId }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handlePlaceBid = (amount: number, expectedCurrentBid: number) => {
    if (!room) return;
    setBiddingPending(true);
    getSocket().emit(
      'auction:bid',
      { roomCode: room.roomCode, amount, expectedCurrentBid },
      (res) => {
        setBiddingPending(false);
        if (!res.ok && res.error) {
          pushToast('warning', res.error);
        }
      }
    );
  };

  const handlePassItem = () => {
    if (!room) return;
    getSocket().emit('auction:pass', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) {
        pushToast('warning', res.error);
      }
    });
  };

  const handleSkipItem = () => {
    if (!room) return;
    getSocket().emit('auction:skipItem', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) {
        pushToast('warning', res.error);
      }
    });
  };

  const handleVote = (targetPlayerId: string) => {
    if (!room) return;
    getSocket().emit('game:vote', { roomCode: room.roomCode, targetPlayerId }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleSkipVote = () => {
    if (!room) return;
    getSocket().emit('game:skipVote', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleExtendVoting = () => {
    if (!room) return;
    getSocket().emit('game:extendVoting', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleEndVotingEarly = () => {
    if (!room) return;
    getSocket().emit('game:endVotingEarly', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleNextRound = () => {
    if (!room) return;
    getSocket().emit('game:nextRound', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handlePlayAgain = () => {
    if (!room) return;
    getSocket().emit('game:playAgain', { roomCode: room.roomCode }, (res) => {
      if (!res.ok && res.error) pushToast('error', res.error);
    });
  };

  const handleSendReaction = (emoji: string, text?: string) => {
    if (!room) return;
    getSocket().emit('room:react', { roomCode: room.roomCode, emoji, text });
  };

  const route = parseRoute(pathname);
  const me = room && myPlayerId ? room.players.find((p) => p.id === myPlayerId) : null;
  const inActiveMatch = Boolean(
    route.page === 'room' && room && me && !me.isSpectator && room.phase !== 'LOBBY'
  );

  const backdropMood =
    room?.phase === 'MATCH_RESULTS' || room?.phase === 'ROUND_RESULTS'
      ? 'gold'
      : room?.auction?.isLightning
        ? 'urgent'
        : 'lime';

  return (
    <div className="min-h-screen arena-backdrop text-slate-50 flex flex-col relative">
      <ArenaStageBackdrop mood={backdropMood} />
      <TopNav
        currentPath={pathname}
        onNavigate={navigate}
        muted={muted}
        onToggleMute={() => setMuted(soundEngine.toggleMute())}
        connected={connected}
        roomCode={route.page === 'room' ? room?.roomCode : undefined}
        myBudget={inActiveMatch ? me?.budget : undefined}
        myItemsCount={inActiveMatch ? me?.collection.length : undefined}
        onOpenMyCollection={inActiveMatch ? () => setShowMyCollection(true) : undefined}
      />

      <main className="flex-1 relative z-10">
        {route.page === 'home' && (
          <HomePage
            onPlay={() => navigate('/menu')}
            onNavigate={navigate}
            onReconnectRoom={handleReconnectFromBanner}
          />
        )}

        {route.page === 'menu' && (
          <MenuPage
            nickname={profile.nickname}
            avatar={profile.avatar}
            onChangeProfile={handleProfileChange}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onNavigate={navigate}
            loading={loadingAction}
          />
        )}

        {route.page === 'room' && route.roomCode && (
          <RoomPage
            routeCode={route.roomCode}
            room={room}
            myPlayerId={myPlayerId}
            nickname={profile.nickname}
            avatar={profile.avatar}
            reactions={reactions}
            biddingPending={biddingPending}
            startingGame={startingGame}
            onChangeProfile={handleProfileChange}
            onJoinRoom={handleJoinRoom}
            onUpdateSettings={handleUpdateSettings}
            onStartGame={handleStartGame}
            onToggleSpectator={handleToggleSpectator}
            onKickPlayer={handleKickPlayer}
            onLeave={handleLeaveRoom}
            onPlaceBid={handlePlaceBid}
            onPassItem={handlePassItem}
            onSkipItem={handleSkipItem}
            onVote={handleVote}
            onSkipVote={handleSkipVote}
            onExtendVoting={handleExtendVoting}
            onEndVotingEarly={handleEndVotingEarly}
            onNextRound={handleNextRound}
            onPlayAgain={handlePlayAgain}
            onSendReaction={handleSendReaction}
            onNavigate={navigate}
          />
        )}

        {route.page === 'history' && <HistoryPage onNavigate={navigate} />}

        {route.page === 'themes' && <ThemesPage onNavigate={navigate} />}
      </main>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <AnimatePresence>
        {showMyCollection && me && room && (
          <CollectionModal
            player={me}
            theme={room.currentTheme}
            isOwnCollection
            onClose={() => setShowMyCollection(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
