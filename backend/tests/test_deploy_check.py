import importlib.util
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("check_deploy", ROOT / "scripts" / "check_deploy.py")
check_deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_deploy)


@pytest.fixture(scope="module")
def server():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=ROOT / "backend", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    for _ in range(50):
        try:
            urllib.request.urlopen(base + "/healthz", timeout=1)
            break
        except OSError:
            time.sleep(0.1)
    yield base
    proc.terminate()
    proc.wait(timeout=5)


def test_a_healthy_server_passes_every_check(server):
    assert check_deploy.check(server) == []
    assert check_deploy.main(["check_deploy.py", server]) == 0


def test_a_dead_address_is_reported_not_crashed():
    with pytest.raises(OSError):
        check_deploy.check("http://127.0.0.1:9")


def test_usage_is_shown_without_an_address():
    assert check_deploy.main(["check_deploy.py"]) == 2


def test_service_file_has_the_hardening_options():
    text = (ROOT / "backend/deploy/pystep.service").read_text()
    options = ("NoNewPrivileges=true", "ProtectSystem=strict", "ProtectHome=read-only", "PrivateDevices=true", "CapabilityBoundingSet=")
    for option in options:
        assert option in text


def test_requirements_are_pinned_exactly():
    for name in ("requirements.txt", "requirements-dev.txt", "requirements.lock"):
        for line in (ROOT / "backend" / name).read_text().splitlines():
            if line.strip() and not line.startswith(("#", "-r")):
                assert "==" in line, f"{name}: {line} is not pinned"
