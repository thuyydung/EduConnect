import { env } from '../config/env';

export interface QuizQuestionPayload {
  id: string;
  question: string;
  options: string[];
  correctIndex?: number;
}

export type SignalingPayload =
  | { type: 'authenticated'; roomId: string }
  | { type: 'peer-joined'; roomId: string }
  | { type: 'peer-ready'; roomId: string }
  | { type: 'peer-left'; roomId: string }
  | { type: 'offer'; sdp: RTCSessionDescriptionInit; roomId: string }
  | { type: 'answer'; sdp: RTCSessionDescriptionInit; roomId: string }
  | { type: 'ice-candidate'; candidate: RTCIceCandidateInit; roomId: string }
  | { type: 'chat'; message: string; roomId: string; senderName: string; senderRole: 'TEACHER' | 'STUDENT'; timestamp: string }
  | { type: 'reaction'; emoji: string; label?: string; roomId: string; senderName: string }
  | { type: 'quiz-push'; roomId: string; quiz: QuizQuestionPayload }
  | { type: 'quiz-answer'; roomId: string; quizId: string; selectedIndex: number; studentName: string }
  | { type: 'draw'; roomId: string; x0: number; y0: number; x1: number; y1: number; color: string }
  | { type: 'clear-board'; roomId: string }
  | { type: 'media-state'; roomId: string; micOn: boolean; camOn: boolean; screenSharing: boolean; recording?: boolean }
  | { type: 'ice-restart-request'; roomId: string };

function resolveClassroomWsUrl(): string {
  const base = env.wsBaseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/classroom') ? base : `${base}/classroom`;
  return endpoint;
}

class SocketService {
  private socket: WebSocket | null = null;
  private currentRoomId: string | null = null;
  private token = '';
  private onMessage?: (data: SignalingPayload) => void;
  private onStatusChange?: (connected: boolean) => void;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private intentionalClose = false;

  connect(
    roomId: string,
    token: string,
    onMessage?: (data: SignalingPayload) => void,
    onStatusChange?: (connected: boolean) => void,
  ) {
    if (this.currentRoomId === roomId && this.socket && this.socket.readyState <= WebSocket.OPEN) {
      return;
    }
    this.disconnect();
    this.intentionalClose = false;
    this.currentRoomId = roomId;
    this.token = token;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
    this.reconnectAttempts = 0;
    this.openSocket();
  }

  private openSocket() {
    if (!this.currentRoomId || this.intentionalClose) return;
    const roomId = this.currentRoomId;
    const ws = new WebSocket(resolveClassroomWsUrl());
    this.socket = ws;

    ws.onopen = () => {
      if (this.socket !== ws) return;
      this.reconnectAttempts = 0;
      ws.send(JSON.stringify({ type: 'authenticate', roomId, token: this.token }));
    };
    ws.onclose = (event) => {
      if (this.socket === ws) {
        this.socket = null;
        this.onStatusChange?.(false);
        if (![1000, 1003, 1008].includes(event.code)) this.scheduleReconnect();
      }
    };
    ws.onerror = () => this.onStatusChange?.(false);
    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as SignalingPayload;
        if (parsed.type === 'authenticated') this.onStatusChange?.(true);
        this.onMessage?.(parsed);
      } catch {
        // Ignore malformed frames
      }
    };
  }

  private scheduleReconnect() {
    if (this.intentionalClose || !this.currentRoomId || this.reconnectTimer) return;
    const delay = Math.min(1000 * (2 ** this.reconnectAttempts), 10_000);
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  send(payload: SignalingPayload): boolean {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  disconnect() {
    this.intentionalClose = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.currentRoomId = null;
    this.token = '';
    this.onMessage = undefined;
    this.onStatusChange?.(false);
    this.onStatusChange = undefined;
  }
}

export const socketService = new SocketService();
