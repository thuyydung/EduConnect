package com.educonnect.service;

import com.educonnect.controller.TelegramController;
import com.educonnect.entity.User;
import com.educonnect.entity.UserRole;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TelegramLinkServiceTest {
    private final TelegramNotificationService bot = mock(TelegramNotificationService.class);
    private final UserRepository users = mock(UserRepository.class);
    private final Clock clock = mock(Clock.class);
    private final TelegramLinkService links = new TelegramLinkService(bot, users, clock);
    private final TelegramController api = new TelegramController(users, bot, links);
    private final UUID parent = UUID.randomUUID();
    private final UUID student = UUID.randomUUID();
    private final ArrayNode updates = new ObjectMapper().createArrayNode();

    @BeforeEach void setup() {
        when(clock.instant()).thenReturn(Instant.parse("2026-01-01T00:00:00Z"));
        when(clock.getZone()).thenReturn(ZoneOffset.UTC);
        when(bot.isConfigured()).thenReturn(true);
        when(bot.getBotUsername()).thenReturn("school_test_bot");
        when(bot.updates(0)).thenReturn(updates);
    }

    private void message(String nonce, String type, long chat, long sender) {
        var msg = updates.addObject().put("update_id", updates.size()).putObject("message");
        msg.put("text", "/start " + nonce);
        msg.putObject("chat").put("id", chat).put("type", type);
        msg.putObject("from").put("id", sender).put("is_bot", false);
    }

    @Test void sharedInboxLinksOnlyTheMatchingAccountsAndConsumesOnce() {
        String first = links.begin(parent).nonce();
        String second = links.begin(student).nonce();
        assertNotEquals(first, second);
        assertNotEquals(parent.toString(), first);
        assertThrows(IllegalArgumentException.class, () -> links.confirm(student, first));
        message(second, "private", 9000000001L, 9000000001L);
        message(first, "private", 789L, 789L);
        message("unrelated", "private", 999L, 999L);
        when(users.updateTelegramLink(any(), anyString(), any())).thenReturn(1);
        assertTrue(links.confirm(parent, first));
        assertTrue(links.confirm(student, second));
        verify(users).updateTelegramLink(parent, "789", OffsetDateTime.now(clock));
        verify(users).updateTelegramLink(student, "9000000001", OffsetDateTime.now(clock));
        verify(bot, times(1)).updates(anyLong());
        assertThrows(IllegalArgumentException.class, () -> links.confirm(parent, first));
    }

    @Test void rejectsUnrelatedChatGroupImpersonationOrPrefix() {
        String nonce = links.begin(parent).nonce();
        message(parent.toString(), "private", 100L, 100L);
        message(nonce, "group", 200L, 200L);
        message(nonce, "private", 300L, 301L);
        message(nonce + "suffix", "private", 400L, 400L);
        assertFalse(links.confirm(parent, nonce));
        verifyNoInteractions(users);
    }

    @Test void expiresReplacesAndRevokesPendingLinks() {
        String previous = links.begin(parent).nonce();
        String current = links.begin(parent).nonce();
        assertThrows(IllegalArgumentException.class, () -> links.confirm(parent, previous));
        when(clock.instant()).thenReturn(Instant.parse("2026-01-01T00:10:00Z"));
        assertThrows(IllegalArgumentException.class, () -> links.confirm(parent, current));
        String refreshed = links.begin(parent).nonce();
        when(users.updateTelegramLink(parent, null, null)).thenReturn(1);
        links.disconnect(parent);
        verify(users).updateTelegramLink(parent, null, null);
        assertThrows(IllegalArgumentException.class, () -> links.confirm(parent, refreshed));
        verify(bot, never()).updates(anyLong());
    }

    @Test void unverifiedLegacyIdsCannotReceiveMessages() {
        var claims = new JwtClaims(parent, "parent@example.test", UserRole.PARENT);
        var user = new User();
        user.setTelegramChatId("1234");
        when(users.findById(parent)).thenReturn(Optional.of(user));
        assertNull(user.getVerifiedTelegramChatId());
        assertTrue(api.settings(claims).needsVerification());
        assertFalse(api.settings(claims).connected());
        assertThrows(IllegalArgumentException.class, () -> api.test(claims));
        verify(bot, never()).sendPlainText(any(), any());
    }

    @Test void disabledBotCannotIssueLinks() {
        var claims = new JwtClaims(student, "student@example.test", UserRole.STUDENT);
        when(bot.isConfigured()).thenReturn(false);
        assertThrows(IllegalArgumentException.class, () -> api.begin(claims));
        verify(bot, never()).getBotUsername();
    }
}
