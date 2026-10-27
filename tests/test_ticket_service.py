"""Unit tests for the service layer. No HTTP involved: we call the service directly."""

import pytest

from app.repositories.ticket_repository import InMemoryTicketRepository
from app.schemas import TicketCreate
from app.services.ticket_service import TicketNotFoundError, TicketService


@pytest.fixture
def service() -> TicketService:
    return TicketService(InMemoryTicketRepository())


def test_create_ticket_assigns_increasing_ids(service: TicketService) -> None:
    first = service.create_ticket(TicketCreate(subject="Meter shows E3"))
    second = service.create_ticket(TicketCreate(subject="Charged twice"))

    assert first.id == 1
    assert second.id == 2
    assert service.list_tickets() == [first, second]


def test_get_missing_ticket_raises(service: TicketService) -> None:
    with pytest.raises(TicketNotFoundError):
        service.get_ticket(999)


def test_delete_removes_ticket(service: TicketService) -> None:
    ticket = service.create_ticket(TicketCreate(subject="Meter shows E3"))

    service.delete_ticket(ticket.id)

    assert service.list_tickets() == []


def test_delete_missing_ticket_raises(service: TicketService) -> None:
    with pytest.raises(TicketNotFoundError):
        service.delete_ticket(999)
