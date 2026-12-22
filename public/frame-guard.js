// Impede que outro site mostre a OneMedia dentro de uma moldura (iframe) para enganar a pessoa.
(function () {
  if (window.top === window.self) return;
  try {
    if (window.top.location.origin === window.location.origin) return;
  } catch (e) {
    // Outro site: o navegador não deixa ler o endereço.
  }
  document.documentElement.style.display = 'none';
  window.stop();
  try {
    window.top.location = window.location.href;
  } catch (e) {
    // Sem permissão para sair da moldura: a página continua escondida.
  }
})();
