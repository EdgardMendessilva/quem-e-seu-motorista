// Roda antes da pintura: tema inicial (segue o sistema) e marcador de JS ativo. Não grava nada no navegador.
(function () {
  var d = document.documentElement;
  d.classList.add("js");
  var light = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
  d.setAttribute("data-theme", light ? "light" : "dark");
})();
