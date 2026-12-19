"""Checks a running PyStep server. Usage: python scripts/check_deploy.py https://pystep.duckdns.org

Exits with 0 when everything is fine, and 1 with a list of problems otherwise.
"""
import json
import sys
import urllib.error
import urllib.request


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch(url: str, headers: dict | None = None):
    req = urllib.request.Request(url, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=10) as res:
            return res.status, res.headers, res.read()
    except urllib.error.HTTPError as e:
        return e.code, e.headers, e.read()


def check(base: str) -> list[str]:
    base = base.rstrip("/")
    problems = []

    def need(ok: bool, text: str):
        if not ok:
            problems.append(text)

    status, _, body = fetch(base + "/healthz")
    health = json.loads(body) if status == 200 else {}
    need(status == 200 and health.get("status") == "ok", "/healthz does not answer ok")

    status, headers, body = fetch(base + "/api/lessons")
    lessons = json.loads(body) if status == 200 else []
    need(status == 200 and len(lessons) > 0, "/api/lessons does not return lessons")
    need(len(lessons) == health.get("lessons"), "/healthz and /api/lessons disagree about the lesson count")
    need(headers.get("X-Content-Type-Options") == "nosniff", "the nosniff header is missing")
    need("Referrer-Policy" in headers, "the Referrer-Policy header is missing")

    status, _, body = fetch(base + "/api/bugs")
    need(status == 200 and len(json.loads(body)) == health.get("bugs"), "/api/bugs does not match /healthz")

    for path in ("/docs", "/openapi.json", "/redoc"):
        need(fetch(base + path)[0] == 404, f"{path} should not be public")

    _, headers, _ = fetch(base + "/api/lessons", {"Origin": "https://evil.example"})
    need("Access-Control-Allow-Origin" not in headers, "a stranger's website is allowed to call the API")

    if base.startswith("https://"):
        _, headers, _ = fetch(base + "/healthz")
        need("Strict-Transport-Security" in headers, "the HTTPS site does not send Strict-Transport-Security")
        http = "http://" + base[len("https://"):]
        try:
            urllib.request.build_opener(NoRedirect).open(http + "/healthz", timeout=10)
            need(False, "plain http answers instead of sending people to https")
        except urllib.error.HTTPError as e:
            where = str(e.headers.get("Location", ""))
            need(e.code in (301, 308) and where.startswith("https://"), "plain http does not redirect to https")
    return problems


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__)
        return 2
    problems = check(argv[1])
    for p in problems:
        print("PROBLEM:", p)
    print("all checks passed" if not problems else f"{len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
