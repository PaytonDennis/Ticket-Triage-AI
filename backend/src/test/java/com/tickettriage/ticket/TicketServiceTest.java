package com.tickettriage.ticket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.tickettriage.triage.TriageClient;
import com.tickettriage.triage.TriageException;
import com.tickettriage.triage.TriageResult;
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

    @Mock
    private TriageClient triageClient;

    @InjectMocks
    private TicketService service;

    @Test
    void createUsesCustomerPriorityAndAiCategory() {
        when(triageClient.triage("Meter shows E3", "Every strip fails"))
                .thenReturn(new TriageResult(Category.DEVICE_PROBLEM, "Meter rejects every test strip.", "Device unusable."));
        when(repository.save(any(Ticket.class))).thenAnswer(call -> call.getArgument(0));

        Ticket created = service.create(new CreateTicketRequest(
                " Meter shows E3 ", " Ada ", 72, "Every strip fails", Priority.URGENT));

        assertThat(created.getTitle()).isEqualTo("Meter shows E3");
        assertThat(created.getCustomerName()).isEqualTo("Ada");
        assertThat(created.getCustomerAge()).isEqualTo(72);
        assertThat(created.getPriority()).isEqualTo(Priority.URGENT);
        assertThat(created.getCategory()).isEqualTo(Category.DEVICE_PROBLEM);
        assertThat(created.getSummary()).isEqualTo("Meter rejects every test strip.");
        assertThat(created.getTriageReason()).isEqualTo("Device unusable.");
        assertThat(created.getStatus()).isEqualTo(Status.OPEN);
    }

    @Test
    void createFallsBackWhenAiFailsAndKeepsCustomerPriority() {
        when(triageClient.triage(any(), any())).thenThrow(new TriageException("timeout"));
        when(repository.save(any(Ticket.class))).thenAnswer(call -> call.getArgument(0));

        Ticket created = service.create(new CreateTicketRequest("Title", "Bo", 30, "Body", Priority.LOW));

        assertThat(created.getCategory()).isEqualTo(Category.UNCATEGORIZED);
        assertThat(created.getPriority()).isEqualTo(Priority.LOW);
        assertThat(created.getSummary()).isNull();
        assertThat(created.getTriageReason()).isEqualTo(TriageResult.FALLBACK_REASON);
    }

    @Test
    void createFallsBackOnUnexpectedAiError() {
        when(triageClient.triage(any(), any())).thenThrow(new IllegalStateException("bug in client"));
        when(repository.save(any(Ticket.class))).thenAnswer(call -> call.getArgument(0));

        Ticket created = service.create(new CreateTicketRequest("Title", "Bo", 30, "Body", Priority.MEDIUM));

        assertThat(created.getCategory()).isEqualTo(Category.UNCATEGORIZED);
    }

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
                " New title ", " Ann ", 40, "New body", Category.BILLING_INSURANCE, Priority.URGENT, Status.IN_PROGRESS));

        assertThat(updated.getTitle()).isEqualTo("New title");
        assertThat(updated.getCustomerName()).isEqualTo("Ann");
        assertThat(updated.getCustomerAge()).isEqualTo(40);
        assertThat(updated.getDescription()).isEqualTo("New body");
        assertThat(updated.getCategory()).isEqualTo(Category.BILLING_INSURANCE);
        assertThat(updated.getPriority()).isEqualTo(Priority.URGENT);
        assertThat(updated.getStatus()).isEqualTo(Status.IN_PROGRESS);
    }

    @Test
    void updateClearsSummaryWhenDescriptionChanges() {
        Ticket existing = new Ticket("Title", "Old body");
        existing.setSummary("Old summary.");
        when(repository.findById(1L)).thenReturn(Optional.of(existing));

        Ticket updated = service.update(1L, new UpdateTicketRequest(
                "Title", "Ann", 40, "New body", Category.GENERAL_TREATMENT, Priority.LOW, Status.OPEN));

        assertThat(updated.getSummary()).isNull();
    }

    @Test
    void updateKeepsSummaryWhenDescriptionIsUnchanged() {
        Ticket existing = new Ticket("Title", "Same body");
        existing.setSummary("Kept summary.");
        when(repository.findById(1L)).thenReturn(Optional.of(existing));

        Ticket updated = service.update(1L, new UpdateTicketRequest(
                "New title", "Ann", 40, " Same body ", Category.GENERAL_TREATMENT, Priority.LOW, Status.OPEN));

        assertThat(updated.getSummary()).isEqualTo("Kept summary.");
    }

    @Test
    void updateStatusChangesOnlyStatus() {
        Ticket existing = new Ticket("Title", "Body");
        existing.setPriority(Priority.URGENT);
        when(repository.findById(1L)).thenReturn(Optional.of(existing));

        Ticket updated = service.updateStatus(1L, Status.RESOLVED);

        assertThat(updated.getStatus()).isEqualTo(Status.RESOLVED);
        assertThat(updated.getPriority()).isEqualTo(Priority.URGENT);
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
