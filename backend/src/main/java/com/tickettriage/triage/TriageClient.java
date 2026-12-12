package com.tickettriage.triage;

/**
 * Assigns a category and priority to a ticket.
 *
 * <p>An interface (rather than calling the SDK from TicketService directly) so the service can be
 * unit-tested with a mock, and so the LLM provider could be swapped without touching business logic.
 */
public interface TriageClient {

    /**
     * @throws TriageException if the ticket could not be triaged (network error, timeout, bad output, no API key)
     */
    TriageResult triage(String title, String description);
}
