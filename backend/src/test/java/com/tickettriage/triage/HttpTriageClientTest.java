package com.tickettriage.triage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.tickettriage.ticket.Category;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class HttpTriageClientTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private HttpServer server;
    private final AtomicReference<HttpExchange> lastExchange = new AtomicReference<>();
    private final AtomicReference<String> lastBody = new AtomicReference<>();

    @AfterEach
    void stopServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void sendsTheContractRequestAndParsesTheContractResponse() throws IOException {
        JsonNode contract = MAPPER.readTree(Files.readString(Path.of("../contracts/triage.json")));
        String baseUrl = startServer(200, contract.get("response").toString(), 0);
        HttpTriageClient client = clientFor(baseUrl + "/", 5);

        TriageResult result = client.triage(
                contract.at("/request/title").asText(), contract.at("/request/description").asText());

        assertThat(lastExchange.get().getRequestURI().getPath()).isEqualTo("/triage");
        assertThat(lastExchange.get().getRequestHeaders().getFirst(HttpTriageClient.SECRET_HEADER)).isEqualTo("s3cret");
        assertThat(lastExchange.get().getRequestHeaders().getFirst(HttpTriageClient.REQUEST_ID_HEADER)).isNotBlank();
        assertThat(MAPPER.readTree(lastBody.get())).isEqualTo(contract.get("request"));
        assertThat(result.category()).isEqualTo(Category.valueOf(contract.at("/response/category").asText()));
        assertThat(result.summary()).isEqualTo(contract.at("/response/summary").asText());
        assertThat(result.reason()).isEqualTo(contract.at("/response/reason").asText());
    }

    @Test
    void errorStatusThrows() throws IOException {
        String baseUrl = startServer(502, "{\"error\":\"Triage failed\"}", 0);

        assertThatThrownBy(() -> clientFor(baseUrl, 5).triage("T", "D"))
                .isInstanceOf(TriageException.class)
                .hasMessageContaining("502");
    }

    @Test
    void slowServiceTimesOut() throws IOException {
        String baseUrl = startServer(200, "{}", 2500);

        assertThatThrownBy(() -> clientFor(baseUrl, 1).triage("T", "D")).isInstanceOf(TriageException.class);
    }

    @Test
    void missingUrlThrows() {
        assertThatThrownBy(() -> clientFor("", 5).triage("T", "D"))
                .isInstanceOf(TriageException.class)
                .hasMessageContaining("TRIAGE_SERVICE_URL");
    }

    @Test
    void unknownCategoryThrows() {
        assertThatThrownBy(() -> clientFor("", 5).parse("{\"category\":\"SHIPPING\",\"summary\":\"s\",\"reason\":\"r\"}"))
                .isInstanceOf(TriageException.class)
                .hasMessageContaining("SHIPPING");
    }

    @Test
    void blankSummaryBecomesNull() {
        TriageResult result = clientFor("", 5).parse("{\"category\":\"DEVICE_PROBLEM\",\"summary\":\" \",\"reason\":\"r\"}");

        assertThat(result.summary()).isNull();
    }

    private HttpTriageClient clientFor(String url, long timeoutSeconds) {
        return new HttpTriageClient(url, "s3cret", timeoutSeconds, MAPPER);
    }

    private String startServer(int status, String body, long delayMillis) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            lastExchange.set(exchange);
            lastBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            sleep(delayMillis);
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
