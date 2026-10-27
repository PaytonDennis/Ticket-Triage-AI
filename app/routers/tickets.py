"""HTTP routes for tickets.

Each route does three things only: read the request, call the service, and
translate the result (or a service exception) into an HTTP response. No
business rules live here.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.dependencies import get_ticket_service
from app.schemas import Ticket, TicketCreate
from app.services.ticket_service import TicketNotFoundError, TicketService

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

# Shorthand so each route signature stays readable.
TicketServiceDep = Annotated[TicketService, Depends(get_ticket_service)]


@router.get("")
def list_tickets(service: TicketServiceDep) -> list[Ticket]:
    return service.list_tickets()


@router.get("/{ticket_id}")
def get_ticket(ticket_id: int, service: TicketServiceDep) -> Ticket:
    try:
        return service.get_ticket(ticket_id)
    except TicketNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error


@router.post("", status_code=status.HTTP_201_CREATED)
def create_ticket(data: TicketCreate, service: TicketServiceDep) -> Ticket:
    return service.create_ticket(data)


@router.delete("/{ticket_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ticket(ticket_id: int, service: TicketServiceDep) -> None:
    try:
        service.delete_ticket(ticket_id)
    except TicketNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
