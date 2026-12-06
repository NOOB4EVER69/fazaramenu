/* FAZARA — public digital magazine.  Static, no tracking, no accounts.
   Data comes from data/catalog.json (published by the offline admin dashboard). */
(function () {
  'use strict';
  var T = FZText;
  var PREVIEW = window.FZ_PREVIEW || null;       // set by the admin dashboard's "Preview"
  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* ---------- interface text (two independent, hand-written languages) ---------- */
  var UI = {
    ar: {
      tag: 'الكتالوج الرقمي', issue: 'العدد', search: 'ابحث عن منتج…', searchLabel: 'بحث',
      all: 'الكل', browse: 'تصفّح الأقسام', featured: 'منتجات مميزة', back: 'كل الأقسام',
      results: 'نتائج البحث عن', noResults: 'لا توجد نتائج لـ', noResultsHint: 'جرّب كلمة أخرى أو تصفّح الأقسام.',
      loading: 'جارٍ تحميل الكتالوج…', loadErr: 'تعذّر تحميل الكتالوج. تأكد من الاتصال بالإنترنت.', retry: 'إعادة المحاولة',
      soonTitle: 'الكتالوج قيد الإعداد', soonText: 'سنعرض منتجاتنا وأسعارنا هنا قريبًا.',
      more: 'عرض المزيد', close: 'إغلاق', lang: 'اللغة', inSection: 'القسم', clear: 'مسح البحث',
      priceNote: 'الأسعار قابلة للتغيير دون إشعار مسبق. آخر تحديث:', menu: 'أقسام الكتالوج',
      products: ['لا منتجات', 'منتج واحد', 'منتجان', 'منتجات', 'منتجًا'],
      cats: ['لا أقسام', 'قسم واحد', 'قسمان', 'أقسام', 'قسمًا'], other: 'أخرى', page: 'الكتالوج الرقمي'
    },
    en: {
      tag: 'Digital Catalog', issue: 'Issue', search: 'Search products…', searchLabel: 'Search',
      all: 'All', browse: 'Browse departments', featured: 'Featured', back: 'All departments',
      results: 'Results for', noResults: 'No results for', noResultsHint: 'Try another word or browse the departments.',
      loading: 'Loading the catalog…', loadErr: 'We could not load the catalog. Please check your connection.', retry: 'Try again',
      soonTitle: 'The catalog is being prepared', soonText: 'Our products and prices will appear here soon.',
      more: 'Show more', close: 'Close', lang: 'Language', inSection: 'Section', clear: 'Clear search',
      priceNote: 'Prices may change without notice. Last updated:', menu: 'Catalog departments',
      products: ['', '', '', '', ''], cats: ['', '', '', '', ''], other: 'Other', page: 'Digital Catalog'
    }
  };
  var PROD_FORMS = { en: ['product', 'products'] };
  var CAT_FORMS = { en: ['department', 'departments'] };

  var S = { lang: 'ar', data: null, cats: [], byId: {}, secById: {}, index: [], route: { name: 'home' }, beforeSearch: '#/', io: null };

  /* ---------- helpers ---------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function t(k) { return UI[S.lang][k]; }
  function isAr() { return S.lang === 'ar'; }
  function digits() { return !!(S.data && S.data.store && S.data.store.ad); }
  function num(n) { return T.fmtNum(n, S.lang, digits()); }
  function pick(ar, en) { return isAr() ? (ar || en || '') : (en || ar || ''); }
  function catName(c) { return pick(c.a, c.e); }
  function prodName(p) { return pick(p.a, p.e); }
  function nameLang(ar, en) { return isAr() ? (ar ? 'ar' : 'en') : (en ? 'en' : 'ar'); }
  function countProducts(n) { return T.countPhrase(n, S.lang, { ar: UI.ar.products, en: PROD_FORMS.en }, digits()); }
  function countCats(n) { return T.countPhrase(n, S.lang, { ar: UI.ar.cats, en: CAT_FORMS.en }, digits()); }
  function priceText(p) {
    var cur = (S.data.store.cur || {});
    var c = isAr() ? (cur.ar || cur.en || '') : (cur.en || cur.ar || '');
    var n = num(p.p);
    return { num: n, cur: c, full: isAr() ? (n + ' ' + c).trim() : (c + ' ' + n).trim() };
  }
  function unitText(p) { return isAr() ? (p.u || '') : (p.ue || ''); }
  function imgSrc(p) { return PREVIEW ? PREVIEW.imageUrl(p.m) : 'images/' + p.m; }
  function store() { return (S.data && S.data.store) || {}; }
  function storeName() { return pick(store().ar, store().en) || 'FAZARA'; }
  function fmtDate(iso) {
    try {
      var d = new Date(iso); if (isNaN(d)) return '';
      var loc = isAr() ? (digits() ? 'ar-EG-u-ca-gregory' : 'ar-EG-u-ca-gregory-nu-latn') : 'en-GB';
      return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return ''; }
  }
  function store_get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function store_set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode etc. */ } }

  /* ---------- data ---------- */
  function prepare(data) {
    S.data = data; S.byId = {}; S.secById = {}; S.index = [];
    var cats = (data.categories || []).map(function (c) {
      var o = { id: c.id, a: c.a, e: c.e, secs: (c.s || []).map(function (s) { return { id: s.id, a: s.a, e: s.e, items: [], cat: c.id }; }), items: [] };
      S.byId[o.id] = o; o.secs.forEach(function (s) { S.secById[o.id + '/' + s.id] = s; });
      return o;
    });
    (data.products || []).forEach(function (p) {
      var c = S.byId[p.c]; if (!c) return;
      p._h = T.norm((p.a || '') + ' ' + (p.e || '') + ' ' + (c.a || '') + ' ' + (c.e || ''));
      p._n = T.norm((p.a || '') + ' ' + (p.e || ''));
      c.items.push(p);
      if (p.s && S.secById[c.id + '/' + p.s]) S.secById[c.id + '/' + p.s].items.push(p);
      S.index.push(p);
    });
    S.cats = cats.filter(function (c) { return c.items.length; });
    S.featured = S.index.filter(function (p) { return p.f === 1; });
  }
  function load() {
    if (PREVIEW) return Promise.resolve(PREVIEW.catalog);
    return fetch('data/catalog.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (txt) {
      var d = JSON.parse(txt);
      if (txt.length < 2500000) store_set('fz_catalog', txt);
      return d;
    }).catch(function (err) {
      var cached = store_get('fz_catalog');          // last good copy, e.g. when offline
      if (cached) { try { return JSON.parse(cached); } catch (e) { /* ignore */ } }
      throw err;
    });
  }

  /* ---------- routing ---------- */
  function parseHash() {
    var parts = location.hash.replace(/^#\/?/, '').split('/').map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (parts[0] === 'c' && parts[1] && S.byId[parts[1]]) return { name: 'cat', cat: parts[1], sec: parts[2] || null };
    if (parts[0] === 's') return { name: 'search', q: parts.slice(1).join('/') };
    return { name: 'home' };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  /* ---------- UI pieces ---------- */
  function chunked(container, items, build, size) {
    size = size || 36; var i = 0, sentinel = null;
    function more() {
      var end = Math.min(i + size, items.length), frag = document.createDocumentFragment();
      for (; i < end; i++) frag.appendChild(build(items[i]));
      if (sentinel) container.insertBefore(frag, sentinel); else container.appendChild(frag);
      if (i >= items.length && sentinel) { if (S.io) S.io.unobserve(sentinel); sentinel.remove(); sentinel = null; }
    }
    more();
    if (i < items.length) {
      sentinel = el('div', { class: 'sentinel', 'aria-hidden': 'true' });
      container.appendChild(sentinel);
      if ('IntersectionObserver' in window) {
        sentinel._more = more; S.io.observe(sentinel);
      } else { while (i < items.length) more(); }
    }
  }
  function placeholder() { return el('div', { class: 'ph', 'aria-hidden': 'true' }, [el('span', { class: 'ph-mark' })]); }
  function card(p) {
    var pr = priceText(p), u = unitText(p), nm = prodName(p), lg = nameLang(p.a, p.e);
    var media = el('div', { class: 'card-media' });
    if (p.m) {
      var img = el('img', { src: imgSrc(p), alt: '', loading: 'lazy', decoding: 'async' });
      img.addEventListener('error', function () { media.textContent = ''; media.appendChild(placeholder()); });
      media.appendChild(img);
    } else media.appendChild(placeholder());
    var b = el('button', { type: 'button', class: 'card', 'aria-label': nm + ' — ' + pr.full }, [
      media,
      el('div', { class: 'card-body' }, [
        el('h3', { class: 'card-name', lang: lg, dir: 'auto', text: nm }),
        el('div', { class: 'card-price' }, [
          el('span', { class: 'price' }, [el('b', { text: pr.num }), el('small', { text: pr.cur })]),
          u ? el('span', { class: 'unit', text: u }) : null
        ])
      ])
    ]);
    b.addEventListener('click', function () { openProduct(p, b); });
    return b;
  }
  function grid(items) { var g = el('div', { class: 'grid' }); chunked(g, items, card); return g; }

  function openProduct(p, opener) {
    var pr = priceText(p), u = unitText(p), nm = prodName(p), c = S.byId[p.c];
    var media = el('div', { class: 'modal-media' });
    if (p.m) {
      var im = el('img', { src: imgSrc(p), alt: nm });
      im.addEventListener('error', function () { media.textContent = ''; media.appendChild(placeholder()); });
      media.appendChild(im);
    } else media.appendChild(placeholder());
    var close = el('button', { type: 'button', class: 'modal-close', 'aria-label': t('close') }, [el('span', { 'aria-hidden': 'true', text: '×' })]);
    var catLink = c ? el('a', { class: 'modal-cat', href: '#/c/' + encodeURIComponent(c.id), text: catName(c) }) : null;
    var dlg = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': nm }, [
      el('div', { class: 'modal-card' }, [
        close, media,
        el('div', { class: 'modal-body' }, [
          catLink,
          el('h2', { lang: nameLang(p.a, p.e), dir: 'auto', text: nm }),
          el('div', { class: 'modal-price' }, [el('b', { text: pr.num }), el('small', { text: pr.cur }), u ? el('span', { class: 'unit', text: u }) : null])
        ])
      ])
    ]);
    function done() { document.removeEventListener('keydown', onKey); dlg.remove(); document.body.classList.remove('lock'); if (opener && opener.focus) opener.focus(); }
    function onKey(e) { if (e.key === 'Escape') done(); }
    dlg.addEventListener('click', function (e) { if (e.target === dlg) done(); });
    if (catLink) catLink.addEventListener('click', done);
    close.addEventListener('click', done);
    document.addEventListener('keydown', onKey);
    document.body.classList.add('lock'); document.body.appendChild(dlg); close.focus();
  }

  /* ---------- views ---------- */
  function viewHome(main) {
    var st = store(), ed = fmtDate(S.data.publishedAt);
    var intro = pick(st.intro && st.intro.ar, st.intro && st.intro.en);
    main.appendChild(el('section', { class: 'hero' }, [
      el('span', { class: 'hero-mark', 'aria-hidden': 'true' }),
      el('div', { class: 'wrap hero-in' }, [
        el('p', { class: 'eyebrow' }, [t('tag'), ed ? el('span', { class: 'dot', 'aria-hidden': 'true', text: ' · ' }) : null, ed ? (t('issue') + ' ' + ed) : null]),
        el('h1', { class: 'hero-title', text: storeName() }),
        intro ? el('p', { class: 'hero-intro', text: intro }) : null,
        el('p', { class: 'hero-stats' }, [
          el('span', { text: countProducts(S.index.length) }), el('i', { 'aria-hidden': 'true' }), el('span', { text: countCats(S.cats.length) })
        ])
      ])
    ]));
    var wrap = el('div', { class: 'wrap' });
    if (S.featured.length) {
      var strip = el('div', { class: 'strip' });
      S.featured.slice(0, 24).forEach(function (p) { strip.appendChild(card(p)); });
      wrap.appendChild(el('section', { class: 'block' }, [el('h2', { class: 'block-title', text: t('featured') }), strip]));
    }
    var tiles = el('div', { class: 'tiles' });
    S.cats.forEach(function (c, i) {
      var a = el('a', { class: 'tile tone' + (i % 3), href: '#/c/' + encodeURIComponent(c.id) }, [
        el('span', { class: 'tile-no', 'aria-hidden': 'true', text: (i + 1 < 10 ? num(0) + num(i + 1) : num(i + 1)) }),
        el('span', { class: 'tile-name', lang: nameLang(c.a, c.e), text: catName(c) }),
        el('span', { class: 'tile-count', text: countProducts(c.items.length) })
      ]);
      tiles.appendChild(a);
    });
    wrap.appendChild(el('section', { class: 'block' }, [el('h2', { class: 'block-title', text: t('browse') }), tiles]));
    main.appendChild(wrap);
  }

  function chipsBar(activeId) {
    var bar = el('nav', { class: 'chips', 'aria-label': t('menu') });
    var inner = el('div', { class: 'chips-in' });
    inner.appendChild(el('a', { class: 'chip' + (!activeId ? ' on' : ''), href: '#/', text: t('all') }));
    S.cats.forEach(function (c) {
      inner.appendChild(el('a', { class: 'chip' + (c.id === activeId ? ' on' : ''), href: '#/c/' + encodeURIComponent(c.id), lang: nameLang(c.a, c.e), text: catName(c) }));
    });
    bar.appendChild(inner);
    return bar;
  }
  function centerActive(bar) {
    var on = $('.chip.on', bar), box = $('.chips-in', bar);
    if (on && box) { var target = on.offsetLeft - (box.clientWidth - on.clientWidth) / 2; try { box.scrollTo({ left: target, behavior: 'instant' in window ? 'instant' : 'auto' }); } catch (e) { box.scrollLeft = target; } }
  }

  function viewCat(main, r) {
    var c = S.byId[r.cat];
    var bar = chipsBar(c.id); main.appendChild(bar);
    var wrap = el('div', { class: 'wrap' }); main.appendChild(wrap);
    wrap.appendChild(el('a', { class: 'back', href: '#/' }, [el('span', { 'aria-hidden': 'true', class: 'arr', text: isAr() ? '›' : '‹' }), ' ', t('back')]));
    wrap.appendChild(el('header', { class: 'page-head' }, [
      el('h1', { class: 'page-title', lang: nameLang(c.a, c.e), text: catName(c) }),
      el('p', { class: 'page-sub', text: countProducts(c.items.length) })
    ]));
    var secs = c.secs.filter(function (s) { return s.items.length; });
    var loose = c.items.filter(function (p) { return !p.s || !S.secById[c.id + '/' + p.s]; });
    if (secs.length) {
      var sc = el('nav', { class: 'subchips', 'aria-label': t('inSection') });
      sc.appendChild(el('a', { class: 'subchip' + (!r.sec ? ' on' : ''), href: '#/c/' + encodeURIComponent(c.id), text: t('all') }));
      secs.forEach(function (s) {
        sc.appendChild(el('a', { class: 'subchip' + (r.sec === s.id ? ' on' : ''), href: '#/c/' + encodeURIComponent(c.id) + '/' + encodeURIComponent(s.id), lang: nameLang(s.a, s.e) }, [pick(s.a, s.e), el('em', { text: num(s.items.length) })]));
      });
      if (loose.length) sc.appendChild(el('a', { class: 'subchip' + (r.sec === '_' ? ' on' : ''), href: '#/c/' + encodeURIComponent(c.id) + '/_' }, [t('other'), el('em', { text: num(loose.length) })]));
      wrap.appendChild(sc);
    }
    function block(title, items, lg) {
      return el('section', { class: 'sec' }, [secs.length ? el('h2', { class: 'sec-title', lang: lg, text: title }) : null, grid(items)]);
    }
    if (!secs.length) wrap.appendChild(block('', c.items));
    else if (r.sec === '_') wrap.appendChild(block(t('other'), loose, S.lang));
    else if (r.sec && S.secById[c.id + '/' + r.sec]) { var s0 = S.secById[c.id + '/' + r.sec]; wrap.appendChild(block(pick(s0.a, s0.e), s0.items, nameLang(s0.a, s0.e))); }
    else {
      secs.forEach(function (s) { wrap.appendChild(block(pick(s.a, s.e), s.items, nameLang(s.a, s.e))); });
      if (loose.length) wrap.appendChild(block(t('other'), loose, S.lang));
    }
    setTimeout(function () { centerActive(bar); }, 0);
  }

  function search(q) {
    var toks = T.norm(q).split(' ').filter(Boolean);
    if (!toks.length) return [];
    var hits = [];
    for (var i = 0; i < S.index.length; i++) {
      var p = S.index[i], ok = true;
      for (var k = 0; k < toks.length; k++) if (p._h.indexOf(toks[k]) < 0) { ok = false; break; }
      if (!ok) continue;
      var score = 0;
      for (k = 0; k < toks.length; k++) {
        var pos = p._n.indexOf(toks[k]);
        if (pos === 0) score += 3; else if (pos > 0 && p._n.charAt(pos - 1) === ' ') score += 2; else if (pos > 0) score += 1;
      }
      hits.push({ p: p, s: score, i: i });
    }
    hits.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    return hits.map(function (h) { return h.p; });
  }
  function viewSearch(main, r) {
    main.appendChild(chipsBar(null));
    var wrap = el('div', { class: 'wrap' }); main.appendChild(wrap);
    var res = search(r.q);
    wrap.appendChild(el('header', { class: 'page-head' }, [
      el('h1', { class: 'page-title small' }, [t('results'), ' ', el('mark', { text: r.q })]),
      el('p', { class: 'page-sub', text: countProducts(res.length) })
    ]));
    if (!res.length) {
      wrap.appendChild(el('div', { class: 'empty' }, [el('div', { class: 'empty-mark', 'aria-hidden': 'true' }), el('h2', { text: t('noResults') + ' “' + r.q + '”' }), el('p', { text: t('noResultsHint') })]));
      return;
    }
    wrap.appendChild(grid(res));
  }

  function viewSoon(main) {
    main.appendChild(el('div', { class: 'wrap' }, [el('div', { class: 'empty big' }, [el('div', { class: 'empty-mark', 'aria-hidden': 'true' }), el('h1', { text: t('soonTitle') }), el('p', { text: t('soonText') })])]));
  }

  /* ---------- shell ---------- */
  function applyChrome() {
    var ar = isAr(), root = document.documentElement;
    root.lang = S.lang; root.dir = ar ? 'rtl' : 'ltr';
    document.title = storeName() + ' · ' + t('page');
    $('#brandName').textContent = storeName();
    var si = $('#q'); si.placeholder = t('search'); si.setAttribute('aria-label', t('searchLabel'));
    $('#qClear').setAttribute('aria-label', t('clear'));
    $('#langLabel').textContent = t('lang');
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === S.lang)); });
    var st = store();
    var note = pick(st.note && st.note.ar, st.note && st.note.en);
    $('#footBrand').textContent = storeName();
    $('#footNote').textContent = note || '';
    var d = fmtDate(S.data && S.data.publishedAt);
    $('#footPrice').textContent = d ? (t('priceNote') + ' ' + d) : '';
  }
  function render() {
    var main = $('#main'); main.textContent = '';
    if (!S.data) return;
    S.route = parseHash();
    var qEl = $('#q');
    if (S.route.name === 'search') { if (qEl.value !== S.route.q) qEl.value = S.route.q; } else qEl.value = '';
    $('#qClear').hidden = !qEl.value;
    if (!S.index.length) viewSoon(main);
    else if (S.route.name === 'cat') viewCat(main, S.route);
    else if (S.route.name === 'search') viewSearch(main, S.route);
    else viewHome(main);
    applyChrome();
  }
  function setLang(l, keepScroll) {
    if (l !== 'ar' && l !== 'en') l = 'ar';
    S.lang = l; store_set('fz_lang', l);
    var y = window.scrollY; render();
    if (keepScroll) window.scrollTo(0, y);
  }

  function boot() {
    S.io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && e.target._more) e.target._more(); });
    }, { rootMargin: '700px 0px' }) : null;

    var qs = /[?&]lang=(ar|en)/.exec(location.search);
    S.lang = (qs && qs[1]) || store_get('fz_lang') || 'ar';
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';

    Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (b) {
      b.addEventListener('click', function () { setLang(b.getAttribute('data-lang'), true); });
    });
    var qEl = $('#q'), timer = null;
    qEl.addEventListener('input', function () {
      $('#qClear').hidden = !qEl.value;
      clearTimeout(timer);
      timer = setTimeout(function () {
        var v = qEl.value.trim();
        if (S.route.name !== 'search') S.beforeSearch = location.hash || '#/';
        var target = v ? '#/s/' + encodeURIComponent(v) : S.beforeSearch;
        try { history.replaceState(null, '', location.pathname + location.search + target); } catch (e) { location.hash = target; }
        render();
      }, 140);
    });
    qEl.closest('form').addEventListener('submit', function (e) { e.preventDefault(); qEl.blur(); });
    $('#qClear').addEventListener('click', function () { qEl.value = ''; qEl.dispatchEvent(new Event('input')); qEl.focus(); });
    window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });

    var main = $('#main');
    main.textContent = ''; main.appendChild(el('div', { class: 'wrap' }, [el('p', { class: 'status', role: 'status', text: UI[S.lang].loading })]));
    function start() {
      load().then(function (d) { prepare(d); render(); applyChrome(); })
        .catch(function () {
          main.textContent = '';
          var b = el('button', { type: 'button', class: 'btn', text: t('retry'), onclick: start });
          main.appendChild(el('div', { class: 'wrap' }, [el('div', { class: 'empty' }, [el('div', { class: 'empty-mark' }), el('h2', { text: t('loadErr') }), b])]));
        });
    }
    start();

    if (!PREVIEW && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* optional */ }); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
