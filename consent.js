// Aviso de cookies/LGPD e, depois do "Aceitar", um cartão flutuante pedindo 5 estrelas
// que sobe devagar conforme a pessoa rola a página. Não define cookies: só um marcador
// temporário (sessionStorage) para o aviso não voltar na mesma visita.
(function () {
  var KEY = "aviso-ok", KEY2 = "estrelas-fechado";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function set(k) { try { sessionStorage.setItem(k, "1"); } catch (e) {} }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  /* ---------- cartão das estrelas: sobe conforme a rolagem ---------- */
  function startStars() {
    if (get(KEY2)) return;
    var card = el("aside", "fl");
    card.setAttribute("role", "region");
    card.setAttribute("aria-label", "Pedido de avaliação");
    card.setAttribute("aria-hidden", "true");
    var x = el("button", "x", "×");
    x.type = "button"; x.setAttribute("aria-label", "Fechar");
    var h = el("h2", "", "Sua avaliação é muito importante para ele.");
    var s = el("div", "stars", "★★★★★"); s.setAttribute("aria-hidden", "true");
    var m = el("p", "", "Ao final da corrida, avalie no seu aplicativo da 99. Deixe 5 estrelas!");
    card.appendChild(x); card.appendChild(h); card.appendChild(s); card.appendChild(m);
    document.body.appendChild(card);
    // reserva espaço no fim da página para o cartão nunca cobrir o rodapé
    var pad = function () { document.body.style.paddingBottom = (card.offsetHeight + 24) + "px"; };
    pad();

    var done = false, ticking = false;
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function update() {
      ticking = false;
      if (done) return;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var r = max > 0 ? window.scrollY / max : 0;
      var t = clamp((r - 0.10) / 0.30);           // começa a subir aos 10% e chega inteiro aos 40%
      card.style.transform = reduce ? "none" : "translateY(" + ((1 - t) * 140).toFixed(1) + "%)";
      card.style.pointerEvents = t > 0.6 ? "auto" : "none";
      card.setAttribute("aria-hidden", t > 0.6 ? "false" : "true");
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    function close() {
      done = true; set(KEY2);
      window.removeEventListener("scroll", onScroll);
      if (!reduce) card.style.transform = "translateY(140%)";
      setTimeout(function () { if (card.parentNode) card.parentNode.removeChild(card); document.body.style.paddingBottom = ""; }, 900);
    }
    x.addEventListener("click", close);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () { pad(); onScroll(); });
    update();
  }

  /* ---------- aviso de cookies / LGPD ---------- */
  if (get(KEY)) { startStars(); return; }

  var bar = el("div", "ck");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Aviso de cookies e privacidade");
  var p = el("p", "", "Este site não usa cookies de rastreamento nem de publicidade. Os dados dos comentários seguem a LGPD. ");
  var a = el("a", "", "Política de privacidade (LGPD)");
  a.href = "/privacidade/";
  p.appendChild(a);
  var ok = el("button", "pbtn ckb", "Aceitar");
  ok.type = "button";
  bar.appendChild(p); bar.appendChild(ok);
  document.body.appendChild(bar);
  // entra devagar, um instante depois de a página abrir
  setTimeout(function () { bar.classList.add("on"); }, 1400);

  ok.addEventListener("click", function () {
    set(KEY);
    bar.classList.remove("on");
    setTimeout(function () { if (bar.parentNode) bar.parentNode.removeChild(bar); }, 900);
    startStars();
  });
})();
