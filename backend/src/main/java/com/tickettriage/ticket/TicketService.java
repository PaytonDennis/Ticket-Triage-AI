package com.tickettriage.ticket;

import com.tickettriage.triage.TriageClient;
import com.tickettriage.triage.TriageResult;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Business rules for tickets. Knows nothing about HTTP; the controller and exception handler do. */
@Service
public class TicketService {

    private static final Logger log = LoggerFactory.getLogger(TicketService.class);
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt");

    private final TicketRepository repository;
    private final TriageClient triageClient;

    public TicketService(TicketRepository repository, TriageClient triageClient) {
        this.repository = repository;
        this.triageClient = triageClient;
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

    /**
     * Creates a ticket and triages it with the AI client. Not @Transactional on purpose: the
     * LLM call can take seconds, and holding a database connection open that long wastes the pool.
     */
    public Ticket create(CreateTicketRequest request) {
        String title = request.title().trim();
        String description = request.description().trim();
        TriageResult triage = triageOrFallback(title, description);

        Ticket ticket = new Ticket(title, description);
        ticket.setCategory(triage.category());
        ticket.setPriority(triage.priority());
        ticket.setTriageReason(triage.reason());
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

    /** Any failure in the AI call (including unexpected ones) falls back to Uncategorized / Medium. */
    private TriageResult triageOrFallback(String title, String description) {
        try {
            return triageClient.triage(title, description);
        } catch (RuntimeException e) {
            log.warn("AI triage failed, using fallback: {}", e.getMessage());
            return TriageResult.fallback();
        }
    }
}
