/* Subuluk 3D: motion da home.
   Narrativa: a página "imprime" enquanto o cliente lê. A camada do HUD e a barra no topo
   acompanham o scroll; títulos sobem palavra por palavra; o manifesto acende conforme a leitura;
   o processo desenha a própria linha de progresso.
   Stack: GSAP + ScrollTrigger + Lenis (único motor de scroll suave).
   Sem GSAP, com prefers-reduced-motion ou com "Pausar animações", cai para revelação simples
   (IntersectionObserver) ou mostra tudo direto. */
(function () {
  'use strict';
  var d = document, html = d.documentElement;
  var G = window.gsap, ST = window.ScrollTrigger;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  function paused() { return !!(window.SBK && SBK.isPaused && SBK.isPaused()); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }

  /* ---------- progresso de impressão (funciona em qualquer modo) ---------- */
  var hdr = d.getElementById('hdr'), layer = d.getElementById('layer'), bar = hdr && hdr.querySelector('.pbar'), lastY = 0, mnav = d.getElementById('mnav');
  function onScroll() {
    var y = window.scrollY, max = Math.max(1, d.documentElement.scrollHeight - innerHeight), p = Math.min(1, Math.max(0, y / max));
    if (bar) bar.style.setProperty('--p', p.toFixed(4));
    if (layer) layer.textContent = String(1 + Math.round(p * 239)).padStart(3, '0');
    if (hdr) hdr.classList.toggle('hide', y > 300 && y > lastY + 2 && (!mnav || mnav.hidden) && !hdr.contains(d.activeElement));
    if (y < lastY - 2 || y < 300) hdr && hdr.classList.remove('hide');
    lastY = y;
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- divisão de texto em palavras, preservando <em> e <br> ---------- */
  function split(el, cls) {
    if (el.dataset.split) return $$('.' + (cls ? 'mw' : 'wi'), el);
    el.dataset.split = '1';
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var f = d.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { f.appendChild(d.createTextNode(' ')); return; }
            var o = d.createElement('span'); o.setAttribute('aria-hidden', 'true');
            if (cls) { o.className = 'mw'; o.textContent = t; }
            else { o.className = 'w'; var i = d.createElement('span'); i.className = 'wi'; i.textContent = t; o.appendChild(i); }
            f.appendChild(o);
          });
          node.replaceChild(f, c);
        } else if (c.nodeType === 1 && c.tagName !== 'BR' && !c.classList.contains('cur')) {
          if (c.tagName === 'EM') c.setAttribute('aria-hidden', 'true');
          walk(c);
        }
      });
    })(el);
    return $$('.' + (cls ? 'mw' : 'wi'), el);
  }

  /* ---------- modo simples (sem GSAP / movimento reduzido / pausado) ---------- */
  function simple() {
    html.classList.add('fx');
    /* movimento reduzido: menos e mais suave, não zero. Só opacidade, todos juntos, sem atraso */
    if (reduce && !paused() && 'IntersectionObserver' in window) {
      html.classList.add('rm');
      var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }); }, { threshold: .05 });
      $$('.rv').forEach(function (el) { if (el.closest('.hero')) el.classList.add('in'); else ro.observe(el); });
      $$('.ps').forEach(function (e) { e.classList.add('in'); });
      return;
    }
    if (!html.classList.contains('m') || paused()) {
      $$('.rv,.ps').forEach(function (e) { e.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .12 });
    $$('.rv,.ps').forEach(function (el) { var s = el.parentElement.children, i = Array.prototype.indexOf.call(s, el); el.style.transitionDelay = Math.min(i, 4) * 90 + 'ms'; io.observe(el); });
  }

  if (!G || !ST || reduce || paused()) { simple(); return; }

  /* ================= modo GSAP ================= */
  G.registerPlugin(ST);
  var E = 'expo.out';

  /* ---- Lenis: único motor de scroll suave, sincronizado com o ScrollTrigger ---- */
  var lenis = null;
  function startLenis() {
    if (lenis || !window.Lenis) return;
    lenis = new Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
    window.SBK = window.SBK || {}; SBK.lenis = lenis;
    lenis.on('scroll', ST.update);
  }
  function rafLenis(t) { if (lenis) lenis.raf(t * 1000); }
  G.ticker.add(rafLenis); G.ticker.lagSmoothing(0);
  startLenis();

  /* âncoras internas passam pelo Lenis e o foco vai para a seção (teclado e leitor de tela) */
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !lenis || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    var id = a.getAttribute('href'); if (id.length < 2) return;
    var t = d.getElementById(id.slice(1)); if (!t) return;
    e.preventDefault();
    lenis.scrollTo(t, { offset: id === '#inicio' ? 0 : -80, duration: 1.4 });
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
    history.replaceState(null, '', id);
  });

  /* ---- hero: intro composta ---- */
  var hero = d.querySelector('.hero'), stage = d.querySelector('.hero .stage'), h1 = d.querySelector('.hero h1');
  var hW = h1 ? split(h1) : [];
  /* coreografia (marketing, vista uma vez por visita):
     | elemento        | papel     | início | duração | movimento                                  |
     | título          | lead      | 0ms    | 900ms   | palavras sobem 110%, intervalos encolhem   |
     | vitrine         | support   | 150ms  | 1100ms  | container sobe 40px e assenta; as peças    |
     |                 |           |        |         | vão junto (carry), sem entrada própria     |
     | lead text       | support   | 300ms  | 700ms   | fade + 10px                                |
     | CTAs            | support   | 380ms  | 600ms   | juntos (um só tempo), fade + 8px           |
     | selo/HUD/provas | decoração | 200ms  | 700ms   | só fade, sem deslocamento                  |
     Tudo é clicável desde o primeiro quadro; o total fecha em ~1,2s. */
  var tl = G.timeline({ defaults: { ease: E }, delay: .08 });
  tl.from(hW, { yPercent: 110, duration: .9, stagger: { amount: .26, ease: 'power2.out' } }, 0)
    .from(stage, { y: 40, opacity: 0, rotationX: 8, transformPerspective: 1200, transformOrigin: '50% 100%', duration: 1.1 }, .15)
    .from($$('.hero .hud, .hero .eyebrow, .hero .proof'), { opacity: 0, duration: .7, ease: 'power1.out' }, .2)
    .from('.hero .lead', { opacity: 0, y: 10, duration: .7 }, .3)
    .from($$('.hero .cta > *'), { opacity: 0, y: 8, duration: .6 }, .38);

  /* hero sai de cena com o scroll: o texto sobe mais rápido que a vitrine (profundidade), o fundo afunda */
  var hc = d.querySelector('.hero .hc');
  var out = G.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  out.to(hc, { y: -110, opacity: .1, ease: 'none' }, 0)
     .to(stage, { y: -40, opacity: .25, ease: 'none' }, 0)
     .to('#gl', { yPercent: 18, scale: 1.08, ease: 'none' }, 0)
     .to($$('.hero .hud'), { opacity: 0, ease: 'none' }, 0);

  /* ---- títulos de seção: palavra por palavra ---- */
  $$('.sh h2, .final h2').forEach(function (h) {
    var w = split(h), box = h.closest('.rv'), idx = box && box.querySelector('.idx');
    /* uma entrada por container: o bloco do título fica parado, só as palavras se movem */
    if (box) box.dataset.own = '1';
    var t = G.timeline({ scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
    t.from(w, { yPercent: 110, duration: .9, stagger: { amount: Math.min(.3, w.length * .05), ease: 'power2.out' }, ease: E }, 0);
    /* decoração: a régua desenha junto com o título, o rótulo só aparece */
    if (idx) t.from(idx.querySelector('i'), { scaleX: 0, duration: .8, ease: E }, 0)
              .from(idx.querySelectorAll('.mono'), { opacity: 0, duration: .6, ease: 'power1.out' }, .05);
    /* CTA final: o formulário é support e chega logo atrás do título */
    if (box && box.classList.contains('final')) t.from($$('.mono, .cform', box).filter(function (e) { return e.parentNode === box; }), { opacity: 0, y: 14, duration: .8, ease: E }, .18);
  });

  /* ---- demais blocos: sobem em onda (intervalos que encolhem, nunca metrônomo) ---- */
  var rest = $$('.rv').filter(function (e) { return !hero.contains(e) && !e.dataset.own; });
  G.set(rest, { opacity: 0, '--ry': '24px' });
  ST.batch(rest, {
    start: 'top 88%', once: true,
    onEnter: function (b) { G.to(b, { opacity: 1, '--ry': '0px', duration: .9, stagger: { amount: Math.min(.32, (b.length - 1) * .08), ease: 'power2.out' }, ease: E, overwrite: true }); }
  });

  /* ---- números contam até o valor ---- */
  $$('.stat strong').forEach(function (s) {
    var n = s.firstChild; if (!n || n.nodeType !== 3) return;
    ST.create({ trigger: s, start: 'top 90%', once: true, onEnter: function () {
      var txt = n.textContent.trim(), v = parseFloat(txt); if (isNaN(v)) return;
      var dec = (txt.split('.')[1] || '').length, o = { v: 0 };
      G.to(o, { v: v, duration: 1.6, ease: 'power3.out', onUpdate: function () { n.textContent = o.v.toFixed(dec); }, onComplete: function () { n.textContent = txt; } });
    } });
  });

  /* ---- manifesto acende conforme a leitura ---- */
  var mani = d.querySelector('.mani p.big');
  if (mani) {
    var mw = split(mani, true);
    G.to(mw, { '--o': 1, ease: 'none', stagger: .1, scrollTrigger: { trigger: mani, start: 'top 78%', end: 'bottom 52%', scrub: .6 } });
  }

  /* ---- processo: linha de progresso + etapas ---- */
  var proc = d.querySelector('.proc'), steps = $$('.proc .ps');
  if (proc && steps.length) {
    var line = d.createElement('span'); line.className = 'pline'; line.setAttribute('aria-hidden', 'true'); proc.appendChild(line);
    var nodes = steps.map(function (s) { var n = d.createElement('span'); n.className = 'pnode'; n.setAttribute('aria-hidden', 'true'); proc.appendChild(n); return n; });
    function placeNodes() { var pr = proc.getBoundingClientRect(); steps.forEach(function (s, i) { nodes[i].style.left = (s.getBoundingClientRect().left - pr.left - 4) + 'px'; }); }
    placeNodes(); addEventListener('resize', placeNodes);
    var mm = G.matchMedia();
    mm.add('(min-width:681px)', function () {
      G.fromTo(line, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: proc, start: 'top 80%', end: 'bottom 55%', scrub: .5,
        onUpdate: function (st) { steps.forEach(function (s, i) { var on = st.progress >= i / steps.length + .02 || st.progress > .98; s.classList.toggle('on', on); nodes[i].classList.toggle('on', on); }); } } });
    });
    mm.add('(max-width:680px)', function () {
      steps.forEach(function (s) { ST.create({ trigger: s, start: 'top 72%', onToggle: function (st) { if (st.isActive || st.progress > 0) s.classList.add('on'); } }); });
    });
  }

  /* ---- ticker reage à velocidade e à direção do scroll ---- */
  var tick = d.getElementById('tick'), tickTw = null;
  if (tick) {
    tickTw = G.to(tick, { xPercent: -50, duration: 48, ease: 'none', repeat: -1 });
    var dir = 1;
    ST.create({ start: 0, end: 'max', onUpdate: function (st) {
      var v = st.getVelocity(); if (Math.abs(v) < 5) return;
      dir = v < 0 ? -1 : 1;
      G.to(tickTw, { timeScale: dir * Math.min(6, 1 + Math.abs(v) / 350), duration: .25, overwrite: true, onComplete: function () { G.to(tickTw, { timeScale: dir, duration: 1.2 }); } });
    } });
  }

  /* ---- palavra do rodapé se preenche ---- */
  var bw = d.querySelector('.big-word');
  if (bw) G.fromTo(bw, { '--fill': '0%' }, { '--fill': '100%', ease: 'none', scrollTrigger: { trigger: bw, start: 'top 95%', end: 'max', scrub: .8 } });

  /* ---- CTA final com leve profundidade ---- */
  var fin = d.querySelector('.final');
  if (fin) G.fromTo(fin, { backgroundPosition: '50% 40%' }, { backgroundPosition: '50% 0%', ease: 'none', scrollTrigger: { trigger: fin, start: 'top bottom', end: 'bottom top', scrub: true } });

  /* ---- micro-interações em mouse: botões magnéticos e luz nos cards de serviço ---- */
  if (fine) {
    $$('.hero .pill, .hero .ghost, .final .pill:not(.qf .pill)').forEach(function (b) {
      var qx = G.quickTo(b, 'x', { duration: .5, ease: 'power3' }), qy = G.quickTo(b, 'y', { duration: .5, ease: 'power3' });
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * .22); qy((e.clientY - r.top - r.height / 2) * .3); });
      b.addEventListener('pointerleave', function () { G.to(b, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.45)' }); });
    });
    d.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('.sv'); if (!c) return;
      var r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  html.classList.add('gs', 'fx');

  /* medidas mudam com fontes, imagens e dados do catálogo */
  function refresh() { ST.refresh(); }
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(refresh);
  addEventListener('load', refresh);
  d.addEventListener('sbk:data', function () { requestAnimationFrame(refresh); });

  /* "Pausar animações" em tempo real: termina o que estiver no meio e desliga o scroll suave */
  d.addEventListener('sbk:pause', function (e) {
    if (e.detail) {
      tl.progress(1);
      if (lenis) { lenis.destroy(); lenis = null; }
      if (tickTw) tickTw.pause();
    } else {
      startLenis();
      if (tickTw) tickTw.resume();
    }
  });
})();
