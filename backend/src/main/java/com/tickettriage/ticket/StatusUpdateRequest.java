package com.tickettriage.ticket;

import jakarta.validation.constraints.NotNull;

/** Body of PATCH /api/tickets/{id}/status. */
public record StatusUpdateRequest(@NotNull Status status) {
}
