import Peer, { type DataConnection } from 'peerjs';
import { LocalGameEngine } from './localEngine';
import type { GameMode, PowerUpType, RoomSettings, RoomState } from './types';

const PEER_PREFIX = 'gaskeun-kpi-';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

function makeRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

function peerIdForCode(code: string): string {
  return `${PEER_PREFIX}${code.toUpperCase().trim()}`;
}

function createPeerInstance(id?: string): Peer {
  const options = {
    debug: 0,
    config: { iceServers: ICE_SERVERS },
  };
  return id ? new Peer(id, options) : new Peer(options);
}

export interface PeerRoomHostCallbacks {
  onState: (state: RoomState) => void;
  onError: (message: string) => void;
}

export class PeerRoomHost {
  private peer: Peer | null = null;
  private engine: LocalGameEngine | null = null;
  private conns = new Map<DataConnection, string | null>();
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
        peer.on('error', (err) => {
          if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
            callbacks.onError('Koneksi room online terganggu. Coba periksa jaringan internet.');
          }
        });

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
      }, 10000);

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

    conn.on('data', (raw) => {
      if (!this.engine) return;
      let msg: Record<string, unknown>;
      if (typeof raw === 'string') {
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }
      } else if (raw && typeof raw === 'object') {
        msg = raw as Record<string, unknown>;
      } else {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'room:join') {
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
    });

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
    if (conn.open) {
      try {
        conn.send(payload);
      } catch {
        // ignore closed pipe errors
      }
    }
  }

  private broadcastState(state: RoomState): void {
    const packet = { type: 'room:state', state };
    for (const conn of this.conns.keys()) {
      this.sendTo(conn, packet);
    }
  }

  public destroy(): void {
    this.destroyed = true;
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
  private destroyed = false;

  public connect(
    roomCode: string,
    name: string,
    reconnectPlayerId: string | null,
    callbacks: PeerRoomGuestCallbacks
  ): void {
    const cleanCode = roomCode.toUpperCase().trim();
    const peer = createPeerInstance();
    this.peer = peer;

    let joined = false;
    let failed = false;

    const fail = (msg: string) => {
      if (failed || this.destroyed) return;
      failed = true;
      window.clearTimeout(timer);
      callbacks.onError(msg);
      this.destroy();
    };

    const timer = window.setTimeout(() => {
      if (!joined) {
        fail(`Room "${cleanCode}" tidak merespons. Pastikan kode benar dan host masih membuka halaman game.`);
      }
    }, 11000);

    peer.once('open', () => {
      if (this.destroyed || failed) return;
      const conn = peer.connect(peerIdForCode(cleanCode), { reliable: true });
      this.conn = conn;

      conn.once('open', () => {
        if (this.destroyed || failed) return;
        conn.send({
          type: 'room:join',
          code: cleanCode,
          name,
          playerId: reconnectPlayerId || undefined,
        });
      });

      conn.on('data', (raw) => {
        if (this.destroyed) return;
        let data: Record<string, unknown>;
        if (typeof raw === 'string') {
          try {
            data = JSON.parse(raw);
          } catch {
            return;
          }
        } else if (raw && typeof raw === 'object') {
          data = raw as Record<string, unknown>;
        } else {
          return;
        }

        const type = String(data.type || '');
        if (type === 'room:joined') {
          joined = true;
          window.clearTimeout(timer);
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
        window.clearTimeout(timer);
        if (!this.destroyed && joined) {
          callbacks.onClose();
        } else if (!failed) {
          fail(`Koneksi ke room "${cleanCode}" terputus.`);
        }
      });

      conn.on('error', () => {
        fail(`Tidak dapat terhubung ke room "${cleanCode}".`);
      });
    });

    peer.on('error', (err) => {
      if (err.type === 'peer-unavailable') {
        fail(`Kode room "${cleanCode}" tidak ditemukan atau host sudah keluar.`);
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
