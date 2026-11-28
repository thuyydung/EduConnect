import { env } from '../config/env';

export type SignalingPayload =
  | { type: 'offer'; sdp: RTCSessionDescriptionInit; roomId: string }
  | { type: 'answer'; sdp: RTCSessionDescriptionInit; roomId: string }
  | { type: 'ice-candidate'; candidate: RTCIceCandidateInit; roomId: string }
  | { type: 'chat'; message: string; roomId: string; senderId: string };

/**
 * WebSocket / WebRTC Signaling client stub for Java Spring Boot backend.
 */
class SocketService {
  private socket: WebSocket | null = null;

  connect(token: string, onMessage?: (data: SignalingPayload) => void) {
    if (this.socket?.readyState === WebSocket.OPEN) return;

    this.socket = new WebSocket(`${env.wsBaseUrl}?token=${encodeURIComponent(token)}`);
    this.socket.onmessage = (event) => {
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
    this.socket?.close();
    this.socket = null;
  }
}

export const socketService = new SocketService();
