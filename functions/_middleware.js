// Cloudflare Pages — middleware global.
// 1) Serve o painel de moderação num caminho secreto (variável ADMIN_PATH, fora do repositório).
// 2) Bloqueia (403) caminhos que scanners e pentesters costumam testar.

import { retorno } from "./_lib/radio.js";

const QUIPS = ["Boa, tenta a próxima!", "Quase. Tenta outra!", "Bela tentativa. Próxima!"];

const EXACT = new Set([
  "/home", "/pages", "/back-office", "/backoffice", "/back_office", "/admin", "/administrator", "/adm",
  "/login", "/signin", "/sign-in", "/logon", "/auth", "/dashboard", "/painel", "/console", "/manager",
  "/manage", "/panel", "/cpanel", "/control", "/controlpanel", "/webadmin", "/sysadmin", "/root", "/user",
  "/users", "/account", "/accounts", "/profile", "/portal", "/intranet", "/internal", "/private", "/secret",
  "/secrets", "/staging", "/dev", "/test", "/tests", "/debug", "/status", "/health", "/metrics", "/trace",
  "/config", "/config.json", "/config.php", "/config.yml", "/config.yaml", "/configuration", "/settings",
  "/setup", "/install", "/installer", "/upgrade", "/update", "/backup", "/backups", "/backup.zip",
  "/backup.sql", "/db", "/database", "/db.sql", "/dump.sql", "/dump", "/sql", "/data", "/export", "/logs",
  "/log", "/error_log", "/phpinfo.php", "/info.php", "/test.php", "/shell.php", "/cmd.php", "/upload",
  "/uploads", "/files", "/file", "/download", "/tmp", "/temp", "/old", "/new", "/bak",
  "/server-status", "/server-info", "/swagger", "/swagger-ui", "/swagger.json", "/api-docs", "/openapi.json",
  "/graphql", "/graphiql", "/actuator", "/jenkins", "/solr", "/jmx-console", "/manager/html",
  "/adminer", "/adminer.php", "/pma", "/mysql", "/phpmyadmin", "/package.json", "/package-lock.json",
  "/composer.json", "/composer.lock", "/docker-compose.yml", "/dockerfile", "/.dockerenv", "/id_rsa",
  "/api/admin", "/api/users", "/api/user", "/api/login", "/api/auth", "/api/config", "/api/v1", "/api/v2",
  "/api/debug", "/api/internal", "/api/export", "/api/backup", "/api/keys", "/api/token", "/api/tokens",
  "/xmlrpc.php", "/readme.html", "/license.txt", "/web.config", "/htaccess", "/robots.txt.bak",
  "/sitemap.xml.gz", "/crossdomain.xml", "/.htaccess", "/.htpasswd", "/.ds_store", "/.bash_history",
  "/.ssh", "/.aws", "/.npmrc", "/.vscode", "/.idea",
]);

const PREFIXES = [
  "/wp-", "/wordpress", "/.git", "/.env", "/.svn", "/.hg", "/cgi-bin", "/phpmyadmin", "/node_modules",
  "/vendor", "/actuator", "/admin-ui", "/admin/", "/administrator/", "/back-office/", "/backoffice/",
  "/joomla", "/drupal", "/magento", "/typo3", "/boaform", "/hudson", "/.well-known/../",
];

const BLOCK_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; style-src 'self'; font-src 'self'; script-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
};

function blocked() {
  const quip = QUIPS[Math.floor(Math.random() * QUIPS.length)];
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Hei!</title><script src="/boot.js"></script><link rel="stylesheet" href="/style.css"></head>
<body data-trap><main class="wrap blocked"><div class="big" aria-hidden="true">🕵️</div>
<h1>Hei!<br>O que você quer aqui?</h1><p class="quip">${quip}</p>
<p class="hint">403 · acesso bloqueado</p></main><script src="/blocked.js" defer></script></body></html>`;
  return new Response(html, { status: 403, headers: BLOCK_HEADERS });
}

async function serveAsset(env, url, assetPath) {
  const r = await env.ASSETS.fetch(new Request(new URL(assetPath, url.origin)));
  const h = new Headers(r.headers);
  h.set("Cache-Control", "no-store");
  h.set("X-Robots-Tag", "noindex, nofollow");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "no-referrer");
  h.set("X-Frame-Options", "DENY");
  h.set("Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://i.scdn.co data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  return new Response(r.body, { status: r.status, headers: h });
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const p = (url.pathname.toLowerCase().replace(/\/+$/, "")) || "/";

  // painel secreto (caminho vem do segredo ADMIN_PATH; mínimo 12 caracteres)
  const ap = (env.ADMIN_PATH || "").replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
  if (ap.length >= 12) {
    const base = "/" + ap;
    if (p === base) {
      if (!url.pathname.endsWith("/")) return Response.redirect(url.origin + url.pathname + "/", 308);
      return serveAsset(env, url, "/admin-ui/");
    }
    if (p === base + "/spotify") return retorno(env, url);
    if (p === base + "/admin.js") return serveAsset(env, url, "/admin-ui/admin.js");
    const PWA = { "/admin.css": "admin.css", "/pwa.js": "pwa.js", "/sw.js": "sw.js", "/manifest.webmanifest": "manifest.webmanifest",
      "/icon-180.png": "icon-180.png", "/icon-192.png": "icon-192.png", "/icon-512.png": "icon-512.png" };
    const f = PWA[p.slice(base.length)];
    if (p.startsWith(base + "/") && f) return serveAsset(env, url, "/admin-ui/" + f);
  }

  if (EXACT.has(p) || PREFIXES.some((x) => p.startsWith(x))) return blocked();
  return next();
}
