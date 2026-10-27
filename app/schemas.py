"""Pydantic models (Ticket, TriageResult, etc.).

These are the shapes of data that cross layer boundaries. Every layer imports
from here, so this module must not import from any other app module.
"""

from typing import Annotated

from pydantic import BaseModel, StringConstraints

# Leading/trailing spaces are trimmed first, so "   " counts as empty and is rejected.
TicketSubject = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
]


class TicketCreate(BaseModel):
    """Request body for creating a ticket. The client never chooses the id."""

    subject: TicketSubject


class Ticket(BaseModel):
    """A stored ticket, as returned by the API."""

    id: int
    subject: str
