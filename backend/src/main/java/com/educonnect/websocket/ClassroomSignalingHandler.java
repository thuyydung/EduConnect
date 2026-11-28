package com.educonnect.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.net.URI;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Room-isolated WebSocket handler for 1:1 WebRTC P2P signaling,
 * realtime chat, emoji reactions, interactive quiz, and shared whiteboard.
 */
@Component
public class ClassroomSignalingHandler extends TextWebSocketHandler {

    private final ObjectMapper objectMapper;
    private final Map<String, Set<WebSocketSession>> rooms = new ConcurrentHashMap<>();
    private final Map<String, String> sessionRooms = new ConcurrentHashMap<>();

    public ClassroomSignalingHandler(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String roomId = extractRoomId(session.getUri());
        Set<WebSocketSession> peers = rooms.computeIfAbsent(roomId, k -> ConcurrentHashMap.newKeySet());

        // Notify existing peers that someone joined, and tell the newcomer if someone is already waiting.
        boolean peerAlreadyInRoom = peers.stream().anyMatch(WebSocketSession::isOpen);
        peers.add(session);
        sessionRooms.put(session.getId(), roomId);

        broadcastToPeers(roomId, session, new TextMessage(
            objectMapper.writeValueAsString(Map.of("type", "peer-joined", "roomId", roomId))
        ));
        if (peerAlreadyInRoom && session.isOpen()) {
            session.sendMessage(new TextMessage(
                objectMapper.writeValueAsString(Map.of("type", "peer-ready", "roomId", roomId))
            ));
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession sender, TextMessage message) throws IOException {
        String roomId = sessionRooms.getOrDefault(sender.getId(), "default");
        broadcastToPeers(roomId, sender, message);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        String roomId = sessionRooms.remove(session.getId());
        if (roomId == null) {
            return;
        }
        Set<WebSocketSession> peers = rooms.get(roomId);
        if (peers != null) {
            peers.remove(session);
            broadcastToPeers(roomId, session, new TextMessage(
                objectMapper.writeValueAsString(Map.of("type", "peer-left", "roomId", roomId))
            ));
            if (peers.isEmpty()) {
                rooms.remove(roomId);
            }
        }
    }

    private void broadcastToPeers(String roomId, WebSocketSession sender, TextMessage message) throws IOException {
        Set<WebSocketSession> peers = rooms.get(roomId);
        if (peers == null) {
            return;
        }
        for (WebSocketSession peer : peers) {
            if (peer.isOpen() && !peer.getId().equals(sender.getId())) {
                synchronized (peer) {
                    if (peer.isOpen()) {
                        peer.sendMessage(message);
                    }
                }
            }
        }
    }

    private String extractRoomId(URI uri) {
        if (uri == null) {
            return "default";
        }
        String roomId = UriComponentsBuilder.fromUri(uri).build().getQueryParams().getFirst("roomId");
        return (roomId != null && !roomId.isBlank()) ? roomId.trim() : "default";
    }
}
