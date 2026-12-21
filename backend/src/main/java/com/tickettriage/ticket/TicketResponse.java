package com.tickettriage.ticket;

import java.time.Instant;

public record TicketResponse(
        Long id,
        String title,
        String customerName,
        Integer customerAge,
        String description,
        Category category,
        Priority priority,
        Status status,
        String summary,
        String triageReason,
        Instant createdAt) {

    static TicketResponse from(Ticket ticket) {
        return new TicketResponse(
                ticket.getId(),
                ticket.getTitle(),
                ticket.getCustomerName(),
                ticket.getCustomerAge(),
                ticket.getDescription(),
                ticket.getCategory(),
                ticket.getPriority(),
                ticket.getStatus(),
                ticket.getSummary(),
                ticket.getTriageReason(),
                ticket.getCreatedAt());
    }
}
