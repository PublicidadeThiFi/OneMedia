(function () {
  var l = window.location;
  var params = new URLSearchParams(l.search);
  var p = params.get('p');

  if (p) {
    // Veio do 404.html (rota sem página própria no GitHub Pages).
    var q = params.get('q');
    var newUrl = p + (q ? ('?' + q) : '') + l.hash;
    window.history.replaceState(null, '', newUrl);
    return;
  }

  // Rotas com página própria (dist/<rota>/index.html) são servidas pelo GitHub
  // Pages em /<rota>/. O app sempre trabalhou com /<rota>, sem a barra no fim.
  if (l.pathname.length > 1 && l.pathname.charAt(l.pathname.length - 1) === '/') {
    var trimmed = l.pathname.replace(/\/+$/, '') || '/';
    // A página de vendas mudou de /home para o endereço principal.
    if (trimmed === '/home') trimmed = '/';
    window.history.replaceState(null, '', trimmed + l.search + l.hash);
  }
})();
