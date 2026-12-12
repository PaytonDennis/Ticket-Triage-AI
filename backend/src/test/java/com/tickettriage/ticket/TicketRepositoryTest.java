package com.tickettriage.ticket;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

/** Runs against H2 with the real Flyway migration, so it also checks the schema matches the entity. */
@DataJpaTest
class TicketRepositoryTest {

    @Autowired
    private TicketRepository repository;

    @BeforeEach
    void seed() {
        repository.save(ticket("Charged twice", Priority.HIGH, Status.OPEN));
        repository.save(ticket("Where is my order", Priority.LOW, Status.OPEN));
        repository.save(ticket("Meter error E3", Priority.HIGH, Status.RESOLVED));
    }

    @Test
    void savesCreatedAtAndDefaultStatus() {
        Ticket ticket = new Ticket("New", "Body");
        ticket.setCategory(Category.GENERAL_INQUIRY);
        ticket.setPriority(Priority.MEDIUM);

        Ticket saved = repository.saveAndFlush(ticket);

        assertThat(saved.getId()).isNotNull();
        assertThat(saved.getCreatedAt()).isNotNull();
        assertThat(saved.getStatus()).isEqualTo(Status.OPEN);
    }

    @Test
    void filtersByStatusAndPriority() {
        Specification<Ticket> spec = Specification.where(TicketSpecifications.hasStatus(Status.OPEN))
                .and(TicketSpecifications.hasPriority(Priority.HIGH));

        List<Ticket> result = repository.findAll(spec);

        assertThat(result).extracting(Ticket::getTitle).containsExactly("Charged twice");
    }

    @Test
    void nullFiltersReturnEverything() {
        Specification<Ticket> spec = Specification.where(TicketSpecifications.hasStatus(null))
                .and(TicketSpecifications.hasPriority(null));

        assertThat(repository.findAll(spec, Sort.by("id"))).hasSize(3);
    }

    private static Ticket ticket(String title, Priority priority, Status status) {
        Ticket ticket = new Ticket(title, "Fictional description");
        ticket.setCategory(Category.GENERAL_INQUIRY);
        ticket.setPriority(priority);
        ticket.setStatus(status);
        return ticket;
    }
}
