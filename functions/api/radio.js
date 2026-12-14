// Cloudflare Pages Function — Rádio do motorista (Spotify).
// Tudo exige o cabeçalho X-Admin-Key. Por enquanto é só para o painel do Edgard.
import { configurado, urlLogin, estado, buscar, tocar, desconectar } from "../_lib/radio.js";
import { painel, ligar, encerrar, contatos, apagarContato, bloquearContato, salvarWifi, salvarTv, salvarTvExt, salvarAviso, avisar } from "../_lib/bordo.js";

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

function liberado(request, env) {
  return !!env.ADMIN_KEY && safeEqual(request.headers.get("X-Admin-Key") || "", env.ADMIN_KEY);
}

export async function onRequestGet({ request, env }) {
  if (!liberado(request, env)) return json({ error: "Não autorizado" }, 401);
  if (!configurado(env)) return json({ error: "Spotify não configurado no Cloudflare" }, 503);
  const u = new URL(request.url);
  const acao = u.searchParams.get("acao");
  if (acao === "estado") return json(await estado(env));
  if (acao === "painel") return json(await painel(env));
  if (acao === "contatos") return json(await contatos(env));
  if (acao === "buscar") {
    const q = (u.searchParams.get("q") || "").trim().slice(0, 100);
    if (q.length < 2) return json({ error: "Digite ao menos 2 letras" }, 400);
    const r = await buscar(env, q);
    return r.erro ? json({ error: r.erro }, r.status === 401 ? 401 : 502) : json(r);
  }
  return json({ error: "Ação inválida" }, 400);
}

export async function onRequestPost({ request, env }) {
  if (!liberado(request, env)) return json({ error: "Não autorizado" }, 401);
  if (!configurado(env)) return json({ error: "Spotify não configurado no Cloudflare" }, 503);
  let b = {};
  try { b = await request.json(); } catch {}
  const u = new URL(request.url);
  if (b.acao === "login") return json({ url: await urlLogin(env, u.origin) });
  if (b.acao === "desconectar") return json(await desconectar(env));
  if (b.acao === "ligar" || b.acao === "desligar") return json(await ligar(env, b.acao === "ligar"));
  if (b.acao === "encerrar") return json(await encerrar(env));
  if (b.acao === "tv") {
    const r = await salvarTv(env, b.url);
    return r.erro ? json({ error: r.erro }, r.status || 400) : json(r);
  }
  if (b.acao === "tvext") {
    const r = await salvarTvExt(env, b.base, b.u, b.p);
    return r.erro ? json({ error: r.erro }, r.status || 400) : json(r);
  }
  if (b.acao === "aviso") {
    const r = await salvarAviso(env, b.topico);
    return r.erro ? json({ error: r.erro }, r.status || 400) : json(r);
  }
  if (b.acao === "aviso_teste") {
    const ok = await avisar(env, "Teste do painel", "Se você leu isto no celular, o aviso de passageiro está funcionando.");
    return ok ? json({ ok: true }) : json({ error: "Não consegui enviar. Salve o nome do aviso primeiro." }, 400);
  }
  if (b.acao === "wifi") return json(await salvarWifi(env, b.nome, b.senha));
  if (b.acao === "bloquear_contato") {
    const r = await bloquearContato(env, String(b.tel || ""), b.bloquear !== false);
    return r.erro ? json({ error: r.erro }, r.status || 400) : json(r);
  }
  if (b.acao === "apagar_contato") {
    const r = await apagarContato(env, String(b.tel || ""));
    return r.erro ? json({ error: r.erro }, r.status || 400) : json(r);
  }
  if (b.acao === "tocar") {
    const r = await tocar(env, String(b.uri || ""), b.modo === "agora" ? "agora" : "fila");
    return r.erro ? json({ error: r.erro }, r.status === 404 ? 404 : r.status === 400 ? 400 : 502) : json(r);
  }
  return json({ error: "Ação inválida" }, 400);
}
