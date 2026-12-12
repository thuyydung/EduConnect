package com.educonnect.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import com.educonnect.security.JwtService;
import com.educonnect.security.JwtService.JwtClaims;
import com.educonnect.repository.UserRepository;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.entity.ClassSession;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.time.LocalDateTime;
import java.time.ZoneId;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.educonnect.entity.User;

/**
 * Room-isolated WebSocket handler for 1:1 WebRTC P2P signaling,
 * realtime chat, emoji reactions, interactive quiz, and shared whiteboard.
 */
@Component
public class ClassroomSignalingHandler extends TextWebSocketHandler {
    private static final ScheduledExecutorService AUTH_TIMEOUTS = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread thread = new Thread(r, "classroom-ws-auth-timeout");
        thread.setDaemon(true);
        return thread;
    });

    private final ObjectMapper objectMapper;
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final ClassSessionRepository classSessionRepository;
    private final Map<String, Set<WebSocketSession>> rooms = new ConcurrentHashMap<>();
    private final Map<String, String> sessionRooms = new ConcurrentHashMap<>();
    private final Map<String, JwtClaims> sessionClaims = new ConcurrentHashMap<>();
    private final Map<String, String> sessionNames = new ConcurrentHashMap<>();
    private final Set<String> pendingAuthentication = ConcurrentHashMap.newKeySet();
    private final Map<String, ScheduledFuture<?>> authenticationTimeouts = new ConcurrentHashMap<>();

    public ClassroomSignalingHandler(ObjectMapper objectMapper, JwtService jwtService, UserRepository userRepository, ClassSessionRepository classSessionRepository) {
        this.objectMapper = objectMapper;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.classSessionRepository = classSessionRepository;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        pendingAuthentication.add(session.getId());
        ScheduledFuture<?> timeout = AUTH_TIMEOUTS.schedule(() -> {
            if (pendingAuthentication.contains(session.getId()) && session.isOpen()) {
                try { session.close(CloseStatus.POLICY_VIOLATION.withReason("Authentication required")); }
                catch (IOException ignored) { }
            }
        }, 10, TimeUnit.SECONDS);
        authenticationTimeouts.put(session.getId(), timeout);
    }

    @Override
    protected void handleTextMessage(WebSocketSession sender, TextMessage message) throws IOException {
        if (!sender.isOpen()) return;
        String payload = message.getPayload();
        if (payload.length() > 32_768) {
            sender.close(CloseStatus.TOO_BIG_TO_PROCESS);
            return;
        }
        ObjectNode frame;
        try {
            var parsed = objectMapper.readTree(payload);
            if (!(parsed instanceof ObjectNode object)) { sender.close(CloseStatus.BAD_DATA); return; }
            frame = object;
        } catch (Exception ex) { sender.close(CloseStatus.BAD_DATA); return; }
        String type = frame.path("type").asText();
        if (pendingAuthentication.contains(sender.getId())) {
            authenticateAndJoin(sender, frame);
            return;
        }
        String roomId = sessionRooms.get(sender.getId());
        if (roomId == null) return;
        JwtClaims claims = sessionClaims.get(sender.getId());
        if (claims == null) return;
        User currentUser = userRepository.findById(claims.userId()).orElse(null);
        if (currentUser == null || !currentUser.isActive() || currentUser.getRole() != claims.role()) {
            sender.close(CloseStatus.POLICY_VIOLATION.withReason("Account access revoked"));
            return;
        }
        if (!Set.of("offer", "answer", "ice-candidate", "chat", "reaction", "quiz-push", "quiz-answer", "draw", "clear-board", "media-state", "ice-restart-request").contains(type)
            || (type.equals("quiz-push") || type.equals("clear-board")) && claims.role() != com.educonnect.entity.UserRole.TEACHER
            || (type.equals("quiz-answer") || type.equals("ice-restart-request")) && claims.role() != com.educonnect.entity.UserRole.STUDENT
            || type.equals("media-state") && frame.path("recording").asBoolean(false) && claims.role() != com.educonnect.entity.UserRole.TEACHER) return;
        frame.put("roomId", roomId);
        if (type.equals("quiz-push") && frame.path("quiz").isObject()) {
            ObjectNode quiz = ((ObjectNode) frame.get("quiz")).deepCopy();
            quiz.remove("correctIndex");
            frame.set("quiz", quiz);
        }
        if (type.equals("chat") || type.equals("reaction")) frame.put("senderName", sessionNames.get(sender.getId()));
        if (type.equals("chat")) frame.put("senderRole", claims.role().name());
        if (type.equals("quiz-answer")) frame.put("studentName", sessionNames.get(sender.getId()));
        broadcastToPeers(roomId, sender, new TextMessage(objectMapper.writeValueAsString(frame)));
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        pendingAuthentication.remove(session.getId());
        ScheduledFuture<?> timeout = authenticationTimeouts.remove(session.getId());
        if (timeout != null) timeout.cancel(false);
        String roomId = sessionRooms.remove(session.getId());
        sessionClaims.remove(session.getId());
        sessionNames.remove(session.getId());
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

    private void authenticateAndJoin(WebSocketSession session, ObjectNode frame) throws IOException {
        String token = frame.path("token").asText("");
        String roomId = frame.path("roomId").asText("").trim();
        JwtClaims claims = jwtService.parseToken(token).orElse(null);
        User user = claims == null ? null : userRepository.findById(claims.userId()).orElse(null);
        if (!"authenticate".equals(frame.path("type").asText()) || claims == null || user == null
            || !user.isActive() || user.getRole() != claims.role() || !canJoinRoom(roomId, claims)) {
            session.close(CloseStatus.NOT_ACCEPTABLE.withReason("Authentication or classroom access denied"));
            return;
        }

        Set<WebSocketSession> peers = rooms.computeIfAbsent(roomId, ignored -> ConcurrentHashMap.newKeySet());
        boolean peerAlreadyInRoom;
        synchronized (peers) {
            if (peers.size() >= 2 || peers.stream().map(peer -> sessionClaims.get(peer.getId()))
                .anyMatch(peerClaims -> peerClaims != null && peerClaims.userId().equals(claims.userId()))) {
                session.close(CloseStatus.POLICY_VIOLATION.withReason("Classroom already has its participants"));
                return;
            }
            peerAlreadyInRoom = peers.stream().anyMatch(WebSocketSession::isOpen);
            peers.add(session);
            sessionRooms.put(session.getId(), roomId);
            sessionClaims.put(session.getId(), claims);
            sessionNames.put(session.getId(), user.getFullName());
        }
        pendingAuthentication.remove(session.getId());
        ScheduledFuture<?> timeout = authenticationTimeouts.remove(session.getId());
        if (timeout != null) timeout.cancel(false);
        session.sendMessage(new TextMessage(objectMapper.writeValueAsString(Map.of("type", "authenticated", "roomId", roomId))));
        broadcastToPeers(roomId, session, new TextMessage(objectMapper.writeValueAsString(Map.of("type", "peer-joined", "roomId", roomId))));
        if (peerAlreadyInRoom && session.isOpen()) {
            session.sendMessage(new TextMessage(objectMapper.writeValueAsString(Map.of("type", "peer-ready", "roomId", roomId))));
        }
    }

    private boolean canJoinRoom(String roomId, JwtClaims claims) {
        try {
            ClassSession session = classSessionRepository.findRoomById(java.util.UUID.fromString(roomId)).orElse(null);
            if (session == null || !"SCHEDULED".equals(session.getStatus())) return false;
            boolean participant = switch (claims.role()) {
                case STUDENT -> session.getStudent().getId().equals(claims.userId());
                case TEACHER -> session.getCourse().getTeacher().getId().equals(claims.userId());
                default -> false;
            };
            if (!participant) return false;
            ZoneId zone = ZoneId.of("Asia/Bangkok");
            LocalDateTime now = LocalDateTime.now(zone);
            LocalDateTime startsAt = LocalDateTime.of(session.getSessionDate(), session.getStartTime());
            LocalDateTime endsAt = LocalDateTime.of(session.getSessionDate(), session.getEndTime());
            return !now.isBefore(startsAt.minusMinutes(15)) && !now.isAfter(endsAt.plusMinutes(15));
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
