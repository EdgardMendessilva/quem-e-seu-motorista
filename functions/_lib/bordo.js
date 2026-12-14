// Rádio a bordo: cadastro rápido do passageiro e sessão curta, presa à corrida.
// Regras: só a sessão mais recente (rd:atual) pede músicas; a rádio precisa estar ligada (rd:on).
import { buscar as buscarSp, tocar as tocarSp } from "./radio.js";

const MIN = 30, MAXP = 3, INTERV = 20000, MAXB = 40, MAXIP = 80;
const TOK = /^[0-9a-f]{32}$/;
const TEL = /^55\d{11}$/;

const agora = () => Date.now();
const dia = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
const limpa = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);

export function normalizarTel(s) {
  let d = String(s || "").replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length !== 11 || d[2] !== "9") return null;
  const ddd = +d.slice(0, 2);
  if (ddd < 11 || ddd > 99) return null;
  return "55" + d;
}

async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("");
}

function novoToken() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

async function carregar(env, tok) {
  if (!TOK.test(tok || "")) return null;
  const s = await env.COMMENTS.get("bs:" + tok, "json");
  if (!s || s.exp < agora()) return null;
  const atual = (await env.COMMENTS.get("rd:atual")) === tok && !!(await env.COMMENTS.get("rd:on"));
  return { s, atual };
}

const resumo = (s) => ({ nome: s.nome, restante: Math.max(0, s.exp - agora()), pedidos: MAXP - s.p, ped: s.ped });
const lerWifi = async (env) => (await env.COMMENTS.get("wifi", "json")) || null;

export async function estadoPublico(env, tok) {
  const ligada = !!(await env.COMMENTS.get("rd:on"));
  const r = await carregar(env, tok);
  const ativa = r && r.atual;
  return { ligada, sessao: ativa ? resumo(r.s) : null, wifi: ativa ? await lerWifi(env) : null, tv: ativa ? !!(await env.COMMENTS.get("tv:src")) : false, tvext: ativa ? montarExt(await lerExt(env)) : "" };
}

export async function entrar(env, request, b) {
  if (!(await env.COMMENTS.get("rd:on"))) return { erro: "A rádio não está ativa agora.", status: 403 };
  if (b.aceite !== true) return { erro: "É preciso aceitar a política de privacidade.", status: 400 };
  const nome = limpa(b.nome, 60);
  if (nome.length < 2) return { erro: "Informe seu nome.", status: 400 };
  const tel = normalizarTel(b.whatsapp);
  if (!tel) return { erro: "Informe um celular com DDD, por exemplo (11) 98888-7777.", status: 400 };
  const ant = await env.COMMENTS.get("ct:" + tel, "json");
  if (ant && ant.bloq) return { erro: "Acesso indisponível para este número. Fale com o motorista.", status: 403 };
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const ih = await hash("ip1" + ip + (env.ADMIN_KEY || ""));
  const ipr = (await env.COMMENTS.get("ipc:" + ih, "json")) || { n: 0, tels: [] };
  if (ipr.bloq) return { erro: "Acesso indisponível para esta conexão. Fale com o motorista.", status: 403 };
  const ik = "ip:" + dia() + ":" + ih;
  const n = parseInt((await env.COMMENTS.get(ik)) || "0", 10) || 0;
  if (n >= MAXIP) return { erro: "Muitas tentativas por hoje. Fale com o motorista.", status: 429 };
  await env.COMMENTS.put(ik, String(n + 1), { expirationTtl: 172800 });

  const t = agora(), mk = b.marketing === true;
  const ck = "ct:" + tel;
  const c = { nome, mk, aceite: "v1", t1: ant ? ant.t1 : t, t2: t, n: (ant ? ant.n : 0) + 1, ip: ih };
  await env.COMMENTS.put(ck, JSON.stringify(c), {
    expirationTtl: 365 * 86400, metadata: { nome, mk, t2: t, n: c.n, ip: ih },
  });
  // mapa por conexão: quantos cadastros e quais números já saíram deste IP (só o código embaralhado, nunca o IP)
  ipr.n = (ipr.n || 0) + 1; ipr.t2 = t;
  if (!ipr.tels.includes(tel)) { ipr.tels.push(tel); if (ipr.tels.length > 30) ipr.tels.shift(); }
  await env.COMMENTS.put("ipc:" + ih, JSON.stringify(ipr), {
    expirationTtl: 365 * 86400, metadata: { n: ipr.n, k: ipr.tels.length, t2: t, bloq: !!ipr.bloq },
  });

  const token = novoToken();
  const s = { nome, tel, ip: ih, t0: t, exp: t + MIN * 60000, p: 0, b: 0, ult: 0, ped: [] };
  await env.COMMENTS.put("bs:" + token, JSON.stringify(s), { expirationTtl: 7200 });
  await env.COMMENTS.put("rd:atual", token, { expirationTtl: 7200 });
  return { ok: true, token, exp: s.exp, nome };
}

