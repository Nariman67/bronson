(function () {
  'use strict';
  var BR = window.BR, C = BR.core, T = BR.time, U = BR.util, SHOP = BR.SHOP;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var app = $('#app');

  var I = {
    back: '<svg viewBox="0 0 14 14"><path d="M9 2 4 7l5 5"/></svg>',
    down: '<svg viewBox="0 0 10 10"><path d="M2 3.5 5 6.5 8 3.5"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1z"/></svg>',
    list: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="17" rx="1"/><path d="M8 2.5v3M16 2.5v3M4 9h16M8 13h4M8 16.5h7"/></svg>',
    coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M10 7.5v9M10 7.5h3a2.5 2.5 0 0 1 0 5h-3M8.5 14.5h5"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    team: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14 19a4.5 4.5 0 0 1 7 0"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/></svg>'
  };

  if (SHOP.demo) {
    var strip = document.createElement('p');
    strip.className = 'demo-strip';
    strip.textContent = 'Пример. Клиенты, записи и суммы выдуманы';
    app.parentNode.insertBefore(strip, app);
  }

  /* ---------- состояние ---------- */
  var user = null;
  try { user = localStorage.getItem('bronson.user'); } catch (e) {}
  if (user && user !== 'owner' && !C.master(user)) user = null;
  var view = { tab: 'day', date: null, period: 'week', viewing: null };

  function photo(m, size) {
    var cls = 'ava' + (size ? ' ava--' + size : '');
    if (!m.photo) return '<span class="' + cls + '">' + U.esc(m.name.charAt(0)) + '</span>';
    return '<span class="' + cls + '"><img src="../' + (m.face || m.photo) + '" alt=""></span>';
  }
  function svcList(ids) { return ids.map(function (id) { return C.svc(id).title; }).join(' + '); }
  function waLink(phone, text) { return 'https://wa.me/' + phone.replace(/\D/g, '') + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function isRealPhone(p) { return /^\+7\d{10}$/.test(p || ''); }
  function prettyPhone(p) {
    if (!isRealPhone(p)) return p || '';
    var d = p.slice(2);
    return '+7 ' + d.slice(0, 3) + ' ' + d.slice(3, 6) + '-' + d.slice(6, 8) + '-' + d.slice(8);
  }
  function clock() { var n = T.now(); return T.weekShort(n.date) + ', ' + T.dayLong(n.date) + ' · ' + U.hm(n.min); }
  function seenOf(mid) { return C.read().seen[mid] || 0; }
  function unseen(mid) {
    var s = C.read(), since = s.seen[mid] || 0;
    return s.bookings.filter(function (b) { return b.master === mid && b.created > since && !s.marks[b.id]; });
  }

  /* ---------- звук и уведомления ---------- */
  var audio = null;
  document.addEventListener('pointerdown', function () {
    if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
    else if (audio.state === 'suspended') audio.resume();
  }, { passive: true });
  function isMuted() { try { return localStorage.getItem('bronson.mute') === '1'; } catch (e) { return false; } }
  function chime() {
    if (!audio || isMuted()) return;
    var t = audio.currentTime;
    [[880, 0], [1318.5, 0.14]].forEach(function (n) {
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t + n[1]);
      g.gain.exponentialRampToValueAtTime(0.18, t + n[1] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.9);
      o.connect(g); g.connect(audio.destination); o.start(t + n[1]); o.stop(t + n[1] + 1);
    });
  }
  var toastEl = $('[data-toast]'), toastTimer;
  function toast(html, ms) {
    toastEl.innerHTML = html;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, ms || 5200);
  }
  toastEl.addEventListener('click', function () { toastEl.classList.remove('is-on'); });
  function announce(b) {
    var m = C.master(b.master);
    var line = U.esc(b.client.name) + ' · ' + U.esc(T.relDay(b.date, true)) + ', ' + U.hm(b.start) + ' · ' + U.esc(svcList(b.services));
    toast('<b>Новая запись с сайта' + (user === 'owner' ? ' · ' + U.esc(m.name) : '') + '</b>' + line);
    chime();
    if (navigator.vibrate) { try { navigator.vibrate([60, 40, 60]); } catch (e) {} }
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      try { new Notification('Bronson: новая запись', { body: b.client.name + ', ' + T.relDay(b.date, true) + ' в ' + U.hm(b.start) + '\n' + svcList(b.services), icon: 'icon-192.png', tag: b.id }); } catch (e) {}
    }
  }

  /* ---------- лист снизу ---------- */
  var sheet = $('#sheet'), sheetBody = $('[data-sheet-body]');
  function openSheet(html) {
    sheetBody.innerHTML = html;
    sheet.classList.add('is-open'); sheet.setAttribute('aria-hidden', 'false');
    var f = $('button', sheetBody); if (f) f.focus({ preventScroll: true });
  }
  function closeSheet() { sheet.classList.remove('is-open'); sheet.setAttribute('aria-hidden', 'true'); }
  $('[data-sheet-close]').addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  /* ============================ ВХОД ============================ */
  function renderLogin() {
    app.className = 'app no-nav';
    app.innerHTML = '<div class="login">' +
      '<div class="login__brand">BRONSON</div><div class="login__sub">Кабинет мастера</div>' +
      '<h1>Кто вы?</h1><p>' + (SHOP.demo ? 'Запишитесь на сайте в соседней вкладке, и запись появится здесь. В примере это работает в одном браузере.' : 'Записи с сайта появляются здесь сразу, со звуком.') + '</p>' +
      '<div class="who-grid">' + BR.MASTERS.map(function (m) {
        return '<button class="who-card" type="button" data-login="' + m.id + '">' + photo(m) + '<b>' + U.esc(m.name) + '</b><small>' + U.esc(m.role) + '</small></button>';
      }).join('') +
      '<button class="who-card who-card--owner" type="button" data-login="owner"><span class="ava ava--md">' + I.team.replace('<svg', '<svg width="26" height="26" fill="none" stroke="#c9a463" stroke-width="1.4"') + '</span><span><b>Управляющий</b><br><small>Вся команда, деньги, заявки</small></span></button>' +
      '</div><p class="login__note">Сейчас вход открыт для показа. После запуска у каждого мастера будет свой PIN-код, а записи и расчёт будут приходить из журнала барбершопа.</p></div>';
  }

  /* ============================ МАСТЕР ============================ */
  function statusOf(mid) {
    var m = C.master(mid), n = T.now(), st = C.liveStatus(mid);
    if (!C.worksOn(m, n.date)) return { tone: 'off', text: 'Выходной' };
    if (n.min < SHOP.open) return { tone: 'off', text: 'Смена с ' + U.hm(SHOP.open) };
    if (n.min >= SHOP.close) return { tone: 'off', text: 'Смена окончена' };
    if (st && st.type === 'break') return { tone: 'busy', text: 'Перерыв до ' + U.hm(st.until) };
    if (st && st.type === 'done') return { tone: 'off', text: 'Больше не принимаю' };
    return { tone: 'free', text: 'На месте' };
  }
  function barHTML(mid) {
    var m = C.master(mid), st = statusOf(mid);
    var back = user === 'owner' ? '<button class="back" type="button" data-go-team aria-label="К команде">' + I.back + '</button>' : photo(m, 'sm');
    return '<header class="bar">' + back +
      '<div class="bar__who"><div class="bar__name">' + U.esc(m.name) + '</div><div class="bar__date">' + U.esc(clock()) + '</div></div>' +
      '<button class="pill" type="button" data-status><span class="dot dot--' + st.tone + '"></span>' + U.esc(st.text) + I.down + '</button></header>';
  }
  function tabsHTML(mid) {
    var cnt = unseen(mid).length;
    var tabs = [['day', 'Записи', I.list], ['money', 'Деньги', I.coin], ['me', 'Профиль', I.user]];
    return '<nav class="tabs" aria-label="Разделы">' + tabs.map(function (t) {
      return '<button type="button" data-tab="' + t[0] + '"' + (view.tab === t[0] ? ' aria-current="page"' : '') + '>' + t[2] + t[1] +
        (t[0] === 'day' && cnt ? '<i>' + cnt + '</i>' : '') + '</button>';
    }).join('') + '</nav>';
  }

  function renderMaster(mid) {
    app.className = 'app';
    var html = barHTML(mid);
    if (view.tab === 'day') html += dayHTML(mid);
    else if (view.tab === 'money') html += moneyHTML(mid);
    else html += meHTML(mid);
    html += tabsHTML(mid);
    app.innerHTML = html;
    if (view.tab === 'day') {
      var cur = $('.dchip[aria-pressed="true"]');
      if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
      if (unseen(mid).length && user === mid) setTimeout(function () { if (unseen(mid).length) C.markSeen(mid); }, 4000);
    }
  }

  /* --- записи --- */
  function dayHTML(mid) {
    var m = C.master(mid), n = T.now(), date = view.date || n.date, s = C.read(), since = s.seen[mid] || 0;
    var strip = '';
    for (var i = -3; i <= 13; i++) {
      var d = T.addDays(n.date, i), works = C.worksOn(m, d);
      var list = works ? C.bookingsFor(mid, d, { state: s }) : [];
      var fresh = list.some(function (b) { return !b.seeded && b.created > since; });
      strip += '<button class="dchip' + (d === n.date ? ' is-today' : '') + (works ? '' : ' is-off') + '" type="button" data-date="' + d + '" aria-pressed="' + (d === date) + '">' +
        (fresh ? '<span class="new"></span>' : '') + '<small>' + (d === n.date ? 'сегодня' : T.weekShort(d)) + '</small><b>' + +d.slice(8) + '</b><i>' + (works ? list.length : 'вых') + '</i></button>';
    }
    var html = '<div class="dstrip" role="group" aria-label="Дни">' + strip + '</div>';
    if (!C.worksOn(m, date)) {
      return html + '<div class="blank"><b>Выходной</b>По графику в этот день смены нет.</div>';
    }
    var recs = C.bookingsFor(mid, date, { state: s });
    var live = recs.filter(function (b) { return b.state !== 'noshow'; });
    var sum = live.reduce(function (a, b) { return a + b.price; }, 0);
    var busyMin = live.reduce(function (a, b) { return a + b.block; }, 0);
    var free = Math.max(0, SHOP.close - SHOP.open - busyMin);
    html += '<div class="daysum"><span><b>' + recs.length + '</b> ' + U.plural(recs.length, 'запись', 'записи', 'записей') + '</span><span><b>' + U.money(sum) + '</b> по записям</span><span>свободно <b>' + U.duration(free) + '</b></span></div>';

    if (date === n.date) {
      var nx = recs.filter(function (b) { return (b.state === 'booked' || b.state === 'arrived') && b.start + b.block > n.min; })[0];
      if (nx) {
        var mins = nx.start - n.min;
        var when = nx.state === 'arrived' || mins <= 0 ? 'сейчас в кресле' : mins < 60 ? 'через ' + mins + ' мин' : 'в ' + U.hm(nx.start);
        html += '<section class="next" aria-label="Ближайший клиент"><div class="next__k"><span>Ближайший · ' + U.hm(nx.start) + '–' + U.hm(nx.start + nx.block) + '</span><b>' + when + '</b></div>' +
          '<p class="next__name">' + U.esc(nx.client.name) + '</p><div class="next__svc">' + U.esc(svcList(nx.services)) + ' · ' + U.money(nx.price) + '</div>' +
          (nx.comment ? '<div class="next__svc">«' + U.esc(nx.comment) + '»</div>' : '') +
          (isRealPhone(nx.client.phone) ? '<div class="next__acts"><a href="tel:' + nx.client.phone + '">' + I.phone + 'Позвонить</a><a href="' + waLink(nx.client.phone) + '" target="_blank" rel="noopener">' + I.chat + 'WhatsApp</a></div>' : '') +
          '</section>';
      } else if (C.freeSlots(mid, n.date, SHOP.step, s).length) {
        html += '<section class="next"><div class="next__k"><span>Дальше по графику</span></div><p class="next__name">Окно свободно</p><div class="next__svc">Новые записи с сайта появятся здесь сразу.</div></section>';
      } else {
        html += '<section class="next"><div class="next__k"><span>' + (n.min >= SHOP.close ? 'Смена окончена' : 'До конца смены') + '</span></div><p class="next__name">На сегодня всё</p><div class="next__svc">Клиентов больше нет. Итоги дня во вкладке «Деньги».</div></section>';
      }
    }

    html += '<div class="pad" style="padding-bottom:0"><p class="h">Записи <span>' + U.esc(T.relDay(date)) + '</span></p></div><ul class="list">';
    var cursor = SHOP.open;
    recs.forEach(function (b) {
      if (b.start - cursor >= 30) html += gapHTML(cursor, b.start);
      html += recHTML(b, date, n, since);
      cursor = Math.max(cursor, b.start + b.block);
    });
    if (SHOP.close - cursor >= 30) html += gapHTML(cursor, SHOP.close);
    html += '</ul>';
    if (!recs.length) html += '<div class="blank"><b>Пока пусто</b>Записей на этот день нет, весь день свободен.</div>';
    return html;
  }
  function gapHTML(a, b) { return '<li class="gap"><span>' + U.hm(a) + '</span><span>свободно до ' + U.hm(b) + ' · ' + U.duration(b - a) + '</span></li>'; }
  var STATE = { booked: ['ждём', ''], arrived: ['в кресле', 'arrived'], done: ['готово', 'done'], noshow: ['не пришёл', 'noshow'] };
  function recHTML(b, date, n, since) {
    var isNew = !b.seeded && b.created > since;
    var past = date < n.date || (date === n.date && b.start + b.block <= n.min && b.state === 'done');
    var tags = '<span class="tag' + (b.source === 'site' ? ' tag--site' : '') + '">' + (b.source === 'site' ? 'сайт' : 'журнал') + '</span>' +
      (isNew ? '<span class="tag tag--new">новая</span>' : '') +
      '<span class="tag tag--' + STATE[b.state][1] + '">' + STATE[b.state][0] + '</span>';
    var acts = '';
    if (date === n.date) {
      var btn = function (st, label, on) { return '<button class="act' + (on ? ' act--on' : '') + '" type="button" data-mark="' + st + '" data-id="' + b.id + '">' + label + '</button>'; };
      if (b.state === 'booked') acts += btn('arrived', 'Пришёл') + btn('noshow', 'Не пришёл');
      else if (b.state === 'arrived') acts += btn('done', 'Готово', true) + (b.marked ? btn('', 'Отменить отметку') : btn('noshow', 'Не пришёл'));
      else if (b.marked) acts += btn('', 'Вернуть');
    }
    if (isRealPhone(b.client.phone) && date >= n.date) {
      acts += '<a class="act" href="tel:' + b.client.phone + '">' + I.phone + 'Позвонить</a><a class="act" href="' + waLink(b.client.phone, 'Здравствуйте, ' + b.client.name + '! Это Bronson, ваш мастер ' + C.master(b.master).name + '.') + '" target="_blank" rel="noopener">' + I.chat + 'WhatsApp</a>';
    }
    return '<li class="rec' + (isNew ? ' is-new' : '') + (past ? ' is-past' : '') + '" id="r-' + b.id + '">' +
      '<div class="rec__t">' + U.hm(b.start) + '<small>–' + U.hm(b.start + b.block) + '</small></div>' +
      '<div class="rec__main"><div class="rec__top"><span class="rec__name">' + U.esc(b.client.name) + '</span><span class="rec__price">' + U.money(b.price) + '</span></div>' +
      '<div class="rec__svc">' + U.esc(svcList(b.services)) + '</div>' +
      (b.comment ? '<div class="rec__note">«' + U.esc(b.comment) + '»</div>' : '') +
      '<div class="rec__meta">' + tags + '<span>' + U.esc(prettyPhone(b.client.phone)) + '</span></div>' +
      (acts ? '<div class="rec__acts">' + acts + '</div>' : '') + '</div></li>';
  }

  /* --- деньги --- */
  function range(period) {
    var n = T.now();
    if (period === 'day') return { from: n.date, to: n.date, label: 'Сегодня' };
    if (period === 'week') return { from: T.addDays(n.date, -6), to: n.date, label: 'Последние 7 дней' };
    var from = n.date.slice(0, 8) + '01';
    var mon = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', month: 'long' }).format(T.toUTC(n.date));
    return { from: from, to: n.date, label: mon.charAt(0).toUpperCase() + mon.slice(1) + ', с 1-го числа' };
  }
  function chartSVG(days, today) {
    if (days.length < 2) return '';
    var max = Math.max.apply(null, days.map(function (d) { return d.revenue; })) || 1;
    var W = 340, H = 130, gap = days.length > 10 ? 3 : 8, bw = (W - gap * (days.length - 1)) / days.length;
    var bars = days.map(function (d, i) {
      var h = d.revenue ? Math.max(3, Math.round(d.revenue / max * (H - 18))) : 1;
      var x = i * (bw + gap), cls = 'b' + (d.date === today ? ' is-today' : d.revenue === max ? ' is-max' : '');
      var lbl = days.length > 10 ? (i % 5 === 0 || d.date === today ? +d.date.slice(8) : '') : T.weekShort(d.date);
      return '<rect class="' + cls + '" x="' + x.toFixed(1) + '" y="' + (H - 14 - h) + '" width="' + bw.toFixed(1) + '" height="' + h + '"><title>' + T.dayShort(d.date) + ': ' + U.money(d.revenue) + '</title></rect>' +
        (lbl !== '' ? '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + H + '" text-anchor="middle">' + lbl + '</text>' : '');
    }).join('');
    return '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Выручка по дням">' + bars + '</svg></div>';
  }
  function perDay(e) {
    var worked = e.days.filter(function (d) { return d.revenue; }).length;
    if (!worked) return '—';
    var v = e.revenue / worked;
    return v >= 1000 ? (Math.round(v / 100) / 10).toString().replace('.', ',') + 'к' : String(Math.round(v));
  }
  function moneyHTML(mid) {
    var m = C.master(mid), r = range(view.period), e = C.earnings(mid, r.from, r.to), n = T.now();
    var seg = [['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц']].map(function (p) {
      return '<button type="button" data-period="' + p[0] + '" aria-pressed="' + (view.period === p[0]) + '">' + p[1] + '</button>';
    }).join('');
    var html = '<div class="seg" role="group" aria-label="Период">' + seg + '</div>' +
      '<div class="money"><div class="money__k">' + U.esc(r.label) + ' · к выплате</div><div class="money__big">' + U.money(e.pay) + '</div>' +
      '<div class="money__sub">Выручка ' + U.money(e.revenue) + ' × ' + m.pct + '%</div></div>' +
      '<div class="stats"><div><b>' + e.clients + '</b><span>' + U.plural(e.clients, 'клиент', 'клиента', 'клиентов') + '</span></div>' +
      '<div><b>' + (e.avg ? U.money(e.avg).replace(' ₽', '') : '—') + '</b><span>средний чек, ₽</span></div>' +
      '<div><b>' + perDay(e) + '</b><span>выручка в день, ₽</span></div></div>';
    if (view.period !== 'day') html += chartSVG(e.days, n.date);
    if (e.top.length) {
      html += '<div class="pad" style="padding-bottom:0;padding-top:26px"><p class="h">Чаще всего</p></div><ul class="top-svc">' + e.top.map(function (t) {
        return '<li><span>' + U.esc(C.svc(t.id).title) + '</span><span>' + t.count + ' ' + U.plural(t.count, 'раз', 'раза', 'раз') + '</span></li>';
      }).join('') + '</ul>';
    } else {
      html += '<div class="blank"><b>Пока ноль</b>Деньги появятся, когда закроете первую запись кнопкой «Готово».</div>';
    }
    html += '<p class="fine">Считаем по закрытым записям. Процент оговаривается с владельцем, чаевые и продажа косметики сюда не входят. Сейчас записи демонстрационные.</p>';
    return html;
  }

  /* --- профиль --- */
  function meHTML(mid) {
    var m = C.master(mid);
    var link = new URL('../index.html?m=' + m.id, location.href).href;
    var wk = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(function (d, i) {
      return '<span class="' + (m.days.indexOf((i + 1) % 7) !== -1 ? 'on' : '') + '">' + d + '</span>';
    }).join('');
    var notif = 'Notification' in window ? Notification.permission : 'unsupported';
    var muted = isMuted();
    var sc = m.score ? (m.score.value ? ' · <b>★ ' + m.score.value + ' · ' + m.score.count + ' ' + U.plural(m.score.count, 'оценка', 'оценки', 'оценок') + '</b>' : ' · ' + m.score.count + ' ' + U.plural(m.score.count, 'отзыв', 'отзыва', 'отзывов')) : '';
    return '<div class="prof">' + photo(m, 'lg') + '<h2>' + U.esc(m.name) + '</h2><div class="meta">' + U.esc(m.role) + sc + '</div></div>' +
      '<div class="rows">' +
        '<div class="row"><div class="row__k">График</div><div class="wk">' + wk + '</div></div>' +
        '<div class="row"><div class="row__k">Моя ссылка для записи</div><div class="row__v">Поставьте её в шапку профиля или отправьте клиенту: запись откроется сразу к вам.</div><div class="link" data-link>' + U.esc(link) + '</div>' +
          '<div class="row__acts"><button class="act" type="button" data-copy>Скопировать</button><a class="act" href="' + U.esc(link) + '" target="_blank" rel="noopener">Открыть</a></div></div>' +
        '<div class="row"><div class="row__k">Уведомления</div><div class="row__v">' +
          (notif === 'granted' ? 'Включены: новая запись придёт, даже если вкладка свёрнута.' : notif === 'denied' ? 'Запрещены в настройках браузера.' : notif === 'unsupported' ? 'Этот браузер не показывает уведомления, работает только звук.' : 'Разрешите, чтобы новые записи приходили, даже когда кабинет свёрнут.') +
          '</div><div class="row__acts">' + (notif === 'default' ? '<button class="act act--on" type="button" data-notif>' + I.bell + 'Включить</button>' : '') +
          '<button class="act" type="button" data-mute>' + (muted ? 'Включить звук' : 'Выключить звук') + '</button><button class="act" type="button" data-test>Проверить звук</button></div></div>' +
        '<div class="row"><div class="row__k">Процент от услуг</div><div class="row__v">' + m.pct + '%. Задаёт владелец</div></div>' +
      '</div>' + (user === 'owner' ? '' : '<button class="btn-wide" type="button" data-logout>Выйти</button>');
  }

  /* ============================ УПРАВЛЯЮЩИЙ ============================ */
  function renderOwner() {
    if (view.viewing) { renderMaster(view.viewing); return; }
    app.className = 'app';
    var n = T.now(), s = C.read();
    var html = '<header class="bar"><span class="ava ava--sm">' + I.team.replace('<svg', '<svg width="20" height="20" fill="none" stroke="#c9a463" stroke-width="1.4"') + '</span>' +
      '<div class="bar__who"><div class="bar__name">Управляющий</div><div class="bar__date">' + U.esc(clock()) + '</div></div>' +
      '<button class="pill" type="button" data-logout>Выйти</button></header>';
    if (view.tab === 'day') html += ownerToday(n, s);
    else if (view.tab === 'money') html += ownerPay(n, s);
    else html += ownerFeed(n, s);
    var fresh = s.bookings.filter(function (b) { return b.created > (s.seen.owner || 0); }).length;
    var tabs = [['day', 'Команда', I.team], ['money', 'Зарплата', I.coin], ['me', 'Заявки', I.list]];
    html += '<nav class="tabs" aria-label="Разделы">' + tabs.map(function (t) {
      return '<button type="button" data-tab="' + t[0] + '"' + (view.tab === t[0] ? ' aria-current="page"' : '') + '>' + t[2] + t[1] + (t[0] === 'me' && fresh ? '<i>' + fresh + '</i>' : '') + '</button>';
    }).join('') + '</nav>';
    app.innerHTML = html;
    if (view.tab === 'me' && fresh) setTimeout(function () { C.markSeen('owner'); }, 3000);
  }
  function ownerToday(n, s) {
    var all = [], done = 0, expect = 0, site = 0;
    BR.MASTERS.forEach(function (m) {
      if (!C.worksOn(m, n.date)) return;
      C.bookingsFor(m.id, n.date, { state: s }).forEach(function (b) {
        if (b.state === 'noshow') return;
        all.push(b);
        if (b.state === 'done') done += b.price; else expect += b.price;
        if (b.source === 'site') site++;
      });
    });
    var html = '<div class="kpis"><div><b>' + all.length + '</b><span>' + U.plural(all.length, 'запись', 'записи', 'записей') + ' сегодня</span></div><div><b>' + site + '</b><span>из них с сайта</span></div>' +
      '<div><b>' + U.money(done) + '</b><span>уже заработали</span></div><div><b>' + U.money(expect) + '</b><span>ещё ожидается</span></div></div>';
    html += '<div class="pad" style="padding-bottom:0"><p class="h">Команда <span>нажмите, чтобы открыть день мастера</span></p></div><ul class="staff">';
    BR.MASTERS.forEach(function (m) {
      var st = C.masterStatus(m.id, s), works = C.worksOn(m, n.date);
      var cnt = works ? C.bookingsFor(m.id, n.date, { state: s }).length : 0;
      html += '<li><button type="button" data-open="' + m.id + '">' + photo(m, 'sm') +
        '<span><span class="staff__n">' + U.esc(m.name) + '</span><span class="staff__s"><span class="dot dot--' + st.tone + '"></span>' + U.esc(st.label) + '</span></span>' +
        '<span class="staff__r"><b>' + (works ? cnt + ' ' + U.plural(cnt, 'запись', 'записи', 'записей') : 'выходной') + '</b>сегодня</span></button></li>';
    });
    return html + '</ul>';
  }
  function ownerPay(n, s) {
    var r = range('month'), rows = '', tr = 0, tp = 0;
    BR.MASTERS.forEach(function (m) {
      var e = C.earnings(m.id, r.from, r.to);
      tr += e.revenue; tp += e.pay;
      rows += '<tr><td>' + U.esc(m.name) + '</td><td>' + U.money(e.revenue) + '</td><td>' + m.pct + '%</td><td>' + U.money(e.pay) + '</td></tr>';
    });
    return '<div class="money" style="padding-top:22px"><div class="money__k">' + U.esc(r.label) + ' · фонд оплаты</div><div class="money__big">' + U.money(tp) + '</div>' +
      '<div class="money__sub">Выручка барбершопа ' + U.money(tr) + ' · остаётся ' + U.money(tr - tp) + '</div></div>' +
      '<div class="pad" style="padding-top:26px;padding-bottom:0"><p class="h">По мастерам</p></div>' +
      '<table class="pay"><thead><tr><th>Мастер</th><th>Выручка</th><th>%</th><th>К выплате</th></tr></thead><tbody>' + rows +
      '</tbody><tfoot><tr><td>Итого</td><td>' + U.money(tr) + '</td><td></td><td>' + U.money(tp) + '</td></tr></tfoot></table>' +
      '<p class="fine">Только закрытые записи («Готово»), неявки не считаются. Сейчас здесь демонстрационные записи и условные проценты. После подключения журнала барбершопа будут настоящие цифры.</p>';
  }
  function ownerFeed(n, s) {
    var list = s.bookings.slice().sort(function (a, b) { return b.created - a.created; }).slice(0, 30);
    if (!list.length) return '<div class="blank"><b>Заявок с сайта пока нет</b>Как только клиент запишется на сайте, заявка появится здесь и у мастера.</div>';
    var since = s.seen.owner || 0;
    return '<div class="pad" style="padding-bottom:0"><p class="h">Записи с сайта <span>новые сверху</span></p></div><ul class="feed">' + list.map(function (b) {
      var m = C.master(b.master), ago = Math.round((Date.now() - b.created) / 60000);
      var agoText = ago < 1 ? 'только что' : ago < 60 ? ago + ' мин назад' : Math.floor(ago / 60) + ' ч назад';
      return '<li>' + (b.created > since ? '<span class="tag tag--new" style="justify-self:start">новая</span>' : '') +
        '<span><b>' + U.esc(b.client.name) + '</b> → ' + U.esc(m.name) + ', ' + U.esc(T.relDay(b.date, true)) + ' в ' + U.hm(b.start) + '</span>' +
        '<small>' + U.esc(svcList(b.services)) + ' · ' + U.money(b.price) + ' · ' + U.esc(prettyPhone(b.client.phone)) + ' · ' + agoText + '</small></li>';
    }).join('') + '</ul>';
  }

  /* ============================ РОУТИНГ ============================ */
  function render() {
    if (!user) { renderLogin(); return; }
    if (user === 'owner') renderOwner(); else renderMaster(user);
  }

  app.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-login]'))) {
      user = t.dataset.login; view = { tab: 'day', date: null, period: 'week', viewing: null };
      try { localStorage.setItem('bronson.user', user); } catch (er) {}
      render(); window.scrollTo(0, 0); return;
    }
    if ((t = e.target.closest('[data-tab]'))) { view.tab = t.dataset.tab; render(); window.scrollTo(0, 0); return; }
    if ((t = e.target.closest('[data-date]'))) { view.date = t.dataset.date; render(); return; }
    if ((t = e.target.closest('[data-period]'))) { view.period = t.dataset.period; render(); return; }
    if ((t = e.target.closest('[data-open]'))) { view.viewing = t.dataset.open; view.tab = 'day'; view.date = null; render(); window.scrollTo(0, 0); return; }
    if (e.target.closest('[data-go-team]')) { view.viewing = null; view.tab = 'day'; render(); window.scrollTo(0, 0); return; }
    if ((t = e.target.closest('[data-mark]'))) {
      var y = window.scrollY;
      C.mark(t.dataset.id, t.dataset.mark || null);
      window.scrollTo(0, y); return;
    }
    if (e.target.closest('[data-status]')) { statusSheet(); return; }
    if (e.target.closest('[data-copy]')) {
      var txt = $('[data-link]').textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast('Ссылка скопирована', 2200); }, function () {
        var r = document.createRange(); r.selectNodeContents($('[data-link]')); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        toast('Ссылка выделена, скопируйте её', 2600);
      });
      return;
    }
    if (e.target.closest('[data-notif]')) { Notification.requestPermission().then(render); return; }
    if (e.target.closest('[data-mute]')) { try { localStorage.setItem('bronson.mute', isMuted() ? '0' : '1'); } catch (er) {} render(); return; }
    if (e.target.closest('[data-test]')) { setTimeout(chime, 30); return; }
    if (e.target.closest('[data-logout]')) { user = null; try { localStorage.removeItem('bronson.user'); } catch (er) {} render(); }
  });

  function statusSheet() {
    var mid = user === 'owner' ? view.viewing : user;
    var m = C.master(mid), n = T.now(), st = C.liveStatus(mid);
    if (!C.worksOn(m, n.date) || n.min < SHOP.open || n.min >= SHOP.close) {
      openSheet('<h3 id="sheet-title">' + (!C.worksOn(m, n.date) ? 'Сегодня выходной' : n.min < SHOP.open ? 'Смена ещё не началась' : 'Смена окончена') + '</h3><p class="fine" style="margin:0 0 16px">Статус меняется в рабочие часы, с ' + U.hm(SHOP.open) + ' до ' + U.hm(SHOP.close) + '.</p><div class="opt-list"><button type="button" data-sheet-close>Понятно</button></div>');
      $('[data-sheet-close]', sheetBody).addEventListener('click', closeSheet);
      return;
    }
    var cur = !st ? 'here' : st.type === 'done' ? 'done' : 'break';
    var title = cur === 'break' ? 'Перерыв до ' + U.hm(st.until) : 'Статус';
    var opts = [
      ['here', 'На месте', 'клиенты видят свободные окна'],
      ['b15', 'Перерыв 15 минут', 'до ' + U.hm(n.min + 15)],
      ['b30', 'Перерыв 30 минут', 'до ' + U.hm(n.min + 30)],
      ['b60', 'Перерыв час', 'до ' + U.hm(Math.min(SHOP.close, n.min + 60))],
      ['done', 'Больше не принимаю сегодня', 'окна на сегодня закроются']
    ];
    openSheet('<h3 id="sheet-title">' + title + '</h3><div class="opt-list">' + opts.map(function (o) {
      var on = o[0] === cur;
      return '<button type="button" data-st="' + o[0] + '" aria-pressed="' + on + '"><span class="dot dot--' + (o[0] === 'here' ? 'free' : o[0] === 'done' ? 'off' : 'busy') + '"></span>' + o[1] + '<small>' + o[2] + '</small></button>';
    }).join('') + '</div><p class="fine" style="margin:14px 0 0">Статус сразу виден клиентам на сайте.</p>');
    $$('[data-st]', sheetBody).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.st, now = T.now();
        if (k === 'here') C.setStatus(mid, null);
        else if (k === 'done') C.setStatus(mid, { type: 'done', date: now.date });
        else C.setStatus(mid, { type: 'break', date: now.date, until: Math.min(SHOP.close, now.min + (+k.slice(1))) });
        closeSheet();
      });
    });
  }

  /* ---------- живые обновления ---------- */
  C.subscribe(function (msg) {
    var focus = null;
    if (msg && msg.type === 'booking' && user) {
      var b = C.findBooking(msg.id);
      if (b && (user === 'owner' || b.master === user)) {
        announce(b);
        if (user !== 'owner' && view.tab === 'day') { view.date = b.date; focus = b.id; }
      }
    }
    if (sheet.classList.contains('is-open')) return;
    var y = window.scrollY;
    render();
    var el = focus && document.getElementById('r-' + focus);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); else window.scrollTo(0, y);
  });
  setInterval(function () { if (!sheet.classList.contains('is-open')) { var y = window.scrollY; render(); window.scrollTo(0, y); } }, 30000);

  render();
})();
