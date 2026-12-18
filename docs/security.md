# Security

## Security model

- The API exposes two GET routes: `/api/lessons` and `/healthz`. It has no write routes and no database.
- The API ignores cross-origin browser requests unless `ALLOWED_ORIGINS` lists the origin.
- nginx serves HTTPS with a Let's Encrypt certificate that certbot renews on a timer.
- nginx limits each client address to 10 requests per second with a burst of 30.
- Vercel sends `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy` headers (`frontend/vercel.json`).
- The frontend writes lesson text with `textContent`, so lesson data cannot inject markup.
- The systemd unit sets `NoNewPrivileges` and `PrivateTmp`, and restarts the service after a failure.

## Scope and limits

| Limit | What bounds it |
|-------|----------------|
| Quiz answers are part of the lesson data and a learner can read them in the browser. | The quiz is a study aid. It awards stars and nothing else. |
| The cooldown runs in the browser and a learner can skip it by editing the page. | It guides learning and does not grade. |
| Progress lives in one browser's local storage and disappears when the learner clears site data. | No accounts exist, so no personal data is stored. |
| One server answers all requests. | systemd restarts the service. The lessons file is also in the Git repository. |
| The server public address can change if the instance is stopped. | A reserved public address in the cloud console keeps it fixed. |
| The DuckDNS name depends on a free third-party service. | The name can move to any domain by changing `server_name` and `vercel.json`. |
