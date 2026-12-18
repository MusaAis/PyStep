// Leave apiBase empty to call /api on the same site (Vercel proxies it to your server via vercel.json).
// Only set it (e.g. "https://api.yourdomain.com") if you skip the rewrite; then the backend
// needs ALLOWED_ORIGINS set to your Vercel URL, and the CSP in vercel.json must allow it.
window.PYSTEP_CONFIG = { apiBase: "" };
