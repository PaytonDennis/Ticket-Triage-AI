package com.tickettriage.triage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.anthropic.models.messages.MessageCreateParams;
import com.tickettriage.ticket.Category;
import com.tickettriage.ticket.Ticket;
import org.junit.jupiter.api.Test;

class ClaudeTriageClientTest {

    @Test
    void triageWithoutApiKeyThrows() {
        ClaudeTriageClient client = new ClaudeTriageClient("", "claude-haiku-5-5", 5);

        assertThatThrownBy(() -> client.triage("Title", "Body"))
                .isInstanceOf(TriageException.class)
                .hasMessageContaining("ANTHROPIC_API_KEY");
    }

    @Test
    void requestUsesConfiguredModelAndAsksOnlyForCategoryAndReason() {
        ClaudeTriageClient client = new ClaudeTriageClient("test-key", "claude-sonnet-5-5", 5);

        MessageCreateParams params = client.buildParams("Meter error", "Shows E3").rawParams();
        String schema = params.outputConfig().orElseThrow().format().orElseThrow().schema().toString();

        assertThat(params.model().asString()).isEqualTo("claude-sonnet-5-5");
        assertThat(schema).contains("POSSIBLE_EMERGENCY", "GENERAL_TREATMENT", "DEVICE_PROBLEM", "summary", "reason").doesNotContain("priority");
    }

    @Test
    void promptDescribesEveryCategoryAndPutsEmergenciesFirst() {
        for (Category category : Category.values()) {
            assertThat(ClaudeTriageClient.SYSTEM_PROMPT).contains(category.name());
        }
        assertThat(ClaudeTriageClient.SYSTEM_PROMPT)
                .contains("a cold")
                .contains("choose POSSIBLE_EMERGENCY, even if another category also fits");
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
                new ClaudeTriageClient.ModelOutput(Category.APPOINTMENTS_FOLLOW_UP, "  Wants to move an appointment.  ", longReason));

        assertThat(result.category()).isEqualTo(Category.APPOINTMENTS_FOLLOW_UP);
        assertThat(result.summary()).isEqualTo("Wants to move an appointment.");
        assertThat(result.reason()).hasSize(Ticket.REASON_MAX);
    }

    @Test
    void toResultTreatsBlankSummaryAsMissing() {
        TriageResult result = ClaudeTriageClient.toResult(
                new ClaudeTriageClient.ModelOutput(Category.DEVICE_PROBLEM, "   ", "Device fault."));

        assertThat(result.summary()).isNull();
    }

    @Test
    void toResultRejectsMissingFields() {
        assertThatThrownBy(() -> ClaudeTriageClient.toResult(
                new ClaudeTriageClient.ModelOutput(null, "summary", "why")))
                .isInstanceOf(TriageException.class);
    }
}
