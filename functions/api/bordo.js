// Cloudflare Pages Function — Rádio a bordo (público, com cadastro e sessão curta).
// O token da sessão vai no cabeçalho X-Bordo. Nada de cookies.
import { configurado } from "../_lib/radio.js";
import { estadoPublico, entrar, buscarPassageiro, pedir, sair, canaisTv, avisar } from "../_lib/bordo.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
const resp = (r) => (r.erro ? json({ error: r.erro }, r.status || 400) : json(r));

export async function onRequestGet({ request, env }) {
  if (!env.COMMENTS) return json({ error: "Indisponível" }, 503);
  return json(await estadoPublico(env, request.headers.get("X-Bordo") || ""));
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.COMMENTS) return json({ error: "Indisponível" }, 503);
  const origem = request.headers.get("Origin");
  if (origem && new URL(origem).host !== new URL(request.url).host) return json({ error: "Origem não permitida" }, 403);
  let b = {};
  try { b = await request.json(); } catch {}
  const tok = request.headers.get("X-Bordo") || "";
  if (b.acao === "entrar") {
    const r = await entrar(env, request, b);
    if (r.ok && waitUntil) waitUntil(avisar(env, "Novo passageiro a bordo", "Alguém acabou de liberar o acesso. Se mudou de passageiro, troque o login da TV."));
    return resp(r);
  }
  if (b.acao === "sair") return resp(await sair(env, tok));
  if (b.acao === "canais") return resp(await canaisTv(env, tok));
  if (!configurado(env)) return json({ error: "Rádio indisponível no momento." }, 503);
  if (b.acao === "buscar") return resp(await buscarPassageiro(env, tok, b.q));
  if (b.acao === "pedir") return resp(await pedir(env, tok, b));
  return json({ error: "Ação inválida" }, 400);
}
