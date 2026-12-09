// Cloudflare Pages Function — currículo em PDF.
// GET  /api/curriculo          -> baixa o PDF (público); 404 se não houver
// GET  /api/curriculo?info     -> { exists, size, ts } (público)
// PUT  /api/curriculo          -> envia/substitui o PDF (header X-Admin-Key, corpo = bytes do PDF)
// DELETE /api/curriculo        -> apaga o PDF (header X-Admin-Key)
// Guarda no KV COMMENTS (chaves "cv" e "cv:meta").

const MAX = 5 * 1024 * 1024;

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
const authorized = (request, env) =>
  env.ADMIN_KEY && safeEqual(request.headers.get("X-Admin-Key") || "", env.ADMIN_KEY);

export async function onRequestGet({ request, env }) {
  if (!env.COMMENTS) return json({ exists: false }, 404);
  const url = new URL(request.url);
  const meta = await env.COMMENTS.get("cv:meta", "json");
  if (url.searchParams.has("info")) {
    return json(meta ? { exists: true, size: meta.size, ts: meta.ts } : { exists: false });
  }
  const buf = meta ? await env.COMMENTS.get("cv", "arrayBuffer") : null;
  if (!buf) return json({ error: "Currículo indisponível." }, 404);
  return new Response(buf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="edgard-mendes.pdf"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function onRequestPut({ request, env }) {
  if (!env.COMMENTS || !env.ADMIN_KEY) return json({ error: "Não configurado" }, 503);
  if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > MAX) return json({ error: "Arquivo maior que 5 MB." }, 413);
  const buf = await request.arrayBuffer();
  if (buf.byteLength === 0 || buf.byteLength > MAX) return json({ error: "Arquivo vazio ou maior que 5 MB." }, 413);
  const head = new TextDecoder().decode(new Uint8Array(buf, 0, 5));
  if (head !== "%PDF-") return json({ error: "O arquivo precisa ser um PDF." }, 400);
  await env.COMMENTS.put("cv", buf);
  await env.COMMENTS.put("cv:meta", JSON.stringify({ size: buf.byteLength, ts: Date.now() }));
  return json({ ok: true, size: buf.byteLength });
}

export async function onRequestDelete({ request, env }) {
  if (!env.COMMENTS || !env.ADMIN_KEY) return json({ error: "Não configurado" }, 503);
  if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);
  await env.COMMENTS.delete("cv");
  await env.COMMENTS.delete("cv:meta");
  return json({ ok: true });
}
