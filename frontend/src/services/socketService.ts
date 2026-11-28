import { env } from '../config/env';

export interface QuizQuestionPayload {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export type SignalingPayload =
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
  | { type: 'media-state'; roomId: string; micOn: boolean; camOn: boolean; screenSharing: boolean };

function resolveClassroomWsUrl(roomId: string, token: string): string {
  const base = env.wsBaseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/classroom') ? base : `${base}/classroom`;
  return `${endpoint}?roomId=${encodeURIComponent(roomId)}&token=${encodeURIComponent(token)}`;
}

class SocketService {
  private socket: WebSocket | null = null;
  private currentRoomId: string | null = null;

  connect(
    roomId: string,
    token: string,
    onMessage?: (data: SignalingPayload) => void,
    onStatusChange?: (connected: boolean) => void,
  ) {
    if (this.socket && this.currentRoomId === roomId && this.socket.readyState === WebSocket.OPEN) {
      return;
    }
    this.disconnect();

    this.currentRoomId = roomId;
    const ws = new WebSocket(resolveClassroomWsUrl(roomId, token));
    this.socket = ws;

    ws.onopen = () => onStatusChange?.(true);
    ws.onclose = () => {
      if (this.socket === ws) {
        onStatusChange?.(false);
      }
    };
    ws.onerror = () => onStatusChange?.(false);
    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as SignalingPayload;
        onMessage?.(parsed);
      } catch {
        // Ignore malformed frames
      }
    };
  }

  send(payload: SignalingPayload) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(payload));
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
      this.currentRoomId = null;
    }
  }
}

export const socketService = new SocketService();
