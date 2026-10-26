from pydantic import BaseModel
from fastapi import FastAPI, APIRouter
from fastapi.middleware.cors import CORSMiddleware

class TicketIn(BaseModel):
    subject: str

class Ticket(BaseModel):
    id: int
    subject: str


# ===== REPOSITORY =====
_tickets: list[Ticket] = []
_next_id = 1

def find_all() -> list[Ticket]:
    return _tickets

def save(subject: str) -> Ticket:
    global _next_id
    ticket = Ticket(id=_next_id, subject=subject)
    _next_id += 1
    _tickets.append(ticket)
    return ticket

def delete_by_id(ticket_id: int) -> None:
    global _tickets
    _tickets = [t for t in _tickets if t.id != ticket_id]


# ===== SERVICE =====
def get_all_tickets() -> list[Ticket]:
    return find_all()

def add_ticket(subject: str) -> Ticket:
    return save(subject.strip())

def delete_ticket(ticket_id: int) -> None:
    delete_by_id(ticket_id)


# ===== CONTROLLER =====
router = APIRouter(prefix="/api/tickets")

@router.get("")
def get_all() -> list[Ticket]:
    return get_all_tickets()

@router.post("")
def create(data: TicketIn) -> Ticket:
    return add_ticket(data.subject)

@router.delete("/{ticket_id}", status_code=204)
def remove(ticket_id: int):
    delete_ticket(ticket_id)


app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)