async function exigir(env, tok) {
  const r = await carregar(env, tok);
  if (!r) return { erro: "Sua sessão terminou. Faça o cadastro de novo.", status: 401 };
  if (!r.atual) return { erro: "Outra pessoa entrou na rádio. Sua sessão foi encerrada.", status: 401 };
  return r;
}

export async function buscarPassageiro(env, tok, q) {
  const r = await exigir(env, tok);
  if (r.erro) return r;
  q = limpa(q, 100);
  if (q.length < 2) return { erro: "Digite ao menos 2 letras.", status: 400 };
  if (r.s.b >= MAXB) return { erro: "Limite de buscas atingido nesta corrida.", status: 429 };
  r.s.b++;
  await env.COMMENTS.put("bs:" + tok, JSON.stringify(r.s), { expirationTtl: 7200 });
  return buscarSp(env, q);
}

export async function pedir(env, tok, b) {
  const r = await exigir(env, tok);
  if (r.erro) return r;
  const s = r.s;
  if (s.p >= MAXP) return { erro: "Você já escolheu as " + MAXP + " músicas desta corrida.", status: 429 };
  if (agora() - s.ult < INTERV) return { erro: "Aguarde alguns segundos entre os pedidos.", status: 429 };
  const x = await tocarSp(env, String(b.uri || ""), "agora");
  if (x.erro) return { erro: x.erro, status: x.status || 502 };
  s.p++; s.ult = agora();
  s.ped.push({ nome: limpa(b.nome, 100), artista: limpa(b.artista, 100) });
  await env.COMMENTS.put("bs:" + tok, JSON.stringify(s), { expirationTtl: 7200 });
  return { ok: true, pedidos: MAXP - s.p, ped: s.ped };
}

export async function sair(env, tok) {
  if (!TOK.test(tok || "")) return { ok: true };
  await env.COMMENTS.delete("bs:" + tok);
  if ((await env.COMMENTS.get("rd:atual")) === tok) await env.COMMENTS.delete("rd:atual");
  return { ok: true };
}

// ---------- painel do Edgard ----------
export async function painel(env) {
  const ligada = !!(await env.COMMENTS.get("rd:on"));
  const tok = await env.COMMENTS.get("rd:atual");
  const r = tok ? await carregar(env, tok) : null;
  return { ligada, sessao: r ? resumo(r.s) : null, wifi: await lerWifi(env), tv: await tvUrl(env), tvext: await lerExt(env), aviso: await lerAviso(env), avisoUlt: (await env.COMMENTS.get("ntfy:last", "json")) || null };
}
export async function salvarWifi(env, nome, senha) {
  nome = limpa(nome, 64); senha = limpa(senha, 64);
  if (!nome) { await env.COMMENTS.delete("wifi"); return { ok: true }; }
  await env.COMMENTS.put("wifi", JSON.stringify({ nome, senha }));
  return { ok: true };
}
export async function ligar(env, on) {
  if (on) await env.COMMENTS.put("rd:on", "1", { expirationTtl: 14 * 3600 }); // desliga sozinha depois de 14 h
  else { await env.COMMENTS.delete("rd:on"); await env.COMMENTS.delete("rd:atual"); }
  return { ok: true };
}
export async function encerrar(env) {
  const tok = await env.COMMENTS.get("rd:atual");
  if (tok) { await env.COMMENTS.delete("bs:" + tok); await env.COMMENTS.delete("rd:atual"); }
  return { ok: true };
}
export async function contatos(env) {
  const l = await env.COMMENTS.list({ prefix: "ct:", limit: 1000 });
  // a lista do KV pode demorar até 1 min para refletir exclusões: filtra pelas apagadas há pouco
  const del = (await env.COMMENTS.get("ct:apagados", "json")) || {};
  const itens = l.keys.filter((k) => k.name !== "ct:apagados")
    .map((k) => ({ tel: k.name.slice(3), ...(k.metadata || {}) }))
    .filter((c) => !(del[c.tel] && del[c.tel] >= (c.t2 || 0)));
  itens.sort((a, b) => (b.t2 || 0) - (a.t2 || 0));
  const li = await env.COMMENTS.list({ prefix: "ipc:", limit: 1000 });
  const ips = {};
  for (const k of li.keys) ips[k.name.slice(4)] = k.metadata || {};
  return { itens, ips };
}
export async function apagarContato(env, tel) {
  if (!TEL.test(tel || "")) return { erro: "Número inválido", status: 400 };
  await env.COMMENTS.delete("ct:" + tel);
  const del = (await env.COMMENTS.get("ct:apagados", "json")) || {};
  const lim = agora() - 10 * 60000;
  for (const k of Object.keys(del)) if (del[k] < lim) delete del[k];
  del[tel] = agora();
  await env.COMMENTS.put("ct:apagados", JSON.stringify(del), { expirationTtl: 900 });
  return { ok: true };
}
export async function bloquearContato(env, tel, on) {
  if (!TEL.test(tel || "")) return { erro: "Número inválido", status: 400 };
  const c = await env.COMMENTS.get("ct:" + tel, "json");
  if (!c) return { erro: "Contato não encontrado.", status: 404 };
  c.bloq = !!on;
  await env.COMMENTS.put("ct:" + tel, JSON.stringify(c), {
    expirationTtl: 365 * 86400, metadata: { nome: c.nome, mk: c.mk, t2: c.t2, n: c.n, ip: c.ip, bloq: c.bloq },
  });
  let outros = 0;
  if (c.ip) {
    const ipr = (await env.COMMENTS.get("ipc:" + c.ip, "json")) || { n: 0, tels: [] };
    ipr.bloq = !!on; outros = Math.max(0, (ipr.tels || []).length - 1);
    await env.COMMENTS.put("ipc:" + c.ip, JSON.stringify(ipr), {
      expirationTtl: 365 * 86400, metadata: { n: ipr.n, k: (ipr.tels || []).length, t2: ipr.t2 || 0, bloq: ipr.bloq },
    });
  }
  if (on) {
    const tok = await env.COMMENTS.get("rd:atual");
    const sess = tok ? await env.COMMENTS.get("bs:" + tok, "json") : null;
    if (sess && (sess.tel === tel || (c.ip && sess.ip === c.ip))) await encerrar(env);
  }
  return { ok: true, outros };
}

