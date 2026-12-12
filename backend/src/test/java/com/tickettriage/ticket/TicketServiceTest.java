package com.tickettriage.ticket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TicketServiceTest {

    @Mock
    private TicketRepository repository;

    @InjectMocks
    private TicketService service;

    @Test
    void getThrowsWhenTicketDoesNotExist() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(99L))
                .isInstanceOf(TicketNotFoundException.class)
                .hasMessage("Ticket 99 not found");
    }

    @Test
    void updateReplacesAllEditableFields() {
        Ticket existing = new Ticket("Old", "Old body");
        when(repository.findById(1L)).thenReturn(Optional.of(existing));

        Ticket updated = service.update(1L, new UpdateTicketRequest(
                " New title ", "New body", Category.BILLING, Priority.URGENT, Status.IN_PROGRESS));

        assertThat(updated.getTitle()).isEqualTo("New title");
        assertThat(updated.getDescription()).isEqualTo("New body");
        assertThat(updated.getCategory()).isEqualTo(Category.BILLING);
        assertThat(updated.getPriority()).isEqualTo(Priority.URGENT);
        assertThat(updated.getStatus()).isEqualTo(Status.IN_PROGRESS);
    }

    @Test
    void updateStatusChangesOnlyStatus() {
        Ticket existing = new Ticket("Title", "Body");
        existing.setPriority(Priority.HIGH);
        when(repository.findById(1L)).thenReturn(Optional.of(existing));

        Ticket updated = service.updateStatus(1L, Status.RESOLVED);

        assertThat(updated.getStatus()).isEqualTo(Status.RESOLVED);
        assertThat(updated.getPriority()).isEqualTo(Priority.HIGH);
    }

    @Test
    void deleteThrowsWhenTicketDoesNotExist() {
        when(repository.existsById(5L)).thenReturn(false);

        assertThatThrownBy(() -> service.delete(5L)).isInstanceOf(TicketNotFoundException.class);
        verify(repository, never()).deleteById(any());
    }

    @Test
    void deleteRemovesExistingTicket() {
        when(repository.existsById(5L)).thenReturn(true);

        service.delete(5L);

        verify(repository).deleteById(5L);
    }
}
