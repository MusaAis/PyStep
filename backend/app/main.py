"""PyStep: a small read-only API that serves the lessons."""
import json
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

BASE = Path(__file__).parent
FRONTEND = BASE.parent.parent / "frontend"


def load_lessons() -> list[dict]:
    lessons = json.loads((BASE / "lessons.json").read_text(encoding="utf-8"))
    practice = json.loads((BASE / "practice.json").read_text(encoding="utf-8"))
    ids = set()
    for ls in lessons:
        assert isinstance(ls["quiz"], list) and ls["quiz"], f"lesson {ls['id']} needs at least one quiz question"
        for n, q in enumerate(ls["quiz"] + ls.get("review", []), 1):
            assert len(q["options"]) >= 2, f"lesson {ls['id']} question {n} needs 2+ options"
            assert len(set(q["options"])) == len(q["options"]), f"lesson {ls['id']} question {n} repeats an option"
            assert 0 <= q["answer"] < len(q["options"]), f"bad answer index in lesson {ls['id']} question {n}"
        assert ls["id"] not in ids, f"duplicate lesson id {ls['id']}"
        ids.add(ls["id"])
        p = practice[ls["id"]]  # every lesson needs a hands-on task
        assert p["checks"] and all({"test", "tell"} <= c.keys() for c in p["checks"]), f"bad checks in lesson {ls['id']}"
        ls["practice"] = p
    assert set(practice) == ids, "practice.json and lessons.json list different lessons"
    return lessons


def load_bugs() -> list[dict]:
    bugs = json.loads((BASE / "bugs.json").read_text(encoding="utf-8"))
    ids = set()
    for b in bugs:
        assert b["id"] not in ids, f"duplicate bug id {b['id']}"
        ids.add(b["id"])
        assert b["title"] and b["goal"], f"bug {b['id']} needs a title and a goal"
        p = b["practice"]
        assert p["starter"] and p["hint"] and p["solution"], f"bug {b['id']} needs a starter, a hint and a solution"
        assert p["checks"] and all({"test", "tell"} <= c.keys() for c in p["checks"]), f"bad checks in bug {b['id']}"
    return bugs


LESSONS = load_lessons()  # fails fast at startup if the data is broken
BUGS = load_bugs()


class SecurityHeaders(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        resp = await call_next(request)
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["Referrer-Policy"] = "no-referrer"
        return resp


def create_app(origins: list[str] | None = None, serve_frontend: bool | None = None) -> FastAPI:
    """origins: sites allowed to call the API from a browser (CORS).
    Not needed when Vercel proxies /api through a rewrite (the production setup).
    serve_frontend: also serve ../frontend at "/" for local use (env SERVE_FRONTEND=1)."""
    if serve_frontend is None:
        serve_frontend = os.getenv("SERVE_FRONTEND") == "1"
    if origins is None:
        origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
    app = FastAPI(title="PyStep API", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(SecurityHeaders)
    if origins:
        app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"], allow_headers=[])

    @app.get("/api/lessons")
    def lessons():
        return JSONResponse(LESSONS, headers={"Cache-Control": "public, max-age=300"})

    @app.get("/api/bugs")
    def bugs():
        return JSONResponse(BUGS, headers={"Cache-Control": "public, max-age=300"})

    @app.get("/healthz")
    def healthz():
        return {"status": "ok", "lessons": len(LESSONS), "bugs": len(BUGS)}

    if serve_frontend:
        app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")

    return app


app = create_app()
