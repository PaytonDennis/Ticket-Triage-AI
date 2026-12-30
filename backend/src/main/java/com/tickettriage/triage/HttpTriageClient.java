package com.tickettriage.triage;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tickettriage.ticket.Category;
import com.tickettriage.ticket.Ticket;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class HttpTriageClient implements TriageClient {

    private static final Logger log = LoggerFactory.getLogger(HttpTriageClient.class);

    static final String SECRET_HEADER = "X-Triage-Secret";
    static final String REQUEST_ID_HEADER = "X-Request-Id";

    private final URI endpoint;
    private final String sharedSecret;
    private final Duration timeout;
    private final ObjectMapper mapper;
    private final HttpClient http;

    public HttpTriageClient(
            @Value("${triage.service-url:}") String serviceUrl,
            @Value("${triage.shared-secret:}") String sharedSecret,
            @Value("${triage.timeout-seconds}") long timeoutSeconds,
            ObjectMapper mapper) {
        this.endpoint = toEndpoint(serviceUrl);
        this.sharedSecret = sharedSecret == null ? "" : sharedSecret;
        this.timeout = Duration.ofSeconds(timeoutSeconds);
        this.mapper = mapper;
        this.http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        if (endpoint == null) {
            log.warn("TRIAGE_SERVICE_URL is not set: new tickets will use fallback triage");
        }
    }

    static URI toEndpoint(String serviceUrl) {
        if (serviceUrl == null || serviceUrl.isBlank()) {
            return null;
        }
        String base = serviceUrl.trim();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return URI.create(base + "/triage");
    }

    @Override
    public TriageResult triage(String title, String description) {
        if (endpoint == null) {
            throw new TriageException("TRIAGE_SERVICE_URL is not set");
        }

        String requestId = UUID.randomUUID().toString();
        HttpRequest request = HttpRequest.newBuilder(endpoint)
                .timeout(timeout)
                .header("Content-Type", "application/json")
                .header(SECRET_HEADER, sharedSecret)
                .header(REQUEST_ID_HEADER, requestId)
                .POST(HttpRequest.BodyPublishers.ofString(toJson(title, description)))
                .build();

        long started = System.nanoTime();
        HttpResponse<String> response = send(request);
        log.info("Triage service call: requestId={} status={} latencyMs={}",
                requestId, response.statusCode(), (System.nanoTime() - started) / 1_000_000);

        if (response.statusCode() != 200) {
            throw new TriageException("Triage service returned status " + response.statusCode());
        }
        return parse(response.body());
    }

    private String toJson(String title, String description) {
        try {
            return mapper.writeValueAsString(Map.of("title", title, "description", description));
        } catch (JsonProcessingException e) {
            throw new TriageException("Could not encode the triage request", e);
        }
    }

    private HttpResponse<String> send(HttpRequest request) {
        try {
            return http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            String detail = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            throw new TriageException("Triage service call failed: " + detail, e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new TriageException("Triage service call was interrupted", e);
        }
    }

    TriageResult parse(String body) {
        JsonNode json;
        try {
            json = mapper.readTree(body);
        } catch (JsonProcessingException e) {
            throw new TriageException("Triage service returned invalid JSON", e);
        }

        Category category = toCategory(json.path("category").asText(""));
        String summary = trimToLength(json.path("summary").asText(""), Ticket.SUMMARY_MAX);
        String reason = trimToLength(json.path("reason").asText(""), Ticket.REASON_MAX);
        return new TriageResult(category, summary.isEmpty() ? null : summary, reason);
    }

    private static Category toCategory(String value) {
        try {
            return Category.valueOf(value);
        } catch (IllegalArgumentException e) {
            throw new TriageException("Triage service returned an unknown category: " + value, e);
        }
    }

    private static String trimToLength(String text, int maxLength) {
        String trimmed = text.trim();
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }
}
