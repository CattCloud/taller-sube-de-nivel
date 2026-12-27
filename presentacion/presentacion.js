// Presentación del taller: avance con teclado, clics internos, pie y contador de «Ahora tú».
(function () {
  var stage = document.getElementById('escenario');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.d'));
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var EASE = 'cubic-bezier(.16, 1, .3, 1)';
  var now = -1, at = 0;

  function fit() { stage.style.setProperty('--escala', Math.min(window.innerWidth / 1600, window.innerHeight / 900)); }
  window.addEventListener('resize', fit);
  fit();

  // ----- Pie
  function icon(d) { return '<svg viewBox="0 0 20 20" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var foot = document.createElement('footer');
  foot.className = 'pie';
  var nums = '';
  for (var i = 1; i <= 11; i++) nums += '<li>' + i + '</li>';
  foot.innerHTML = '<span class="donde"></span><ol aria-label="Pasos de la guía">' + nums + '</ol><span class="mover">' +
    '<span class="cuenta"></span><button type="button" aria-label="Anterior">' + icon('M17 10H4M9.500 4.500 4 10l5.500 5.500') + '</button><button type="button" aria-label="Siguiente">' + icon('M3 10h13M10.500 4.500 16 10l-5.500 5.500') + '</button></span>';
  stage.appendChild(foot);
  var where = foot.querySelector('.donde'), count = foot.querySelector('.cuenta');
  var steps = Array.prototype.slice.call(foot.querySelectorAll('li'));
  var prevB = foot.querySelectorAll('button')[0], nextB = foot.querySelectorAll('button')[1];
  prevB.addEventListener('click', back);
  nextB.addEventListener('click', next);

  // ----- Contador: sigue corriendo aunque cambies de diapositiva
  slides.forEach(function (s) {
    if (!s.dataset.min) return;
    var left = +s.dataset.min * 60000, end = 0;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'reloj';
    s.appendChild(b);
    function paint() {
      var ms = end ? Math.max(0, end - Date.now()) : left;
      var t = Math.ceil(ms / 1000);
      b.innerHTML = Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2) + '<small>' + (!t ? 'Tiempo' : end ? 'Pausar (T)' : 'Iniciar (T)') + '</small>';
      b.classList.toggle('fin', !t);
      if (end && !t) { end = 0; left = 0; }
    }
    b.addEventListener('click', function () {
      if (end) { left = Math.max(0, end - Date.now()); end = 0; }
      else { if (!left) left = +s.dataset.min * 60000; end = Date.now() + left; }
      paint();
    });
    setInterval(function () { if (end) paint(); }, 250);
    paint();
  });

  // ----- Clics internos
  function apply() {
    var s = slides[now];
    s.querySelectorAll('[data-en]').forEach(function (e) { e.classList.toggle('on', at >= +e.dataset.en); });
    s.querySelectorAll('[data-marca]').forEach(function (e) { e.classList.toggle('on', at >= +e.dataset.marca); });
    s.querySelectorAll('[data-pasa]').forEach(function (e) { e.classList.toggle('pasado', at >= +e.dataset.pasa); });
    s.querySelectorAll('[data-sale]').forEach(function (e) { e.classList.toggle('fuera', at >= +e.dataset.sale); });
    prevB.disabled = now === 0 && at === 0;
    nextB.disabled = now === slides.length - 1 && at === total(s);
  }
  function total(s) { return +(s.dataset.pasos || 0); }

  function go(n, stepAt) {
    n = Math.max(0, Math.min(slides.length - 1, n));
    var dir = n < now ? -1 : 1, first = now === -1;
    var s = slides[n];
    slides.forEach(function (x) { x.classList.toggle('activa', x === s); });
    now = n;
    at = stepAt || 0;
    document.body.className = s.classList.contains('portada') ? 'es-portada' : s.classList.contains('descanso') ? 'es-descanso' : s.classList.contains('ahora') ? 'es-ahora' : '';
    where.textContent = s.dataset.bloque;
    count.textContent = (n + 1) + ' / ' + slides.length;
    var on = (s.dataset.guia || '').split(' ');
    steps.forEach(function (li, i) { li.classList.toggle('on', on.indexOf(String(i + 1)) > -1); });
    document.title = (n + 1) + '. ' + s.querySelector('h1, h2').textContent + ' · Sube de nivel tu juego';
    history.replaceState(null, '', '#' + (n + 1));
    apply();
    if (!first && s.animate) {
      Array.prototype.forEach.call(s.children, function (el, i) {
        if (el.hasAttribute('data-en')) return;
        var from = { opacity: 0 };
        if (!calm.matches) from.transform = 'translateX(' + 36 * dir + 'px)';
        el.animate([from, { opacity: 1 }], { duration: 420, delay: Math.min(i, 3) * 50, easing: EASE, fill: 'backwards' });
      });
    }
    if (n === 0) shuffle();
  }
  function next() { if (at < total(slides[now])) { at++; apply(); } else if (now < slides.length - 1) go(now + 1); }
  function back() { if (at > 0) { at--; apply(); } else if (now > 0) go(now - 1, total(slides[now - 1])); }

  // ----- Portada: el número secreto gira y se detiene
  function shuffle() {
    var el = document.getElementById('secreto');
    if (calm.matches) return;
    var n = 0;
    (function tick() {
      n++;
      el.textContent = n > 22 ? '50' : ('0' + (1 + Math.floor(Math.random() * 99))).slice(-2);
      if (n <= 22 && now === 0) setTimeout(tick, 40 + n * n * .5);
    })();
  }

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === ' ' && e.target.closest('button, a')) return;
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ') next();
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') back();
    else if (k === 'Home') go(0);
    else if (k === 'End') go(slides.length - 1);
    else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
    else if (k === 't' || k === 'T') { var r = slides[now].querySelector('.reloj'); if (r) r.click(); }
    else return;
    e.preventDefault();
  });
  window.addEventListener('hashchange', function () { go((parseInt(location.hash.slice(1), 10) || 1) - 1); });
  go((parseInt(location.hash.slice(1), 10) || 1) - 1);
})();
