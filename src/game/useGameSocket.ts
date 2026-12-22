import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameMode, PlayStyle, PowerUpType, RoomSettings, RoomState } from './types';

const STORAGE_KEY_ROOM = 'neraca_race_room';
const STORAGE_KEY_PLAYER = 'neraca_race_player';

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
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
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError(null);
      if (!manualLeaveRef.current) {
        const urlRoom = new URLSearchParams(window.location.search).get('room')?.toUpperCase();
        const savedRoom = sessionStorage.getItem(STORAGE_KEY_ROOM);
        const savedPlayer = sessionStorage.getItem(STORAGE_KEY_PLAYER);
        // Only auto-reconnect when matching saved room (either no URL param or URL matches savedRoom)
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
      setConnected(false);
      if (!manualLeaveRef.current) {
        if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = window.setTimeout(() => {
          reconnectAttempted.current = false;
          connect();
        }, 1800);
      }
    };

    ws.onerror = () => {
      setConnected(false);
    };
  }, []);

  useEffect(() => {
    manualLeaveRef.current = false;
    connect();
    return () => {
      manualLeaveRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const createRoom = useCallback(
    (name: string, playStyle: PlayStyle, mode: GameMode) => {
      setError(null);
      manualLeaveRef.current = false;
      send({ type: 'room:create', name, playStyle, mode });
    },
    [send]
  );

  const joinRoom = useCallback(
    (code: string, name: string) => {
      setError(null);
      manualLeaveRef.current = false;
      send({ type: 'room:join', code: code.toUpperCase().trim(), name });
    },
    [send]
  );

  const leaveRoom = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY_ROOM);
    sessionStorage.removeItem(STORAGE_KEY_PLAYER);
    setRoomState(null);
    setPlayerId(null);
    setError(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
    // Reconnect cleanly for a fresh session
    manualLeaveRef.current = true;
    wsRef.current?.close();
    window.setTimeout(() => {
      manualLeaveRef.current = false;
      reconnectAttempted.current = true;
      connect();
    }, 100);
  }, [connect]);

  const actions = {
    addPlayer: (name: string, isBot: boolean) => send({ type: 'lobby:addPlayer', name, isBot }),
    removePlayer: (targetPlayerId: string) => send({ type: 'lobby:removePlayer', playerId: targetPlayerId }),
    setTeam: (targetPlayerId: string, teamId: string) => send({ type: 'lobby:setTeam', playerId: targetPlayerId, teamId }),
    updateSettings: (settings: Partial<RoomSettings>) => send({ type: 'lobby:updateSettings', settings }),
    startGame: () => send({ type: 'game:start' }),
    rollDice: () => send({ type: 'game:roll' }),
    usePowerUp: (powerUp: PowerUpType) => send({ type: 'game:powerUp', powerUp }),
    answerQuiz: (choiceIndex: number, actorId?: string) => send({ type: 'quiz:answer', choiceIndex, actorId }),
    forceRevealQuiz: () => send({ type: 'quiz:forceReveal' }),
    pickTender: (vendorId: string, actorId?: string) => send({ type: 'tender:pick', vendorId, actorId }),
    answerAudit: (choiceIndex: number) => send({ type: 'audit:answer', choiceIndex }),
    pickReimburse: (cardId: string) => send({ type: 'reimburse:pick', cardId }),
    resolveChallenge: (done: boolean) => send({ type: 'challenge:resolve', done }),
    continueGame: () => send({ type: 'game:continue' }),
    openWheel: () => send({ type: 'wheel:open' }),
    spinWheel: () => send({ type: 'wheel:spin' }),
    completeWheel: () => send({ type: 'wheel:complete' }),
    resetRoom: () => send({ type: 'game:reset' }),
  };

  return {
    connected,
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
