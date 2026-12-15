/* Subuluk 3D: interações da home que não dependem de biblioteca.
   - Vitrine (coverflow) arrastável: durante o arraste a peça É o dedo (1:1, sem easing);
     ao soltar, uma mola semeada com a velocidade do gesto termina o movimento.
   - Trilho de departamentos: rolagem nativa com snap; no mouse, arrastar rola 1:1.
   - Demo NFC: toca uma vez quando aparece na tela (e de novo ao passar o mouse). */
(function () {
  'use strict';
  var d = document;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  function paused() { return !!(window.SBK && SBK.isPaused && SBK.isPaused()); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wa(t) { var n = (window.SBK && SBK.config && SBK.config.WHATSAPP) || '5512982299331'; return 'https://wa.me/' + n + '?text=' + encodeURIComponent(t); }

  /* ================= vitrine ================= */
  (function () {
    var st = d.getElementById('stage'); if (!st) return;
    var track = st.querySelector('.st-track'), cards = [].slice.call(track.querySelectorAll('.st-card')), n = cards.length;
    if (!n) return;
    var idxEl = d.getElementById('stIdx'), nameEl = d.getElementById('stName'), ask = d.getElementById('stAsk');
    var prevB = st.querySelector('[data-st="-1"]'), nextB = st.querySelector('[data-st="1"]');
    st.classList.add('cf');
    var pos = 0, vel = 0, target = 0, raf = 0, last = 0, cur = -1, step = 1;
    /* mola: k=158 ≈ 0,5 s. Com arraste há leve quique (força aplicada); por botão, nenhum */
    var K = 158, C_DRAG = 21, C_BTN = 25.1, damp = C_BTN;

    function measure() { step = cards[0].offsetWidth * .6; }
    function render() {
      for (var i = 0; i < n; i++) {
        var c = cards[i], o = i - pos, a = Math.abs(o), oc = clamp(o, -1.5, 1.5);
        c.style.transform = 'translate3d(' + (o * step - oc * step * .12).toFixed(2) + 'px,0,' + (-Math.min(a, 3) * 160).toFixed(1) + 'px) rotateY(' + (-oc * 30).toFixed(2) + 'deg)';
        c.style.opacity = a > 2.6 ? 0 : (1 - a * .22).toFixed(3);
        c.style.setProperty('--dim', Math.min(a, 1.4) * .45);
        c.style.setProperty('--cap', clamp(1 - a * 2, 0, 1));
        c.style.zIndex = 100 - Math.round(a * 10);
        c.style.visibility = a > 2.6 ? 'hidden' : 'visible';
      }
      var r = clamp(Math.round(pos), 0, n - 1);
      if (r !== cur) {
        cur = r;
        var c = cards[r];
        idxEl.textContent = String(r + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
        nameEl.textContent = c.dataset.name;
        ask.setAttribute('data-cart-add', JSON.stringify({ tipo: 'exemplo', nome: c.dataset.name, img: (c.querySelector('img') || {}).getAttribute ? c.querySelector('img').getAttribute('src') : '' }));
        cards.forEach(function (x, j) { x.setAttribute('aria-hidden', j === r ? 'false' : 'true'); });
        prevB.disabled = r === 0; nextB.disabled = r === n - 1;
      }
    }
    function tick(now) {
      var dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
      var f = -K * (pos - target) - damp * vel;
      vel += f * dt; pos += vel * dt;
      if (Math.abs(pos - target) < .0005 && Math.abs(vel) < .002) { pos = target; vel = 0; render(); raf = 0; return; }
      render(); raf = requestAnimationFrame(tick);
    }
    function settle(t, c, v) {
      target = clamp(t, 0, n - 1); damp = c; if (v != null) vel = v;
      if (reduce || paused()) { pos = target; vel = 0; render(); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function go(i) { settle(i, C_BTN); }

    /* arraste: trava o eixo nos primeiros pixels; vertical continua rolando a página */
    var drag = null, moved = false;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (drag) return; /* ignora um segundo dedo */
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: pos, lx: e.clientX, lt: performance.now(), v: 0, lock: false };
      moved = false;
    });
    track.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.lock) {
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
          drag.lock = true; moved = true; track.setPointerCapture(e.pointerId); track.classList.add('drag'); st.classList.add('touched');
          if (raf) { cancelAnimationFrame(raf); raf = 0; } /* pega a peça no meio do movimento */
          drag.p0 = pos; drag.x = e.clientX;  dx = 0;
        } else if (Math.abs(dy) > 8) { drag = null; return; }
        else return;
      }
      var p = drag.p0 - dx / step;
      if (p < 0) p = p * .25; else if (p > n - 1) p = n - 1 + (p - n + 1) * .25; /* elástico nas pontas */
      var now = performance.now(), dt = Math.max(1, now - drag.lt) / 1000;
      var inst = -(e.clientX - drag.lx) / step / dt;
      drag.v = drag.v * .6 + inst * .4; drag.lx = e.clientX; drag.lt = now;
      pos = p; render();
    });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var dd = drag; drag = null; track.classList.remove('drag');
      if (!dd.lock) return;
      if (performance.now() - dd.lt > 90) dd.v = 0; /* parou antes de soltar: sem arremesso */
      var t = Math.round(clamp(pos + clamp(dd.v, -8, 8) * .12, -.4, n - .6));
      settle(t, C_DRAG, clamp(dd.v, -8, 8));
    }
    track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
    track.addEventListener('lostpointercapture', end);
    /* toque numa peça lateral leva até ela */
    track.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); moved = false; return; }
      var c = e.target.closest('.st-card'); if (!c) return;
      var i = cards.indexOf(c); if (i !== cur) go(i);
    });
    prevB.addEventListener('click', function () { st.classList.add('touched'); go(Math.round(target) - 1); });
    nextB.addEventListener('click', function () { st.classList.add('touched'); go(Math.round(target) + 1); });
    /* teclado: setas trocam direto, sem animação (ação de teclado não anima) */
    st.addEventListener('keydown', function (e) {
      if (e.target.closest('a,input,textarea')) return;
      var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!k) return;
      e.preventDefault(); if (raf) { cancelAnimationFrame(raf); raf = 0; }
      pos = target = clamp(Math.round(target) + k, 0, n - 1); vel = 0; render();
    });
    /* rodinha do mouse / trackpad em cima da vitrine: gira as peças em vez de rolar a página.
       A peça acompanha a rodinha; parou de girar, encaixa na mais próxima.
       Na primeira e na última peça, a rodinha volta a rolar a página (o cliente nunca fica preso). */
    var wIdle = 0;
    st.addEventListener('wheel', function (e) {
      if (e.ctrlKey || drag) return; /* ctrl+rodinha = zoom do navegador */
      var dx = e.deltaX, dy = e.deltaY, k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      var dlt = (Math.abs(dx) > Math.abs(dy) ? dx : dy) * k;
      if (!dlt) return;
      var base = raf ? target : pos;
      if ((dlt < 0 && base <= 0.001) || (dlt > 0 && base >= n - 1.001)) return; /* ponta: deixa a página rolar */
      e.preventDefault(); e.stopPropagation(); /* não chega no Lenis */
      st.classList.add('touched');
      var t = clamp(base + clamp(dlt, -240, 240) / 170, 0, n - 1);
      if (reduce || paused()) { pos = target = t; vel = 0; render(); clearTimeout(wIdle); wIdle = setTimeout(function () { pos = target = Math.round(target); render(); }, 120); return; }
      settle(t, C_BTN);
      clearTimeout(wIdle);
      wIdle = setTimeout(function () { settle(Math.round(target), C_DRAG); }, 140);
    }, { passive: false });
    var hint = st.querySelector('.st-hint');
    if (hint && matchMedia('(hover:hover) and (pointer:fine)').matches) hint.textContent = 'Role ou arraste para girar';
    st.tabIndex = 0;
    addEventListener('resize', function () { measure(); render(); });
    /* abre na 2ª peça: há peças dos dois lados, o que mostra que dá para girar */
    pos = target = Math.min(1, n - 1); measure(); render();
  })();

  /* ================= trilho de departamentos ================= */
  function rail() {
    var r = d.getElementById('rail'); if (!r) return;
    if (r.dataset.on) { if (r._upd) requestAnimationFrame(r._upd); return; } /* cartões novos: remede */
    r.dataset.on = '1';
    var prog = d.getElementById('railProg'), wrap = d.getElementById('railWrap');
    var bPrev = wrap.querySelector('[data-rail="-1"]'), bNext = wrap.querySelector('[data-rail="1"]');
    function upd() {
      var max = r.scrollWidth - r.clientWidth, p = max > 0 ? r.scrollLeft / max : 1;
      prog.style.setProperty('--rp', (r.clientWidth / r.scrollWidth + p * (1 - r.clientWidth / r.scrollWidth)).toFixed(3));
      bPrev.disabled = r.scrollLeft < 4; bNext.disabled = r.scrollLeft > max - 4;
      wrap.classList.toggle('fits', max <= 4); /* tudo cabe: setas e barra somem */
    }
    r._upd = upd;
    r.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
    function page(dir) { var c = r.querySelector('.dcard'); var w = c ? c.offsetWidth + 14 : 300; r.scrollBy({ left: dir * w * Math.max(1, Math.floor(r.clientWidth / w)), behavior: reduce ? 'auto' : 'smooth' }); }
    bPrev.addEventListener('click', function () { page(-1); }); bNext.addEventListener('click', function () { page(1); });
    /* mouse: arrastar rola 1:1; ao soltar, o snap nativo assenta no cartão mais próximo */
    if (fine) {
      var dr = null, moved = false;
      r.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button !== 0) return; dr = { x: e.clientX, s: r.scrollLeft, lx: e.clientX, lt: performance.now(), v: 0 }; moved = false; });
      addEventListener('pointermove', function (e) {
        if (!dr) return; var dx = e.clientX - dr.x;
        if (!moved && Math.abs(dx) < 5) return;
        if (!moved) { moved = true; r.classList.add('drag'); }
        var now = performance.now(); dr.v = (e.clientX - dr.lx) / Math.max(1, now - dr.lt); dr.lx = e.clientX; dr.lt = now;
        r.scrollLeft = dr.s - dx;
      });
      addEventListener('pointerup', function () {
        if (!dr) return; var v = performance.now() - dr.lt > 90 ? 0 : dr.v; dr = null;
        if (!moved) return;
        var from = r.scrollLeft; r.classList.remove('drag');
        r.scrollLeft = from; /* reativa o snap e deixa o navegador assentar com o impulso */
        if (Math.abs(v) > .3) { var c = r.querySelector('.dcard'), w = c ? c.offsetWidth + 14 : 300; r.scrollBy({ left: clamp(-v * 180, -w * 2, w * 2), behavior: reduce ? 'auto' : 'smooth' }); }
      });
      r.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);
      r.addEventListener('pointermove', function (e) {
        var c = e.target.closest && e.target.closest('.dcard'); if (!c) return;
        var b = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - b.left) + 'px'); c.style.setProperty('--my', (e.clientY - b.top) + 'px');
      }, { passive: true });
    }
  }
  d.addEventListener('sbk:rail', rail); rail();

  /* ================= demo NFC ================= */
  (function () {
    var x = d.querySelector('.nfc'); if (!x || !('IntersectionObserver' in window)) { if (x) x.classList.add('play'); return; }
    function play() { x.classList.remove('play'); void x.offsetWidth; x.classList.add('play'); }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { play(); io.disconnect(); } }, { threshold: .55 });
    io.observe(x);
    var card = x.closest('.sv');
    if (fine && card) card.addEventListener('pointerenter', function () { if (x.classList.contains('play')) play(); });
  })();

  /* ---- "Pedir peça personalizada": marca o tipo no formulário ---- */
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-custom]'); if (!a) return;
    var sel = d.getElementById('f-tipo'); if (!sel) return;
    sel.value = 'Peça sob medida';
    var f = sel.closest('.f'); if (f) { f.classList.add('hl'); setTimeout(function () { f.classList.remove('hl'); }, 2400); }
    var m = d.getElementById('f-msg');
    if (m && !m.value) m.placeholder = 'Ex.: suporte para 2 monitores, 40 cm de largura, preto. Pode anexar uma foto abaixo.';
  });
})();
