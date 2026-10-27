"""Wiring: builds each layer's objects and hands them to the routes.

FastAPI calls these functions for us through Depends(). Routes never create
their own service or repository, which means tests can replace the repository
with a fresh one using app.dependency_overrides.
"""

from typing import Annotated

from fastapi import Depends

from app.repositories.ticket_repository import InMemoryTicketRepository
from app.services.ticket_service import TicketService

# One shared instance: in-memory data has to outlive a single request.
_ticket_repository = InMemoryTicketRepository()


def get_ticket_repository() -> InMemoryTicketRepository:
    return _ticket_repository


def get_ticket_service(
    repository: Annotated[InMemoryTicketRepository, Depends(get_ticket_repository)],
) -> TicketService:
    return TicketService(repository)
