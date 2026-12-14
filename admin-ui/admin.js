(function () {
  var key = "";
  var lf = document.getElementById("lf"), lm = document.getElementById("lm"),
      panel = document.getElementById("panel"),
      pend = document.getElementById("pend"), appr = document.getElementById("appr");

  function api(method, body) {
    return fetch("/api/moderate", {
      method: method,
      headers: { "Content-Type": "application/json", "X-Admin-Session": key },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().then(function (j) {
        if (r.status === 401) sair("Sessão expirada. Entre de novo.");
        if (!r.ok) throw new Error(j.error || "Erro");
        return j;
      });
    });
  }

  function item(c, buttons) {
    var d = document.createElement("div"); d.className = "cm";
    var n = document.createElement("b"); n.textContent = c.name;
    var t = document.createElement("time"); t.textContent = new Date(c.ts).toLocaleString("pt-BR");
    var p = document.createElement("p"); p.textContent = c.text;
    d.appendChild(n); d.appendChild(t); d.appendChild(p);
    if (c.meta || c.contact) {
      var m = document.createElement("div"); m.className = "meta";
      m.textContent = (c.meta ? "IP " + c.meta.ip + " | " + c.meta.country + " | " + c.meta.ua : "dados de segurança já apagados") +
        (c.contact ? " | contato: " + c.contact : "");
      d.appendChild(m);
    }
    buttons.forEach(function (b) {
      var btn = document.createElement("button");
      btn.type = "button"; btn.textContent = b.label; btn.className = "mt";
      btn.addEventListener("click", function () {
        btn.disabled = true;
        api("POST", { id: c.id, action: b.action }).then(load).catch(function (e) { alert(e.message); btn.disabled = false; });
      });
      d.appendChild(btn); d.appendChild(document.createTextNode(" "));
    });
    return d;
  }

  function fill(box, list, buttons, empty) {
    box.textContent = "";
    if (!list.length) { var e = document.createElement("p"); e.className = "hint"; e.textContent = empty; box.appendChild(e); return; }
    list.forEach(function (c) { box.appendChild(item(c, buttons)); });
  }

  function load() {
    return api("GET").then(function (j) {
      panel.hidden = false;
      fill(pend, j.pending, [{ label: "Aprovar", action: "approve" }, { label: "Rejeitar", action: "reject" }], "Nenhum comentário aguardando.");
      fill(appr, j.approved, [{ label: "Apagar", action: "delete" }], "Nenhum comentário publicado.");
    });
  }

  var cvs = document.getElementById("cvs"), cvf = document.getElementById("cvf"),
      cvu = document.getElementById("cvu"), cvd = document.getElementById("cvd");

  function cvInfo() {
    return fetch("/api/curriculo?info", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      cvs.textContent = j.exists
        ? "Publicado (" + Math.round(j.size / 1024) + " KB, enviado em " + new Date(j.ts).toLocaleString("pt-BR") + "). O botão de baixar aparece no site."
        : "Nenhum currículo publicado. O botão de baixar fica escondido no site.";
      cvd.hidden = !j.exists;
    }).catch(function () { cvs.textContent = "Não foi possível verificar."; });
  }
  function cvCall(method, body) {
    return fetch("/api/curriculo", { method: method, headers: { "X-Admin-Session": key }, body: body })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Erro"); return j; }); });
  }
  cvu.addEventListener("click", function () {
    var f = cvf.files && cvf.files[0];
    if (!f) { alert("Escolha o arquivo PDF primeiro."); return; }
    cvu.disabled = true;
    cvCall("PUT", f).then(function () { cvf.value = ""; return cvInfo(); })
      .catch(function (e) { alert(e.message); }).then(function () { cvu.disabled = false; });
  });
  cvd.addEventListener("click", function () {
    if (!confirm("Apagar o currículo do site?")) return;
    cvd.disabled = true;
    cvCall("DELETE").then(cvInfo).catch(function (e) { alert(e.message); }).then(function () { cvd.disabled = false; });
  });

  var ths = document.getElementById("ths"), thm = document.getElementById("thm");
  function thLoad() {
    fetch("/api/tema", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var r = document.querySelector('input[name="th"][value="' + (j.theme === "light" ? "light" : "dark") + '"]');
      if (r) r.checked = true;
    }).catch(function () {});
  }
  ths.addEventListener("click", function () {
    var v = document.querySelector('input[name="th"]:checked').value;
    ths.disabled = true; thm.textContent = "Salvando...";
    fetch("/api/tema", { method: "POST", headers: { "Content-Type": "application/json", "X-Admin-Session": key }, body: JSON.stringify({ theme: v }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Erro"); return j; }); })
      .then(function () { thm.textContent = "Salvo: o site abre no tema " + (v === "light" ? "claro" : "escuro") + "."; })
      .catch(function (e) { thm.textContent = e.message; })
      .then(function () { ths.disabled = false; });
  });

  function acLoad() {
    var s = document.getElementById("acs"), l = document.getElementById("acl");
    fetch("/api/visita", { headers: { "X-Admin-Session": key }, cache: "no-store" })
      .then(function (r) { return r.json().then(function (x) { if (!r.ok) throw new Error(x.error || "Erro"); return x; }); })
      .then(function (x) {
        s.textContent = "";
        [[x.total_v, "acessos no total"], [x.total_q, "pelo QR Code"]].forEach(function (t) {
          var d = document.createElement("div"); d.className = "tile";
          var n = document.createElement("strong"); n.textContent = t[0];
          var p = document.createElement("span"); p.textContent = t[1];
          d.appendChild(n); d.appendChild(p); s.appendChild(d);
        });
        l.textContent = "";
        var max = Math.max.apply(null, x.dias.map(function (d) { return d.v; }).concat([1]));
        x.dias.forEach(function (d) {
          var row = document.createElement("div"); row.className = "dia";
          var a = document.createElement("span"); a.textContent = d.d.split("-").reverse().slice(0, 2).join("/");
          var tr = document.createElement("div"); var f = document.createElement("i"); f.style.width = Math.round(d.v / max * 100) + "%"; tr.appendChild(f);
          var v = document.createElement("b"); v.textContent = d.v;
          row.appendChild(a); row.appendChild(tr); row.appendChild(v); l.appendChild(row);
        });
      }).catch(function () { s.textContent = "Não foi possível carregar."; });
  }
  function rd(metodo, q, corpo) {
    return fetch("/api/radio" + (q || ""), {
      method: metodo,
      headers: { "Content-Type": "application/json", "X-Admin-Session": key },
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: "no-store"
    }).then(function (r) {
      return r.json().then(function (x) { if (r.status === 401) sair("Sessão expirada. Entre de novo."); if (!r.ok) throw new Error(x.error || "Erro"); return x; });
    });
  }
  function rdLoad() {
    var s = document.getElementById("sps"), c = document.getElementById("spc"), b = document.getElementById("spb"), dv = document.getElementById("spd");
    var falhou = location.search.indexOf("sp=erro") >= 0 ? "A conexão falhou. Tente de novo. " : "";
    dv.textContent = "";
    rd("GET", "?acao=estado").then(function (x) {
      if (!x.conectado) { s.textContent = falhou + "Conecte a sua conta Premium para tocar músicas no carro."; c.hidden = false; b.hidden = true; return; }
      c.hidden = true; b.hidden = false;
      if (!x.aparelhos.length) { s.textContent = "Conectado. Abra o Spotify no celular e toque uma música para ele aparecer aqui."; }
      else { s.textContent = "Conectado. A música toca no aparelho ativo, ou no celular."; }
      x.aparelhos.forEach(function (a) {
        var d = document.createElement("span"); d.className = "dvc" + (a.ativo ? " on" : "");
        d.appendChild(document.createTextNode(a.nome));
        if (a.tipo) { var e = document.createElement("em"); e.textContent = a.tipo === "Smartphone" ? "celular" : a.tipo.toLowerCase(); d.appendChild(e); }
        dv.appendChild(d);
      });
      if (x.aviso) { var w = document.createElement("p"); w.className = "stt"; w.textContent = x.aviso; dv.appendChild(w); }
    }).catch(function (e) { s.textContent = e.message; });
  }
  document.getElementById("spc").addEventListener("click", function () {
    var c = this; c.disabled = true;
    rd("POST", "", { acao: "login" }).then(function (x) { location.href = x.url; })
      .catch(function (e) { alert(e.message); c.disabled = false; });
  });
  function rdBuscar() {
    var q = document.getElementById("spq").value.trim(), r = document.getElementById("spr"), g = document.getElementById("spg");
    if (q.length < 2) return;
    g.disabled = true; r.textContent = "Buscando...";
    rd("GET", "?acao=buscar&q=" + encodeURIComponent(q)).then(function (x) {
      r.textContent = "";
      if (!x.itens.length) { r.textContent = "Nada encontrado."; return; }
      x.itens.forEach(function (m) {
        var d = document.createElement("div"); d.className = "rs";
        var im = document.createElement("img"); im.className = "cv"; im.alt = ""; im.width = 52; im.height = 52;
        if (m.img && m.img.indexOf("https://i.scdn.co/") === 0) im.src = m.img;
        var t = document.createElement("div");
        var n = document.createElement("b"); n.textContent = m.nome;
        var p = document.createElement("span"); p.textContent = m.artista;
        t.appendChild(n); t.appendChild(p);
        var ac = document.createElement("div"); ac.className = "acts";
        [["Tocar agora", "agora", "bt"], ["Na fila", "fila", ""]].forEach(function (o) {
          var btn = document.createElement("button");
          btn.type = "button"; btn.className = o[2]; btn.textContent = o[0];
          btn.addEventListener("click", function () {
            btn.disabled = true;
            rd("POST", "", { acao: "tocar", uri: m.uri, modo: o[1] })
              .then(function () { btn.textContent = o[1] === "agora" ? "Tocando" : "Na fila ✓"; })
              .catch(function (e) { alert(e.message); btn.disabled = false; });
          });
          ac.appendChild(btn);
        });
        d.appendChild(im); d.appendChild(t); d.appendChild(ac);
        r.appendChild(d);
      });
    }).catch(function (e) { r.textContent = e.message; }).then(function () { g.disabled = false; });
  }
  document.getElementById("spg").addEventListener("click", rdBuscar);
  document.getElementById("spq").addEventListener("keydown", function (e) { if (e.key === "Enter") rdBuscar(); });

  var ligada = false, contatos = [], ipsMap = {};
  function rdPainel() {
    var t = document.getElementById("rdt"), s = document.getElementById("rds"), e = document.getElementById("rde");
    rd("GET", "?acao=painel").then(function (x) {
      ligada = x.ligada; t.textContent = ligada ? "Desligar" : "Ligar"; t.className = ligada ? "" : "bt";
      if (!ligada) s.textContent = "Desligada. Ninguém consegue pedir músicas.";
      else if (!x.sessao) s.textContent = "Ligada (desliga sozinha em 14 h). Nenhum passageiro cadastrado agora.";
      else s.textContent = "Ligada. " + x.sessao.nome + " está a bordo: " + Math.ceil(x.sessao.restante / 60000) + " min restantes, " + x.sessao.pedidos + " pedidos restantes.";
      e.hidden = !x.sessao;
      document.getElementById("avt").value = x.aviso || ""; avStatus(x.avisoUlt); document.getElementById("tvu").value = x.tv || ""; var te = x.tvext || {}; document.getElementById("txu").value = te.base || ""; document.getElementById("txn").value = te.u || ""; document.getElementById("txs").value = te.p || "";
      if (x.wifi) { document.getElementById("wfn").value = x.wifi.nome; document.getElementById("wfs").value = x.wifi.senha; }
    }).catch(function (er) { s.textContent = er.message; });
  }
  document.getElementById("rdt").addEventListener("click", function () {
    var b = this; b.disabled = true;
    rd("POST", "", { acao: ligada ? "desligar" : "ligar" }).then(rdPainel).catch(function (er) { alert(er.message); }).then(function () { b.disabled = false; });
  });
  document.getElementById("rde").addEventListener("click", function () {
    rd("POST", "", { acao: "encerrar" }).then(rdPainel).catch(function (er) { alert(er.message); });
  });
  function avStatus(u) {
    var m = document.getElementById("avm");
    if (!u) { m.textContent = "Nenhum aviso enviado ainda."; return; }
    var h = new Date(u.t).toLocaleString("pt-BR", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
    m.textContent = u.ok ? "Último aviso (" + u.titulo + ") entregue ao ntfy em " + h + ". Se não apareceu no celular, confira a assinatura no app." : "Último aviso falhou em " + h + " (código " + u.st + ").";
  }
  document.getElementById("avg").addEventListener("click", function () {
    var a = new Uint8Array(12); crypto.getRandomValues(a);
    document.getElementById("avt").value = "kwid-" + Array.prototype.map.call(a, function (n) { return n.toString(36).slice(-1); }).join("") + "-" + Date.now().toString(36);
  });
  document.getElementById("avb").addEventListener("click", function () {
    var m = document.getElementById("avm"); m.textContent = "Salvando...";
    rd("POST", "", { acao: "aviso", topico: document.getElementById("avt").value })
      .then(function () { m.textContent = "Salvo. Assine esse mesmo nome no app ntfy."; }).catch(function (er) { m.textContent = er.message; });
  });
  document.getElementById("avx").addEventListener("click", function () {
    var m = document.getElementById("avm"); m.textContent = "Enviando teste...";
    rd("POST", "", { acao: "aviso_teste" })
      .then(function () { rdPainel(); }).catch(function (er) { m.textContent = er.message; });
  });
  document.getElementById("tvb").addEventListener("click", function () {
    var b = this, m = document.getElementById("tvm"); b.disabled = true; m.textContent = "Salvando...";
    rd("POST", "", { acao: "tv", url: document.getElementById("tvu").value })
      .then(function (x) { m.textContent = x.n === 0 ? "TV desligada." : "Salvo. O link é testado quando o passageiro abre a TV."; })
      .catch(function (er) { m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.getElementById("txb").addEventListener("click", function () {
    var b = this, m = document.getElementById("txm"); b.disabled = true; m.textContent = "Salvando...";
    rd("POST", "", { acao: "tvext", base: document.getElementById("txu").value, u: document.getElementById("txn").value, p: document.getElementById("txs").value })
      .then(function () { m.textContent = "Salvo."; }).catch(function (er) { m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.getElementById("wfb").addEventListener("click", function () {
    var b = this, m = document.getElementById("wfm"); b.disabled = true; m.textContent = "Salvando...";
    rd("POST", "", { acao: "wifi", nome: document.getElementById("wfn").value, senha: document.getElementById("wfs").value })
      .then(function () { m.textContent = "Salvo."; }).catch(function (er) { m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  function fmtTel(t) { var d = t.slice(2); return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7); }
  function ctLoad() {
    rd("GET", "?acao=contatos").then(function (x) { contatos = x.itens; ipsMap = x.ips || {}; ctRender(); })
      .catch(function (er) { document.getElementById("cts").textContent = er.message; });
  }
  function ctRender() {
    var s = document.getElementById("cts"), l = document.getElementById("ctl");
    {
      l.textContent = "";
      var mk = contatos.filter(function (c) { return c.mk; }).length;
      s.textContent = contatos.length + " contatos, " + mk + " aceitam receber ofertas.";
      contatos.forEach(function (c) {
        var d = document.createElement("div"); d.className = "ct";
        var n = document.createElement("b"); n.textContent = c.nome;
        var im = ipsMap[c.ip] || {}, bloq = !!(c.bloq || im.bloq), k = im.k || 1;
        var p = document.createElement("span"); p.textContent = fmtTel(c.tel) + (bloq ? " · BLOQUEADO" : "") + (c.ip ? " · IP " + c.ip.slice(0, 6) + (k > 1 ? " (" + k + " números, " + (im.n || 0) + " cadastros)" : "") : "") + (c.mk ? " · aceita ofertas" : " · sem ofertas") + " · " + c.n + (c.n === 1 ? " corrida" : " corridas") + " · " + new Date(c.t2).toLocaleDateString("pt-BR");
        var ac = document.createElement("div"); ac.className = "acts";
        var w = document.createElement("a"); w.href = "https://wa.me/" + c.tel; w.target = "_blank"; w.rel = "noopener"; w.textContent = "WhatsApp"; w.className = "lk";
        var a = document.createElement("button"); a.type = "button"; a.textContent = "Apagar";
        a.addEventListener("click", function () {
          if (!confirm("Apagar " + c.nome + " da lista? Não dá para desfazer. Apagar não bloqueia: a pessoa pode se cadastrar de novo.")) return;
          rd("POST", "", { acao: "apagar_contato", tel: c.tel }).then(function () {
            contatos = contatos.filter(function (x) { return x.tel !== c.tel; }); ctRender();
          }).catch(function (er) { alert(er.message); });
        });
        var bl = document.createElement("button"); bl.type = "button"; bl.textContent = bloq ? "Desbloquear" : "Bloquear";
        bl.addEventListener("click", function () {
          var outros = c.ip ? Math.max(0, k - 1) : 0;
          if (!bloq && !confirm("Bloquear " + c.nome + "? Bloqueia o número e a conexão (IP) dela, e encerra a sessão se for ela." + (outros ? " Atenção: " + outros + " outro(s) número(s) já usaram esta mesma conexão e também ficam bloqueados." : ""))) return;
          rd("POST", "", { acao: "bloquear_contato", tel: c.tel, bloquear: !bloq }).then(function () {
            c.bloq = !bloq; if (c.ip) { ipsMap[c.ip] = ipsMap[c.ip] || {}; ipsMap[c.ip].bloq = !bloq; } ctRender();
          }).catch(function (er) { alert(er.message); });
        });
        ac.appendChild(w); ac.appendChild(bl); ac.appendChild(a);
        d.appendChild(n); d.appendChild(p); d.appendChild(ac); l.appendChild(d);
      });
    }
  }
  document.getElementById("ctc").addEventListener("click", function () {
    var b = this;
    var csv = "nome;whatsapp;aceita_ofertas;corridas;ultimo_uso\n" + contatos.map(function (c) {
      return [c.nome.replace(/;/g, ","), c.tel, c.mk ? "sim" : "nao", c.n, new Date(c.t2).toISOString().slice(0, 10)].join(";");
    }).join("\n");
    (navigator.clipboard ? navigator.clipboard.writeText(csv) : Promise.reject()).then(function () { b.textContent = "Copiado"; }).catch(function () { b.textContent = "Não foi possível copiar"; });
  });

  Array.prototype.forEach.call(document.querySelectorAll(".tabs button"), function (b) {
    b.addEventListener("click", function () {
      Array.prototype.forEach.call(document.querySelectorAll(".tabs button"), function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
      Array.prototype.forEach.call(document.querySelectorAll(".tp"), function (s) { s.hidden = s.id !== "t-" + b.getAttribute("data-tab"); });
    });
  });

  var SK = "adm-sess", tmr = 0, sessExp = 0;
  var base = location.pathname.replace(/\/+$/, "");
  function sair(msg) {
    var t = key; key = ""; sessExp = 0; clearInterval(tmr);
    try { localStorage.removeItem(SK); } catch (e) {}
    if (t) fetch(base + "/sair", { method: "POST", headers: { "X-Admin-Session": t } }).catch(function () {});
    panel.hidden = true; document.getElementById("ou").hidden = true; lf.hidden = false;
    document.getElementById("key").value = "";
    lm.textContent = msg || ""; lm.className = "msg";
  }
  function relogio() {
    var s = Math.max(0, Math.floor((sessExp - Date.now()) / 1000));
    if (s <= 0) { sair("Sessão de 1 hora encerrada. Entre de novo."); return; }
    document.getElementById("exp").textContent = "Sessão: " + Math.floor(s / 60) + " min";
  }
  function iniciar(exp) {
    sessExp = exp; lf.hidden = true; document.getElementById("ou").hidden = false;
    clearInterval(tmr); relogio(); tmr = setInterval(relogio, 15000);
    cvInfo(); thLoad(); acLoad(); rdLoad(); rdPainel(); ctLoad();
  }
  document.getElementById("out").addEventListener("click", function () { sair("Você saiu."); });

  lf.addEventListener("submit", function (ev) {
    ev.preventDefault();
    lm.textContent = "Entrando..."; lm.className = "msg";
    fetch(base + "/sessao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: document.getElementById("key").value }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Erro"); return j; }); })
      .then(function (j) {
        key = j.token;
        try { localStorage.setItem(SK, JSON.stringify({ t: j.token, e: j.exp })); } catch (e) {}
        return load().then(function () { iniciar(j.exp); });
      })
      .catch(function (e) { key = ""; lm.textContent = e.message; lm.className = "msg err"; });
  });

  try {
    var sv = JSON.parse(localStorage.getItem(SK) || "null");
    if (sv && sv.t && sv.e > Date.now()) {
      key = sv.t;
      load().then(function () { iniciar(sv.e); }).catch(function () { sair(""); });
    } else if (sv) { localStorage.removeItem(SK); }
  } catch (e) {}
})();
