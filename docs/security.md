# Security

## Security model

- The API exposes two GET routes: `/api/lessons` and `/healthz`. It has no write routes and no database.
- The API ignores cross-origin browser requests unless `ALLOWED_ORIGINS` lists the origin.
- nginx serves HTTPS with a Let's Encrypt certificate that certbot renews on a timer.
- nginx limits each client address to 10 requests per second with a burst of 30.
- Vercel sends `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy` headers for every file (`frontend/vercel.json`).
- The page itself has a strict `Content-Security-Policy`: scripts, styles and requests from its own site only.
- Learner code runs in a Web Worker in the learner's browser, never on the server. Only `/runner.js` has its own policy, which also allows scripts from `cdn.jsdelivr.net` and `unsafe-eval`, because Pyodide needs both to start. The worker has no page access and no stored data.
- The Pyodide version is pinned in `runner.js`.
- `sw.js` has its own policy that allows requests to the site and to `cdn.jsdelivr.net` only. It handles GET requests for the site and for `/pyodide/` files, and ignores every other request.
- The frontend writes lesson text with `textContent`, so lesson data cannot inject markup.
- The systemd unit sets `NoNewPrivileges` and `PrivateTmp`, and restarts the service after a failure.

## Scope and limits

| Limit | What bounds it |
|-------|----------------|
| Quiz answers are part of the lesson data and a learner can read them in the browser. | The quiz is a study aid. It awards stars and nothing else. |
| The cooldown runs in the browser and a learner can skip it by editing the page. | It guides learning and does not grade. |
| Learner code can run in a loop forever. | The worker is stopped after 5 seconds and restarted. The page keeps working. |
| Lesson checks, hints and solutions are part of the lesson data and a learner can read them. | The checks are a study aid. They award a badge and nothing else. |
| The Python runtime loads from a third-party CDN. | The version is pinned. Pyodide lives in the learner's browser sandbox and cannot reach the server. |
| Progress lives in one browser's local storage and disappears when the learner clears site data. | No accounts exist, so no personal data is stored. The learner can save a progress file and load it again. A loaded file is checked and can only add lessons. |
| One server answers all requests. | systemd restarts the service. The lessons file is also in the Git repository. |
| The server public address can change if the instance is stopped. | A reserved public address in the cloud console keeps it fixed. |
| The DuckDNS name depends on a free third-party service. | The name can move to any domain by changing `server_name` and `vercel.json`. |
