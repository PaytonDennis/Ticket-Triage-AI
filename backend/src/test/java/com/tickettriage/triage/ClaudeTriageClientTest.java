package com.tickettriage.triage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.anthropic.models.messages.MessageCreateParams;
import com.tickettriage.ticket.Category;
import com.tickettriage.ticket.Priority;
import com.tickettriage.ticket.Ticket;
import org.junit.jupiter.api.Test;

/** No network calls: checks request building and output handling only. */
class ClaudeTriageClientTest {

    @Test
    void triageWithoutApiKeyThrows() {
        ClaudeTriageClient client = new ClaudeTriageClient("", "claude-haiku-5-5", 5);

        assertThatThrownBy(() -> client.triage("Title", "Body"))
                .isInstanceOf(TriageException.class)
                .hasMessageContaining("ANTHROPIC_API_KEY");
    }

    @Test
    void requestUsesConfiguredModelAndConstrainsOutputToOurEnums() {
        ClaudeTriageClient client = new ClaudeTriageClient("test-key", "claude-sonnet-5-5", 5);

        MessageCreateParams params = client.buildParams("Meter error", "Shows E3").rawParams();
        String schema = params.outputConfig().orElseThrow().format().orElseThrow().schema().toString();

        assertThat(params.model().asString()).isEqualTo("claude-sonnet-5-5");
        assertThat(schema).contains("DEVICE_MALFUNCTION", "URGENT", "reason");
    }

    @Test
    void ticketTextIsWrappedInTags() {
        assertThat(ClaudeTriageClient.formatTicket("T", "D"))
                .contains("<title>T</title>")
                .contains("<description>D</description>");
    }

    @Test
    void toResultTrimsAndCapsReason() {
        String longReason = "  " + "x".repeat(Ticket.REASON_MAX + 50);

        TriageResult result = ClaudeTriageClient.toResult(
                new ClaudeTriageClient.ModelOutput(Category.SHIPPING, Priority.LOW, longReason));

        assertThat(result.category()).isEqualTo(Category.SHIPPING);
        assertThat(result.reason()).hasSize(Ticket.REASON_MAX);
    }

    @Test
    void toResultRejectsMissingFields() {
        assertThatThrownBy(() -> ClaudeTriageClient.toResult(
                new ClaudeTriageClient.ModelOutput(null, Priority.LOW, "why")))
                .isInstanceOf(TriageException.class);
    }
}
