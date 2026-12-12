package com.tickettriage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.tickettriage.ticket.TicketRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Full stack on H2: controller -> rate limiter -> service -> real ClaudeTriageClient (no API key)
 * -> JPA. Proves a missing LLM never blocks ticket creation, and the per-IP limit is enforced.
 */
// Test properties outrank environment variables, so a real ANTHROPIC_API_KEY on the machine is ignored here.
@SpringBootTest(properties = {"anthropic.api-key=", "app.rate-limit.tickets-per-hour=2"})
@AutoConfigureMockMvc
class TicketTriageApplicationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TicketRepository repository;

    @Test
    void createsWithFallbackTriageThenRateLimitsTheSameIp() throws Exception {
        mvc.perform(createFrom("203.0.113.9"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("UNCATEGORIZED"))
                .andExpect(jsonPath("$.priority").value("MEDIUM"))
                .andExpect(jsonPath("$.status").value("OPEN"));
        mvc.perform(createFrom("203.0.113.9")).andExpect(status().isCreated());

        mvc.perform(createFrom("203.0.113.9")).andExpect(status().isTooManyRequests());
        mvc.perform(createFrom("198.51.100.1")).andExpect(status().isCreated());

        assertThat(repository.count()).isEqualTo(3);
    }

    private static MockHttpServletRequestBuilder createFrom(String ip) {
        return post("/api/tickets")
                .with(request -> {
                    request.setRemoteAddr(ip);
                    return request;
                })
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Order late\",\"description\":\"Ordered strips 10 days ago\"}");
    }
}
