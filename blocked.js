// Página-isca: sequência de avisos bem-humorados (nada ofensivo, tudo fechável).
(function () {
  if (!document.body.hasAttribute("data-trap")) return;
  var path = (location.pathname || "/").slice(0, 60);

  var steps = [
    { t: "Hei!", m: "O que você quer aqui?", b: "Boa, tenta a próxima!" },
    { t: "🔎 Procurando " + path, m: "Aqui não tem nada de interessante. Só um motorista e uns projetos.", b: "Tentar outra porta" },
    { t: "Sério?", m: "Isso já é a segunda tentativa. A gente vai ficar nisso o dia todo?", b: "Só mais uma…" },
    { t: "Ok, você venceu pela insistência 😄", m: "Em vez de bater em porta fechada, que tal conhecer o que o Edgard constrói? Ele gosta de conversar com quem entende de segurança.", last: true }
  ];

  var i = 0, ov, prevFocus = document.activeElement;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function close() {
    if (ov) { document.body.removeChild(ov); ov = null; }
    document.removeEventListener("keydown", onKey);
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  }

  function onKey(e) { if (e.key === "Escape") close(); }

  function draw() {
    var s = steps[i];
    if (!ov) {
      ov = el("div", "ov");
      document.body.appendChild(ov);
      document.addEventListener("keydown", onKey);
    }
    ov.textContent = "";
    var d = el("div", "dlg");
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-modal", "true");
    d.setAttribute("aria-labelledby", "dt");

    var x = el("button", "x", "×");
    x.type = "button"; x.setAttribute("aria-label", "Fechar");
    x.addEventListener("click", close);

    var h = el("h2", "", s.t); h.id = "dt";
    var p = el("p", "", s.m);
    d.appendChild(x); d.appendChild(h); d.appendChild(p);

    var first;
    if (s.last) {
      var a1 = el("a", "pbtn", "Ver a página do Edgard"); a1.href = "/";
      var a2 = el("a", "pbtn alt", "Falar com o Edgard"); a2.href = "https://wa.me/5511914065979";
      a2.target = "_blank"; a2.rel = "noopener";
      d.appendChild(a1); d.appendChild(a2); first = a1;
    } else {
      var b = el("button", "pbtn", s.b); b.type = "button";
      b.addEventListener("click", function () { i++; draw(); });
      d.appendChild(b); first = b;
    }
    ov.appendChild(d);
    first.focus();
  }

  setTimeout(draw, 600);
})();
