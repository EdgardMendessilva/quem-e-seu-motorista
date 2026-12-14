// Cloudflare Pages Function — contador de acessos (sem cookie, sem IP).
// POST /api/visita  { o: "qr" }  -> soma 1 no dia (e no contador do QR, se o="qr")
// GET  /api/visita  (header X-Admin-Key) -> { dias: [{ d, v, q }], total_v, total_q }
// Contagem aproximada: o KV não é atômico, então acessos simultâneos podem se perder.

import { avisar } from "../_lib/bordo.js";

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

// Data no fuso de São Paulo (UTC-3), formato AAAA-MM-DD.
function dia(offset = 0) {
  const t = new Date(Date.now() - 3 * 3600 * 1000 - offset * 86400000);
  return t.toISOString().slice(0, 10);
}

async function soma(kv, chave, ttl) {
  const n = parseInt((await kv.get(chave)) || "0", 10) || 0;
  await kv.put(chave, String(n + 1), ttl ? { expirationTtl: ttl } : undefined);
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.COMMENTS) return json({ ok: false }, 503);
  const origem = request.headers.get("Origin");
  if (origem && new URL(origem).host !== new URL(request.url).host) return json({ ok: false }, 403);
  let qr = false, orig = "";
  try { orig = String((await request.json()).o || ""); qr = orig === "qr"; } catch {}
  const d = dia();
  try {
    await soma(env.COMMENTS, "v:" + d, 60 * 86400);
    await soma(env.COMMENTS, "t:v");
    if (qr) {
      await soma(env.COMMENTS, "q:" + d, 60 * 86400);
      await soma(env.COMMENTS, "t:q");
    }
  } catch {}
  // aviso no celular do Edgard: QR escaneado ou página do passageiro aberta (no máximo 1 por minuto)
  if ((qr || orig === "bordo") && waitUntil) {
    try {
      if (!(await env.COMMENTS.get("ntfy:thr"))) {
        await env.COMMENTS.put("ntfy:thr", "1", { expirationTtl: 60 });
        waitUntil(avisar(env, qr ? "Passageiro acessou (QR)" : "Passageiro abriu a rádio", "Alguém acabou de abrir o seu site. Se mudou de passageiro, troque o login da TV."));
      }
    } catch {}
  }
  return json({ ok: true });
}

export async function onRequestGet({ request, env }) {
  if (!env.COMMENTS || !env.ADMIN_KEY) return json({ error: "Não configurado" }, 503);
  if (!safeEqual(request.headers.get("X-Admin-Key") || "", env.ADMIN_KEY)) return json({ error: "Não autorizado" }, 401);
  const datas = Array.from({ length: 14 }, (_, i) => dia(i));
  const num = async (k) => parseInt((await env.COMMENTS.get(k)) || "0", 10) || 0;
  const dias = await Promise.all(datas.map(async (d) => ({ d, v: await num("v:" + d), q: await num("q:" + d) })));
  return json({ dias, total_v: await num("t:v"), total_q: await num("t:q") });
}
