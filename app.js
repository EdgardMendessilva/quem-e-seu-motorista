(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- tema claro/escuro (sem gravar nada no navegador) ---------- */
  var tt = document.getElementById("tt"), ttl = document.getElementById("ttl");
  function themeLabel() {
    var light = root.getAttribute("data-theme") === "light";
    if (ttl) ttl.textContent = light ? "Claro" : "Escuro";
    if (tt) { tt.setAttribute("aria-pressed", light ? "true" : "false"); tt.setAttribute("aria-label", light ? "Tema claro ativo. Mudar para escuro" : "Tema escuro ativo. Mudar para claro"); }
  }
  window.addEventListener("themechange", function () { themeLabel(); paint(); });
  if (tt) tt.addEventListener("click", function () {
    window.__themeTouched = true;
    root.setAttribute("data-theme", root.getAttribute("data-theme") === "light" ? "dark" : "light");
    themeLabel(); paint();
  });
  themeLabel();

  /* ---------- fundo que se transforma conforme a rolagem ---------- */
  var PAL = {
    dark:  ["#0a0d12", "#0b1522", "#0c1c26", "#10181a", "#1a160d", "#0a0d12"],
    light: ["#eef1f4", "#e5ebf2", "#dfeaec", "#e9ecea", "#ebeae6", "#eef1f4"]
  };
  var secs = [].slice.call(document.querySelectorAll("[data-tone]")), anchors = [];

  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function mix(a, b, t) {
    var x = hex(a), y = hex(b);
    return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * t); }).join(",") + ")";
  }
  function measure() {
    var sy = window.pageYOffset;
    anchors = secs.map(function (s) {
      var r = s.getBoundingClientRect();
      return { y: r.top + sy + r.height / 2, tone: +s.getAttribute("data-tone") };
    });
  }
  function paint() {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var sy = window.pageYOffset;
    root.style.setProperty("--p", Math.min(1, Math.max(0, sy / max)).toFixed(4));
    if (reduce || !anchors.length) return;
    var pal = PAL[root.getAttribute("data-theme") === "light" ? "light" : "dark"];
    var yc = sy + window.innerHeight * 0.5, col;
    if (yc <= anchors[0].y) col = pal[anchors[0].tone];
    else if (yc >= anchors[anchors.length - 1].y) col = pal[anchors[anchors.length - 1].tone];
    else {
      for (var i = 0; i < anchors.length - 1; i++) {
        if (yc >= anchors[i].y && yc < anchors[i + 1].y) {
          var t = (yc - anchors[i].y) / (anchors[i + 1].y - anchors[i].y);
          t = t * t * (3 - 2 * t);
          col = mix(pal[anchors[i].tone], pal[anchors[i + 1].tone], t);
          break;
        }
      }
    }
    if (col) root.style.setProperty("--bg", col);
  }
  var tick = false;
  function onScroll() { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; paint(); }); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { measure(); paint(); });
  window.addEventListener("load", function () { measure(); paint(); });
  measure(); paint();

  /* ---------- quadros que aparecem ao rolar ---------- */
  var rv = [].slice.call(document.querySelectorAll(".rv"));
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    rv.forEach(function (el) { io.observe(el); });
  } else { rv.forEach(function (el) { el.classList.add("in"); }); }

  /* ---------- comentários (moderados) ---------- */
  var API = "/api/comments", list = document.getElementById("cl"),
      f = document.getElementById("cf"), m = document.getElementById("cm"), b = document.getElementById("cb");
  if (!f) return;
  function say(t, c) { m.textContent = t; m.className = "msg " + (c || ""); }
  function note(t) {
    list.textContent = "";
    var e = document.createElement("p"); e.className = "hint mt12"; e.textContent = t; list.appendChild(e);
  }
  function render(items) {
    if (!items.length) { note("Ainda não há comentários publicados."); return; }
    list.textContent = "";
    items.forEach(function (c) {
      var d = document.createElement("div"); d.className = "cm";
      var n = document.createElement("b"); n.textContent = c.name;
      var t = document.createElement("time"); t.textContent = new Date(c.ts).toLocaleDateString("pt-BR");
      var p = document.createElement("p"); p.textContent = c.text;
      d.appendChild(n); d.appendChild(t); d.appendChild(p); list.appendChild(d);
    });
  }
  function load() {
    fetch(API).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(render)
      .catch(function () { note("Os comentários aparecem aqui quando a página está publicada."); });
  }
  f.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var text = document.getElementById("ct").value.trim();
    if (text.length < 2) { say("Escreva um comentário.", "err"); return; }
    if (!document.getElementById("ck").checked) { say("Marque a concordância com o registro de segurança para enviar.", "err"); return; }
    b.disabled = true; say("Enviando...");
    fetch(API, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: document.getElementById("cn").value, contact: document.getElementById("cc").value, text: text,
        consent: document.getElementById("ck").checked, website: document.getElementById("ch").value
      })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok) throw new Error((x.j && x.j.error) || "Erro");
        document.getElementById("ct").value = "";
        say("Comentário enviado! Ele aparece aqui depois que o Edgard aprovar. Obrigado!", "ok");
      })
      .catch(function (e) { say(e.message && e.message !== "Failed to fetch" ? e.message : "Não foi possível publicar agora.", "err"); })
      .then(function () { b.disabled = false; });
  });
  load();
})();

(function () {
  var b = document.getElementById("cv");
  if (!b) return;
  fetch("/api/curriculo?info", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j && j.exists) b.hidden = false; })
    .catch(function () {});
})();

(function(){var bs=document.querySelectorAll('.fb[data-inf]');bs.forEach(function(b){b.addEventListener('click',function(){var id=b.getAttribute('data-inf'),box=document.getElementById(id),abrir=box.hidden;bs.forEach(function(x){x.setAttribute('aria-expanded','false');x.querySelector('i').textContent='+';document.getElementById(x.getAttribute('data-inf')).hidden=true});if(abrir){box.hidden=false;b.setAttribute('aria-expanded','true');b.querySelector('i').textContent='\u2212'}})})})();

(function(){try{if(sessionStorage.getItem("visita-ok"))return;sessionStorage.setItem("visita-ok","1")}catch(e){}
var qr=/[?&]o=qr(&|$)/.test(location.search);
try{fetch("/api/visita",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({o:qr?"qr":""}),keepalive:true}).catch(function(){})}catch(e){}})();
