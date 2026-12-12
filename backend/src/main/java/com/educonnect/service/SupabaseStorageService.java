package com.educonnect.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import java.util.Map;

@Service
public class SupabaseStorageService {
    private final RestClient client;
    private final String baseUrl;
    private final String bucket;
    private final String serviceKey;
    public SupabaseStorageService(@Value("${app.storage.supabase-url:}") String baseUrl,
        @Value("${app.storage.bucket:educonnect-private}") String bucket,
        @Value("${app.storage.service-role-key:}") String serviceKey) {
        this.baseUrl = baseUrl == null ? "" : baseUrl.replaceAll("/+$", "");
        this.bucket = bucket; this.serviceKey = serviceKey;
        this.client = RestClient.builder().build();
    }
    public boolean configured() { return !baseUrl.isBlank() && !bucket.isBlank() && !serviceKey.isBlank(); }
    public void upload(String path, String contentType, byte[] data) {
        ensureConfigured();
        client.post().uri(baseUrl + "/storage/v1/object/" + bucket + "/" + path)
            .header("Authorization", "Bearer " + serviceKey).header("apikey", serviceKey).header("x-upsert", "false")
            .contentType(MediaType.parseMediaType(contentType)).body(data).retrieve().toBodilessEntity();
    }
    public String signedUrl(String path, int expiresSeconds) {
        ensureConfigured();
        Map<?, ?> result = client.post().uri(baseUrl + "/storage/v1/object/sign/" + bucket + "/" + path)
            .header("Authorization", "Bearer " + serviceKey).header("apikey", serviceKey).contentType(MediaType.APPLICATION_JSON)
            .body(Map.of("expiresIn", expiresSeconds)).retrieve().body(Map.class);
        if (result == null || !(result.get("signedURL") instanceof String signed)) throw new IllegalStateException("Storage did not return a signed URL");
        return signed.startsWith("http") ? signed : baseUrl + "/storage/v1" + (signed.startsWith("/") ? signed : "/" + signed);
    }
    private void ensureConfigured() {
        if (!configured()) throw new IllegalStateException("Supabase Storage is not configured");
    }
}
