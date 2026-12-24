import mqtt, { type MqttClient } from 'mqtt';
import { LocalGameEngine } from './localEngine';
import type { GameMode, PowerUpType, RoomSettings, RoomState } from './types';

const TOPIC_PREFIX = 'gaskeun-kpi-v1';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Pure WSS MQTT relay brokers (port 8084 / 8884 over TLS).
// Works through strict Indonesian mobile carrier CGNAT (Telkomsel/XL/Indosat/Tri/Smartfren),
// corporate WiFi firewalls, iOS Safari, and Android Chrome — zero WebRTC ICE/TURN failures.
const WSS_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

export function extractRoomCode(input: string): string {
  const raw = String(input || '').trim();
  if (!raw) return '';
  try {
    if (raw.includes('room=')) {
      const match = raw.match(/[?&]room=([A-Za-z0-9]{4})/i);
      if (match?.[1]) return match[1].toUpperCase();
    }
  } catch {
    // fallback to plain cleanup
  }
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

function makeRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

function makeToken(prefix = 't'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function parsePacket(payload: Uint8Array | string): Record<string, unknown> | null {
  try {
    const text = typeof payload === 'string' ? payload : new TextDecoder().decode(payload);
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function connectMqttBroker(brokerUrl: string, clientId: string, timeoutMs = 6000): Promise<MqttClient> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const client = mqtt.connect(brokerUrl, {
      clientId,
      clean: true,
      keepalive: 20,
      reconnectPeriod: 1500,
      connectTimeout: timeoutMs,
      protocolVersion: 4,
    });

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        client.end(true);
      } catch {
        // ignore
      }
      reject(new Error(`Timeout connecting to ${brokerUrl}`));
    }, timeoutMs + 500);

    client.once('connect', () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(client);
    });

    client.once('error', (err) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        client.end(true);
      } catch {
        // ignore
      }
      reject(err);
    });
  });
}

function topicsFor(code: string) {
  const clean = extractRoomCode(code);
  const base = `${TOPIC_PREFIX}/${clean}`;
  return {
    host: `${base}/host`,
    state: `${base}/state`,
    client: (clientId: string) => `${base}/c/${clientId}`,
  };
}

export interface PeerRoomHostCallbacks {
  onState: (state: RoomState) => void;
  onError: (message: string) => void;
}

export class PeerRoomHost {
  private client: MqttClient | null = null;
  private engine: LocalGameEngine | null = null;
  private roomCode = '';
  private clientSessions = new Map<string, { playerId: string; token: string }>();
  private playerTokens = new Map<string, string>();
  private destroyed = false;

  public async start(
    hostName: string,
    mode: GameMode,
    callbacks: PeerRoomHostCallbacks
  ): Promise<{ roomCode: string; playerId: string }> {
    const code = makeRoomCode();
    this.roomCode = code;
    const clientId = `gk_h_${code}_${Math.random().toString(36).slice(2, 8)}`;

    let connectedClient: MqttClient | null = null;
    for (const url of WSS_BROKERS) {
      if (this.destroyed) throw new Error('Koneksi dibatalkan.');
      try {
        connectedClient = await connectMqttBroker(url, clientId, 6000);
        break;
      } catch {
        // try next WSS relay broker
      }
    }

    if (!connectedClient) {
      throw new Error('Gagal terhubung ke jaringan room online. Periksa koneksi internet kamu dan coba lagi.');
    }
    if (this.destroyed) {
      connectedClient.end(true);
      throw new Error('Koneksi dibatalkan.');
    }

    this.client = connectedClient;
    const t = topicsFor(code);

    const engine = new LocalGameEngine(
      hostName,
      mode,
      (nextState) => {
        callbacks.onState(nextState);
        this.broadcastState(nextState);
      },
      { playStyle: 'ONLINE', code }
    );
    this.engine = engine;

    await new Promise<void>((resolve) => {
      let resolved = false;
      const done = () => {
        if (resolved) return;
        resolved = true;
        resolve();
      };
      const tOut = window.setTimeout(done, 1500);
      connectedClient!.subscribe(t.host, { qos: 0 }, () => {
        window.clearTimeout(tOut);
        done();
      });
    });

    connectedClient.on('connect', () => {
      if (this.destroyed || !this.client) return;
      this.client.subscribe(t.host, { qos: 0 });
    });

    connectedClient.on('message', (topic, payload) => {
      if (this.destroyed || topic !== t.host || !this.engine) return;
      const msg = parsePacket(payload);
      if (!msg) return;
      this.handleGuestMessage(msg);
    });

    connectedClient.on('error', () => {
      // mqtt.js handles reconnect silently; avoid alarming users on brief blips
    });

    const initialState = engine.getState();
    callbacks.onState(initialState);
    return { roomCode: code, playerId: engine.getHostId() };
  }

