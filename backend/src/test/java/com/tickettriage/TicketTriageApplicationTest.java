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

/**
 * Full stack on H2: controller -> service -> real ClaudeTriageClient (no API key in tests) -> JPA.
 * Proves a missing or failing LLM never blocks ticket creation.
 */
// Test properties outrank environment variables, so a real ANTHROPIC_API_KEY on the machine is ignored here.
@SpringBootTest(properties = "anthropic.api-key=")
@AutoConfigureMockMvc
class TicketTriageApplicationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TicketRepository repository;

    @Test
    void createTicketWithoutApiKeyUsesFallbackTriage() throws Exception {
        mvc.perform(post("/api/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Order late\",\"description\":\"Ordered strips 10 days ago\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("UNCATEGORIZED"))
                .andExpect(jsonPath("$.priority").value("MEDIUM"))
                .andExpect(jsonPath("$.status").value("OPEN"));

        assertThat(repository.count()).isEqualTo(1);
    }
}
