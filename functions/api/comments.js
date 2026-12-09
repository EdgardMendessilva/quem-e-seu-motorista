// Cloudflare Pages Function — comentários públicos, com moderação.
// GET  /api/comments  -> só comentários APROVADOS, só campos públicos (id, name, text, ts)
// POST /api/comments  -> entra na fila; registra metadados de segurança (visíveis só no /admin)
// Requer KV namespace COMMENTS.

const MAX_TEXT = 300, MAX_NAME = 40, MAX_CONTACT = 80, MAX_PENDING = 50;
const META_TTL_MS = 90 * 24 * 3600 * 1000;      // metadados apagados após 90 dias
const PENDING_TTL_MS = 30 * 24 * 3600 * 1000;   // pendentes não moderados somem em 30 dias

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

export function prune(list, isPending) {
  const now = Date.now();
  return list
    .filter((c) => !(isPending && now - c.ts > PENDING_TTL_MS))
    .map((c) => {
      if (c.meta && now - c.ts > META_TTL_MS) { const { meta, contact, ...rest } = c; return rest; }
      return c;
    });
}

export async function onRequestGet({ env }) {
  if (!env.COMMENTS) return json({ error: "KV não configurado" }, 503);
  const approved = (await env.COMMENTS.get("approved", "json")) || [];
  return json(approved.slice(0, 50).map(({ id, name, text, ts }) => ({ id, name, text, ts })));
}

export async function onRequestPost({ request, env }) {
  if (!env.COMMENTS) return json({ error: "KV não configurado" }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Requisição inválida." }, 400); }
  if (body.website) return json({ ok: true, pending: true }); // honeypot anti-robô
  if (body.consent !== true) return json({ error: "É preciso concordar com o registro de segurança." }, 400);

  const name = String(body.name || "").trim().slice(0, MAX_NAME) || "Anônimo";
  const contact = String(body.contact || "").trim().slice(0, MAX_CONTACT);
  const text = String(body.text || "").trim().slice(0, MAX_TEXT);
  if (text.length < 2) return json({ error: "Escreva um comentário." }, 400);

  const ip = request.headers.get("CF-Connecting-IP") || "desconhecido";
  const rl = "rl:" + ip;
  if (await env.COMMENTS.get(rl)) return json({ error: "Aguarde um minuto para comentar de novo." }, 429);
  await env.COMMENTS.put(rl, "1", { expirationTtl: 60 });

  let pending = prune((await env.COMMENTS.get("pending", "json")) || [], true);
  if (pending.length >= MAX_PENDING) return json({ error: "Muitos comentários aguardando. Tente mais tarde." }, 429);

  pending.push({
    id: crypto.randomUUID(), name, text, ts: Date.now(),
    contact: contact || undefined,
    meta: {
      ip,
      country: (request.cf && request.cf.country) || "?",
      ua: (request.headers.get("User-Agent") || "").slice(0, 200),
    },
  });
  await env.COMMENTS.put("pending", JSON.stringify(pending));
  return json({ ok: true, pending: true });
}
