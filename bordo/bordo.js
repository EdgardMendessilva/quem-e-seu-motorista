(function () {
  var KEY = "bordo", token = "", exp = 0, timer = 0, nome = "";
  function $(id) { return document.getElementById(id); }
  function show(id) {
    ["s-load", "s-off", "s-cad", "s-menu", "s-wf", "s-tv", "s-tvx", "s-mus", "s-fim"].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }
  function saveSess() { try { localStorage.setItem(KEY, JSON.stringify({ t: token, e: exp, n: nome })); } catch (e) {} }
  function clearSess() { token = ""; exp = 0; try { localStorage.removeItem(KEY); } catch (e) {} clearInterval(timer); }
  function api(method, body) {
    return fetch("/api/bordo", {
      method: method,
      headers: { "Content-Type": "application/json", "X-Bordo": token },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store"
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || "Erro"); e.status = r.status; throw e; } return j; });
    });
  }
  function fmt(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60), x = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x;
  }
  function tick() {
    var left = exp - Date.now();
    $("tm1").textContent = fmt(left); $("tm2").textContent = fmt(left); $("tm3").textContent = fmt(left); $("tm4").textContent = fmt(left); $("tm5").textContent = fmt(left);
    if (left <= 0) { try { pararTv(); } catch (e) {} clearSess(); $("fe").textContent = "Sua sessão terminou. Faça o cadastro de novo para continuar."; show("s-cad"); }
  }
  function startTimer() { clearInterval(timer); tick(); timer = setInterval(tick, 1000); }

  var tvext = null;
  function menu(info) {
    tvext = (info && info.tvext) || null;
    $("ola").textContent = "Olá, " + nome + ".";
    if (info && info.sessao) { $("pr").textContent = info.sessao.pedidos; renderPed(info.sessao.ped); }
    var w = info && info.wifi;
    $("wf").hidden = !(w && w.nome); $("wfno").hidden = !!(w && w.nome);
    if (w && w.nome) { $("wfn").textContent = "Rede: " + w.nome; $("wfs").textContent = w.senha ? w.senha : "sem senha"; $("wfc").hidden = !w.senha; wifiQr(w); }
        startTimer(); show("s-menu");
  }
  function wifiQr(w) {
    var box = $("wfqi"); box.textContent = "";
    try {
      var esc = function (s) { return String(s).replace(/([\\;,:"])/g, "\\$1"); };
      var q = qrcode(0, "M");
      q.addData("WIFI:T:" + (w.senha ? "WPA" : "nopass") + ";S:" + esc(w.nome) + ";" + (w.senha ? "P:" + esc(w.senha) + ";" : "") + ";");
      q.make();
      box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 4, scalable: true });
      $("wfq").hidden = false;
    } catch (e) { $("wfq").hidden = true; }
  }
  function renderPed(list) {
    var box = $("pd"); box.textContent = "";
    $("pdw").hidden = !list.length;
    list.forEach(function (p) {
      var d = document.createElement("div"); d.className = "bd-ped";
      d.appendChild(document.createTextNode(p.nome + " "));
      var s = document.createElement("span"); s.textContent = p.artista; d.appendChild(s);
      box.appendChild(d);
    });
  }

  // ---------- cadastro ----------
  $("fc").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var e = $("fe"), b = $("fb"); e.textContent = "";
    if ($("fn").value.trim().length < 2) { e.textContent = "Informe seu nome."; return; }
    if (!$("fa").checked) { e.textContent = "Marque a caixa da política de privacidade para continuar."; return; }
    b.disabled = true; b.textContent = "Liberando…";
    token = "";
    api("POST", { acao: "entrar", nome: $("fn").value, whatsapp: $("fw").value, aceite: $("fa").checked, marketing: $("fm").checked })
      .then(function (j) { token = j.token; exp = j.exp; nome = j.nome; saveSess(); return api("GET").then(menu); })
      .catch(function (er) { e.textContent = er.message; })
      .then(function () { b.disabled = false; b.textContent = "Liberar acesso"; });
  });

  if (/Android/i.test(navigator.userAgent)) $("wfa").hidden = false;
  $("wfa").addEventListener("click", function () {
    var t = $("wfs").textContent;
    var go = function () { location.href = "intent:#Intent;action=android.settings.WIFI_SETTINGS;end"; };
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(go, go); else go();
  });

  // ---------- TV ----------
  var hls = null, canais = [];
  function pararTv() {
    var v = $("vd");
    try { v.pause(); } catch (e) {}
    if (hls) { hls.destroy(); hls = null; }
    v.removeAttribute("src"); try { v.load(); } catch (e) {}
    $("vw").hidden = true;
  }
  function tocarCanal(c) {
    var v = $("vd"), e = $("te"); e.textContent = "";
    pararTv(); $("vw").hidden = false; $("vn").textContent = c.nome;
    var falha = function () { e.textContent = "Esse canal não abriu. Tente outro da lista."; };
    if (window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hls.on(Hls.Events.ERROR, function (_, d) { if (d.fatal) { falha(); pararTv(); } });
      hls.loadSource(c.url); hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); });
    } else if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = c.url; v.onerror = falha; var p = v.play(); if (p && p.catch) p.catch(function () {});
    } else { falha(); }
    window.scrollTo(0, 0);
  }
  function listarCanais() {
    var box = $("tl"), q = ($("tq").value || "").toLowerCase().trim();
    box.textContent = "";
    var grupo = null;
    canais.filter(function (c) { return !q || c.nome.toLowerCase().indexOf(q) >= 0; }).slice(0, 200).forEach(function (c) {
      if (c.grupo && c.grupo !== grupo) { grupo = c.grupo; var g = document.createElement("p"); g.className = "bd-k"; g.textContent = c.grupo; box.appendChild(g); }
      var b = document.createElement("button"); b.type = "button"; b.className = "bd-ch";
      var im = document.createElement("img"); im.alt = ""; im.width = 40; im.height = 40; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
      if (c.logo) im.src = c.logo; else im.style.visibility = "hidden";
      im.onerror = function () { im.style.visibility = "hidden"; };
      var n = document.createElement("span"); n.textContent = c.nome;
      b.appendChild(im); b.appendChild(n);
      b.addEventListener("click", function () { tocarCanal(c); });
      box.appendChild(b);
    });
    if (!box.children.length) box.textContent = "Nenhum canal encontrado.";
  }
  $("go-tv").addEventListener("click", function () {
    if (tvext && tvext.manual) {
      $("txu").textContent = tvext.u || "—"; $("txp").textContent = tvext.p || "—"; $("txa").href = tvext.url; show("s-tvx"); return;
    }
    if (tvext) { window.location.assign(tvext.url); return; }
    show("s-tv"); $("te").textContent = "";
    if (canais.length) { listarCanais(); return; }
    $("tl").textContent = "Carregando canais…";
    api("POST", { acao: "canais" }).then(function (x) { canais = x.itens; $("tq").hidden = false; listarCanais(); })
      .catch(function (er) { $("tl").textContent = ""; $("te").textContent = er.status === 404 ? "A TV ainda não tem canais liberados. Volte daqui a pouco." : er.message; if (er.status === 401) { clearSess(); show("s-cad"); $("fe").textContent = er.message; } });
  });
  $("tq").addEventListener("input", listarCanais);
  function copiar(btn, id, ok) {
    var t = $(id).textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { btn.textContent = ok; }).catch(function () { btn.textContent = "Toque e segure para copiar"; });
  }
  $("txuc").addEventListener("click", function () { copiar(this, "txu", "Usuário copiado"); });
  $("txpc").addEventListener("click", function () { copiar(this, "txp", "Senha copiada"); });
  $("voltax").addEventListener("click", function () { show("s-menu"); });
  $("volta3").addEventListener("click", function () { pararTv(); show("s-menu"); });

  // ---------- navegação ----------
  $("go-mus").addEventListener("click", function () { show("s-mus"); });
  $("go-wf").addEventListener("click", function () { show("s-wf"); });
  $("volta2").addEventListener("click", function () { show("s-menu"); });
  $("volta").addEventListener("click", function () { show("s-menu"); });
  $("sai").addEventListener("click", function () {
    var b = this; b.disabled = true;
    api("POST", { acao: "sair" }).catch(function () {}).then(function () { pararTv(); canais = []; clearSess(); b.disabled = false; show("s-fim"); });
  });
  $("wfc").addEventListener("click", function () {
    var b = this, t = $("wfs").textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = "Copiada"; }).catch(function () { b.textContent = "Toque e segure a senha para copiar"; });
  });

  // ---------- música ----------
  function buscar() {
    var q = $("bq").value.trim(), r = $("br"), e = $("be"), g = $("bg");
    e.textContent = "";
    if (q.length < 2) return;
    g.disabled = true; r.textContent = "Buscando…";
    api("POST", { acao: "buscar", q: q }).then(function (x) {
      r.textContent = "";
      if (!x.itens.length) { r.textContent = "Nada encontrado."; return; }
      x.itens.forEach(function (m) {
        var d = document.createElement("div"); d.className = "bd-rs";
        var im = document.createElement("img"); im.alt = ""; im.width = 52; im.height = 52;
        if (m.img && m.img.indexOf("https://i.scdn.co/") === 0) im.src = m.img;
        var t = document.createElement("div");
        var n = document.createElement("b"); n.textContent = m.nome;
        var a = document.createElement("span"); a.textContent = m.artista;
        t.appendChild(n); t.appendChild(a);
        var btn = document.createElement("button"); btn.type = "button"; btn.className = "bd-gh"; btn.textContent = "Tocar";
        btn.addEventListener("click", function () {
          btn.disabled = true; e.textContent = "";
          api("POST", { acao: "pedir", uri: m.uri, nome: m.nome, artista: m.artista })
            .then(function (j) { btn.textContent = "Tocando ✓"; $("pr").textContent = j.pedidos; renderPed(j.ped); })
            .catch(function (er) { e.textContent = er.message; btn.disabled = false; if (er.status === 401) { clearSess(); show("s-cad"); $("fe").textContent = er.message; } });
        });
        d.appendChild(im); d.appendChild(t); d.appendChild(btn); r.appendChild(d);
      });
    }).catch(function (er) {
      r.textContent = ""; e.textContent = er.message;
      if (er.status === 401) { clearSess(); show("s-cad"); $("fe").textContent = er.message; }
    }).then(function () { g.disabled = false; });
  }
  $("bg").addEventListener("click", buscar);
  $("bq").addEventListener("keydown", function (ev) { if (ev.key === "Enter") buscar(); });

  // ---------- início ----------
  function start() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && s.t && s.e > Date.now()) { token = s.t; exp = s.e; nome = s.n || ""; }
    } catch (e) {}
    api("GET").then(function (j) {
      if (token && j.sessao) { menu(j); return; }
      clearSess();
      show(j.ligada ? "s-cad" : "s-off");
    }).catch(function () { show("s-off"); });
  }
  // contagem de visitas (sem cookie e sem IP), uma vez por sessão do navegador
  try {
    if (!sessionStorage.getItem("visita-ok")) {
      sessionStorage.setItem("visita-ok", "1");
      fetch("/api/visita", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ o: location.search.indexOf("o=qr") >= 0 ? "qr" : "" }), keepalive: true });
    }
  } catch (e) {}
  start();
})();
