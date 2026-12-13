package com.tickettriage.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateTicketRequest(
        @NotBlank @Size(max = Ticket.TITLE_MAX) String title,
        @NotBlank @Size(max = Ticket.DESCRIPTION_MAX) String description) {
}
