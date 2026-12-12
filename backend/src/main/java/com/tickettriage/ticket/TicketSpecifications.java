package com.tickettriage.ticket;

import org.springframework.data.jpa.domain.Specification;

/** Reusable query filters. A null argument means "don't filter on this field". */
final class TicketSpecifications {

    private TicketSpecifications() {
    }

    static Specification<Ticket> hasStatus(Status status) {
        return (root, query, cb) -> status == null ? null : cb.equal(root.get("status"), status);
    }

    static Specification<Ticket> hasPriority(Priority priority) {
        return (root, query, cb) -> priority == null ? null : cb.equal(root.get("priority"), priority);
    }
}
