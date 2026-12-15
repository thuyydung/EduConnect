package com.educonnect.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.io.ByteArrayOutputStream;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Flow;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TelegramNotificationServiceTest {
    private final HttpClient client = mock(HttpClient.class);
    private final ObjectMapper mapper = new ObjectMapper();
    private final TelegramNotificationService telegram = new TelegramNotificationService("token", mapper, client);

    @SuppressWarnings("unchecked")
    private void reply(int status, String json) throws Exception {
        HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(status);
        when(response.body()).thenReturn(json);
        when(client.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(response);
    }

    @Test void noTokenOrNonPrivateChatDoesNotSend() {
        assertFalse(new TelegramNotificationService("", mapper, client).sendPlainText("123", "Hello"));
        assertFalse(telegram.sendPlainText("-123", "Hello"));
        assertFalse(telegram.sendPlainText(null, "Hello"));
        verifyNoInteractions(client);
    }

    @Test void falseOrFailedTelegramResponsesAreNotSuccessful() throws Exception {
        reply(200, "{\"ok\":false}");
        assertFalse(telegram.sendPlainText("123", "Hello"));
        reply(429, "{\"ok\":false}");
        assertFalse(telegram.sendPlainText("123", "Hello"));
    }

    @Test void sendsNamesAndNotesAsPlainTextWithoutHtmlParsing() throws Exception {
        reply(200, "{\"ok\":true,\"result\":{\"message_id\":7}}");
        String text = "<b>Vắng</b> & \"Nhận xét\"\nDòng hai\t✓";
        assertTrue(telegram.sendPlainText("123", text));
        var request = ArgumentCaptor.forClass(HttpRequest.class);
        verify(client).send(request.capture(), any());
        var bodyFuture = new CompletableFuture<String>();
        var buffer = new ByteArrayOutputStream();
        request.getValue().bodyPublisher().orElseThrow().subscribe(new Flow.Subscriber<>() {
            @Override public void onSubscribe(Flow.Subscription s) { s.request(Long.MAX_VALUE); }
            @Override public void onNext(ByteBuffer item) {
                byte[] bytes = new byte[item.remaining()];
                item.get(bytes);
                buffer.writeBytes(bytes);
            }
            @Override public void onError(Throwable t) { bodyFuture.completeExceptionally(t); }
            @Override public void onComplete() { bodyFuture.complete(buffer.toString(StandardCharsets.UTF_8)); }
        });
        var payload = mapper.readTree(bodyFuture.join());
        assertFalse(payload.has("parse_mode"));
        assertEquals(text, payload.path("text").asText());
        assertEquals("123", payload.path("chat_id").asText());
    }
}
