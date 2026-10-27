"""API tests: send real HTTP requests to the app through FastAPI's TestClient."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_ticket_repository
from app.main import app
from app.repositories.ticket_repository import InMemoryTicketRepository


@pytest.fixture
def client() -> Iterator[TestClient]:
    # Give each test its own empty repository so tests can't affect each other.
    repository = InMemoryTicketRepository()
    app.dependency_overrides[get_ticket_repository] = lambda: repository
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_create_then_list(client: TestClient) -> None:
    response = client.post("/api/tickets", json={"subject": "  Meter shows E3  "})

    assert response.status_code == 201
    assert response.json() == {"id": 1, "subject": "Meter shows E3"}
    assert client.get("/api/tickets").json() == [{"id": 1, "subject": "Meter shows E3"}]


def test_create_rejects_blank_subject(client: TestClient) -> None:
    response = client.post("/api/tickets", json={"subject": "   "})

    assert response.status_code == 422


def test_get_missing_ticket_returns_404(client: TestClient) -> None:
    response = client.get("/api/tickets/999")

    assert response.status_code == 404


def test_delete_ticket(client: TestClient) -> None:
    client.post("/api/tickets", json={"subject": "Charged twice"})

    assert client.delete("/api/tickets/1").status_code == 204
    assert client.delete("/api/tickets/1").status_code == 404
