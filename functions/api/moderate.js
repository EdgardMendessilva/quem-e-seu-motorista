// Cloudflare Pages Function — moderação (só o Edgard).
// Requer o segredo ADMIN_KEY (Settings > Variables and Secrets) e o KV COMMENTS.
// Header obrigatório: X-Admin-Key

import { prune } from "./comments.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function authorized(request, env) {
  return env.ADMIN_KEY && safeEqual(request.headers.get("X-Admin-Key") || "", env.ADMIN_KEY);
}

export async function onRequestGet({ request, env }) {
  if (!env.COMMENTS || !env.ADMIN_KEY) return json({ error: "Não configurado" }, 503);
  if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);
  const pending = prune((await env.COMMENTS.get("pending", "json")) || [], true);
  const approved = prune((await env.COMMENTS.get("approved", "json")) || [], false);
  await env.COMMENTS.put("pending", JSON.stringify(pending));
  await env.COMMENTS.put("approved", JSON.stringify(approved));
  return json({ pending, approved });
}

export async function onRequestPost({ request, env }) {
  if (!env.COMMENTS || !env.ADMIN_KEY) return json({ error: "Não configurado" }, 503);
  if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Requisição inválida." }, 400); }
  const { id, action } = body;

  let pending = (await env.COMMENTS.get("pending", "json")) || [];
  let approved = (await env.COMMENTS.get("approved", "json")) || [];

  if (action === "approve") {
    const item = pending.find((c) => c.id === id);
    if (!item) return json({ error: "Comentário não encontrado." }, 404);
    pending = pending.filter((c) => c.id !== id);
    approved.unshift(item);
    approved = approved.slice(0, 100);
  } else if (action === "reject") {
    pending = pending.filter((c) => c.id !== id);
  } else if (action === "delete") {
    approved = approved.filter((c) => c.id !== id);
  } else {
    return json({ error: "Ação inválida." }, 400);
  }

  await env.COMMENTS.put("pending", JSON.stringify(pending));
  await env.COMMENTS.put("approved", JSON.stringify(approved));
  return json({ ok: true });
}
