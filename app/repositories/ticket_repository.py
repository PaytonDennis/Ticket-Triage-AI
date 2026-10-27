"""Storage for tickets.

Right now tickets live in a Python dict in memory. Later (Stage 5) this becomes
SQLite. Because the service only calls the methods below, that swap won't touch
the service or the routes.
"""

from app.schemas import Ticket


class InMemoryTicketRepository:
    """Keeps tickets in memory. All data is lost when the server restarts."""

    def __init__(self) -> None:
        # Keyed by id so get and delete are a direct lookup, not a scan of a list.
        self._tickets: dict[int, Ticket] = {}
        self._next_id = 1

    def list_all(self) -> list[Ticket]:
        return list(self._tickets.values())

    def get(self, ticket_id: int) -> Ticket | None:
        return self._tickets.get(ticket_id)

    def add(self, subject: str) -> Ticket:
        ticket = Ticket(id=self._next_id, subject=subject)
        self._tickets[ticket.id] = ticket
        self._next_id += 1
        return ticket

    def delete(self, ticket_id: int) -> bool:
        """Remove a ticket. Returns False if no ticket had that id."""
        if ticket_id not in self._tickets:
            return False
        del self._tickets[ticket_id]
        return True
