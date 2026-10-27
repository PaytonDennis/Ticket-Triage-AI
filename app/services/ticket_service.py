"""Business logic for tickets.

The service sits between the routes and the repository. It owns the rules
(for example "you can't delete a ticket that doesn't exist") and knows nothing
about HTTP: it raises plain Python exceptions, and the router decides which
status code each one becomes. That way the same service can be reused from
somewhere that isn't a web request, like the eval script.
"""

from app.repositories.ticket_repository import InMemoryTicketRepository
from app.schemas import Ticket, TicketCreate


class TicketNotFoundError(Exception):
    """Raised when a ticket id doesn't match any stored ticket."""

    def __init__(self, ticket_id: int) -> None:
        super().__init__(f"Ticket {ticket_id} not found")
        self.ticket_id = ticket_id


class TicketService:
    def __init__(self, repository: InMemoryTicketRepository) -> None:
        # The repository is passed in rather than created here, so tests
        # (and later a SQLite version) can hand in a different one.
        self._repository = repository

    def list_tickets(self) -> list[Ticket]:
        return self._repository.list_all()

    def get_ticket(self, ticket_id: int) -> Ticket:
        ticket = self._repository.get(ticket_id)
        if ticket is None:
            raise TicketNotFoundError(ticket_id)
        return ticket

    def create_ticket(self, data: TicketCreate) -> Ticket:
        return self._repository.add(data.subject)

    def delete_ticket(self, ticket_id: int) -> None:
        was_deleted = self._repository.delete(ticket_id)
        if not was_deleted:
            raise TicketNotFoundError(ticket_id)
