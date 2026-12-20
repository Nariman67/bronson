(function () {
  'use strict';
  var BR = window.BR, C = BR.core, T = BR.time, U = BR.util, SHOP = BR.SHOP;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ICON_CHECK = '<svg viewBox="0 0 12 12"><path d="M2 6.2 4.8 9 10 3"/></svg>';
  var ICON_PLUS = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 1v10M1 6h10"/></svg>';
  var ICON_ANY = '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14 19a4.5 4.5 0 0 1 7 0"/></svg>';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* выбранные услуги: общие для прейскуранта, нижней панели и записи */
  var picked = [];

  /* ---------- уведомление ---------- */
  var toastEl = $('[data-toast]'), toastTimer;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3600);
  }

  /* ---------- шапка, меню, «наверх» ---------- */
  var top = $('#top'), burger = $('.burger'), menu = $('#menu'), totop = $('[data-totop]');
  function onScroll() {
    var y = window.scrollY;
    top.classList.toggle('is-solid', y > 24);
    totop.classList.toggle('is-on', y > window.innerHeight * 1.4);
    updateDock();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  totop.addEventListener('click', function () { animate(window, null, 0); });
  function setMenu(open) {
    menu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('is-locked', open);
    if (open) top.classList.add('is-solid'); else onScroll();
  }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('is-open')); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });

  /* ---------- смена фотографий (первый экран и прейскурант) ---------- */
  function showImg(list, i, cb) {
    var img = list[i];
    function go() { list.forEach(function (x) { x.classList.toggle('is-on', x === img); }); if (cb) cb(img); }
    if (!img.getAttribute('src') && img.dataset.src) {
      img.addEventListener('load', go, { once: true });
      img.addEventListener('error', go, { once: true });
      img.src = img.dataset.src;
    } else go();
  }
  function warm(img) { if (img && !img.getAttribute('src') && img.dataset.src) { var p = new Image(); p.src = img.dataset.src; } }

  /* от 900px три панели, на телефоне все кадры по очереди в одной */
  function initHero() {
    var els = $$('[data-hpanel]');
    var all = [];
    els.forEach(function (p, pi) { $$('img', p).forEach(function (im, k) { im.dataset.home = pi; all.push({ img: im, first: k === 0 }); }); });
    var order = [];
    var maxLen = Math.max.apply(null, els.map(function (p) { return p.children.length; }));
    for (var k = 0; k < maxLen; k++) els.forEach(function (p, pi) { var x = all.filter(function (a) { return +a.img.dataset.home === pi; })[k]; if (x) order.push(x.img); });
    var panels = [];
    var wide = window.matchMedia('(min-width: 900px)');
    function layout() {
      if (wide.matches) {
        els.forEach(function (p, pi) {
          all.filter(function (a) { return +a.img.dataset.home === pi; }).forEach(function (a) { a.img.classList.toggle('is-on', a.first); if (a.first && !a.img.getAttribute('src')) a.img.src = a.img.dataset.src; p.appendChild(a.img); });
        });
        panels = els.map(function (p) { return { imgs: $$('img', p), i: 0 }; });
      } else {
        order.forEach(function (im, idx) { im.classList.toggle('is-on', idx === 1); els[0].appendChild(im); });
        if (!order[1].getAttribute('src')) order[1].src = order[1].dataset.src || order[1].src;
        panels = [{ imgs: order.slice(), i: 1 }];
      }
      panels.forEach(function (p) { warm(p.imgs[(p.i + 1) % p.imgs.length]); });
    }
    layout();
    if (wide.addEventListener) wide.addEventListener('change', layout); else if (wide.addListener) wide.addListener(layout);
    if (reduceMotion) return;
    var turn = 0;
    setInterval(function () {
      if (document.hidden || !panels.length) return;
      var p = panels[turn % panels.length];
      turn++;
      if (p.imgs.length < 2) return;
      p.i = (p.i + 1) % p.imgs.length;
      showImg(p.imgs, p.i);
      warm(p.imgs[(p.i + 1) % p.imgs.length]);
    }, 3200);
  }

  var pshow = { imgs: [], i: 0, cat: 'all', timer: null, dur: 4500 };
  function initPriceShow() {
    var box = $('[data-pshow]'); if (!box) return;
    pshow.imgs = $$('img', box);
    pshow.cap = $('[data-pshow-cap]'); pshow.n = $('[data-pshow-n]'); pshow.prog = $('[data-pshow-prog]');
    pshow.prog.style.setProperty('--dur', pshow.dur + 'ms');
    box.addEventListener('mouseenter', function () { pshow.paused = true; });
    box.addEventListener('mouseleave', function () { pshow.paused = false; });
    paintShow();
    schedule();
  }
  function poolOf(cat) { return pshow.imgs.filter(function (im) { return cat === 'all' || im.dataset.cat === cat; }); }
  function paintShow() {
    var img = pshow.imgs[pshow.i];
    pshow.cap.textContent = img.dataset.cap;
    pshow.n.textContent = U.pad(pshow.i + 1) + ' / ' + U.pad(pshow.imgs.length);
    pshow.prog.classList.remove('is-run'); void pshow.prog.offsetWidth;
    if (!reduceMotion) pshow.prog.classList.add('is-run');
  }
  function stepShow(toIndex) {
    var pool = poolOf(pshow.cat);
    var next = toIndex != null ? toIndex : pshow.imgs.indexOf(pool[(pool.indexOf(pshow.imgs[pshow.i]) + 1) % pool.length]);
    if (next < 0) next = pshow.imgs.indexOf(pool[0]);
    pshow.i = next;
    showImg(pshow.imgs, next, paintShow);
    var after = pool[(pool.indexOf(pshow.imgs[next]) + 1) % pool.length];
    warm(after);
  }
  function schedule() {
    clearInterval(pshow.timer);
    if (reduceMotion) return;
    pshow.timer = setInterval(function () { if (!pshow.paused && !document.hidden) stepShow(); }, pshow.dur);
  }
  function showCategory(cat) {
    pshow.cat = cat;
    var pool = poolOf(cat);
    if (pool.length && (cat === 'all' ? false : pshow.imgs[pshow.i].dataset.cat !== cat)) stepShow(pshow.imgs.indexOf(pool[0]));
    schedule();
  }

  /* ---------- «открыто до…» и ближайшее окно ---------- */
  function earliestAny(block) {
    var best = null;
    BR.MASTERS.forEach(function (m) {
      if (m.kind !== 'barber') return;
      var n = C.nextSlot(m.id, block);
      if (n && (!best || n.date < best.date || (n.date === best.date && n.start < best.start))) best = { date: n.date, start: n.start, master: m.id };
    });
    return best;
  }
  function renderLive() {
    var line = C.shopOpenLine();
    $$('[data-shop-line]').forEach(function (el) { el.textContent = line.text; });
    $$('[data-shop-dot]').forEach(function (el) { el.className = 'dot ' + (line.open ? 'dot--free' : ''); });
    var e = earliestAny(SHOP.step);
    var label = e ? 'ближайшее окно ' + T.relDay(e.date, true) + ' в ' + U.hm(e.start) : '';
    [['[data-hero-next]', ' · '], ['[data-final-next]', '']].forEach(function (pair) {
      var el = $(pair[0]); if (!el) return;
      if (!e) { el.textContent = ''; return; }
      el.innerHTML = (pair[1] ? '<span aria-hidden="true">' + pair[1] + '</span>' : 'Или сразу: ') + '<button type="button">' + label + '</button>';
      $('button', el).addEventListener('click', function () { openBooking({ master: 'any', date: e.date, start: e.start }); });
    });
  }

  /* ---------- прейскурант ---------- */
  var chipsEl = $('[data-chips]'), priceEl = $('[data-price]');
  function renderPrice() {
    var counts = {};
    BR.SERVICES.forEach(function (s) { counts[s.cat] = (counts[s.cat] || 0) + 1; });
    chipsEl.innerHTML = '<button class="chip" type="button" data-cat="all" aria-pressed="true">Все <sup>' + BR.SERVICES.length + '</sup></button>' +
      BR.CATEGORIES.map(function (c) {
        return '<button class="chip" type="button" data-cat="' + c.id + '" aria-pressed="false">' + U.esc(c.title) + ' <sup>' + counts[c.id] + '</sup></button>';
      }).join('');
    priceEl.innerHTML = BR.CATEGORIES.map(function (c, i) {
      var items = BR.SERVICES.filter(function (s) { return s.cat === c.id; });
      return '<section class="pgroup" data-group="' + c.id + '"><h3 class="pgroup__title">' + U.esc(c.title) +
        ' <small>' + U.pad(i + 1) + ' / ' + U.pad(BR.CATEGORIES.length) + '</small></h3><ul class="plist">' +
        items.map(function (s) {
          return '<li><button class="prow" type="button" data-svc="' + s.id + '" aria-pressed="false">' +
            '<span class="prow__name">' + U.esc(s.title) + '</span>' +
            '<span class="prow__dots" aria-hidden="true"></span>' +
            '<span class="prow__price">' + U.money(s.price) + '</span>' +
            '<span class="prow__add" aria-hidden="true">' + ICON_PLUS + '</span></button></li>';
        }).join('') + '</ul></section>';
    }).join('');
    chipsEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]'); if (!b) return;
      $$('[data-cat]', chipsEl).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      $$('[data-group]', priceEl).forEach(function (g) { g.hidden = b.dataset.cat !== 'all' && g.dataset.group !== b.dataset.cat; });
      showCategory(b.dataset.cat);
    });
    priceEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-svc]'); if (!b) return;
      toggleService(b.dataset.svc);
    });
    priceEl.addEventListener('mouseover', function (e) {
      var g = e.target.closest('[data-group]'); if (!g || pshow.hoverCat === g.dataset.group) return;
      pshow.hoverCat = g.dataset.group;
      var cur = pshow.imgs[pshow.i];
      if (cur && cur.dataset.cat !== g.dataset.group) { var pool = poolOf(g.dataset.group); if (pool.length) { stepShow(pshow.imgs.indexOf(pool[0])); schedule(); } }
    });
  }
  function toggleService(id) {
    var i = picked.indexOf(id);
    if (i !== -1) { picked.splice(i, 1); }
    else {
      var kind = BR.CATEGORIES.filter(function (c) { return c.id === C.svc(id).cat; })[0].kind;
      if (picked.length && C.kindOf(picked) !== kind) {
        picked = [];
        toast(kind === 'nails' ? 'Маникюр и педикюр делает отдельный мастер, поэтому начали новую запись.' : 'Стрижку и маникюр записываем отдельно, поэтому начали новую запись.');
      }
      picked.push(id);
    }
    syncPicked();
  }
  function syncPicked() {
    $$('[data-svc]', priceEl).forEach(function (b) { b.setAttribute('aria-pressed', picked.indexOf(b.dataset.svc) !== -1 ? 'true' : 'false'); });
    updateDock();
    if (bk.open && bk.step === 1 && !bk.done) {
      $$('[data-pick]', body).forEach(function (b) { b.setAttribute('aria-checked', picked.indexOf(b.dataset.pick) !== -1 ? 'true' : 'false'); });
      setFoot('Дальше', picked.length > 0);
    }
  }

  /* ---------- мастера ---------- */
  var teamEl = $('[data-team]');
  function photoHTML(m, small) {
    if (!m.photo) return small ? '<span aria-hidden="true">' + U.esc(m.name.charAt(0)) + '</span>' : '<span class="mcard__mono" aria-hidden="true">' + U.esc(m.name.charAt(0)) + '</span>';
    return '<img src="' + (small && m.face ? m.face : m.photo) + '" alt="' + U.esc(m.photoAlt || m.name) + '" loading="lazy" data-ph="' + U.esc(m.name.charAt(0)) + '">';
  }
  function bindPhotoFallback(root) {
    $$('img[data-ph]', root).forEach(function (img) {
      if (img.dataset.bound) return;
      img.dataset.bound = '1';
      img.addEventListener('error', function () {
        var s = document.createElement('span');
        s.className = img.closest('.who__ph') ? '' : 'mcard__mono';
        s.textContent = img.dataset.ph;
        img.replaceWith(s);
      });
    });
  }
  function scoreText(m) {
    if (!m.score) return '';
    if (m.score.value) return ' · <b>★ ' + m.score.value + '</b> · ' + m.score.count + ' ' + U.plural(m.score.count, 'оценка', 'оценки', 'оценок');
    return ' · ' + m.score.count + ' ' + U.plural(m.score.count, 'отзыв', 'отзыва', 'отзывов');
  }
  function slotsHTML(masterId, next, limit) {
    if (!next) return '';
    return '<div class="mcard__slots">' + next.all.slice(0, limit).map(function (t) {
      return '<button class="slot" type="button" data-slot data-m="' + masterId + '" data-d="' + next.date + '" data-t="' + t + '">' + U.hm(t) + '</button>';
    }).join('') + '</div>';
  }
  function renderTeam() {
    var s = C.read(), nowDate = T.now().date;
    var html = BR.MASTERS.map(function (m, i) {
      var st = C.masterStatus(m.id, s);
      var when = st.next ? (st.next.date === nowDate ? 'Окна сегодня' : 'Ближайшее окно: ' + T.relDay(st.next.date, true)) : 'Окон на две недели нет';
      return '<article class="mcard">' +
        '<div class="arch mcard__ph">' + photoHTML(m) +
          '<span class="mcard__no">' + U.pad(i + 1) + '</span>' +
          '<span class="mcard__st"><span class="dot dot--' + st.tone + '"></span>' + U.esc(st.label) + '</span>' +
          (m.quote ? '<blockquote class="mcard__q">«' + U.esc(m.quote.text) + '»<cite>' + U.esc(m.quote.author) + ' · 2ГИС</cite></blockquote>' : '') +
        '</div>' +
        '<h3 class="mcard__name">' + U.esc(m.name) + '</h3>' +
        '<p class="mcard__meta">' + U.esc(m.role) + scoreText(m) + '</p>' +
        '<p class="mcard__next">' + U.esc(when) + '</p>' + slotsHTML(m.id, st.next, 3) +
        '<div class="mcard__cta"><button class="btn btn--line btn--sm" type="button" data-book-m="' + m.id + '"><span class="full">Записаться к ' + U.esc(m.dat) + '</span><span class="short">Записаться</span></button></div>' +
      '</article>';
    }).join('');
    var any = earliestAny(SHOP.step);
    html += '<article class="mcard mcard--any">' +
      '<div class="arch mcard__ph"><div class="mcard__any">' + ICON_ANY + '<span>Любой<br>мастер</span></div></div>' +
      '<h3 class="mcard__name">Неважно, к&nbsp;кому?</h3>' +
      '<p class="mcard__meta">Запишем к тому, кто свободен раньше</p>' +
      '<p class="mcard__next">' + (any ? 'Ближайшее окно: ' + U.esc(T.relDay(any.date, true)) : 'Окон пока нет') + '</p>' +
      (any ? '<div class="mcard__slots"><button class="slot" type="button" data-slot data-m="any" data-d="' + any.date + '" data-t="' + any.start + '">' + U.hm(any.start) + '</button></div>' : '') +
      '<div class="mcard__cta"><button class="btn btn--gold btn--sm" type="button" data-book-any><span class="full">Записаться к&nbsp;любому</span><span class="short">Записаться</span></button></div>' +
    '</article>';
    teamEl.innerHTML = html;
    bindPhotoFallback(teamEl);
  }
  teamEl.addEventListener('click', function (e) {
    var sl = e.target.closest('[data-slot]');
    if (sl) { openBooking({ master: sl.dataset.m, date: sl.dataset.d, start: +sl.dataset.t }); return; }
    var b = e.target.closest('[data-book-m]');
    if (b) { openBooking({ master: b.dataset.bookM }); return; }
    if (e.target.closest('[data-book-any]')) openBooking(picked.length ? { jump: 2 } : {});
  });

  /* ---------- отзывы ---------- */
  function renderReviews() {
    $('[data-reviews]').innerHTML = BR.REVIEWS.map(function (r) {
      return '<figure class="rev"><blockquote>' + U.esc(r.text) + '</blockquote><figcaption><b>' + U.esc(r.author) + '</b><span>' + U.esc(r.date) + ' · 2ГИС</span></figcaption></figure>';
    }).join('');
  }

  /* плавная прокрутка (setTimeout на случай, если rAF не сработал) */
  function animate(el, prop, to, done) {
    var isWin = el === window;
    var get = function () { return isWin ? window.scrollY : el[prop]; };
    var set = function (v) { if (isWin) window.scrollTo(0, v); else el[prop] = v; };
    var from = get(), dist = to - from, t0 = null, dur = isWin ? Math.min(1100, 380 + Math.abs(dist) / 6) : 520, over = false;
    if (reduceMotion || Math.abs(dist) < 2) { set(to); if (done) done(); return; }
    var root = document.documentElement, prevBehavior = root.style.scrollBehavior;
    if (isWin) root.style.scrollBehavior = 'auto'; else el.style.scrollSnapType = 'none';
    function finish() {
      if (over) return; over = true; set(to);
      if (isWin) root.style.scrollBehavior = prevBehavior; else el.style.scrollSnapType = '';
      if (done) done();
    }
    function frame(ts) {
      if (over) return;
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      set(from + dist * e);
      if (p < 1) window.requestAnimationFrame(frame); else finish();
    }
    window.requestAnimationFrame(frame);
    setTimeout(finish, dur + 200);
  }

  /* ---------- слайдеры ---------- */
  function initSliders() {
    $$('[data-slider]').forEach(function (sl) {
      var track = $('.slider__track', sl), prev = $('.slider__btn--prev', sl), next = $('.slider__btn--next', sl);
      var meta = sl.nextElementSibling && sl.nextElementSibling.classList.contains('slider__meta') ? sl.nextElementSibling : null;
      var count = meta && $('[data-slider-count]', meta), bar = meta && $('.slider__bar i', meta);
      function per() { return Math.max(1, Math.round(parseFloat(getComputedStyle(sl).getPropertyValue('--per')) || 1)); }
      function stepW() { var f = track.firstElementChild; return f ? f.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 14) : track.clientWidth; }
      function upd() {
        var total = track.children.length, p = per(), w = stepW();
        var first = Math.round(track.scrollLeft / w);
        var maxFirst = Math.max(0, total - p);
        prev.disabled = first <= 0;
        next.disabled = first >= maxFirst || track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
        if (count) count.textContent = U.pad(Math.min(total, first + 1)) + (p > 1 ? '–' + U.pad(Math.min(total, first + p)) : '') + ' / ' + U.pad(total);
        if (bar) { bar.style.width = (100 * p / total) + '%'; bar.style.left = (100 * Math.min(first, maxFirst) / total) + '%'; }
      }
      function go(dir) {
        var total = track.children.length, p = per();
        var first = Math.round(track.scrollLeft / stepW());
        var to = Math.max(0, Math.min(total - p, first + dir * p));
        animate(track, 'scrollLeft', track.children[to].offsetLeft - track.children[0].offsetLeft, upd);
      }
      prev.addEventListener('click', function () { go(-1); });
      next.addEventListener('click', function () { go(1); });
      track.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      });
      track.addEventListener('scroll', function () { window.requestAnimationFrame(upd); }, { passive: true });
      window.addEventListener('resize', upd);
      upd();
    });
  }

  /* ---------- карта (подгружается при прокрутке) ---------- */
  function initMap() {
    var wrap = $('.map'), canvas = $('[data-map]');
    if (!canvas) return;
    var started = false;
    function start() {
      if (started) return; started = true;
      var s = document.createElement('script');
      s.src = 'https://api-maps.yandex.ru/2.1/?lang=ru_RU' + (SHOP.yandexKey ? '&apikey=' + encodeURIComponent(SHOP.yandexKey) : '');
      s.async = true;
      s.onload = function () { if (window.ymaps) window.ymaps.ready(build, function () {}); };
      document.head.appendChild(s);
    }
    function build() {
      var ymaps = window.ymaps, c = [SHOP.geo.lat, SHOP.geo.lon];
      var map = new ymaps.Map(canvas, { center: c, zoom: 16, controls: [] }, { suppressMapOpenBlock: true, yandexMapDisablePoiInteractivity: true });
      map.behaviors.disable('scrollZoom');
      if (window.matchMedia('(pointer: coarse)').matches) map.behaviors.disable('drag');
      var pin = '<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" viewBox="0 0 46 46"><path d="M23 44s15-14.3 15-25.5C38 10 31.3 3 23 3S8 10 8 18.5C8 29.7 23 44 23 44z" fill="#c9a463" stroke="#0d0c0a" stroke-width="1.5"/><path d="M23 12l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#0d0c0a"/></svg>';
      map.geoObjects.add(new ymaps.Placemark(c, { hintContent: 'Bronson · Акулиничева, 8' }, {
        iconLayout: 'default#image', iconImageHref: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pin), iconImageSize: [46, 46], iconImageOffset: [-23, -44]
      }));
      wrap.classList.add('is-live');
      var z = $('[data-map-zoom]');
      z.hidden = false;
      z.addEventListener('click', function (e) {
        var b = e.target.closest('[data-z]'); if (!b) return;
        map.setZoom(Math.max(10, Math.min(19, map.getZoom() + (+b.dataset.z))), { duration: 200 });
      });
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); start(); }
      }, { rootMargin: '600px 0px' });
      io.observe(wrap);
    } else start();
  }

  /* ---------- появление ---------- */
  function initReveal() {
    var els = $$('.rv:not(.is-in)');
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- нижняя панель ---------- */
  var dock = $('[data-dock]'), dockBtn = $('[data-dock-btn]');
  function updateDock() {
    var hero = $('.hero');
    var past = window.scrollY > hero.offsetTop + hero.offsetHeight * 0.6;
    var has = picked.length > 0;
    dock.classList.toggle('has-sum', has);
    dock.classList.toggle('is-on', !bk.open && (past || has) && !menu.classList.contains('is-open'));
    if (has) {
      var t = C.total(picked);
      dockBtn.innerHTML = '<span class="dock__sum"><span>Выбрать мастера</span><small>' + picked.length + ' ' +
        U.plural(picked.length, 'услуга', 'услуги', 'услуг') + ' · ' + U.money(t.price) + '</small></span>' +
        '<svg class="arr" viewBox="0 0 18 10" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M0 5h16M12 1l4 4-4 4"/></svg>';
    } else dockBtn.textContent = 'Записаться онлайн';
  }
  dockBtn.addEventListener('click', function () { openBooking(picked.length ? { jump: 2 } : {}); });

  /* ============================== ЗАПИСЬ ============================== */
  var bkEl = $('#booking'), body = $('[data-bk-body]'), foot = $('[data-bk-foot]');
  var nextBtn = $('[data-bk-next]'), backBtn = $('[data-bk-back]');
  var bk = { open: false, step: 1, master: null, date: null, start: null, assigned: null, pref: null, done: null, opener: null, note: null };
  var STEP_TITLES = ['', 'Услуги', 'Мастер', 'Дата и время', 'Ваши данные'];
  var me = {};
  try { me = JSON.parse(localStorage.getItem('bronson.me') || '{}') || {}; } catch (e) { me = {}; }

  function openBooking(opts) {
    opts = opts || {};
    bk.opener = document.activeElement;
    bk.done = null; bk.assigned = null; bk.note = null; bk.pref = null;
    bk.master = null; bk.date = null; bk.start = null;
    if (opts.master) {
      bk.pref = { master: opts.master, date: opts.date || null, start: opts.start == null ? null : opts.start };
      if (opts.master !== 'any') {
        var mk = C.master(opts.master).kind;
        if (picked.length && C.kindOf(picked) !== mk) { picked = []; syncPicked(); }
      }
    }
    bk.step = 1;
    if (opts.jump === 2 && picked.length) bk.step = 2;
    if (picked.length && bk.pref) applyPref();
    bk.open = true;
    bkEl.classList.add('is-open');
    bkEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    updateDock();
    if (!history.state || !history.state.bk) history.pushState({ bk: 1 }, '', '#zapis');
    renderStep();
    setTimeout(function () { var f = $('.bk__panel [data-bk-close]'); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closeBooking(fromHistory) {
    if (!bk.open) return;
    if (!fromHistory && history.state && history.state.bk) { history.back(); return; }
    bk.open = false;
    bkEl.classList.remove('is-open');
    bkEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
    if (bk.done) { picked = []; syncPicked(); }
    updateDock();
    if (location.hash === '#zapis') history.replaceState(null, '', location.pathname + location.search);
    if (bk.opener && bk.opener.focus) bk.opener.focus({ preventScroll: true });
  }
  window.addEventListener('popstate', function () { if (bk.open) closeBooking(true); });
  $$('[data-bk-close]').forEach(function (b) { b.addEventListener('click', function () { closeBooking(); }); });
  backBtn.addEventListener('click', function () { if (bk.step > 1) { bk.step--; renderStep(); } });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (bk.open) closeBooking(); else if (menu.classList.contains('is-open')) setMenu(false); }
    if (e.key === 'Tab' && bk.open) trapFocus(e);
  });
  function trapFocus(e) {
    var f = $$('button:not([disabled]), a[href], input, textarea, [tabindex="0"]', $('.bk__panel')).filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  $$('[data-book]').forEach(function (b) { b.addEventListener('click', function () { setMenu(false); openBooking(picked.length ? { jump: 2 } : {}); }); });

  function applyPref() {
    var p = bk.pref; if (!p) return;
    var block = C.total(picked).block;
    bk.master = p.master;
    if (p.date && p.start != null) {
      var fit = pickMasterAt(p.master, p.date, p.start, block);
      if (fit) { bk.date = p.date; bk.start = p.start; bk.assigned = fit; bk.step = 4; return; }
      bk.date = p.date; bk.start = null; bk.step = 3;
      bk.note = 'В ' + U.hm(p.start) + ' выбранные услуги уже не помещаются. Выберите другое время.';
      return;
    }
    bk.step = 3;
  }
  function pickMasterAt(masterId, date, start, block) {
    var s = C.read();
    var cands = masterId === 'any' ? C.mastersFor(picked) : [C.master(masterId)];
    var ok = cands.filter(function (m) { return C.freeSlots(m.id, date, block, s).indexOf(start) !== -1; });
    if (!ok.length) return null;
    ok.sort(function (a, b) { return C.bookingsFor(a.id, date, { state: s }).length - C.bookingsFor(b.id, date, { state: s }).length; });
    return ok[0].id;
  }

  function setFoot(label, enabled) {
    nextBtn.textContent = label;
    nextBtn.disabled = !enabled;
    var t = C.total(picked);
    $('[data-bk-total]').textContent = U.money(t.price);
    $('[data-bk-sub]').textContent = picked.length
      ? picked.length + ' ' + U.plural(picked.length, 'услуга', 'услуги', 'услуг') + ' · ≈ ' + U.duration(t.dur)
      : 'Выберите услугу';
  }
  function setSteps() {
    $$('[data-steps] li').forEach(function (li, i) {
      li.className = i + 1 < bk.step ? 'is-done' : i + 1 === bk.step ? 'is-now' : '';
    });
    $('#bk-title').textContent = bk.done ? 'Готово' : STEP_TITLES[bk.step];
    backBtn.hidden = bk.step === 1 || !!bk.done;
    $('[data-steps]').style.visibility = bk.done ? 'hidden' : '';
  }
  function renderStep() {
    if (bk.done) { renderDone(); setSteps(); return; }
    setSteps();
    body.scrollTop = 0;
    if (bk.step === 1) renderServices();
    else if (bk.step === 2) renderMasters();
    else if (bk.step === 3) renderTimes();
    else renderContacts();
  }

  /* шаг 1: услуги */
  function renderServices() {
    var onlyKind = bk.pref && bk.pref.master && bk.pref.master !== 'any' ? C.master(bk.pref.master).kind : null;
    var html = '';
    if (onlyKind) html += '<p class="bk-hint">Запись к ' + U.esc(C.master(bk.pref.master).dat) + '. Отметьте одну или несколько услуг.</p>';
    else html += '<p class="bk-hint">Можно отметить несколько: время и сумму посчитаем сами.</p>';
    BR.CATEGORIES.forEach(function (c) {
      if (onlyKind && c.kind !== onlyKind) return;
      if (bk.pref && bk.pref.master === 'any' && c.kind !== 'barber') return;
      var items = BR.SERVICES.filter(function (s) { return s.cat === c.id; });
      html += '<div class="bk-grp"><p class="bk-h">' + U.esc(c.title) + '</p>' + items.map(function (s) {
        return '<button class="opt" type="button" role="checkbox" data-pick="' + s.id + '" aria-checked="' + (picked.indexOf(s.id) !== -1) + '">' +
          '<span class="opt__box">' + ICON_CHECK + '</span><span class="opt__name">' + U.esc(s.title) + '</span><span class="opt__price">' + U.money(s.price) + '</span></button>';
      }).join('') + '</div>';
    });
    body.innerHTML = html;
    setFoot('Дальше', picked.length > 0);
  }
  body.addEventListener('click', function (e) {
    var p = e.target.closest('[data-pick]');
    if (p) { toggleService(p.dataset.pick); return; }
    var w = e.target.closest('[data-who]');
    if (w) {
      bk.master = w.dataset.who; bk.date = null; bk.start = null; bk.assigned = null; bk.note = null;
      $$('[data-who]', body).forEach(function (x) { x.setAttribute('aria-checked', x === w ? 'true' : 'false'); });
      setTimeout(function () { bk.step = 3; renderStep(); }, 220);
      return;
    }
    var d = e.target.closest('[data-day]');
    if (d) { bk.date = d.dataset.day; bk.start = null; bk.note = null; renderTimes(); return; }
    var t = e.target.closest('[data-time]');
    if (t) {
      bk.start = +t.dataset.time;
      bk.assigned = pickMasterAt(bk.master, bk.date, bk.start, C.total(picked).block);
      $$('[data-time]', body).forEach(function (x) { x.setAttribute('aria-checked', x === t ? 'true' : 'false'); });
      setTimeout(function () { bk.step = 4; renderStep(); }, 220);
      return;
    }
    if (e.target.closest('[data-switch-any]')) { bk.master = 'any'; bk.date = null; bk.start = null; renderTimes(); }
  });

  /* шаг 2: мастер */
  function renderMasters() {
    var block = C.total(picked).block, s = C.read();
    var list = C.mastersFor(picked);
    var any = null;
    list.forEach(function (m) {
      var n = C.nextSlot(m.id, block, s);
      if (n && (!any || n.date < any.date || (n.date === any.date && n.start < any.start))) any = n;
    });
    var html = '<p class="bk-hint">Статус живой: видно, кто сейчас в работе и когда ближайшее окно под ваши услуги.</p>';
    if (list.length > 1) {
      html += '<button class="who" type="button" role="radio" data-who="any" aria-checked="' + (bk.master === 'any') + '">' +
        '<span class="who__ph who__ph--any">' + ICON_ANY + '</span>' +
        '<span><span class="who__name">Любой мастер</span><span class="who__meta">Подберём того, кто свободен</span></span>' +
        '<span class="who__next">' + (any ? '<b>' + U.hm(any.start) + '</b>' + T.relDay(any.date, true) : '—') + '</span></button>';
    }
    html += list.map(function (m) {
      var st = C.masterStatus(m.id, s), n = C.nextSlot(m.id, block, s);
      return '<button class="who" type="button" role="radio" data-who="' + m.id + '" aria-checked="' + (bk.master === m.id) + '">' +
        '<span class="who__ph">' + photoHTML(m, true) + '</span>' +
        '<span><span class="who__name">' + U.esc(m.name) + '</span><span class="who__meta"><span class="dot dot--' + st.tone + '"></span>' + U.esc(st.label) + '</span></span>' +
        '<span class="who__next">' + (n ? '<b>' + U.hm(n.start) + '</b>' + T.relDay(n.date, true) : 'нет окон') + '</span></button>';
    }).join('');
    body.innerHTML = html;
    bindPhotoFallback(body);
    setFoot('Дальше', !!bk.master);
  }

  /* шаг 3: дата и время */
  function slotsFor(date) {
    var block = C.total(picked).block, s = C.read();
    if (bk.master !== 'any') return C.freeSlots(bk.master, date, block, s);
    var set = {};
    C.mastersFor(picked).forEach(function (m) { C.freeSlots(m.id, date, block, s).forEach(function (t) { set[t] = 1; }); });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }
  function renderTimes() {
    var n = T.now(), days = [], firstFree = null;
    for (var i = 0; i < SHOP.daysAhead; i++) {
      var d = T.addDays(n.date, i), sl = slotsFor(d);
      days.push({ date: d, count: sl.length });
      if (sl.length && !firstFree) firstFree = d;
    }
    if (!bk.date || !days.some(function (x) { return x.date === bk.date && x.count; })) {
      if (bk.date && !bk.note && days.some(function (x) { return x.date === bk.date; })) bk.note = 'На ' + T.relDay(bk.date, true) + ' мест уже нет. Показываем ближайший свободный день.';
      bk.date = firstFree;
    }
    var who = bk.master === 'any' ? 'Любой мастер' : C.master(bk.master).name;
    var html = '<p class="bk-h">' + U.esc(who) + ' · ≈ ' + U.duration(C.total(picked).dur) + '</p>';
    if (bk.note) html += '<p class="bk-hint">' + U.esc(bk.note) + '</p>';
    if (!firstFree) {
      html += '<div class="empty">На ближайшие две недели свободного времени нет.' +
        (bk.master !== 'any' ? '<br><button class="btn btn--line btn--sm" type="button" data-switch-any>Показать всех мастеров</button>' : '') +
        '<br><a class="btn btn--line btn--sm" href="' + SHOP.whatsapp + '" target="_blank" rel="noopener">Спросить в WhatsApp</a></div>';
      body.innerHTML = html; setFoot('Дальше', false); return;
    }
    html += '<div class="days" role="radiogroup" aria-label="День">' + days.map(function (x) {
      var lbl = x.date === n.date ? 'Сегодня' : x.date === T.addDays(n.date, 1) ? 'Завтра' : T.weekShort(x.date);
      return '<button class="day" type="button" role="radio" data-day="' + x.date + '" aria-checked="' + (x.date === bk.date) + '"' + (x.count ? '' : ' disabled') +
        ' aria-label="' + T.relDay(x.date) + (x.count ? '' : ', нет мест') + '"><small>' + lbl + '</small><b>' + +x.date.slice(8) + '</b></button>';
    }).join('') + '</div>';
    var times = slotsFor(bk.date);
    var parts = [['Утро', 0, 720], ['День', 720, 1020], ['Вечер', 1020, 1440]];
    html += parts.map(function (p) {
      var list = times.filter(function (t) { return t >= p[1] && t < p[2]; });
      if (!list.length) return '';
      return '<div class="part"><p class="part__h">' + p[0] + '</p><div class="times" role="radiogroup" aria-label="' + p[0] + '">' + list.map(function (t) {
        return '<button class="time" type="button" role="radio" data-time="' + t + '" aria-checked="' + (t === bk.start) + '">' + U.hm(t) + '</button>';
      }).join('') + '</div></div>';
    }).join('');
    body.innerHTML = html;
    setFoot('Дальше', bk.start != null);
    var cur = $('.day[aria-checked="true"]', body);
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  /* шаг 4: контакты. Маска +7; ведущие 8 и 7 при вставке считаются кодом страны */
  function parsePhone(v) {
    v = String(v);
    var d = v.replace(/\D/g, '');
    if (/^\s*\+\s*7/.test(v)) d = d.slice(1);
    else if (d.charAt(0) === '8' || d.charAt(0) === '7') d = d.slice(1);
    if (d.length > 10 && (d.charAt(0) === '7' || d.charAt(0) === '8')) d = d.slice(1);
    return d.slice(0, 10);
  }
  function phoneText(d) {
    var out = '+7 (' + d.slice(0, 3);
    if (d.length > 3) out += ') ' + d.slice(3, 6);
    if (d.length > 6) out += '-' + d.slice(6, 8);
    if (d.length > 8) out += '-' + d.slice(8, 10);
    return out;
  }
  function recapHTML() {
    var t = C.total(picked), mid = bk.assigned || bk.master;
    return '<dl class="recap">' +
      '<div><dt>Когда</dt><dd>' + U.esc(T.relDay(bk.date, true)) + ', ' + U.hm(bk.start) + '</dd></div>' +
      '<div><dt>Мастер</dt><dd>' + U.esc(C.master(mid).name) + (bk.master === 'any' ? ' <span style="color:var(--mute)">(подобрали)</span>' : '') + '</dd></div>' +
      '<div><dt>Услуги</dt><dd>' + picked.map(function (id) { return U.esc(C.svc(id).title); }).join('<br>') + '</dd></div>' +
      '<div><dt>Итого</dt><dd>' + U.money(t.price) + '</dd></div></dl>';
  }
  function renderContacts() {
    if (!bk.assigned) bk.assigned = pickMasterAt(bk.master, bk.date, bk.start, C.total(picked).block);
    if (!bk.assigned) { bk.note = 'Это время только что заняли. Выберите другое.'; bk.start = null; bk.step = 3; renderStep(); return; }
    body.innerHTML = recapHTML() +
      '<form class="form" novalidate data-form>' +
      '<div class="field"><label for="f-name">Имя</label><input id="f-name" name="name" autocomplete="given-name" maxlength="40" placeholder="Как к вам обращаться" value="' + U.esc(me.name || '') + '"><span class="field__err" data-err="name"></span></div>' +
      '<div class="field"><label for="f-phone">Телефон</label><input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" value="' + U.esc(me.phone || '') + '"><span class="field__err" data-err="phone"></span></div>' +
      '<div class="field"><label for="f-note">Пожелание мастеру <span style="text-transform:none;letter-spacing:0">(необязательно)</span></label><textarea id="f-note" name="comment" maxlength="300" placeholder="Например: оставить длину сверху"></textarea></div>' +
      '<p class="consent">Нажимая «Записаться», вы соглашаетесь на обработку персональных данных по <a href="privacy.html" target="_blank" rel="noopener">политике конфиденциальности</a>. Номер нужен только для связи по записи.</p>' +
      '</form>';
    if (SHOP.demo) $('.consent', body).textContent = 'Имя и телефон останутся в вашем браузере, никуда не отправляются.';
    var phone = $('#f-phone', body);
    phone.addEventListener('input', function () { var d = parsePhone(phone.value); phone.value = d.length ? phoneText(d) : ''; });
    phone.addEventListener('focus', function () { if (!phone.value) phone.value = '+7 ('; });
    phone.addEventListener('blur', function () { if (!parsePhone(phone.value).length) phone.value = ''; });
    $('[data-form]', body).addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    setFoot('Записаться', true);
  }
  function setErr(name, text) {
    var el = $('[data-err="' + name + '"]', body);
    el.textContent = text || '';
    el.parentNode.classList.toggle('is-bad', !!text);
  }
  var busy = false;
  function submit() {
    if (busy) return;
    var name = $('#f-name', body).value.trim().replace(/\s+/g, ' ');
    var digits = parsePhone($('#f-phone', body).value);
    var comment = $('#f-note', body).value.trim();
    var ok = true;
    if (!/[A-Za-zА-Яа-яЁё]{2,}/.test(name)) { setErr('name', 'Напишите имя, чтобы мастер знал, как к вам обращаться'); ok = false; } else setErr('name');
    if (digits.length !== 10) { setErr('phone', 'Нужен номер целиком: 10 цифр после +7'); ok = false; } else setErr('phone');
    if (!ok) { var bad = $('.is-bad input', body); if (bad) bad.focus(); return; }
    busy = true; nextBtn.disabled = true; nextBtn.textContent = 'Записываем…';
    setTimeout(function () {
      busy = false;
      var res = C.createBooking({ master: bk.assigned, date: bk.date, start: bk.start, services: picked, name: name, phone: '+7' + digits, comment: comment });
      if (!res.ok) {
        bk.note = 'Пока вы заполняли данные, это время заняли. Выберите другое, услуги сохранены.';
        bk.start = null; bk.assigned = null; bk.step = 3; renderStep(); return;
      }
      me = { name: name, phone: phoneText(digits) };
      try { localStorage.setItem('bronson.me', JSON.stringify(me)); } catch (e) {}
      bk.done = res.booking;
      renderStep();
      renderTeam(); renderLive();
    }, 450);
  }
  nextBtn.addEventListener('click', function () {
    if (bk.done) { closeBooking(); return; }
    if (bk.step === 1) {
      if (!picked.length) return;
      if (bk.pref && bk.pref.master) { applyPref(); renderStep(); return; }
      bk.step = 2; renderStep(); return;
    }
    if (bk.step === 2) { if (bk.master) { bk.step = 3; renderStep(); } return; }
    if (bk.step === 3) { if (bk.start != null) { bk.step = 4; renderStep(); } return; }
    submit();
  });

  /* готово */
  function icsHref(b) {
    var a = b.date.split('-');
    var st = new Date(Date.UTC(+a[0], +a[1] - 1, +a[2], 0, b.start - 180));
    var en = new Date(st.getTime() + b.block * 60000);
    function f(d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bronson//Booking//RU', 'BEGIN:VEVENT',
      'UID:' + b.id + '@bronson', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(st), 'DTEND:' + f(en),
      'SUMMARY:Bronson: ' + b.services.map(function (id) { return C.svc(id).title; }).join(', '),
      'DESCRIPTION:Мастер: ' + C.master(b.master).name + '. Телефон: ' + SHOP.phoneHuman,
      'LOCATION:Каспийск\\, проспект Акулиничева\\, 8', 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Bronson', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'];
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n'));
  }
  function renderDone() {
    var b = bk.done, m = C.master(b.master);
    var wa = SHOP.whatsapp + '?text=' + encodeURIComponent('Здравствуйте! Я записан(а) на сайте: ' + T.relDay(b.date, true) + ', ' + U.hm(b.start) + ', мастер ' + m.name + '. Хочу перенести запись.');
    body.innerHTML =
      '<h3 class="done-h">' + U.esc(b.client.name) + ', вы записаны</h3>' +
      '<p class="done-p">' + U.esc(m.name) + ' уже видит запись у себя. Ждём вас! Лучше прийти за 5–10 минут.</p>' +
      '<div class="ticket">' +
        '<div class="ticket__k">Bronson · Акулиничева, 8</div>' +
        '<p class="ticket__big">' + U.esc(T.relDay(b.date, true)) + ', ' + U.hm(b.start) + '</p>' +
        '<div class="ticket__row"><span>Мастер</span><span>' + U.esc(m.name) + '</span></div>' +
        '<div class="ticket__row"><span>Услуги</span><span>' + b.services.map(function (id) { return U.esc(C.svc(id).title); }).join('<br>') + '</span></div>' +
        '<div class="ticket__row"><span>К оплате на месте</span><span>' + U.money(b.price) + '</span></div>' +
      '</div>' +
      '<div class="done-acts">' +
        '<a class="btn btn--gold" href="' + icsHref(b) + '" download="bronson-' + b.date + '.ics">Добавить в календарь</a>' +
        '<a class="btn btn--line" href="' + SHOP.links.gisRoute + '" target="_blank" rel="noopener">Маршрут в 2ГИС</a>' +
        '<a class="btn btn--line" href="' + wa + '" target="_blank" rel="noopener">Перенести или отменить</a>' +
      '</div>';
    setFoot('Готово', true);
    $('[data-bk-sub]').textContent = 'Оплата на месте';
    if (SHOP.demo) {
      $('.done-h', body).textContent = 'Так выглядит готовая запись';
      $('.done-p', body).textContent = 'Это пример сайта: в барбершоп запись не ушла. Чтобы записаться по-настоящему, позвоните или откройте онлайн-запись Bronson.';
      $('.done-acts', body).innerHTML = '<a class="btn btn--gold" href="tel:' + SHOP.phone + '">Позвонить</a>' +
        '<a class="btn btn--line" href="' + SHOP.links.yclients + '" target="_blank" rel="noopener">Настоящая запись</a>';
      $('[data-bk-sub]').textContent = 'Пример';
    }
  }

  /* ---------- живые обновления ---------- */
  function refreshStep() {
    if (!bk.open || bk.done || (bk.step !== 2 && bk.step !== 3)) return;
    var y = body.scrollTop;
    if (bk.step === 2) renderMasters(); else renderTimes();
    body.scrollTop = y;
  }
  C.subscribe(function () { renderTeam(); renderLive(); refreshStep(); });
  setInterval(function () { renderLive(); renderTeam(); refreshStep(); }, 60000);

  /* ---------- старт ---------- */
  if (SHOP.demo) {
    var strip = document.createElement('p');
    strip.className = 'bk__demo';
    strip.textContent = 'Пример сайта. Время условное, запись ненастоящая.';
    $('.bk__head').appendChild(strip);
  }
  renderPrice(); renderTeam(); renderReviews(); renderLive();
  initHero(); initPriceShow(); initSliders(); initMap(); initReveal(); onScroll();
  $$('[data-year]').forEach(function (el) { el.textContent = T.now().date.slice(0, 4); });

  var q = new URLSearchParams(location.search);
  var qm = q.get('m');
  if (qm && C.master(qm)) openBooking({ master: qm });
  else if (location.hash === '#zapis') { history.replaceState(null, '', location.pathname + location.search); openBooking(); }
})();
