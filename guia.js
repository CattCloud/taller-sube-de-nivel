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

  // ----- Prompts: barra con Copiar, corchetes resaltados y campos que arman el texto
  state.fields = state.fields || {};
  var code = {}; // archivos elegidos: solo en memoria, no se guardan
  function mark(t) { return esc(t).replace(/\[[^\]\n]+\]|«[^»\n]+ líneas?»/g, '<mark>$&</mark>'); }

  document.querySelectorAll('.prompt').forEach(function (prompt) {
    var pre = prompt.querySelector('pre');
    var template = pre.textContent.replace(/^\n+|\s+$/g, '');
    var scope = prompt.closest('.adapt');
    var bar = document.createElement('div');
    bar.className = 'prompt-bar';
    bar.innerHTML = '<span>' + (prompt.dataset.kind || 'Pídele a tu asistente') + '</span>';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy';
    btn.textContent = 'Copiar';
    bar.appendChild(btn);
    prompt.insertBefore(bar, pre);
    var note = document.createElement('p');
    note.className = 'prompt-note';
    note.setAttribute('role', 'status');
    prompt.appendChild(note);

    var build = scope ? builder(scope, template) : function () { return { text: template, view: template }; };
    function render() { pre.innerHTML = mark(build().view); note.textContent = ''; }
    render();
    if (scope) {
      scope.addEventListener('input', render);
      scope.addEventListener('change', render);
      scope.addEventListener('refresh', render);
    }
    btn.addEventListener('click', function () {
      var r = build();
      if (r.need) {
        note.textContent = 'Falta completar: ' + r.need.label + '.';
        r.need.el.focus();
        return;
      }
      copy(r.text).then(function () {
        btn.textContent = 'Copiado';
        btn.classList.add('ok');
        if (r.files.length) note.textContent = 'Falta pegar a mano: ' + r.files.join(', ') + '.';
        setTimeout(function () { btn.textContent = 'Copiar'; btn.classList.remove('ok'); }, 1800);
      });
    });
  });

  // Valor de un campo por su nombre; las opciones llevan su descripción entre paréntesis.
  function value(scope, name) {
    var els = scope.querySelectorAll('[name="' + name + '"]');
    if (!els.length) return '';
    if (els[0].type !== 'radio' && els[0].type !== 'checkbox') return els[0].value.trim();
    return Array.prototype.filter.call(els, function (e) { return e.checked && e.value; }).map(function (e) {
      var d = e.parentNode.querySelector('span');
      var t = e.value;
      if (name === 'estilo' || name === 'caracteristicas') t = t.toLowerCase() + ' (' + d.textContent + ')';
      else if (name === 'fondo' || name === 'motivo') t = t.toLowerCase();
      return t;
    }).join(name === 'motivo' ? ', ' : ' y ');
  }

  function builder(scope, template) {
    return function () {
      var need = null, files = [], out = { text: [], view: [] };
      template.split('\n').forEach(function (line) {
        var drop = false;
        var parts = { text: line, view: line };
        (line.match(/\{[\w.-]+\??\}/g) || []).forEach(function (token) {
          var key = token.slice(1, -1), t, v;
          var optional = key.slice(-1) === '?';
          if (optional) key = key.slice(0, -1);
          if (key.indexOf('.') > -1) {
            var f = code[scope.dataset.adapt + ':' + key];
            if (f) { t = f.text; var n = f.lines; v = '«' + key + ' · ' + n + (n === 1 ? ' línea»' : ' líneas»'); }
            else if (optional) { t = v = ''; drop = true; out.text.pop(); out.view.pop(); }
            else { t = v = '[pega aquí tu ' + key + ']'; files.push(key); }
          } else {
            t = value(scope, key);
            if (key === 'funcion') t = value(scope, 'otra') || t;
            if (key === 'distribucion') t = value(scope, 'otradist') || t;
            if (key === 'protagonista') t = value(scope, 'otraprota') || t;
            if (key === 'caracteristicas') t = [t, value(scope, 'propia')].filter(Boolean).join(' y ');
            if (key === 'error' && value(scope, 'sinerror')) t = 'no hay error';
            var el = scope.querySelector('[name="' + key + '"]');
            var box = scope.querySelector('[data-need="' + key + '"]');
            var label = el && el.dataset.req;
            if (!t && (label || box)) {
              label = label || (key === 'funcion' ? 'elige una función' : 'elige o escribe una característica');
              if (!need) need = { label: label, el: el };
              t = '[' + label + ']';
            }
            if (!t) drop = true;
            v = t;
          }
          parts.text = parts.text.split(token).join(t);
          parts.view = parts.view.split(token).join(v);
        });
        if (!drop) { out.text.push(parts.text); out.view.push(parts.view); }
      });
      var tidy = function (a) { return a.join('\n').replace(/\n{3,}/g, '\n\n').trim(); };
      return { text: tidy(out.text), view: tidy(out.view), need: need, files: files };
    };
  }

  // Campos: restaurar lo escrito y guardarlo
  var fields = document.querySelectorAll('.adapt input:not([type=file]), .adapt textarea');
  function keyOf(el) { return el.closest('.adapt').dataset.adapt + ':' + el.name; }
  function remember(el) {
    var k = keyOf(el);
    if (el.type === 'radio' || el.type === 'checkbox') {
      state.fields[k] = Array.prototype.filter.call(el.closest('.adapt').querySelectorAll('[name="' + el.name + '"]'), function (e) { return e.checked; }).map(function (e) { return e.value; });
    } else state.fields[k] = el.value;
    save();
  }
  fields.forEach(function (el) {
    var v = state.fields[keyOf(el)];
    if (v === undefined) return;
    if (el.type === 'radio' || el.type === 'checkbox') el.checked = v.indexOf(el.value) > -1;
    else el.value = v;
  });
  var picked = [];
  fields.forEach(function (el) {
    el.addEventListener('input', function () { remember(el); });
    el.addEventListener('change', function () {
      var max = +el.dataset.max;
      if (max && el.checked) {
        var on = Array.prototype.slice.call(el.closest('.adapt').querySelectorAll('[name="' + el.name + '"]:checked'));
        if (on.length > max) {
          var old = picked.filter(function (p) { return p !== el && p.checked; })[0] || on.filter(function (p) { return p !== el; })[0];
          old.checked = false;
        }
        picked = picked.filter(function (p) { return p !== el; }).concat(el);
      }
      remember(el);
    });
  });
  document.querySelectorAll('.adapt').forEach(function (s) { s.dispatchEvent(new Event('refresh')); });

  // Sugerencias: data-add suma o quita una palabra; data-set escribe la idea completa
  document.querySelectorAll('.chip').forEach(function (chip) {
    var el = chip.closest('.adapt').querySelector('[name="' + (chip.dataset.add || chip.dataset.set) + '"]');
    var word = chip.textContent;
    function list() { return el.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
    function sync() { chip.setAttribute('aria-pressed', chip.dataset.add ? list().indexOf(word) > -1 : el.value === word); }
    chip.addEventListener('click', function () {
      if (chip.dataset.set) el.value = word;
      else {
        var l = list(), i = l.indexOf(word);
        if (i > -1) l.splice(i, 1); else l.push(word);
        el.value = l.join(', ');
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    el.addEventListener('input', sync);
    sync();
  });

  // Archivos: se leen en el navegador, no salen de la computadora
  document.querySelectorAll('[data-files]').forEach(function (input) {
    var scope = input.closest('.adapt');
    var all = input.dataset.files.split(' ');
    var names = all.map(function (n) { return n.replace('?', ''); });
    var listEl = input.closest('.field').querySelector('.files');
    var wrong = [];
    function paint() {
      listEl.innerHTML = names.map(function (n, i) {
        var f = code[scope.dataset.adapt + ':' + n];
        return '<li class="' + (f ? 'ok' : '') + '"><code>' + n + '</code> ' + (f ? 'listo, ' + f.lines + (f.lines === 1 ? ' línea' : ' líneas') : all[i].slice(-1) === '?' ? 'solo si ya lo creaste' : 'falta') + '</li>';
      }).join('') + wrong.map(function (n) {
        return '<li class="bad">No usé <code>' + esc(n) + '</code>: el nombre debe ser ' + names.join(', ') + '.</li>';
      }).join('');
    }
    input.addEventListener('change', function () {
      var chosen = Array.prototype.slice.call(input.files);
      wrong = chosen.filter(function (f) { return names.indexOf(f.name.toLowerCase()) === -1; }).map(function (f) { return f.name; });
      Promise.all(chosen.map(function (file) {
        var name = file.name.toLowerCase();
        if (names.indexOf(name) === -1) return null;
        return file.text().then(function (t) {
          t = t.replace(/\r\n/g, '\n').replace(/\s+$/, '');
          code[scope.dataset.adapt + ':' + name] = { text: t, lines: t.split('\n').length };
        });
      })).then(function () {
        input.value = '';
        paint();
        scope.dispatchEvent(new Event('refresh'));
      });
    });
    paint();
  });

  // Pasos con dos caminos (4 y 10): cada uno recuerda el suyo
  state.modes = state.modes || {};
  document.querySelectorAll('.modes').forEach(function (group) {
    var stop = group.closest('.stop');
    var buttons = Array.prototype.slice.call(group.querySelectorAll('.mode'));
    function setMode(m) {
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === m); });
      stop.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== m; });
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { state.modes[stop.id] = b.dataset.mode; save(); setMode(b.dataset.mode); });
    });
    setMode(state.modes[stop.id] || buttons[0].dataset.mode);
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
