/* Subuluk 3D — carrinho de pedido.
   O cliente junta peças (do catálogo, da vitrine ou sob medida), revisa quantidades e
   observações e, no final, envia UM pedido completo pelo WhatsApp.
   Sem dependências. Os itens ficam no localStorage deste navegador (sbk_cart_v1).
   API: SBKCart.add(item), .open(), .close(), .count(), .items(), .clear()            */
(function () {
  'use strict';
  var d = document, KEY = 'sbk_cart_v1', KEYC = 'sbk_cart_cli';
  var fotos = {}; /* fotos de referência: só na memória desta aba (não cabem no localStorage) */

  function load(k, def) { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var items = load(KEY, []), cli = load(KEYC, {});
  function persist() { save(KEY, items); render(); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function brl(v) { return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function phone() { return (window.SBK && SBK.config && SBK.config.WHATSAPP) || '5512982299331'; }
  function reduce() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function track(n, p) { try { if (window.SBK && SBK.track) SBK.track(n, p); } catch (e) {} }

  /* ---------- estrutura ---------- */
  var ICON = {
    bag: '<svg aria-hidden="true" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></g></svg>',
    x: '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M15 6l-6 6 6 6"/></svg>',
    cube: '<svg aria-hidden="true" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2 3 7v10l9 5 9-5V7Z"/><path d="M3 7l9 5 9-5M12 12v10"/></g></svg>',
    pen: '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 20l4-1 11-11-3-3L5 16Z M14 6l3 3"/></svg>',
    ok: '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    wa: '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Z"/></svg>'
  };

  function build() {
    /* botão do carrinho no cabeçalho */
    d.querySelectorAll('[data-cart-slot]').forEach(function (slot) {
      var b = d.createElement('button');
      b.type = 'button'; b.className = 'cart-btn'; b.setAttribute('data-cart-open', '');
      b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-controls', 'cart');
      b.innerHTML = ICON.bag + '<span class="t">Meu pedido</span><span class="cart-n" aria-hidden="true">0</span><span class="sr-c"></span>';
      slot.replaceWith(b);
    });

    var root = d.createElement('div');
    root.id = 'cart'; root.className = 'cart'; root.hidden = true;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'cart-t');
    root.innerHTML =
      '<div class="cart-bd" data-cart-close></div>' +
      '<div class="cart-p" tabindex="-1">' +
        '<div class="cart-h">' +
          '<button class="cart-ib cart-back" type="button" aria-label="Voltar para os itens" hidden>' + ICON.back + '</button>' +
          '<div><span class="cart-k" id="cartStep">Passo 1 de 2</span><h2 id="cart-t">Meu pedido</h2></div>' +
          '<button class="cart-ib" type="button" data-cart-close aria-label="Fechar">' + ICON.x + '</button>' +
        '</div>' +
        '<div class="cart-b" data-lenis-prevent>' +
          /* passo 1: itens */
          '<div class="cart-v" data-v="itens"><ul class="cart-l" id="cartList"></ul>' +
            '<div class="cart-empty" id="cartEmpty">' + ICON.bag + '<h3>Seu pedido está vazio</h3><p>Adicione peças do catálogo ou descreva uma peça sob medida.</p>' +
            '<div class="cart-ea"><a class="cart-sec" href="catalogo.html">Ver catálogo</a><a class="cart-sec" href="index.html#contato" data-cart-close>Peça sob medida</a></div></div></div>' +
          /* passo 2: dados */
          '<form class="cart-v cart-f" data-v="dados" id="cartForm" novalidate hidden>' +
            '<p class="cart-lead">Para quem mandamos o orçamento?</p>' +
            '<div class="cf"><label for="c-nome">Nome</label><input id="c-nome" name="nome" autocomplete="name" maxlength="80" required><span class="cart-err" aria-live="polite"></span></div>' +
            '<div class="cf"><label for="c-tel">WhatsApp</label><input id="c-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="(12) 90000-0000" required><span class="cart-err" aria-live="polite"></span></div>' +
            '<div class="cf"><label for="c-cid">Cidade <span class="opt">(opcional)</span></label><input id="c-cid" name="cidade" autocomplete="address-level2" maxlength="60"></div>' +
            '<fieldset class="cf"><legend>Como prefere receber?</legend><div class="cart-seg">' +
              '<label><input type="radio" name="receb" value="Entrega" checked><span>Entrega</span></label>' +
              '<label><input type="radio" name="receb" value="Retirada"><span>Retirada</span></label>' +
              '<label><input type="radio" name="receb" value="A combinar"><span>A combinar</span></label></div></fieldset>' +
            '<div class="cf"><label for="c-obs">Observações <span class="opt">(opcional)</span></label><textarea id="c-obs" name="obs" maxlength="800" rows="3" placeholder="Prazo, endereço, forma de pagamento..."></textarea></div>' +
            '<label class="cart-chk"><input type="checkbox" name="ok" required><span>Concordo que a Subuluk 3D use esses dados para responder ao meu pedido, conforme a <a href="privacidade.html">Política de Privacidade</a>.</span></label><span class="cart-err" id="c-ok-e" aria-live="polite"></span>' +
          '</form>' +
          /* passo 3: enviado */
          '<div class="cart-v cart-done" data-v="ok" hidden><span class="cart-tick">' + ICON.ok + '</span><h3>Pedido pronto!</h3>' +
            '<p id="cartDoneMsg">Abrimos o WhatsApp com o seu pedido completo. É só tocar em enviar. Nossa equipe responde com orçamento e prazo.</p>' +
            '<div class="cart-fotos" id="cartFotos"></div>' +
            '<a class="cart-sec" id="cartReopen" target="_blank" rel="noopener" href="#">' + ICON.wa + 'Abrir o WhatsApp de novo</a></div>' +
        '</div>' +
        '<div class="cart-ft" id="cartFt">' +
          '<div class="cart-sum"><span id="cartSumL">Total</span><strong id="cartSum">—</strong></div>' +
          '<p class="cart-note" id="cartNote"></p>' +
          '<button class="cart-go" type="button" id="cartGo"><span>Continuar</span><i>' + ICON.back + '</i></button>' +
        '</div>' +
      '</div>';
    d.body.appendChild(root);

    var toast = d.createElement('div');
    toast.className = 'cart-toast'; toast.id = 'cartToast'; toast.setAttribute('role', 'status'); toast.hidden = true;
    d.body.appendChild(toast);
  }

  /* ---------- itens ---------- */
  function add(it) {
    it = it || {};
    var same = it.ref && it.tipo !== 'personalizado' && items.filter(function (x) { return x.ref === it.ref && !x.obs; })[0];
    if (same) same.qtd = Math.min(999, same.qtd + (it.qtd || 1));
    else {
      var n = {
        id: uid(), tipo: it.tipo || 'produto', ref: it.ref || '', nome: String(it.nome || 'Peça').slice(0, 120),
        preco: Number(it.preco) > 0 ? Number(it.preco) : null, aPartir: !!it.aPartir,
        qtd: Math.max(1, Math.min(999, parseInt(it.qtd, 10) || 1)), obs: String(it.obs || '').slice(0, 1200),
        img: it.img || '', extra: it.extra || null, foto: !!it.foto
      };
      if (it.foto instanceof Blob) fotos[n.id] = it.foto;
      items.push(n);
    }
    persist(); bump();
    track('add_to_cart', { items: [{ item_id: it.ref || it.tipo, item_name: it.nome }] });
    toastMsg(it.nome);
  }
  function setQty(id, q) { items.forEach(function (x) { if (x.id === id) x.qtd = Math.max(1, Math.min(999, q)); }); persist(); }
  function setObs(id, v) { items.forEach(function (x) { if (x.id === id) x.obs = v.slice(0, 1200); }); save(KEY, items); }
  function remove(id) {
    var li = d.querySelector('.cart-it[data-id="' + id + '"]');
    var go = function () { items = items.filter(function (x) { return x.id !== id; }); delete fotos[id]; persist(); };
    if (li && !reduce()) { li.style.height = li.offsetHeight + 'px'; li.offsetHeight; li.classList.add('out'); setTimeout(go, 220); }
    else go();
  }
  function count() { return items.reduce(function (s, x) { return s + x.qtd; }, 0); }

  function totals() {
    var sum = 0, aorcar = 0, aPartir = false;
    items.forEach(function (x) { if (x.preco) { sum += x.preco * x.qtd; if (x.aPartir) aPartir = true; } else aorcar++; });
    return { sum: sum, aorcar: aorcar, aPartir: aPartir };
  }

  /* ---------- render ---------- */
  var root, list, empty, view = 'itens';
  function tipoLabel(x) { return x.tipo === 'personalizado' ? 'Sob medida' : x.tipo === 'exemplo' ? 'Igual ao exemplo' : (x.ref || 'Catálogo'); }
  function render() {
    var n = items.length; /* itens diferentes, não unidades */
    d.querySelectorAll('.cart-btn').forEach(function (b) {
      b.querySelector('.cart-n').textContent = n; b.classList.toggle('has', n > 0);
      b.querySelector('.sr-c').textContent = n ? ', ' + n + (n === 1 ? ' item' : ' itens') : ', vazio';
      b.setAttribute('aria-label', 'Meu pedido, ' + (n ? n + (n === 1 ? ' item' : ' itens') : 'vazio'));
    });
    if (!root) return;
    empty.hidden = items.length > 0; list.hidden = !items.length;
    list.innerHTML = items.map(function (x) {
      var price = x.preco ? (x.aPartir ? 'a partir de ' : '') + brl(x.preco * x.qtd) : 'a orçar';
      var th = x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy">' : (x.tipo === 'personalizado' ? ICON.pen : ICON.cube);
      return '<li class="cart-it" data-id="' + x.id + '">' +
        '<div class="ci-th">' + th + '</div>' +
        '<div class="ci-m"><span class="ci-k">' + esc(tipoLabel(x)) + '</span><h3>' + esc(x.nome) + '</h3>' +
          (x.extra ? '<p class="ci-x">' + esc(x.extra) + '</p>' : '') +
          (x.foto ? '<p class="ci-x">Com foto de referência</p>' : '') +
          '<label class="ci-obs"><span class="sr">Observação para ' + esc(x.nome) + '</span><textarea rows="1" maxlength="1200" data-obs placeholder="' + (x.tipo === 'personalizado' ? 'Descreva a peça' : 'Cor, texto ou medida (opcional)') + '">' + esc(x.obs) + '</textarea></label>' +
          '<div class="ci-r"><div class="ci-q" role="group" aria-label="Quantidade">' +
            '<button type="button" data-q="-1" aria-label="Diminuir"' + (x.qtd < 2 ? ' disabled' : '') + '>−</button>' +
            '<input type="text" inputmode="numeric" value="' + x.qtd + '" aria-label="Quantidade de ' + esc(x.nome) + '" data-qi>' +
            '<button type="button" data-q="1" aria-label="Aumentar">+</button></div>' +
          '<span class="ci-p' + (x.preco ? '' : ' o') + '">' + price + '</span></div></div>' +
        '<button class="ci-rm" type="button" data-rm aria-label="Remover ' + esc(x.nome) + '">' + ICON.x + '</button></li>';
    }).join('');
    list.querySelectorAll('[data-obs]').forEach(grow);

    var t = totals(), sumEl = d.getElementById('cartSum'), note = d.getElementById('cartNote');
    if (!items.length) { sumEl.textContent = '—'; note.textContent = ''; }
    else if (t.sum && !t.aorcar) { sumEl.textContent = (t.aPartir ? 'a partir de ' : '') + brl(t.sum); note.textContent = 'Frete e personalizações são confirmados no orçamento.'; }
    else if (t.sum) { sumEl.textContent = (t.aPartir ? 'a partir de ' : '') + brl(t.sum) + ' + a orçar'; note.textContent = t.aorcar + (t.aorcar === 1 ? ' item é avaliado' : ' itens são avaliados') + ' pela equipe; o valor final vem no orçamento.'; }
    else { sumEl.textContent = 'A orçar'; note.textContent = 'A equipe avalia o pedido e responde com valor e prazo o mais rápido possível.'; }
    setView(view, true);
  }
  function grow(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; }

  function setView(v, quiet) {
    if (v !== 'ok' && !items.length) v = 'itens';
    view = v;
    root.querySelectorAll('.cart-v').forEach(function (el) { el.hidden = el.getAttribute('data-v') !== v; });
    root.querySelector('.cart-back').hidden = v !== 'dados';
    d.getElementById('cartStep').textContent = v === 'itens' ? 'Passo 1 de 2 · Itens' : v === 'dados' ? 'Passo 2 de 2 · Seus dados' : 'Enviado';
    d.getElementById('cartFt').hidden = v === 'ok' || !items.length;
    var go = d.getElementById('cartGo');
    go.querySelector('span').textContent = v === 'itens' ? 'Continuar' : 'Enviar pedido pelo WhatsApp';
    go.classList.toggle('send', v === 'dados');
    if (!quiet) { var b = root.querySelector('.cart-b'); b.scrollTop = 0; var f = root.querySelector('.cart-v:not([hidden]) input, .cart-v:not([hidden]) h3'); if (v === 'dados' && f) f.focus({ preventScroll: true }); }
  }

  /* ---------- abrir / fechar ---------- */
  var lastFocus = null;
  function open() {
    if (!root.hidden) return;
    lastFocus = d.activeElement;
    var to = d.getElementById('cartToast'); if (to) { to.classList.remove('on'); to.hidden = true; }
    if (view === 'ok') view = 'itens';
    render();
    root.hidden = false; d.documentElement.classList.add('cart-lock');
    if (window.SBK && SBK.lenis) SBK.lenis.stop();
    requestAnimationFrame(function () { root.classList.add('on'); list.querySelectorAll('[data-obs]').forEach(grow); root.querySelector('.cart-p').focus({ preventScroll: true }); });
    d.querySelectorAll('.cart-btn').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    track('view_cart', { value: totals().sum });
  }
  function close() {
    if (root.hidden) return;
    root.classList.remove('on');
    d.documentElement.classList.remove('cart-lock');
    if (window.SBK && SBK.lenis) SBK.lenis.start();
    d.querySelectorAll('.cart-btn').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    setTimeout(function () { if (!root.classList.contains('on')) root.hidden = true; }, reduce() ? 0 : 380);
    if (view === 'ok') view = 'itens';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  /* ---------- feedback ---------- */
  function bump() {
    d.querySelectorAll('.cart-btn').forEach(function (b) { b.classList.remove('bump'); b.offsetWidth; b.classList.add('bump'); });
  }
  var tt;
  function toastMsg(nome) {
    var t = d.getElementById('cartToast'); if (!t) return;
    t.innerHTML = '<span class="ct-i">' + ICON.ok + '</span><span class="ct-t"><b>Adicionado ao pedido</b>' + esc(nome || '') + '</span><button type="button" data-cart-open>Ver pedido</button>';
    t.hidden = false; requestAnimationFrame(function () { t.classList.add('on'); });
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); setTimeout(function () { if (!t.classList.contains('on')) t.hidden = true; }, 300); }, 3600);
  }

  /* ---------- envio ---------- */
  function code() { var c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 4; i++) s += c[Math.floor(Math.random() * c.length)]; return 'SBK-' + s; }
  function err(input, msg) {
    var box = input.closest('.cf'), e = box ? box.querySelector('.cart-err') : d.getElementById('c-ok-e');
    if (e) e.textContent = msg; input.setAttribute('aria-invalid', msg ? 'true' : 'false'); return !msg;
  }
  function send() {
    var f = d.getElementById('cartForm'), tel = f.tel.value.replace(/\D/g, '');
    var ok = [err(f.nome, f.nome.value.trim().length < 2 ? 'Informe seu nome.' : ''),
              err(f.tel, tel.length < 10 || tel.length > 13 ? 'Informe um WhatsApp com DDD.' : ''),
              err(f.ok, f.ok.checked ? '' : 'Marque a concordância para enviar.')];
    if (ok.indexOf(false) > -1) { var bad = f.querySelector('[aria-invalid="true"]'); if (bad) bad.focus(); return; }
    var semDesc = items.filter(function (x) { return x.tipo === 'personalizado' && x.obs.trim().length < 5; })[0];
    if (semDesc) { setView('itens'); var ta = list.querySelector('.cart-it[data-id="' + semDesc.id + '"] [data-obs]'); if (ta) { ta.focus(); ta.classList.add('need'); } return; }

    cli = { nome: f.nome.value.trim(), tel: f.tel.value.trim(), cidade: f.cidade.value.trim() }; save(KEYC, cli);
    var t = totals(), c = code(), L = ['Olá! Quero fazer um pedido pelo site da Subuluk 3D.', '', '*Pedido ' + c + '*', ''];
    items.forEach(function (x, i) {
      L.push((i + 1) + ') ' + x.qtd + 'x ' + x.nome + (x.ref ? ' (' + x.ref + ')' : '') + ' — ' + (x.preco ? (x.aPartir ? 'a partir de ' : '') + brl(x.preco) + (x.qtd > 1 ? ' cada' : '') : 'a orçar'));
      if (x.tipo === 'exemplo') L.push('   Quero uma peça como a do exemplo do site.');
      if (x.extra) L.push('   ' + x.extra);
      if (x.obs.trim()) L.push('   Obs.: ' + x.obs.trim());
      if (x.foto) L.push('   Foto de referência: envio na conversa.');
    });
    L.push('');
    if (t.sum) L.push('*Subtotal:* ' + (t.aPartir ? 'a partir de ' : '') + brl(t.sum) + (t.aorcar ? ' + ' + t.aorcar + ' a orçar' : ''));
    else L.push('*Valor:* a orçar');
    L.push('', '*Nome:* ' + cli.nome, '*WhatsApp:* ' + cli.tel);
    if (cli.cidade) L.push('*Cidade:* ' + cli.cidade);
    L.push('*Recebimento:* ' + f.receb.value);
    if (f.obs.value.trim()) L.push('*Observações:* ' + f.obs.value.trim());
    var url = 'https://wa.me/' + phone() + '?text=' + encodeURIComponent(L.join('\n'));

    var fs = items.map(function (x) { return fotos[x.id]; }).filter(Boolean);
    track('purchase', { transaction_id: c, value: t.sum, currency: 'BRL', items: items.map(function (x) { return { item_id: x.ref || x.tipo, item_name: x.nome, quantity: x.qtd }; }) });
    var w = window.open(url, '_blank'); if (w) w.opener = null; else location.href = url;

    d.getElementById('cartReopen').href = url;
    var box = d.getElementById('cartFotos'); box.innerHTML = '';
    if (fs.length) {
      d.getElementById('cartDoneMsg').textContent = 'Abrimos o WhatsApp com o pedido ' + c + '. Envie o texto e, em seguida, a foto de referência.';
      var can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: fs })); } catch (e) {}
      if (can) { var b = d.createElement('button'); b.type = 'button'; b.className = 'cart-go'; b.innerHTML = '<span>Enviar a foto pelo WhatsApp</span>'; b.onclick = function () { navigator.share({ files: fs, text: 'Fotos do pedido ' + c }).catch(function () {}); }; box.appendChild(b); }
      else { var p = d.createElement('p'); p.className = 'cart-note'; p.textContent = 'Na conversa, toque no clipe e escolha a foto.'; box.appendChild(p); }
    } else d.getElementById('cartDoneMsg').textContent = 'Abrimos o WhatsApp com o pedido ' + c + '. É só tocar em enviar. Nossa equipe responde com orçamento e prazo o mais rápido possível.';
    items = []; fotos = {}; save(KEY, items); f.obs.value = ''; f.ok.checked = false;
    render(); setView('ok');
  }

  /* ---------- eventos ---------- */
  function init() {
    build();
    root = d.getElementById('cart'); list = d.getElementById('cartList'); empty = d.getElementById('cartEmpty');
    var f = d.getElementById('cartForm');
    if (cli.nome) f.nome.value = cli.nome; if (cli.tel) f.tel.value = cli.tel; if (cli.cidade) f.cidade.value = cli.cidade;
    render();

    d.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-cart-open]')) { e.preventDefault(); var to = d.getElementById('cartToast'); if (to) to.classList.remove('on'); open(); return; }
      var ad = t.closest('[data-cart-add]');
      if (ad) { e.preventDefault(); var o = {}; try { o = JSON.parse(ad.getAttribute('data-cart-add')); } catch (x) {} add(o); return; }
      if (!root.contains(t)) return;
      if (t.closest('[data-cart-close]')) { close(); return; }
      if (t.closest('.cart-back')) { setView('itens'); return; }
      var li = t.closest('.cart-it'); if (li) {
        var id = li.getAttribute('data-id'), q = t.closest('[data-q]');
        if (q) { var it = items.filter(function (x) { return x.id === id; })[0]; if (it) { setQty(id, it.qtd + Number(q.getAttribute('data-q'))); var nb = list.querySelector('.cart-it[data-id="' + id + '"] [data-q="' + q.getAttribute('data-q') + '"]'); if (nb && !nb.disabled) nb.focus(); } return; }
        if (t.closest('[data-rm]')) { remove(id); return; }
      }
      if (t.closest('#cartGo')) { if (view === 'itens') setView('dados'); else send(); }
    });
    root.addEventListener('input', function (e) {
      if (e.target.matches('[data-obs]')) { grow(e.target); e.target.classList.remove('need'); setObs(e.target.closest('.cart-it').getAttribute('data-id'), e.target.value); }
    });
    root.addEventListener('change', function (e) {
      if (e.target.matches('[data-qi]')) setQty(e.target.closest('.cart-it').getAttribute('data-id'), parseInt(e.target.value, 10) || 1);
    });
    f.addEventListener('submit', function (e) { e.preventDefault(); send(); });
    d.addEventListener('keydown', function (e) {
      if (root.hidden) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'Tab') { /* foco preso no painel */
        var fo = [].filter.call(root.querySelectorAll('button,a[href],input,textarea,select'), function (x) { return !x.disabled && x.offsetParent !== null; });
        if (!fo.length) return; var a = fo[0], z = fo[fo.length - 1];
        if (e.shiftKey && d.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    });
    /* outra aba mexeu no carrinho */
    addEventListener('storage', function (e) { if (e.key === KEY) { items = load(KEY, []); render(); } });
    if (/[?&#]pedido\b/.test(location.search + location.hash)) open();
  }

  window.SBKCart = { add: add, open: open, close: close, count: function () { return items.length; }, units: count, items: function () { return items.slice(); }, clear: function () { items = []; persist(); } };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
