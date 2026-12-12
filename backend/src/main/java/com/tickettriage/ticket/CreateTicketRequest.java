package com.tickettriage.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body of POST /api/tickets. Category and priority are not accepted here: triage assigns them. */
public record CreateTicketRequest(
        @NotBlank @Size(max = Ticket.TITLE_MAX) String title,
        @NotBlank @Size(max = Ticket.DESCRIPTION_MAX) String description) {
}
