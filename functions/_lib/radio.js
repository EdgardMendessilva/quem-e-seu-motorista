// Rádio do motorista: ligação com o Spotify do Edgard (fluxo de autorização com código).
// Os segredos (SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET) ficam só no Cloudflare.
// O token de atualização fica no KV (COMMENTS) e nunca sai do servidor.

const AUTH = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";
const SCOPES = "user-modify-playback-state user-read-playback-state user-read-currently-playing";

export function adminBase(env) {
  const ap = (env.ADMIN_PATH || "").replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
  return ap.length >= 12 ? "/" + ap : null;
}

export const redirectUri = (env, origin) => origin + adminBase(env) + "/spotify";
const basic = (env) => "Basic " + btoa(env.SPOTIFY_CLIENT_ID + ":" + env.SPOTIFY_CLIENT_SECRET);
export const configurado = (env) => !!(env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET && env.COMMENTS && adminBase(env));

export async function urlLogin(env, origin) {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  const state = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  await env.COMMENTS.put("sp:st:" + state, "1", { expirationTtl: 600 });
  const q = new URLSearchParams({
    response_type: "code", client_id: env.SPOTIFY_CLIENT_ID, scope: SCOPES,
    redirect_uri: redirectUri(env, origin), state,
  });
  return AUTH + "/authorize?" + q;
}

async function pedirToken(env, corpo) {
  const r = await fetch(AUTH + "/api/token", {
    method: "POST",
    headers: { Authorization: basic(env), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(corpo),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, j };
}

// Retorno do login (o Spotify abre o endereço de retorno com ?code=...&state=...).
export async function retorno(env, url) {
  const base = adminBase(env);
  const volta = (s) => Response.redirect(url.origin + base + "/?sp=" + s, 302);
  const code = url.searchParams.get("code"), state = url.searchParams.get("state") || "";
  if (!configurado(env) || !code || !/^[0-9a-f]{32}$/.test(state)) return volta("erro");
  if (!(await env.COMMENTS.get("sp:st:" + state))) return volta("erro");
  await env.COMMENTS.delete("sp:st:" + state);
  const t = await pedirToken(env, { grant_type: "authorization_code", code, redirect_uri: redirectUri(env, url.origin) });
  if (!t.ok || !t.j.refresh_token) return volta("erro");
  await env.COMMENTS.put("sp:rt", t.j.refresh_token);
  await env.COMMENTS.put("sp:at", JSON.stringify({ t: t.j.access_token, exp: Date.now() + (t.j.expires_in - 60) * 1000 }));
  return volta("ok");
}

async function acesso(env) {
  const c = await env.COMMENTS.get("sp:at", "json");
  if (c && c.exp > Date.now()) return c.t;
  const rt = await env.COMMENTS.get("sp:rt");
  if (!rt) return null;
  const t = await pedirToken(env, { grant_type: "refresh_token", refresh_token: rt });
  if (!t.ok) { if (t.j.error === "invalid_grant") await env.COMMENTS.delete("sp:rt"); return null; }
  if (t.j.refresh_token) await env.COMMENTS.put("sp:rt", t.j.refresh_token);
  await env.COMMENTS.put("sp:at", JSON.stringify({ t: t.j.access_token, exp: Date.now() + (t.j.expires_in - 60) * 1000 }));
  return t.j.access_token;
}

async function sp(env, metodo, caminho, corpo) {
  const tk = await acesso(env);
  if (!tk) return { status: 401, j: { erro: "Spotify não conectado" } };
  const r = await fetch(API + caminho, {
    method: metodo,
    headers: { Authorization: "Bearer " + tk, ...(corpo ? { "Content-Type": "application/json" } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const txt = await r.text();
  let j = {};
  try { j = txt ? JSON.parse(txt) : {}; } catch { j = { texto: txt.slice(0, 200) }; }
  return { status: r.status, j };
}

const msgErro = (x) => (x.j && x.j.error && (x.j.error.message || x.j.error)) || x.j.erro || "Erro " + x.status;

export async function estado(env) {
  const conectado = !!(await env.COMMENTS.get("sp:rt"));
  if (!conectado) return { conectado: false, aparelhos: [] };
  const d = await sp(env, "GET", "/me/player/devices");
  const ap = d.status === 200 && Array.isArray(d.j.devices) ? d.j.devices.map((x) => ({ nome: x.name, tipo: x.type, ativo: !!x.is_active })) : [];
  return { conectado: true, aparelhos: ap, aviso: d.status === 200 ? "" : msgErro(d) };
}

export async function buscar(env, q) {
  const r = await sp(env, "GET", "/search?" + new URLSearchParams({ q, type: "track", limit: "8", market: "BR" }));
  if (r.status !== 200) return { erro: msgErro(r), status: r.status };
  const itens = ((r.j.tracks && r.j.tracks.items) || []).map((t) => ({
    uri: t.uri, nome: t.name, artista: (t.artists || []).map((a) => a.name).join(", "),
    img: (t.album && t.album.images && t.album.images.length ? t.album.images[t.album.images.length - 1].url : ""),
  }));
  return { itens };
}

export async function tocar(env, uri, modo) {
  if (!/^spotify:track:[A-Za-z0-9]{22}$/.test(uri)) return { erro: "Música inválida", status: 400 };
  const chamar = (dev) => {
    const d = dev ? "&device_id=" + encodeURIComponent(dev) : "";
    return modo === "agora"
      ? sp(env, "PUT", "/me/player/play" + (dev ? "?device_id=" + encodeURIComponent(dev) : ""), { uris: [uri] })
      : sp(env, "POST", "/me/player/queue?uri=" + encodeURIComponent(uri) + d);
  };
  let r = await chamar("");
  if (r.status === 404) {
    const d = await sp(env, "GET", "/me/player/devices");
    const lista = d.status === 200 ? d.j.devices || [] : [];
    const alvo = lista.find((x) => x.is_active) || lista.find((x) => x.type === "Smartphone");
    if (!alvo) {
      const vistos = lista.map((x) => x.name).join(", ");
      return { erro: "O Spotify do celular não está aberto. Abra o app, toque uma música e tente de novo." + (vistos ? " Aparelhos vistos: " + vistos + "." : ""), status: 404 };
    }
    r = await chamar(alvo.id);
  }
  if (r.status >= 200 && r.status < 300) return { ok: true };
  return { erro: msgErro(r), status: r.status };
}

export async function desconectar(env) {
  await env.COMMENTS.delete("sp:rt");
  await env.COMMENTS.delete("sp:at");
  return { ok: true };
}
