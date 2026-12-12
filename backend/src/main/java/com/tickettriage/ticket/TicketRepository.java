package com.tickettriage.ticket;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

/**
 * CRUD comes from JpaRepository. JpaSpecificationExecutor lets the service combine
 * optional filters (status, priority) without one query method per combination.
 */
public interface TicketRepository extends JpaRepository<Ticket, Long>, JpaSpecificationExecutor<Ticket> {
}
