package com.tickettriage.ticket;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateTicketRequest(
        @NotBlank @Size(max = Ticket.TITLE_MAX) String title,
        @NotBlank @Size(max = Ticket.CUSTOMER_NAME_MAX) String customerName,
        @NotNull @Min(Ticket.CUSTOMER_AGE_MIN) @Max(Ticket.CUSTOMER_AGE_MAX) Integer customerAge,
        @NotBlank @Size(max = Ticket.DESCRIPTION_MAX) String description,
        @NotNull Category category,
        @NotNull Priority priority,
        @NotNull Status status) {
}
