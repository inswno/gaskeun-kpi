import { useCallback, useEffect, useRef, useState } from 'react';
import { LocalGameEngine } from './localEngine';
import { extractRoomCode, PeerRoomGuest, PeerRoomHost } from './peerRoom';
import type { GameMode, PlayStyle, PowerUpType, RoomSettings, RoomState } from './types';

const STORAGE_KEY_ROOM = 'neraca_race_room';
const STORAGE_KEY_PLAYER = 'neraca_race_player';
const STORAGE_KEY_TRANSPORT = 'gaskeun_kpi_transport';
const SAVED_NAME_KEY = 'gaskeun_kpi_name';

function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host.endsWith('.pages.dev') || window.location.protocol === 'file:';
}

function setUrlRoomCode(code: string | null): void {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  window.history.replaceState({}, '', url.toString());
}

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const wsStatusRef = useRef<'connecting' | 'open' | 'unavailable'>(
    isKnownStaticHost() ? 'unavailable' : 'connecting'
  );
  const localEngineRef = useRef<LocalGameEngine | null>(null);
  const peerHostRef = useRef<PeerRoomHost | null>(null);
  const peerGuestRef = useRef<PeerRoomGuest | null>(null);

  const [wsConnected, setWsConnected] = useState(false);
  const [staticFallback, setStaticFallback] = useState(isKnownStaticHost);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reconnectAttempted = useRef(false);
  const manualLeaveRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);

  const cleanupPeer = useCallback(() => {
    peerHostRef.current?.destroy();
    peerHostRef.current = null;
    peerGuestRef.current?.destroy();
    peerGuestRef.current = null;
  }, []);

  const cleanupLocal = useCallback(() => {
    localEngineRef.current?.destroy();
    localEngineRef.current = null;
  }, []);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  // Wait briefly if WS is still negotiating on a Node host so host & guests never split between WS and PeerJS
  const waitForWsReady = useCallback(async (maxMs = 1800): Promise<boolean> => {
    const getStatus = () => wsStatusRef.current;
    if (getStatus() === 'open') return true;
    if (getStatus() === 'unavailable') return false;
    const start = Date.now();
    while (getStatus() === 'connecting' && Date.now() - start < maxMs) {
      await new Promise((r) => window.setTimeout(r, 80));
    }
    return getStatus() === 'open';
  }, []);

  const sendAction = useCallback(
    (type: string, payload: Record<string, unknown> = {}) => {
      if (peerHostRef.current) {
        peerHostRef.current.runHostAction(type, payload);
        return;
      }
      if (peerGuestRef.current) {
        peerGuestRef.current.send({ type, ...payload });
        return;
      }
      sendWs({ type, ...payload });
    },
    [sendWs]
  );

  const startPeerGuest = useCallback(
    (code: string, name: string, reconnectPlayerId: string | null) => {
      cleanupLocal();
      cleanupPeer();
      const cleanCode = extractRoomCode(code);
      if (cleanCode.length < 4) {
        setBusy(false);
        setError('Masukkan 4 huruf/angka kode room (atau paste link invite).');
        return;
      }
      setBusy(true);
      setError(null);

      const guest = new PeerRoomGuest();
      peerGuestRef.current = guest;

      guest.connect(cleanCode, name, reconnectPlayerId, {
        onJoined: ({ roomCode, playerId: joinedId, state }) => {
          setBusy(false);
          setPlayerId(joinedId);
          setRoomState(state);
          setError(null);
          sessionStorage.setItem(STORAGE_KEY_ROOM, roomCode);
          sessionStorage.setItem(STORAGE_KEY_PLAYER, joinedId);
          sessionStorage.setItem(STORAGE_KEY_TRANSPORT, 'peer-guest');
          setUrlRoomCode(roomCode);
        },
        onState: (nextState) => {
          setRoomState(nextState);
        },
        onError: (msg) => {
          setBusy(false);
          if (peerGuestRef.current === guest) peerGuestRef.current = null;
          setError(msg);
        },
        onClose: () => {
          setBusy(false);
          if (peerGuestRef.current === guest) peerGuestRef.current = null;
          setRoomState(null);
          setPlayerId(null);
          setError('Koneksi ke host room terputus. Coba gabung ulang ya.');
        },
      });
    },
    [cleanupLocal, cleanupPeer]
  );

  const connect = useCallback(() => {
    if (isKnownStaticHost()) {
      wsStatusRef.current = 'unavailable';
      setStaticFallback(true);
      setWsConnected(false);
      // Auto-reconnect peer guest after refresh if matching ?room=CODE
      if (!manualLeaveRef.current && !reconnectAttempted.current) {
        const urlRoom = extractRoomCode(new URLSearchParams(window.location.search).get('room') || '');
        const savedRoom = sessionStorage.getItem(STORAGE_KEY_ROOM);
        const savedPlayer = sessionStorage.getItem(STORAGE_KEY_PLAYER);
        const savedTransport = sessionStorage.getItem(STORAGE_KEY_TRANSPORT);
        if (savedTransport === 'peer-guest' && savedRoom && savedPlayer && (!urlRoom || urlRoom === savedRoom)) {
          reconnectAttempted.current = true;
          const savedName = localStorage.getItem(SAVED_NAME_KEY) || 'Pemain';
          startPeerGuest(savedRoom, savedName, savedPlayer);
        }
      }
      return;
    }

    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    wsStatusRef.current = 'connecting';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      wsStatusRef.current = 'unavailable';
      setStaticFallback(true);
      return;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      wsStatusRef.current = 'open';
      setWsConnected(true);
      setStaticFallback(false);
      setError(null);
      if (!manualLeaveRef.current) {
        const urlRoom = extractRoomCode(new URLSearchParams(window.location.search).get('room') || '');
        const savedRoom = sessionStorage.getItem(STORAGE_KEY_ROOM);
        const savedPlayer = sessionStorage.getItem(STORAGE_KEY_PLAYER);
        const savedTransport = sessionStorage.getItem(STORAGE_KEY_TRANSPORT);
        if (
          savedTransport !== 'peer-guest' &&
          savedTransport !== 'peer-host' &&
          savedRoom &&
          savedPlayer &&
          (!urlRoom || urlRoom === savedRoom) &&
          !reconnectAttempted.current
        ) {
          reconnectAttempted.current = true;
          ws.send(JSON.stringify({ type: 'room:join', code: savedRoom, playerId: savedPlayer }));
        }
      }
    };

    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(String(evt.data));
        if (data.type === 'room:joined') {
          cleanupLocal();
          cleanupPeer();
          setBusy(false);
          setPlayerId(data.playerId);
          setRoomState(data.state);
          setError(null);
          sessionStorage.setItem(STORAGE_KEY_ROOM, data.roomCode);
          sessionStorage.setItem(STORAGE_KEY_PLAYER, data.playerId);
          sessionStorage.setItem(STORAGE_KEY_TRANSPORT, 'ws');
          setUrlRoomCode(data.roomCode);
        } else if (data.type === 'room:state') {
          setRoomState(data.state);
        } else if (data.type === 'room:error') {
          setBusy(false);
          setError(data.message || 'Terjadi kesalahan koneksi.');
          reconnectAttempted.current = true;
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      wsStatusRef.current = 'unavailable';
      setWsConnected(false);
      if (!manualLeaveRef.current) {
        setStaticFallback(true);
        if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = window.setTimeout(() => {
          if (!peerHostRef.current && !peerGuestRef.current && !localEngineRef.current) {
            reconnectAttempted.current = false;
            connect();
          }
        }, 3500);
      }
    };

    ws.onerror = () => {
      wsStatusRef.current = 'unavailable';
      setWsConnected(false);
      setStaticFallback(true);
    };
  }, [cleanupLocal, cleanupPeer, startPeerGuest]);

  useEffect(() => {
    manualLeaveRef.current = false;
    connect();
    return () => {
      manualLeaveRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
      cleanupLocal();
      cleanupPeer();
    };
  }, [connect, cleanupLocal, cleanupPeer]);

  const startLocalEngine = useCallback(
    (name: string, mode: GameMode) => {
      cleanupPeer();
      cleanupLocal();
      const engine = new LocalGameEngine(name, mode, (nextState) => {
        setRoomState(nextState);
      });
      localEngineRef.current = engine;
      setPlayerId(engine.getHostId());
      setRoomState(engine.getState());
      setError(null);
    },
    [cleanupLocal, cleanupPeer]
  );

  const createRoom = useCallback(
    async (name: string, playStyle: PlayStyle, mode: GameMode) => {
      setError(null);
      manualLeaveRef.current = false;
      if (playStyle === 'LOCAL' && !wsConnected) {
        startLocalEngine(name, mode);
        return;
      }

      setBusy(true);
      const useWs = await waitForWsReady();
      if (useWs) {
        sendWs({ type: 'room:create', name, playStyle, mode });
        // Safety clear in case WS packet drops
        window.setTimeout(() => setBusy(false), 4000);
        return;
      }

      if (playStyle === 'LOCAL') {
        setBusy(false);
        startLocalEngine(name, mode);
        return;
      }

      // Static host (GitHub Pages / Pages / offline WS): use PeerJS P2P real-time online room
      cleanupLocal();
      cleanupPeer();
      const host = new PeerRoomHost();
      peerHostRef.current = host;
      try {
        const { roomCode, playerId: hostPlayerId } = await host.start(name, mode, {
          onState: (nextState) => setRoomState(nextState),
          onError: (msg) => setError(msg),
        });
        setBusy(false);
        setPlayerId(hostPlayerId);
        setError(null);
        sessionStorage.setItem(STORAGE_KEY_ROOM, roomCode);
        sessionStorage.setItem(STORAGE_KEY_PLAYER, hostPlayerId);
        sessionStorage.setItem(STORAGE_KEY_TRANSPORT, 'peer-host');
        setUrlRoomCode(roomCode);
      } catch (err) {
        setBusy(false);
        if (peerHostRef.current === host) peerHostRef.current = null;
        host.destroy();
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal membuat room online. Pastikan koneksi internet aktif dan coba lagi.'
        );
      }
    },
    [wsConnected, waitForWsReady, sendWs, startLocalEngine, cleanupLocal, cleanupPeer]
  );

  const joinRoom = useCallback(
    async (code: string, name: string) => {
      const cleanCode = extractRoomCode(code);
      if (cleanCode.length < 4) {
        setError('Masukkan 4 huruf/angka kode room (atau paste link invite).');
        return;
      }
      setError(null);
      manualLeaveRef.current = false;
      setBusy(true);

      const useWs = await waitForWsReady();
      if (useWs) {
        sendWs({ type: 'room:join', code: cleanCode, name });
        window.setTimeout(() => setBusy(false), 4000);
        return;
      }
      // Static host (GitHub Pages / Pages): join host's PeerJS real-time room
      startPeerGuest(cleanCode, name, null);
    },
    [waitForWsReady, sendWs, startPeerGuest]
  );

  const leaveRoom = useCallback(() => {
    const hadLocal = Boolean(localEngineRef.current);
    const hadPeer = Boolean(peerHostRef.current || peerGuestRef.current);
    cleanupLocal();
    cleanupPeer();
    setBusy(false);
    setRoomState(null);
    setPlayerId(null);
    setError(null);
    sessionStorage.removeItem(STORAGE_KEY_ROOM);
    sessionStorage.removeItem(STORAGE_KEY_PLAYER);
    sessionStorage.removeItem(STORAGE_KEY_TRANSPORT);
    setUrlRoomCode(null);

    if (hadLocal || (hadPeer && isKnownStaticHost())) {
      return;
    }

    manualLeaveRef.current = true;
    wsRef.current?.close();
    window.setTimeout(() => {
      manualLeaveRef.current = false;
      reconnectAttempted.current = true;
      connect();
    }, 100);
  }, [cleanupLocal, cleanupPeer, connect]);

  const le = () => localEngineRef.current;

  const actions = {
    addPlayer: (name: string, isBot: boolean) =>
      le() ? le()!.addPlayer(name, isBot) : sendAction('lobby:addPlayer', { name, isBot }),
    removePlayer: (targetPlayerId: string) =>
      le() ? le()!.removePlayer(targetPlayerId) : sendAction('lobby:removePlayer', { playerId: targetPlayerId }),
    setTeam: (targetPlayerId: string, teamId: string) =>
      le() ? le()!.setTeam(targetPlayerId, teamId) : sendAction('lobby:setTeam', { playerId: targetPlayerId, teamId }),
    updateSettings: (settings: Partial<RoomSettings>) =>
      le() ? le()!.updateSettings(settings) : sendAction('lobby:updateSettings', { settings }),
    startGame: () => (le() ? le()!.startGame() : sendAction('game:start')),
    rollDice: () => (le() ? le()!.rollDice() : sendAction('game:roll')),
    usePowerUp: (powerUp: PowerUpType) =>
      le() ? le()!.usePowerUp(powerUp) : sendAction('game:powerUp', { powerUp }),
    answerQuiz: (choiceIndex: number, actorId?: string) =>
      le() ? le()!.answerQuiz(choiceIndex, actorId) : sendAction('quiz:answer', { choiceIndex, actorId }),
    forceRevealQuiz: () => (le() || peerHostRef.current || peerGuestRef.current ? undefined : sendWs({ type: 'quiz:forceReveal' })),
    pickTender: (vendorId: string, actorId?: string) =>
      le() ? le()!.pickTender(vendorId, actorId) : sendAction('tender:pick', { vendorId, actorId }),
    answerAudit: (choiceIndex: number) =>
      le() ? le()!.answerAudit(choiceIndex) : sendAction('audit:answer', { choiceIndex }),
    pickReimburse: (cardId: string) =>
      le() ? le()!.pickReimburse(cardId) : sendAction('reimburse:pick', { cardId }),
    resolveChallenge: (done: boolean) =>
      le() ? le()!.resolveChallenge(done) : sendAction('challenge:resolve', { done }),
    continueGame: () => (le() ? le()!.continueGame() : sendAction('game:continue')),
    openWheel: () => (le() ? le()!.openWheel() : sendAction('wheel:open')),
    spinWheel: () => (le() ? le()!.spinWheel() : sendAction('wheel:spin')),
    completeWheel: () => (le() ? le()!.completeWheel() : sendAction('wheel:complete')),
    resetRoom: () => (le() ? le()!.resetRoom() : sendAction('game:reset')),
  };

  return {
    connected: wsConnected || staticFallback || !isKnownStaticHost(),
    onlineAvailable: true,
    busy,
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