  private handleGuestMessage(msg: Record<string, unknown>): void {
    const engine = this.engine;
    const client = this.client;
    if (!engine || !client) return;

    const t = topicsFor(this.roomCode);
    const type = String(msg.type || '');
    const senderClientId = String(msg.clientId || '').trim();
    if (!senderClientId) return;

    if (type === 'room:join') {
      const existingSession = this.clientSessions.get(senderClientId);
      if (existingSession) {
        this.publishTo(t.client(senderClientId), {
          type: 'room:joined',
          roomCode: engine.getCode(),
          playerId: existingSession.playerId,
          token: existingSession.token,
          state: engine.getState(),
        });
        return;
      }

      const reconnectId = msg.playerId ? String(msg.playerId) : undefined;
      const reconnectToken = msg.token ? String(msg.token) : undefined;
      const canReconnect =
        Boolean(reconnectId) &&
        (!this.playerTokens.has(reconnectId!) || this.playerTokens.get(reconnectId!) === reconnectToken);

      const res = engine.joinRemotePlayer(String(msg.name || ''), canReconnect ? reconnectId : undefined);
      if ('error' in res) {
        this.publishTo(t.client(senderClientId), { type: 'room:error', message: res.error });
        return;
      }

      const token = this.playerTokens.get(res.playerId) || makeToken('tok');
      this.playerTokens.set(res.playerId, token);
      this.clientSessions.set(senderClientId, { playerId: res.playerId, token });

      this.publishTo(t.client(senderClientId), {
        type: 'room:joined',
        roomCode: engine.getCode(),
        playerId: res.playerId,
        token,
        state: engine.getState(),
      });
      return;
    }

    const session = this.clientSessions.get(senderClientId);
    if (!session) return;
    if (String(msg.token || '') !== session.token) return;

    this.applyAction(type, msg, session.playerId);
  }

  public runHostAction(type: string, msg: Record<string, unknown> = {}): void {
    if (!this.engine) return;
    this.applyAction(type, msg, this.engine.getHostId());
  }

  private applyAction(type: string, msg: Record<string, unknown>, actorId: string): void {
    const engine = this.engine;
    if (!engine) return;

    switch (type) {
      case 'lobby:addPlayer':
        engine.addPlayer(String(msg.name || ''), Boolean(msg.isBot), actorId);
        break;
      case 'lobby:removePlayer':
        engine.removePlayer(String(msg.playerId || ''), actorId);
        break;
      case 'lobby:setTeam':
        engine.setTeam(String(msg.playerId || actorId), String(msg.teamId || ''), actorId);
        break;
      case 'lobby:updateSettings':
        engine.updateSettings((msg.settings || {}) as Partial<RoomSettings>, actorId);
        break;
      case 'game:start':
        engine.startGame(actorId);
        break;
      case 'game:roll':
        engine.rollDice(actorId);
        break;
      case 'game:powerUp':
        engine.usePowerUp(msg.powerUp as PowerUpType, actorId);
        break;
      case 'quiz:answer':
        engine.answerQuiz(Number(msg.choiceIndex), actorId);
        break;
      case 'tender:pick':
        engine.pickTender(String(msg.vendorId || ''), actorId);
        break;
      case 'audit:answer':
        engine.answerAudit(Number(msg.choiceIndex), actorId);
        break;
      case 'reimburse:pick':
        engine.pickReimburse(String(msg.cardId || ''), actorId);
        break;
      case 'challenge:resolve':
        engine.resolveChallenge(Boolean(msg.done));
        break;
      case 'game:continue':
        engine.continueGame();
        break;
      case 'wheel:open':
        engine.openWheel();
        break;
      case 'wheel:spin':
        engine.spinWheel();
        break;
      case 'wheel:complete':
        engine.completeWheel();
        break;
      case 'game:reset':
        engine.resetRoom();
        break;
    }
  }

  private publishTo(topic: string, payload: Record<string, unknown>): void {
    if (this.destroyed || !this.client || !this.client.connected) return;
    try {
      this.client.publish(topic, JSON.stringify(payload), { qos: 0, retain: false });
    } catch {
      // ignore transient publish errors
    }
  }

  private broadcastState(state: RoomState): void {
    if (!this.roomCode) return;
    this.publishTo(topicsFor(this.roomCode).state, { type: 'room:state', state });
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.client && this.roomCode && this.client.connected) {
      try {
        this.client.publish(topicsFor(this.roomCode).state, JSON.stringify({ type: 'room:closed' }), {
          qos: 0,
          retain: false,
        });
      } catch {
        // ignore
      }
    }
    this.clientSessions.clear();
    this.playerTokens.clear();
    this.engine?.destroy();
    this.engine = null;
    try {
      this.client?.end(true);
    } catch {
      // ignore
    }
    this.client = null;
  }
}

export interface PeerRoomGuestCallbacks {
  onJoined: (payload: { roomCode: string; playerId: string; state: RoomState }) => void;
  onState: (state: RoomState) => void;
  onError: (message: string) => void;
  onClose: () => void;
}

export class PeerRoomGuest {
  private clients: MqttClient[] = [];
  private activeClient: MqttClient | null = null;
  private roomCode = '';
  private clientId = '';
  private token = '';
  private timers: number[] = [];
  private destroyed = false;

