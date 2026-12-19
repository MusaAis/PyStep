from fastapi.testclient import TestClient
from app.main import create_app, LESSONS, BUGS

c = TestClient(create_app(origins=[], serve_frontend=False))


def test_health():
    r = c.get("/healthz")
    assert r.status_code == 200 and r.json()["lessons"] == len(LESSONS) == 13


def test_lessons_shape_and_unique_ids():
    data = c.get("/api/lessons").json()
    assert len(data) == 13 and len({l["id"] for l in data}) == 13
    for ls in data:
        assert {"id", "emoji", "title", "story", "code", "output", "remember", "challenge", "quiz", "practice"} <= ls.keys()
        assert len(ls["quiz"]) >= 3
        for q in ls["quiz"]:
            assert 0 <= q["answer"] < len(q["options"]) and len(set(q["options"])) == len(q["options"])


def test_no_cors_by_default_and_no_docs():
    r = c.get("/api/lessons", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in r.headers
    assert c.get("/docs").status_code == 404


def test_cors_only_for_allowed_origin():
    c2 = TestClient(create_app(origins=["https://pystep.vercel.app"], serve_frontend=False))
    ok = c2.get("/api/lessons", headers={"Origin": "https://pystep.vercel.app"})
    bad = c2.get("/api/lessons", headers={"Origin": "https://evil.example"})
    assert ok.headers["access-control-allow-origin"] == "https://pystep.vercel.app"
    assert "access-control-allow-origin" not in bad.headers


def test_frontend_is_not_served_unless_enabled():
    assert c.get("/").status_code == 404


def test_frontend_served_for_local_use():
    c3 = TestClient(create_app(origins=[], serve_frontend=True))
    r = c3.get("/")
    assert r.status_code == 200 and "PyStep" in r.text
    assert c3.get("/api/lessons").status_code == 200
    assert c3.get("/app.js").status_code == 200
    assert all(c3.get(f"/{f}").status_code == 200 for f in ("runner.py", "runner.js", "pyrun.js"))


def test_right_answers_are_spread_across_positions():
    spots = [q["answer"] for ls in LESSONS for q in ls["quiz"]]
    for pos in set(spots):
        assert spots.count(pos) <= len(spots) * 0.5, f"too many right answers at position {pos}"
    assert len(set(spots)) >= 3


def test_right_answer_is_not_always_the_longest():
    longest = sum(
        len(q["options"][q["answer"]]) == max(len(o) for o in q["options"])
        for ls in LESSONS for q in ls["quiz"]
    )
    total = sum(len(ls["quiz"]) for ls in LESSONS)
    assert longest <= total * 0.7


def test_bugs_are_served():
    data = c.get("/api/bugs").json()
    assert len(data) == len(BUGS) >= 10
    assert all({"id", "title", "goal", "practice"} <= b.keys() and b["practice"]["starter"] for b in data)
    assert c.get("/healthz").json()["bugs"] == len(BUGS)
