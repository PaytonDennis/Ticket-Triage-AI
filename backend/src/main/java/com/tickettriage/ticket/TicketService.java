package com.tickettriage.ticket;

import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Business rules for tickets. Knows nothing about HTTP; the controller and exception handler do. */
@Service
public class TicketService {

    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt");

    private final TicketRepository repository;

    public TicketService(TicketRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<Ticket> list(Status status, Priority priority) {
        Specification<Ticket> filters = Specification.where(TicketSpecifications.hasStatus(status))
                .and(TicketSpecifications.hasPriority(priority));
        return repository.findAll(filters, NEWEST_FIRST);
    }

    @Transactional(readOnly = true)
    public Ticket get(Long id) {
        return repository.findById(id).orElseThrow(() -> new TicketNotFoundException(id));
    }

    @Transactional
    public Ticket create(CreateTicketRequest request) {
        Ticket ticket = new Ticket(request.title().trim(), request.description().trim());
        ticket.setCategory(Category.UNCATEGORIZED);
        ticket.setPriority(Priority.MEDIUM);
        return repository.save(ticket);
    }

    @Transactional
    public Ticket update(Long id, UpdateTicketRequest request) {
        Ticket ticket = get(id);
        ticket.setTitle(request.title().trim());
        ticket.setDescription(request.description().trim());
        ticket.setCategory(request.category());
        ticket.setPriority(request.priority());
        ticket.setStatus(request.status());
        return ticket; // managed entity: changes are flushed when the transaction commits
    }

    @Transactional
    public Ticket updateStatus(Long id, Status status) {
        Ticket ticket = get(id);
        ticket.setStatus(status);
        return ticket;
    }

    @Transactional
    public void delete(Long id) {
        if (!repository.existsById(id)) {
            throw new TicketNotFoundException(id);
        }
        repository.deleteById(id);
    }
}
