// Cloudflare Pages Function — configuração do site.
// GET  /api/tema  -> { theme: "dark" | "light" }  (público: tema inicial; padrão escuro)
// POST /api/tema  -> { theme } (header X-Admin-Key) salva o tema inicial no KV COMMENTS.

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function onRequestGet({ env }) {
  let theme = "dark";
  try { if (env.COMMENTS && (await env.COMMENTS.get("cfg:theme")) === "light") theme = "light"; } catch {}
  return json({ theme });
}

export async function onRequestPost({ request, env }) {
  if (!env.COMMENTS || !env.ADMIN_KEY) return json({ error: "Não configurado" }, 503);
  if (!safeEqual(request.headers.get("X-Admin-Key") || "", env.ADMIN_KEY)) return json({ error: "Não autorizado" }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Requisição inválida." }, 400); }
  if (body.theme !== "dark" && body.theme !== "light") return json({ error: "Tema inválido." }, 400);
  await env.COMMENTS.put("cfg:theme", body.theme);
  return json({ ok: true, theme: body.theme });
}
