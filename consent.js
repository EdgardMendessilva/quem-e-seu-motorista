// Aviso de cookies/LGPD e, depois do "Aceitar", o pedido de 5 estrelas.
// Não define cookies. Guarda só um marcador temporário (sessionStorage) para o aviso
// não reaparecer na mesma visita; ele some ao fechar a aba.
(function () {
  var KEY = "aviso-ok";
  try { if (sessionStorage.getItem(KEY)) return; } catch (e) {}

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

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

  function stars() {
    var prev = document.activeElement;
    var ov = el("div", "ov");
    var d = el("div", "dlg");
    d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "st-t");
    var x = el("button", "x", "×");
    x.type = "button"; x.setAttribute("aria-label", "Fechar");
    var h = el("h2", "", "Sua avaliação é muito importante para ele."); h.id = "st-t";
    var s = el("div", "stars", "★★★★★"); s.setAttribute("aria-hidden", "true");
    var m = el("p", "", "Ao final da corrida, avalie no seu aplicativo da 99. Deixe 5 estrelas!");
    var b = el("button", "pbtn", "Pode deixar!"); b.type = "button";
    d.appendChild(x); d.appendChild(h); d.appendChild(s); d.appendChild(m); d.appendChild(b);
    ov.appendChild(d); document.body.appendChild(ov);
    function close() {
      document.removeEventListener("keydown", onKey);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      if (prev && prev.focus) prev.focus();
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    x.addEventListener("click", close); b.addEventListener("click", close);
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    b.focus();
  }

  ok.addEventListener("click", function () {
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
    bar.parentNode.removeChild(bar);
    stars();
  });
})();
