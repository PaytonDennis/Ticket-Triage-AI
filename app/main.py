"""Entry point: creates the FastAPI app and plugs in the routers.

Run the server from the project root with:
    uvicorn app.main:app --reload
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import tickets

# The Vite dev server. The browser blocks the frontend's requests to this API
# unless the API says this origin is allowed.
FRONTEND_ORIGINS = ["http://localhost:5173"]


def create_app() -> FastAPI:
    app = FastAPI(title="Ticket Triage AI")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=FRONTEND_ORIGINS,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(tickets.router)
    return app


app = create_app()
