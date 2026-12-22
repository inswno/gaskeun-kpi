import { useCallback, useEffect, useRef, useState } from 'react';
import { LocalGameEngine } from './localEngine';
import type { GameMode, PlayStyle, PowerUpType, RoomSettings, RoomState } from './types';

const STORAGE_KEY_ROOM = 'neraca_race_room';
const STORAGE_KEY_PLAYER = 'neraca_race_player';

function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host.endsWith('.pages.dev') || window.location.protocol === 'file:';
}

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const localEngineRef = useRef<LocalGameEngine | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [staticFallback, setStaticFallback] = useState(isKnownStaticHost);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reconnectAttempted = useRef(false);
  const manualLeaveRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);

  const send = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const connect = useCallback(() => {
    if (isKnownStaticHost()) {
      setStaticFallback(true);
      setWsConnected(false);
      return;
    }
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      setStaticFallback(true);
      return;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      setStaticFallback(false);
      setError(null);
      if (!manualLeaveRef.current) {
        const urlRoom = new URLSearchParams(window.location.search).get('room')?.toUpperCase();
        const savedRoom = sessionStorage.getItem(STORAGE_KEY_ROOM);
        const savedPlayer = sessionStorage.getItem(STORAGE_KEY_PLAYER);
        if (savedRoom && savedPlayer && (!urlRoom || urlRoom === savedRoom) && !reconnectAttempted.current) {
          reconnectAttempted.current = true;
          ws.send(JSON.stringify({ type: 'room:join', code: savedRoom, playerId: savedPlayer }));
        }
      }
    };

    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(String(evt.data));
        if (data.type === 'room:joined') {
          localEngineRef.current?.destroy();
          localEngineRef.current = null;
          setPlayerId(data.playerId);
          setRoomState(data.state);
          setError(null);
          sessionStorage.setItem(STORAGE_KEY_ROOM, data.roomCode);
          sessionStorage.setItem(STORAGE_KEY_PLAYER, data.playerId);
          const url = new URL(window.location.href);
          url.searchParams.set('room', data.roomCode);
          window.history.replaceState({}, '', url.toString());
        } else if (data.type === 'room:state') {
          setRoomState(data.state);
        } else if (data.type === 'room:error') {
          setError(data.message || 'Terjadi kesalahan koneksi.');
          reconnectAttempted.current = true;
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      if (!manualLeaveRef.current) {
        // Enable local fallback cleanly so users on static hosts can still play immediately
        setStaticFallback(true);
        if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = window.setTimeout(() => {
          reconnectAttempted.current = false;
          connect();
        }, 3500);
      }
    };

    ws.onerror = () => {
      setWsConnected(false);
      setStaticFallback(true);
    };
  }, []);

  useEffect(() => {
    manualLeaveRef.current = false;
    connect();
    return () => {
      manualLeaveRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
      localEngineRef.current?.destroy();
    };
  }, [connect]);

  const startLocalEngine = useCallback((name: string, mode: GameMode) => {
    localEngineRef.current?.destroy();
    const engine = new LocalGameEngine(name, mode, (nextState) => {
      setRoomState(nextState);
    });
    localEngineRef.current = engine;
    setPlayerId(engine.getHostId());
    setRoomState(engine.getState());
    setError(null);
  }, []);

  const createRoom = useCallback(
    (name: string, playStyle: PlayStyle, mode: GameMode) => {
      setError(null);
      manualLeaveRef.current = false;
      if (wsConnected) {
        send({ type: 'room:create', name, playStyle, mode });
        return;
      }
      if (playStyle === 'LOCAL') {
        startLocalEngine(name, mode);
      } else {
        setError('Mode Online lintas HP butuh server aktif. Di GitHub Pages, klik "Main Bareng (1 Layar + Bot)" untuk langsung main!');
      }
    },
    [wsConnected, send, startLocalEngine]
  );

  const joinRoom = useCallback(
    (code: string, name: string) => {
      setError(null);
      manualLeaveRef.current = false;
      if (wsConnected) {
        send({ type: 'room:join', code: code.toUpperCase().trim(), name });
        return;
      }
      setError('Server multiplayer online tidak tersedia di halaman statis ini. Gunakan "Main Bareng (1 Layar + Bot)"!');
    },
    [wsConnected, send]
  );

  const leaveRoom = useCallback(() => {
    if (localEngineRef.current) {
      localEngineRef.current.destroy();
      localEngineRef.current = null;
      setRoomState(null);
      setPlayerId(null);
      setError(null);
      return;
    }
    sessionStorage.removeItem(STORAGE_KEY_ROOM);
    sessionStorage.removeItem(STORAGE_KEY_PLAYER);
    setRoomState(null);
    setPlayerId(null);
    setError(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
    manualLeaveRef.current = true;
    wsRef.current?.close();
    window.setTimeout(() => {
      manualLeaveRef.current = false;
      reconnectAttempted.current = true;
      connect();
    }, 100);
  }, [connect]);

  const le = () => localEngineRef.current;

  const actions = {
    addPlayer: (name: string, isBot: boolean) =>
      le() ? le()!.addPlayer(name, isBot) : send({ type: 'lobby:addPlayer', name, isBot }),
    removePlayer: (targetPlayerId: string) =>
      le() ? le()!.removePlayer(targetPlayerId) : send({ type: 'lobby:removePlayer', playerId: targetPlayerId }),
    setTeam: (targetPlayerId: string, teamId: string) =>
      le() ? le()!.setTeam(targetPlayerId, teamId) : send({ type: 'lobby:setTeam', playerId: targetPlayerId, teamId }),
    updateSettings: (settings: Partial<RoomSettings>) =>
      le() ? le()!.updateSettings(settings) : send({ type: 'lobby:updateSettings', settings }),
    startGame: () => (le() ? le()!.startGame() : send({ type: 'game:start' })),
    rollDice: () => (le() ? le()!.rollDice() : send({ type: 'game:roll' })),
    usePowerUp: (powerUp: PowerUpType) =>
      le() ? le()!.usePowerUp(powerUp) : send({ type: 'game:powerUp', powerUp }),
    answerQuiz: (choiceIndex: number, actorId?: string) =>
      le() ? le()!.answerQuiz(choiceIndex, actorId) : send({ type: 'quiz:answer', choiceIndex, actorId }),
    forceRevealQuiz: () => (le() ? undefined : send({ type: 'quiz:forceReveal' })),
    pickTender: (vendorId: string, actorId?: string) =>
      le() ? le()!.pickTender(vendorId, actorId) : send({ type: 'tender:pick', vendorId, actorId }),
    answerAudit: (choiceIndex: number) =>
      le() ? le()!.answerAudit(choiceIndex) : send({ type: 'audit:answer', choiceIndex }),
    pickReimburse: (cardId: string) =>
      le() ? le()!.pickReimburse(cardId) : send({ type: 'reimburse:pick', cardId }),
    resolveChallenge: (done: boolean) =>
      le() ? le()!.resolveChallenge(done) : send({ type: 'challenge:resolve', done }),
    continueGame: () => (le() ? le()!.continueGame() : send({ type: 'game:continue' })),
    openWheel: () => (le() ? le()!.openWheel() : send({ type: 'wheel:open' })),
    spinWheel: () => (le() ? le()!.spinWheel() : send({ type: 'wheel:spin' })),
    completeWheel: () => (le() ? le()!.completeWheel() : send({ type: 'wheel:complete' })),
    resetRoom: () => (le() ? le()!.resetRoom() : send({ type: 'game:reset' })),
  };

  return {
    connected: wsConnected || staticFallback,
    onlineAvailable: wsConnected,
    roomState,
    playerId,
    error,
    clearError: () => setError(null),
    createRoom,
    joinRoom,
    leaveRoom,
    actions,
  };
}
