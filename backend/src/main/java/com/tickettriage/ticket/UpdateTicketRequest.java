package com.tickettriage.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Body of PUT /api/tickets/{id}: a full replacement, which also lets an agent override the AI's triage. */
public record UpdateTicketRequest(
        @NotBlank @Size(max = Ticket.TITLE_MAX) String title,
        @NotBlank @Size(max = Ticket.DESCRIPTION_MAX) String description,
        @NotNull Category category,
        @NotNull Priority priority,
        @NotNull Status status) {
}
