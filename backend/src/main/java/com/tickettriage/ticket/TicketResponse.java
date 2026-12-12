package com.tickettriage.ticket;

import java.time.Instant;

/** What the API returns. Keeps the JPA entity out of the HTTP contract. */
public record TicketResponse(
        Long id,
        String title,
        String description,
        Category category,
        Priority priority,
        Status status,
        String triageReason,
        Instant createdAt) {

    static TicketResponse from(Ticket ticket) {
        return new TicketResponse(
                ticket.getId(),
                ticket.getTitle(),
                ticket.getDescription(),
                ticket.getCategory(),
                ticket.getPriority(),
                ticket.getStatus(),
                ticket.getTriageReason(),
                ticket.getCreatedAt());
    }
}
