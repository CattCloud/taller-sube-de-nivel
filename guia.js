// Guía del taller: arma la línea de estaciones, recuerda dónde te quedaste y copia los prompts.
(function () {
  var KEY = 'sdn-guia-v1';
  var stops = Array.prototype.slice.call(document.querySelectorAll('.stop'));
  var rail = document.getElementById('rail');
  var signDot = document.getElementById('signDot');
  var signWhere = document.getElementById('signWhere');
  var state = { last: null, done: [], checks: {} };
  try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  var total = stops.filter(function (s) { return s.dataset.n; }).length;

  // ----- Línea de estaciones
  var ol = document.createElement('ol');
  var prevBlock = null;
  var links = {};
  stops.forEach(function (s, i) {
    if ('aid' in s.dataset) return;
    var block = s.dataset.block || '';
    var li;
    if (block && block !== prevBlock) {
      li = document.createElement('li');
      li.className = 'zone';
      li.textContent = block;
      ol.appendChild(li);
    }
    li = document.createElement('li');
    if (block !== prevBlock && i > 0) li.className = 'gap';
    prevBlock = block;
    var a = document.createElement('a');
    a.href = '#' + s.id;
    var n = s.dataset.n;
    a.innerHTML = '<span class="dot' + (n ? '' : ' small') + '">' + (n || '') + '</span><span class="name">' + esc(s.dataset.title) + '</span>';
    a.setAttribute('aria-label', (n ? 'Paso ' + n + ': ' : '') + s.dataset.title);
    li.appendChild(a);
    ol.appendChild(li);
    links[s.id] = a;
  });
  var marker = document.createElement('span');
  marker.className = 'marker';
  marker.setAttribute('aria-hidden', 'true');
  var flag = document.createElement('span');
  flag.className = 'flag';
  flag.textContent = 'Aquí te quedaste';
  ol.appendChild(marker);
  ol.appendChild(flag);
  rail.appendChild(ol);

  // ----- Prompts: barra con Copiar y corchetes resaltados
  document.querySelectorAll('.prompt').forEach(function (box) {
    var pre = box.querySelector('pre');
    var text = pre.textContent.replace(/^\n+|\s+$/g, '');
    pre.innerHTML = esc(text).replace(/\[[^\]\n]+\]/g, '<mark>$&</mark>');
    var bar = document.createElement('div');
    bar.className = 'prompt-bar';
    bar.innerHTML = '<span>' + (box.dataset.kind || 'Pídele a tu asistente') + '</span>';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy';
    btn.textContent = 'Copiar';
    btn.addEventListener('click', function () {
      copy(text).then(function () {
        btn.textContent = 'Copiado';
        btn.classList.add('ok');
        setTimeout(function () { btn.textContent = 'Copiar'; btn.classList.remove('ok'); }, 1800);
      });
    });
    bar.appendChild(btn);
    box.insertBefore(bar, pre);
  });
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacy(text); });
    }
    return legacy(text);
  }
  function legacy(text) {
    var t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); } catch (e) {}
    t.remove();
    return Promise.resolve();
  }

  // ----- Listas «Revisa»: casillas que se recuerdan
  stops.forEach(function (s) {
    var saved = state.checks[s.id] || [];
    s.querySelectorAll('.check li').forEach(function (li, i) {
      var label = document.createElement('label');
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!saved[i];
      var span = document.createElement('span');
      while (li.firstChild) span.appendChild(li.firstChild);
      label.appendChild(input);
      label.appendChild(span);
      li.appendChild(label);
      input.addEventListener('change', function () {
        var arr = state.checks[s.id] || (state.checks[s.id] = []);
        arr[i] = input.checked;
        save();
      });
    });
  });

  // ----- Pie de cada estación
  var mains = stops.filter(function (s) { return !('aid' in s.dataset); });
  stops.forEach(function (s) {
    var foot = document.createElement('div');
    foot.className = 'foot';
    var i = mains.indexOf(s);
    if (i === -1) {
      var back = document.createElement('button');
      back.type = 'button';
      back.className = 'btn';
      back.textContent = 'Volver a mi paso';
      back.addEventListener('click', function () { location.hash = '#' + (state.lastMain || mains[0].id); });
      foot.appendChild(back);
    } else {
      if (i > 0) {
        var p = document.createElement('a');
        p.className = 'prev';
        p.href = '#' + mains[i - 1].id;
        p.textContent = '← ' + mains[i - 1].dataset.title;
        foot.appendChild(p);
      }
      if (i < mains.length - 1) {
        var nx = mains[i + 1];
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.innerHTML = '<small>' + (nx.dataset.n ? 'Siguiente paso' : 'Siguiente') + '</small>' + esc(nx.dataset.title) + ' →';
        b.addEventListener('click', function () {
          location.hash = '#' + nx.id;
        });
        foot.appendChild(b);
      }
    }
    s.appendChild(foot);
  });

  // ----- Mostrar una estación
  function place(a, small) {
    var d = a.querySelector('.dot');
    var x = d.offsetLeft, y = d.offsetTop;
    var el = d.offsetParent;
    while (el && el !== ol) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
    marker.classList.toggle('small', small);
    marker.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    flag.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  var current = null;
  function show(id, resumed) {
    var s = document.getElementById(id);
    if (!s || stops.indexOf(s) === -1) s = stops[0];
    current = s;
    var isAid = 'aid' in s.dataset;
    var railId = isAid ? (state.lastMain && links[state.lastMain] ? state.lastMain : mains[0].id) : s.id;
    if (!isAid) state.max = Math.max(state.max || 0, mains.indexOf(s));
    stops.forEach(function (x) { x.classList.toggle('is-active', x === s); });
    Object.keys(links).forEach(function (k) {
      var a = links[k];
      if (k === railId) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      a.parentNode.classList.toggle('is-done', mains.indexOf(document.getElementById(k)) < (state.max || 0));
    });
    var n = s.dataset.n;
    var rn = document.getElementById(railId).dataset.n;
    signDot.textContent = rn || '';
    marker.textContent = rn || '';
    document.querySelectorAll('.sign-help').forEach(function (h) {
      if (h.getAttribute('href') === '#' + s.id) h.setAttribute('aria-current', 'page'); else h.removeAttribute('aria-current');
    });
    signWhere.textContent = n ? 'Paso ' + n + ' de ' + total : (isAid ? 'Ayuda' : s.dataset.title);
    place(links[railId], !rn);
    links[railId].scrollIntoView({ block: 'nearest', inline: 'center' });
    flag.classList.toggle('on', !!resumed);
    if (resumed) setTimeout(function () { flag.classList.remove('on'); }, 4000);
    state.last = s.id;
    if (!('aid' in s.dataset)) state.lastMain = s.id;
    save();
    document.title = s.dataset.title + ' · Sube de nivel tu juego';
  }
  window.addEventListener('hashchange', function () {
    show(location.hash.slice(1));
    window.scrollTo(0, 0);
    var h = current.querySelector('h1');
    if (h) h.focus({ preventScroll: true });
  });
  function replace() { var a = document.querySelector('.rail a[aria-current]'); if (a) place(a, !a.querySelector('.dot').textContent); }
  window.addEventListener('resize', replace);

  var start = location.hash.slice(1);
  var resumed = !start && state.last && state.last !== stops[0].id;
  marker.style.transition = 'none';
  show(start || state.last || stops[0].id, resumed);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(replace);
  requestAnimationFrame(function () { marker.style.transition = ''; });
})();
