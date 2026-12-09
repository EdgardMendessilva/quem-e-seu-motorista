// Roda antes da pintura: tema inicial ESCURO (padrão) e marcador de JS ativo.
// O Edgard pode trocar o tema inicial pelo painel; a pessoa que visita sempre pode alternar no botão.
// Não grava nada no navegador.
(function () {
  var d = document.documentElement;
  d.classList.add("js");
  d.setAttribute("data-theme", "dark");
  if (!window.fetch) return;
  fetch("/api/tema", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (j && j.theme === "light" && !window.__themeTouched) {
        d.setAttribute("data-theme", "light");
        window.dispatchEvent(new Event("themechange"));
      }
    })
    .catch(function () {});
})();