  private clearTimers(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    this.timers = [];
  }

  public connect(
    roomCode: string,
    name: string,
    reconnectPlayerId: string | null,
    callbacks: PeerRoomGuestCallbacks
  ): void {
    const cleanCode = extractRoomCode(roomCode);
    if (cleanCode.length < 4) {
      callbacks.onError('Kode room harus 4 huruf/angka ya.');
      return;
    }

    this.roomCode = cleanCode;
    this.clientId = `gk_g_${cleanCode}_${Math.random().toString(36).slice(2, 8)}`;
    const t = topicsFor(cleanCode);
    const replyTopic = t.client(this.clientId);

    let joined = false;
    let failed = false;
    let fallbackStarted = false;

    const fail = (msg: string) => {
      if (failed || this.destroyed) return;
      failed = true;
      this.clearTimers();
      callbacks.onError(msg);
      this.destroy();
    };

    const overallTimer = window.setTimeout(() => {
      if (!joined) {
        fail(
          `Room "${cleanCode}" belum merespons. Pastikan kode sesuai & host masih standby di lobi (atau scan QR langsung).`
        );
      }
    }, 13000);
    this.timers.push(overallTimer);

    const attachBroker = async (brokerIndex: number) => {
      const url = WSS_BROKERS[brokerIndex];
      if (!url || this.destroyed || joined || failed) return;

      const cId = brokerIndex === 0 ? this.clientId : `${this.clientId}_b${brokerIndex}`;
      let client: MqttClient;
      try {
        client = await connectMqttBroker(url, cId, 5500);
      } catch {
        if (!fallbackStarted && brokerIndex + 1 < WSS_BROKERS.length) {
          fallbackStarted = true;
          void attachBroker(brokerIndex + 1);
        }
        return;
      }

      if (this.destroyed || joined || failed) {
        client.end(true);
        return;
      }

      this.clients.push(client);

      const sendJoin = () => {
        if (this.destroyed || joined || failed || !client.connected) return;
        try {
          client.publish(
            t.host,
            JSON.stringify({
              type: 'room:join',
              code: cleanCode,
              name,
              clientId: this.clientId,
              playerId: reconnectPlayerId || undefined,
            }),
            { qos: 0, retain: false }
          );
        } catch {
          // ignore
        }
      };

      let joinSentOnce = false;
      const subscribeTopics = () => {
        if (this.destroyed || failed) return;
        client.subscribe([replyTopic, t.state], { qos: 0 }, () => {
          if (!joinSentOnce) {
            joinSentOnce = true;
            sendJoin();
          }
        });
      };
      client.on('connect', subscribeTopics);
      subscribeTopics();

      const retryIv = window.setInterval(() => {
        if (joined || failed || this.destroyed) {
          window.clearInterval(retryIv);
          return;
        }
        sendJoin();
      }, 900);
      this.timers.push(retryIv);

      client.on('message', (topic, payload) => {
        if (this.destroyed || failed) return;
        const data = parsePacket(payload);
        if (!data) return;

        const type = String(data.type || '');
        if (topic === replyTopic && type === 'room:joined') {
          if (joined) return;
          joined = true;
          this.clearTimers();
          this.activeClient = client;
          this.token = String(data.token || '');

          // Close any unused backup broker clients
          for (const other of this.clients) {
            if (other !== client) {
              try {
                other.end(true);
              } catch {
                // ignore
              }
            }
          }
          this.clients = [client];

          callbacks.onJoined({
            roomCode: String(data.roomCode || cleanCode),
            playerId: String(data.playerId),
            state: data.state as RoomState,
          });
        } else if (topic === replyTopic && type === 'room:error') {
          fail(String(data.message || 'Gagal bergabung ke room.'));
        } else if (topic === t.state && joined && client === this.activeClient) {
          if (type === 'room:closed') {
            this.clearTimers();
            callbacks.onClose();
          } else if (type === 'room:state' && data.state) {
            callbacks.onState(data.state as RoomState);
          }
        }
      });
    };

    // Start on primary broker (EMQX); if no join ack within 3.5s, also try backup broker (HiveMQ)
    void attachBroker(0);
    const backupTimer = window.setTimeout(() => {
      if (!joined && !failed && !this.destroyed && !fallbackStarted) {
        fallbackStarted = true;
        void attachBroker(1);
      }
    }, 3500);
    this.timers.push(backupTimer);
  }

  public send(payload: Record<string, unknown>): void {
    if (this.destroyed || !this.activeClient || !this.activeClient.connected || !this.roomCode) return;
    try {
      this.activeClient.publish(
        topicsFor(this.roomCode).host,
        JSON.stringify({ ...payload, clientId: this.clientId, token: this.token }),
        { qos: 0, retain: false }
      );
    } catch {
      // ignore send errors on closing connection
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.clearTimers();
    for (const c of this.clients) {
      try {
        c.end(true);
      } catch {
        // ignore
      }
    }
    this.clients = [];
    this.activeClient = null;
  }
}
