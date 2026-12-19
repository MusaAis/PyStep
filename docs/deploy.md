# Deploying PyStep

PyStep has two parts: the pages (Vercel) and the small API (an Oracle Cloud Ubuntu server). The pages call `/api/...` on Vercel, and Vercel forwards those calls to the server. These steps set up the server.

## 1. Server

1. In Oracle Cloud, give the machine a **reserved public IP** so the address never changes after a restart.
2. Open ports 80 and 443 in the cloud network rules and in the machine's firewall.
3. Point your DuckDNS name (`pystep.duckdns.org`) at that IP.

## 2. The API

```bash
sudo apt update && sudo apt install -y python3-venv nginx certbot python3-certbot-nginx git
git clone https://github.com/musaais/pystep ~/PyStep
cd ~/PyStep/backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.lock
```

`requirements.lock` has the exact versions the tests ran with. Use `requirements.txt` when you want to upgrade on purpose, then run the tests and refresh the lock file.

## 3. Run it as a service

```bash
sudo cp deploy/pystep.service /etc/systemd/system/pystep.service
sudo systemctl daemon-reload
sudo systemctl enable --now pystep
curl http://127.0.0.1:8006/healthz
```

If your user or folder is not `ubuntu` and `/home/ubuntu/PyStep`, change `User`, `WorkingDirectory` and `ExecStart` in the service file first. The service is allowed to read its own folder and nothing else (`ProtectSystem=strict`, `ProtectHome=read-only`).

## 4. nginx and HTTPS

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/pystep
sudo ln -s /etc/nginx/sites-available/pystep /etc/nginx/sites-enabled/pystep
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d pystep.duckdns.org
```

Certbot adds the HTTPS part and renews the certificate on its own. `deploy/nginx.https.conf` shows what the finished file looks like, including the redirect from http to https and the `Strict-Transport-Security` header. Check that renewal works with `sudo certbot renew --dry-run`.

## 5. Check it

From any computer with the repo:

```bash
python scripts/check_deploy.py https://pystep.duckdns.org
```

It checks that `/healthz`, the lessons and the bugs answer, that the security headers are there, that the interactive API docs are not public, that no other website may call the API, and that http redirects to https. It prints `all checks passed` or lists the problems.

## 6. Updating

```bash
cd ~/PyStep && git pull
backend/.venv/bin/pip install -r backend/requirements.lock
sudo systemctl restart pystep
python scripts/check_deploy.py https://pystep.duckdns.org
```

The lessons are read when the service starts, so a content change needs the restart. If you changed a page file under `frontend/`, change `VERSION` in `frontend/sw.js` too, so learners who saved the site for offline use get the new files.

## 7. Vercel

`frontend/vercel.json` sends `/api/*` to the server. If the server address changes, change it there.

## If something breaks

| Sign | Look at |
|------|---------|
| The site loads but lessons do not | `sudo systemctl status pystep` and `sudo journalctl -u pystep -n 50` |
| Error 502 | The service is down. Restart it. |
| Error 429 | The rate limit in nginx was hit. It allows 10 requests a second per visitor, with a burst of 30. |
| Certificate warning | `sudo certbot renew --dry-run`, and check the DuckDNS address points to the server |
