package com.educonnect.config;

import com.educonnect.websocket.ClassroomSignalingHandler;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.beans.factory.annotation.Value;
import java.util.List;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final ClassroomSignalingHandler signalingHandler;
    @Value("${app.cors.allowed-origins:http://localhost:5173}")
    private String allowedOrigins;

    public WebSocketConfig(ClassroomSignalingHandler signalingHandler) {
        this.signalingHandler = signalingHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        java.util.List<String> patterns = new java.util.ArrayList<>(java.util.List.of(allowedOrigins.split(",")));
        patterns.add("https://*.trycloudflare.com");
        registry.addHandler(signalingHandler, "/ws/classroom")
                .setAllowedOriginPatterns(patterns.toArray(String[]::new));
    }
}
