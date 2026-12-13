(function () {
  var key = "";
  var lf = document.getElementById("lf"), lm = document.getElementById("lm"),
      panel = document.getElementById("panel"),
      pend = document.getElementById("pend"), appr = document.getElementById("appr");

  function api(method, body) {
    return fetch("/api/moderate", {
      method: method,
      headers: { "Content-Type": "application/json", "X-Admin-Key": key },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().then(function (j) {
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
    return fetch("/api/curriculo", { method: method, headers: { "X-Admin-Key": key }, body: body })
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
    fetch("/api/tema", { method: "POST", headers: { "Content-Type": "application/json", "X-Admin-Key": key }, body: JSON.stringify({ theme: v }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Erro"); return j; }); })
      .then(function () { thm.textContent = "Salvo: o site abre no tema " + (v === "light" ? "claro" : "escuro") + "."; })
      .catch(function (e) { thm.textContent = e.message; })
      .then(function () { ths.disabled = false; });
  });

  function acLoad() {
    var s = document.getElementById("acs"), l = document.getElementById("acl");
    fetch("/api/visita", { headers: { "X-Admin-Key": key }, cache: "no-store" })
      .then(function (r) { return r.json().then(function (x) { if (!r.ok) throw new Error(x.error || "Erro"); return x; }); })
      .then(function (x) {
        s.textContent = "Total: " + x.total_v + " acessos, " + x.total_q + " pelo QR Code (contagem aproximada, a partir de hoje).";
        l.textContent = "";
        x.dias.forEach(function (d) {
          var p = document.createElement("p");
          p.className = "hint";
          p.textContent = d.d.split("-").reverse().join("/") + ": " + d.v + " acessos, " + d.q + " pelo QR";
          l.appendChild(p);
        });
      }).catch(function () { s.textContent = "Não foi possível carregar."; });
  }
  function rd(metodo, q, corpo) {
    return fetch("/api/radio" + (q || ""), {
      method: metodo,
      headers: { "Content-Type": "application/json", "X-Admin-Key": key },
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: "no-store"
    }).then(function (r) {
      return r.json().then(function (x) { if (!r.ok) throw new Error(x.error || "Erro"); return x; });
    });
  }
  function rdLoad() {
    var s = document.getElementById("sps"), c = document.getElementById("spc"), b = document.getElementById("spb");
    var vindo = location.search.indexOf("sp=ok") >= 0 ? "Spotify conectado. " : location.search.indexOf("sp=erro") >= 0 ? "A conexão com o Spotify falhou. Tente de novo. " : "";
    rd("GET", "?acao=estado").then(function (x) {
      if (!x.conectado) { s.textContent = vindo + "Spotify não conectado."; c.hidden = false; c.textContent = "Conectar Spotify"; b.hidden = true; return; }
      var ap = x.aparelhos.map(function (a) { return a.nome + (a.ativo ? " (ativo)" : ""); }).join(", ");
      s.textContent = vindo + "Spotify conectado. " + (ap ? "Aparelhos: " + ap + "." : "Nenhum aparelho aberto: abra o Spotify no celular.") + (x.aviso ? " Aviso: " + x.aviso : "");
      c.hidden = true; b.hidden = false;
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
        var d = document.createElement("div"); d.className = "cm";
        var n = document.createElement("b"); n.textContent = m.nome;
        var p = document.createElement("p"); p.textContent = m.artista;
        d.appendChild(n); d.appendChild(p);
        [["Tocar agora", "agora"], ["Na fila", "fila"]].forEach(function (o) {
          var btn = document.createElement("button");
          btn.type = "button"; btn.className = "mt"; btn.textContent = o[0];
          btn.addEventListener("click", function () {
            btn.disabled = true;
            rd("POST", "", { acao: "tocar", uri: m.uri, modo: o[1] })
              .then(function () { btn.textContent = o[1] === "agora" ? "Tocando" : "Na fila"; })
              .catch(function (e) { alert(e.message); btn.disabled = false; });
          });
          d.appendChild(btn); d.appendChild(document.createTextNode(" "));
        });
        r.appendChild(d);
      });
    }).catch(function (e) { r.textContent = e.message; }).then(function () { g.disabled = false; });
  }
  document.getElementById("spg").addEventListener("click", rdBuscar);
  document.getElementById("spq").addEventListener("keydown", function (e) { if (e.key === "Enter") rdBuscar(); });

  lf.addEventListener("submit", function (ev) {
    ev.preventDefault();
    key = document.getElementById("key").value;
    lm.textContent = "Entrando...";
    load().then(function () { lf.hidden = true; cvInfo(); thLoad(); acLoad(); rdLoad(); })
      .catch(function (e) { lm.textContent = e.message; lm.className = "msg err"; });
  });
})();
