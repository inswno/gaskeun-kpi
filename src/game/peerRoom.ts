import Peer, { type DataConnection } from 'peerjs';
import { LocalGameEngine } from './localEngine';
import type { GameMode, PowerUpType, RoomSettings, RoomState } from './types';

const PEER_PREFIX = 'gaskeun-kpi-';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export function extractRoomCode(input: string): string {
  const raw = String(input || '').trim();
  if (!raw) return '';
  // Support pasting full invite URLs like https://.../gaskeun-kpi/?room=ABCD
  try {
    if (raw.includes('room=')) {
      const match = raw.match(/[?&]room=([A-Za-z0-9]{4})/i);
      if (match?.[1]) return match[1].toUpperCase();
    }
  } catch {
    // fallback to plain cleanup
  }
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned.slice(0, 4);
}

function makeRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

function peerIdForCode(code: string): string {
  return `${PEER_PREFIX}${extractRoomCode(code)}`;
}

function createPeerInstance(id?: string): Peer {
  const options = {
    debug: 0,
    config: { iceServers: ICE_SERVERS },
  };
  return id ? new Peer(id, options) : new Peer(options);
}

function parsePacket(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  if (raw && typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  return null;
}

export interface PeerRoomHostCallbacks {
  onState: (state: RoomState) => void;
  onError: (message: string) => void;
}

export class PeerRoomHost {
  private peer: Peer | null = null;
  private engine: LocalGameEngine | null = null;
  private conns = new Map<DataConnection, string | null>();
  private heartbeatId: number | null = null;
  private destroyed = false;

  public async start(
    hostName: string,
    mode: GameMode,
    callbacks: PeerRoomHostCallbacks
  ): Promise<{ roomCode: string; playerId: string }> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      if (this.destroyed) throw new Error('Koneksi dibatalkan.');
      const code = makeRoomCode();
      try {
        const peer = await this.openPeerWithId(peerIdForCode(code));
        if (this.destroyed) {
          peer.destroy();
          throw new Error('Koneksi dibatalkan.');
        }

        this.peer = peer;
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

        peer.on('connection', (conn) => this.handleIncomingConnection(conn));
        // Auto-reconnect signaling socket if mobile browser backgrounds tab or network blips
        peer.on('disconnected', () => {
          if (this.destroyed) return;
          window.setTimeout(() => {
            if (!this.destroyed && peer.disconnected && !peer.destroyed) {
              try {
                peer.reconnect();
              } catch {
                // will retry on next heartbeat
              }
            }
          }, 1200);
        });
        peer.on('error', (err) => {
          if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
            if (!this.destroyed && peer.disconnected && !peer.destroyed) {
              try {
                peer.reconnect();
              } catch {
                // ignore
              }
            }
          }
        });

        // Periodic heartbeat keeps host discoverable for incoming room-code joins
        this.heartbeatId = window.setInterval(() => {
          if (this.destroyed || !this.peer) return;
          if (this.peer.disconnected && !this.peer.destroyed) {
            try {
              this.peer.reconnect();
            } catch {
              // ignore transient error
            }
          }
        }, 12000);

        const initialState = engine.getState();
        callbacks.onState(initialState);
        return { roomCode: code, playerId: engine.getHostId() };
      } catch (err) {
        lastError = err;
        const errType = (err as { type?: string })?.type;
        if (errType !== 'unavailable-id') break;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Gagal membuka room online. Pastikan internet aktif dan coba lagi.');
  }

  private openPeerWithId(id: string): Promise<Peer> {
    return new Promise((resolve, reject) => {
      const peer = createPeerInstance(id);
      let settled = false;

      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        peer.destroy();
        reject(new Error('Waktu membuka room habis. Periksa koneksi internet dan coba lagi.'));
      }, 12000);

      peer.once('open', () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(peer);
      });

      peer.once('error', (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        peer.destroy();
        reject(err);
      });
    });
  }

  private handleIncomingConnection(conn: DataConnection): void {
    this.conns.set(conn, null);

    const handleData = (raw: unknown) => {
      if (!this.engine) return;
      const msg = parsePacket(raw);
      if (!msg) return;

      const type = String(msg.type || '');
      if (type === 'room:join') {
        // Idempotent reply if guest retried join packet before receiving ack
        const alreadyJoinedId = this.conns.get(conn);
        if (alreadyJoinedId) {
          this.sendTo(conn, {
            type: 'room:joined',
            roomCode: this.engine.getCode(),
            playerId: alreadyJoinedId,
            state: this.engine.getState(),
          });
          return;
        }

        const res = this.engine.joinRemotePlayer(
          String(msg.name || ''),
          msg.playerId ? String(msg.playerId) : undefined
        );
        if ('error' in res) {
          this.sendTo(conn, { type: 'room:error', message: res.error });
          return;
        }
        this.conns.set(conn, res.playerId);
        this.sendTo(conn, {
          type: 'room:joined',
          roomCode: this.engine.getCode(),
          playerId: res.playerId,
          state: this.engine.getState(),
        });
        return;
      }

      const senderId = this.conns.get(conn);
      if (!senderId) return;
      this.applyAction(type, msg, senderId);
    };

    conn.on('data', handleData);

    const onDisconnect = () => {
      const pid = this.conns.get(conn);
      this.conns.delete(conn);
      if (pid && this.engine) {
        const stillOpen = Array.from(this.conns.values()).includes(pid);
        if (!stillOpen) {
          this.engine.setPlayerConnected(pid, false);
        }
      }
    };

    conn.on('close', onDisconnect);
    conn.on('error', onDisconnect);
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

  private sendTo(conn: DataConnection, payload: Record<string, unknown>): void {
    const doSend = () => {
      try {
        conn.send(payload);
      } catch {
        // ignore closed pipe errors
      }
    };
    if (conn.open) {
      doSend();
    } else {
      conn.once('open', doSend);
    }
  }

  private broadcastState(state: RoomState): void {
    const packet = { type: 'room:state', state };
    for (const conn of this.conns.keys()) {
      if (conn.open) {
        try {
          conn.send(packet);
        } catch {
          // ignore closed pipe errors
        }
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.heartbeatId !== null) {
      window.clearInterval(this.heartbeatId);
      this.heartbeatId = null;
    }
    for (const conn of this.conns.keys()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.conns.clear();
    this.engine?.destroy();
    this.engine = null;
    this.peer?.destroy();
    this.peer = null;
  }
}

export interface PeerRoomGuestCallbacks {
  onJoined: (payload: { roomCode: string; playerId: string; state: RoomState }) => void;
  onState: (state: RoomState) => void;
  onError: (message: string) => void;
  onClose: () => void;
}

export class PeerRoomGuest {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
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

    const peer = createPeerInstance();
    this.peer = peer;

    let joined = false;
    let failed = false;
    let attempt = 0;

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
          `Room "${cleanCode}" belum merespons. Pastikan kode sesuai & host masih standby di lobi (atau scan QR langsung biar anti salah).`
        );
      }
    }, 18000);
    this.timers.push(overallTimer);

    const openConnection = () => {
      if (this.destroyed || failed || joined) return;
      attempt += 1;

      if (this.conn) {
        try {
          this.conn.close();
        } catch {
          // ignore
        }
        this.conn = null;
      }

      const conn = peer.connect(peerIdForCode(cleanCode), {
        reliable: true,
        serialization: 'json',
      });
      this.conn = conn;

      let joinRetryId: number | null = null;
      const sendJoin = () => {
        if (this.destroyed || joined || !conn.open) return;
        try {
          conn.send({
            type: 'room:join',
            code: cleanCode,
            name,
            playerId: reconnectPlayerId || undefined,
          });
        } catch {
          // ignore transient error
        }
      };

      // If first connection attempt stalls before opening, retry once automatically
      const stallTimer = window.setTimeout(() => {
        if (!this.destroyed && !failed && !joined && !conn.open && attempt < 2) {
          openConnection();
        }
      }, 6500);
      this.timers.push(stallTimer);

      conn.once('open', () => {
        if (this.destroyed || failed) return;
        window.clearTimeout(stallTimer);
        sendJoin();
        // Retry join packet up to 4 times in case host's data handler wasn't ready yet
        let retries = 0;
        joinRetryId = window.setInterval(() => {
          if (joined || failed || this.destroyed || !conn.open || retries >= 4) {
            if (joinRetryId !== null) window.clearInterval(joinRetryId);
            return;
          }
          retries += 1;
          sendJoin();
        }, 1200);
        this.timers.push(joinRetryId);
      });

      conn.on('data', (raw) => {
        if (this.destroyed) return;
        const data = parsePacket(raw);
        if (!data) return;

        const type = String(data.type || '');
        if (type === 'room:joined') {
          if (joined) return;
          joined = true;
          this.clearTimers();
          callbacks.onJoined({
            roomCode: String(data.roomCode || cleanCode),
            playerId: String(data.playerId),
            state: data.state as RoomState,
          });
        } else if (type === 'room:state') {
          callbacks.onState(data.state as RoomState);
        } else if (type === 'room:error') {
          fail(String(data.message || 'Gagal bergabung ke room.'));
        }
      });

      conn.on('close', () => {
        if (joinRetryId !== null) window.clearInterval(joinRetryId);
        if (!this.destroyed && joined) {
          this.clearTimers();
          callbacks.onClose();
        } else if (!failed && !joined && attempt >= 2) {
          fail(`Koneksi ke room "${cleanCode}" terputus. Coba scan QR atau klik Gabung lagi.`);
        }
      });

      conn.on('error', () => {
        if (attempt < 2 && !joined && !failed && !this.destroyed) {
          openConnection();
        } else if (!joined) {
          fail(`Tidak dapat terhubung ke room "${cleanCode}".`);
        }
      });
    };

    peer.once('open', () => {
      if (this.destroyed || failed) return;
      openConnection();
    });

    peer.on('error', (err) => {
      if (err.type === 'peer-unavailable') {
        if (attempt < 2 && !joined && !failed && !this.destroyed) {
          const retryT = window.setTimeout(openConnection, 1500);
          this.timers.push(retryT);
        } else {
          fail(`Kode room "${cleanCode}" tidak ditemukan atau host sudah keluar.`);
        }
      } else if (!joined) {
        fail('Gagal terhubung ke jaringan room online. Periksa koneksi internet.');
      }
    });
  }

  public send(payload: Record<string, unknown>): void {
    if (this.conn?.open) {
      try {
        this.conn.send(payload);
      } catch {
        // ignore send errors on closing connection
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.clearTimers();
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
  }
}
