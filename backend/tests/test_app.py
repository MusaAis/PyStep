from app.main import BUGS, LESSONS, create_app
from fastapi.testclient import TestClient

c = TestClient(create_app(origins=[], serve_frontend=False))


def test_health():
    r = c.get("/healthz")
    assert r.status_code == 200 and r.json()["lessons"] == len(LESSONS) == 17


def test_lessons_shape_and_unique_ids():
    data = c.get("/api/lessons").json()
    assert len(data) == 17 and len({x["id"] for x in data}) == 17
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


def _all_questions(ls):
    return ls["quiz"] + ls.get("review", [])


def test_right_answers_are_spread_across_positions():
    spots = [q["answer"] for ls in LESSONS for q in _all_questions(ls)]
    for pos in set(spots):
        assert spots.count(pos) <= len(spots) * 0.5, f"too many right answers at position {pos}"
    assert len(set(spots)) >= 3


def test_right_answer_is_not_a_giveaway_by_length():
    longest = sum(
        all(len(q["options"][q["answer"]]) > len(o) for j, o in enumerate(q["options"]) if j != q["answer"])
        for ls in LESSONS for q in _all_questions(ls)
    )
    total = sum(len(_all_questions(ls)) for ls in LESSONS)
    assert longest <= total * 0.4, f"the right answer is the longest in {longest} of {total} questions"


def test_bugs_are_served():
    data = c.get("/api/bugs").json()
    assert len(data) == len(BUGS) >= 10
    assert all({"id", "title", "goal", "practice"} <= b.keys() and b["practice"]["starter"] for b in data)
    assert c.get("/healthz").json()["bugs"] == len(BUGS)


def test_review_only_questions_are_valid_and_come_with_the_lessons():
    extra = [(ls["id"], q) for ls in LESSONS for q in ls.get("review", [])]
    assert len(extra) >= 10
    for lesson_id, q in extra:
        assert q["question"] and q["success"], lesson_id
        assert 0 <= q["answer"] < len(q["options"]) and len(set(q["options"])) == len(q["options"]), lesson_id
    assert len({q["question"] for ls in LESSONS for q in _all_questions(ls)}) == sum(len(_all_questions(ls)) for ls in LESSONS)
