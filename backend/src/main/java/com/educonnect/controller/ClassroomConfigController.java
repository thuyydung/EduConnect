package com.educonnect.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.educonnect.security.JwtService.JwtClaims;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/classroom")
public class ClassroomConfigController {
    private final String turnUrls;
    private final String turnSecret;
    private final int ttlSeconds;
    public record IceServer(List<String> urls, String username, String credential) {}
    public record IceConfig(List<IceServer> iceServers) {}

    public ClassroomConfigController(@Value("${app.turn.urls:}") String turnUrls,
        @Value("${app.turn.shared-secret:}") String turnSecret,
        @Value("${app.turn.credential-ttl-seconds:3600}") int ttlSeconds) {
        this.turnUrls = turnUrls; this.turnSecret = turnSecret; this.ttlSeconds = Math.max(300, ttlSeconds);
    }

    @GetMapping("/ice-config")
    public IceConfig iceConfig(@AuthenticationPrincipal JwtClaims claims) {
        List<IceServer> result = new ArrayList<>();
        result.add(new IceServer(List.of("stun:stun.l.google.com:19302"), null, null));
        if (!turnUrls.isBlank() && !turnSecret.isBlank()) {
            String username = (Instant.now().getEpochSecond() + ttlSeconds) + ":" + claims.userId();
            try {
                Mac mac = Mac.getInstance("HmacSHA1");
                mac.init(new SecretKeySpec(turnSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
                String credential = Base64.getEncoder().encodeToString(mac.doFinal(username.getBytes(StandardCharsets.UTF_8)));
                result.add(new IceServer(Arrays.stream(turnUrls.split(",")).map(String::trim).filter(s -> !s.isBlank()).toList(), username, credential));
            } catch (Exception ex) { throw new IllegalStateException("Unable to generate TURN credentials", ex); }
        }
        return new IceConfig(result);
    }
}