// ---------- TV ao vivo (lista M3U/M3U8 definida pelo Edgard no painel) ----------
const MAXLISTA = 2 * 1024 * 1024, MAXCANAIS = 600;
const httpsOk = (u) => { try { const x = new URL(u); return x.protocol === "https:" && !x.username && !x.password; } catch { return false; } };
const listaOk = (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };

export function lerM3u(txt) {
  const L = String(txt || "").replace(/\r/g, "").split("\n");
  if (!L.some((l) => l.trim().startsWith("#EXTM3U"))) return { erro: "O link não é uma lista M3U/M3U8 válida." };
  // um único fluxo HLS (playlist de mídia ou master)
  if (L.some((l) => /^#EXT-X-(STREAM-INF|TARGETDURATION|MEDIA-SEQUENCE)/.test(l.trim()))) return { unico: true };
  const itens = [];
  let meta = null;
  for (const raw of L) {
    const l = raw.trim();
    if (l.startsWith("#EXTINF")) {
      const nome = limpa(l.slice(l.indexOf(",") + 1), 80);
      const attr = (k) => { const m = l.match(new RegExp(k + '="([^"]*)"', "i")); return m ? m[1] : ""; };
      const logo = attr("tvg-logo");
      meta = { nome: nome || limpa(attr("tvg-name"), 80), grupo: limpa(attr("group-title"), 40), logo: httpsOk(logo) ? logo : "" };
    } else if (l && !l.startsWith("#")) {
      if (meta && httpsOk(l) && meta.nome) { itens.push({ ...meta, url: l }); if (itens.length >= MAXCANAIS) break; }
      meta = null;
    }
  }
  if (!itens.length) return { erro: "Nenhum canal https encontrado na lista. Canais em http não tocam no celular." };
  return { itens };
}

async function baixarLista(url) {
  // usuário e senha podem vir no link (https://user:senha@host/...) ou na query (?username=..&password=..)
  const u = new URL(url), h = { "User-Agent": "Mozilla/5.0" };
  if (u.username || u.password) {
    h.Authorization = "Basic " + btoa(decodeURIComponent(u.username) + ":" + decodeURIComponent(u.password));
    u.username = ""; u.password = "";
  }
  const r = await fetch(u.toString(), { signal: AbortSignal.timeout(8000), redirect: "follow", headers: h });
  if (!r.ok) return { erro: "A lista respondeu com erro " + r.status + (r.status === 401 || r.status === 403 ? " (confira usuário e senha)." : ".") };
  const len = parseInt(r.headers.get("content-length") || "0", 10);
  if (len > MAXLISTA) return { erro: "Lista grande demais." };
  const txt = (await r.text()).slice(0, MAXLISTA);
  const x = lerM3u(txt);
  if (x.unico) return { itens: [{ nome: "Transmissão ao vivo", grupo: "", logo: "", url }] };
  return x;
}

export async function salvarTv(env, url) {
  url = String(url || "").trim();
  if (!url) { await env.COMMENTS.delete("tv:src"); await env.COMMENTS.delete("tv:cache"); return { ok: true, n: 0 }; }
  if (!listaOk(url)) return { erro: "Link inválido. Use um endereço que comece com http:// ou https://.", status: 400 };
  // salva sem testar: o teste acontece quando o passageiro abre a TV
  await env.COMMENTS.put("tv:src", url);
  await env.COMMENTS.delete("tv:cache");
  return { ok: true, n: -1 };
}

export async function canaisTv(env, tok) {
  const r = await exigir(env, tok);
  if (r.erro) return r;
  const url = await env.COMMENTS.get("tv:src");
  if (!url) return { erro: "A TV ainda não está disponível.", status: 404 };
  let c = await env.COMMENTS.get("tv:cache", "json");
  if (!c) {
    let x;
    try { x = await baixarLista(url); } catch { return { erro: "Não consegui carregar a lista de canais. O servidor do site não alcançou o link.", status: 502 }; }
    if (x.erro) return { erro: "Não consegui carregar a lista de canais. O servidor do site não alcançou o link.", status: 502 };
    c = { t: agora(), itens: x.itens };
    await env.COMMENTS.put("tv:cache", JSON.stringify(c), { expirationTtl: 600 });
  }
  return { itens: c.itens };
}
export const tvConfigurada = async (env) => !!(await env.COMMENTS.get("tv:src"));
export const tvUrl = async (env) => (await env.COMMENTS.get("tv:src")) || "";

async function lerExt(env) {
  const v = await env.COMMENTS.get("tv:ext");
  if (!v) return { base: "", u: "", p: "" };
  if (v[0] !== "{") return { base: v, u: "", p: "" };
  try { return JSON.parse(v); } catch { return { base: "", u: "", p: "" }; }
}
// {usuario} e {senha} no endereço são trocados; sem eles, entram como ?username=...&password=...
function montarExt(e) {
  if (!e.base) return "";
  const eu = encodeURIComponent(e.u || ""), ep = encodeURIComponent(e.p || "");
  if (/\{usuario\}|\{senha\}/.test(e.base)) return e.base.replace(/\{usuario\}/g, eu).replace(/\{senha\}/g, ep);
  if (!e.u && !e.p) return e.base;
  try {
    const x = new URL(e.base);
    x.searchParams.set("username", e.u || ""); x.searchParams.set("password", e.p || "");
    return x.toString();
  } catch { return ""; }
}
export async function salvarTvExt(env, base, u, p) {
  base = String(base || "").trim(); u = limpa(u, 80); p = String(p || "").trim().slice(0, 80);
  if (!base) { await env.COMMENTS.delete("tv:ext"); return { ok: true }; }
  if (!listaOk(base) || base.length > 400) return { erro: "Endereço inválido. Use um endereço que comece com http:// ou https://.", status: 400 };
  await env.COMMENTS.put("tv:ext", JSON.stringify({ base, u, p, t: agora() }));
  return { ok: true };
}

// ---------- aviso no celular do Edgard (ntfy.sh) ----------
const TOPICO = /^[A-Za-z0-9_-]{12,64}$/;
export async function avisar(env, titulo, texto) {
  const t = await env.COMMENTS.get("ntfy:topic");
  if (!t || !TOPICO.test(t)) return false;
  let st = 0, ok = false;
  try {
    const r = await fetch("https://ntfy.sh/", {
      method: "POST", signal: AbortSignal.timeout(4000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: t, title: titulo, message: texto || titulo, priority: 4, tags: ["car"] }),
    });
    st = r.status; ok = r.ok;
  } catch { st = -1; }
  await env.COMMENTS.put("ntfy:last", JSON.stringify({ t: agora(), ok, st, titulo }), { expirationTtl: 604800 });
  return ok;
}
export async function salvarAviso(env, topico) {
  topico = String(topico || "").trim();
  if (!topico) { await env.COMMENTS.delete("ntfy:topic"); return { ok: true }; }
  if (!TOPICO.test(topico)) return { erro: "Use de 12 a 64 letras, números, - ou _ (sem espaços).", status: 400 };
  await env.COMMENTS.put("ntfy:topic", topico);
  return { ok: true };
}
export const lerAviso = async (env) => (await env.COMMENTS.get("ntfy:topic")) || "";
