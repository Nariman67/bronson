/* Bronson core: время (МСК), расписание, записи, статусы мастеров.
   Хранилище: localStorage + BroadcastChannel. */
(function () {
  'use strict';
  var BR = window.BR;
  var SHOP = BR.SHOP;

  /* ---------- форматирование ---------- */
  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function money(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hm(min) { return pad(Math.floor(min / 60)) + ':' + pad(min % 60); }
  function duration(min) {
    var h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + ' мин';
    return h + ' ч' + (m ? ' ' + m + ' мин' : '');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- даты (Europe/Moscow) ---------- */
  var mskFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  function now() {
    var p = {};
    mskFmt.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var date = p.year + '-' + p.month + '-' + p.day;
    return { date: date, min: (+p.hour) * 60 + (+p.minute), sec: +p.second, dow: dow(date) };
  }
  function toUTC(date) { var a = date.split('-'); return new Date(Date.UTC(+a[0], +a[1] - 1, +a[2])); }
  function iso(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addDays(date, n) { var d = toUTC(date); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function dow(date) { return toUTC(date).getUTCDay(); }
  function diffDays(a, b) { return Math.round((toUTC(b) - toUTC(a)) / 864e5); }

  var fDay = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'long' });
  var fDayShort = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'short' });
  var fWeek = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', weekday: 'short' });
  var fWeekLong = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', weekday: 'long' });
  function dayLong(date) { return fDay.format(toUTC(date)); }
  function dayShort(date) { return fDayShort.format(toUTC(date)); }
  function weekShort(date) { return fWeek.format(toUTC(date)).replace('.', ''); }
  function weekLong(date) { return fWeekLong.format(toUTC(date)); }
  function relDay(date, short) {
    var d = diffDays(now().date, date);
    if (d === 0) return 'сегодня';
    if (d === 1) return 'завтра';
    if (d === 2) return 'послезавтра';
    return (short ? weekShort(date) : weekLong(date)) + ', ' + dayLong(date);
  }

  /* ---------- справочники ---------- */
  var svcById = {}, masterById = {}, catById = {};
  BR.SERVICES.forEach(function (s) { svcById[s.id] = s; });
  BR.MASTERS.forEach(function (m) { masterById[m.id] = m; });
  BR.CATEGORIES.forEach(function (c) { catById[c.id] = c; });
  function svc(id) { return svcById[id]; }
  function master(id) { return masterById[id]; }
  function kindOf(serviceIds) {
    if (!serviceIds.length) return null;
    return catById[svc(serviceIds[0]).cat].kind;
  }
  function total(serviceIds) {
    var price = 0, dur = 0;
    serviceIds.forEach(function (id) { var s = svc(id); if (s) { price += s.price; dur += s.dur; } });
    return { price: price, dur: dur, block: Math.max(SHOP.step, Math.ceil(dur / SHOP.step) * SHOP.step) };
  }
  function mastersFor(serviceIds) {
    var k = kindOf(serviceIds) || 'barber';
    return BR.MASTERS.filter(function (m) { return m.kind === k; });
  }
  function worksOn(m, date) { return m.days.indexOf(dow(date)) !== -1; }

  /* ---------- хранилище ---------- */
  var KEY = 'bronson.v1';
  var listeners = [];
  var channel = null;
  try { channel = 'BroadcastChannel' in window ? new BroadcastChannel('bronson') : null; } catch (e) { channel = null; }
  var memory = null;

  function blank() { return { bookings: [], marks: {}, status: {}, seen: {} }; }
  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return memory || blank();
      var s = JSON.parse(raw);
      s.bookings = s.bookings || []; s.marks = s.marks || {}; s.status = s.status || {}; s.seen = s.seen || {};
      return s;
    } catch (e) { return memory || blank(); }
  }
  function write(s, event) {
    var msg = event || { type: 'change' };
    msg.stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    s.last = msg;
    memory = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* приватный режим: только память */ }
    if (channel) { try { channel.postMessage(msg); } catch (e) {} }
    emit(msg);
  }
  var heard = {};
  function emit(msg) {
    if (!msg || heard[msg.stamp]) return;
    heard[msg.stamp] = 1;
    listeners.forEach(function (fn) { try { fn(msg); } catch (e) { console.error(e); } });
  }
  function subscribe(fn) { listeners.push(fn); }
  if (channel) channel.onmessage = function (e) { emit(e.data); };
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    var s = read();
    emit(s.last || { type: 'change', stamp: String(Date.now()) });
  });

  /* ---------- демонстрационный журнал (до подключения YCLIENTS) ---------- */
  var NAMES = ['Магомед', 'Шамиль', 'Рустам', 'Ахмед', 'Абдулла', 'Камиль', 'Расул', 'Мурад', 'Тагир', 'Арсен',
    'Гаджи', 'Ибрагим', 'Саид', 'Руслан', 'Али', 'Заур', 'Эльдар', 'Амир', 'Тимур', 'Хасан', 'Арслан', 'Даниял',
    'Исмаил', 'Сулейман', 'Магомедрасул', 'Юсуф', 'Кемран', 'Эмиль', 'Ренат', 'Артур'];
  var POPULAR = {
    barber: [['cut'], ['cut'], ['cut'], ['cut-beard'], ['cut-beard'], ['beard'], ['clipper-two'], ['cut-scissors'],
      ['edge-full'], ['cut', 'grey-head'], ['beard', 'black-mask'], ['razor'], ['clipper-one'], ['cut', 'spa-head']],
    nails: [['manicure'], ['manicure'], ['pedicure'], ['manicure', 'pedicure']]
  };
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var seedCache = {};
  function seeded(m, date) {
    var key = m.id + '|' + date;
    if (seedCache[key]) return seedCache[key];
    var out = [];
    if (worksOn(m, date)) {
      var r = rng(hash(key));
      var d = dow(date), weekend = d === 0 || d === 6 || d === 5;
      var load = (weekend ? 0.56 : 0.42) + (m.score && m.score.count > 100 ? 0.06 : 0);
      var t = SHOP.open, pool = POPULAR[m.kind], names = NAMES;
      while (t < SHOP.close) {
        var evening = t >= 17 * 60 ? 0.1 : 0;
        if (r() < load + evening) {
          var services = pool[Math.floor(r() * pool.length)];
          var tt = total(services);
          if (t + tt.block > SHOP.close) { t += SHOP.step; continue; }
          var n = Math.floor(r() * 90) + 10;
          out.push({
            id: 'j-' + m.id + '-' + date + '-' + t, seeded: true, master: m.id, date: date, start: t,
            services: services.slice(), price: tt.price, block: tt.block, source: r() < 0.3 ? 'site' : 'journal',
            client: { name: names[Math.floor(r() * names.length)], phone: '+7 9' + Math.floor(r() * 90 + 10) + ' •••-••-' + pad(n % 100) },
            created: 0
          });
          t += tt.block;
        } else {
          t += r() < 0.55 ? SHOP.step : SHOP.step * 2;
        }
      }
    }
    seedCache[key] = out;
    return out;
  }

  /* ---------- записи ---------- */
  function defaultState(b, n) {
    if (b.date < n.date) return 'done';
    if (b.date > n.date) return 'booked';
    if (b.start + b.block <= n.min) return 'done';
    if (b.start <= n.min) return 'arrived';
    return 'booked';
  }
  function bookingsFor(masterId, date, opts) {
    var s = (opts && opts.state) || read();
    var n = now();
    var m = master(masterId);
    var list = seeded(m, date).concat(s.bookings.filter(function (b) { return b.master === masterId && b.date === date; }));
    return list.map(function (b) {
      var c = {}; for (var k in b) c[k] = b[k];
      c.marked = !!s.marks[b.id];
      c.state = s.marks[b.id] || defaultState(b, n);
      return c;
    }).filter(function (b) { return b.state !== 'cancelled'; })
      .sort(function (a, b) { return a.start - b.start; });
  }

  /* ---------- статус мастера, задаётся из кабинета ---------- */
  function liveStatus(masterId, s) {
    var st = (s || read()).status[masterId];
    var n = now();
    if (!st || st.date !== n.date) return null;
    if (st.type === 'break' && st.until <= n.min) return null;
    return st;
  }

  /* ---------- свободные окна ---------- */
  function freeSlots(masterId, date, block, s) {
    s = s || read();
    var m = master(masterId), n = now(), out = [];
    if (!m || !worksOn(m, date)) return out;
    if (date < n.date) return out;
    var busy = bookingsFor(masterId, date, { state: s });
    var floor = SHOP.open;
    if (date === n.date) {
      floor = Math.max(floor, Math.ceil((n.min + 15) / SHOP.step) * SHOP.step);
      var st = liveStatus(masterId, s);
      if (st && st.type === 'done') return out;
      if (st && st.type === 'break') floor = Math.max(floor, Math.ceil(st.until / SHOP.step) * SHOP.step);
    }
    for (var t = floor; t + block <= SHOP.close; t += SHOP.step) {
      var clash = busy.some(function (b) { return t < b.start + b.block && b.start < t + block; });
      if (!clash) out.push(t);
    }
    return out;
  }
  function nextSlot(masterId, block, s) {
    var n = now();
    for (var i = 0; i < SHOP.daysAhead; i++) {
      var date = addDays(n.date, i);
      var f = freeSlots(masterId, date, block || SHOP.step, s);
      if (f.length) return { date: date, start: f[0], all: f };
    }
    return null;
  }

  function masterStatus(masterId, s) {
    s = s || read();
    var m = master(masterId), n = now();
    var open = n.min >= SHOP.open && n.min < SHOP.close;
    var next = nextSlot(masterId, SHOP.step, s);
    var res = { tone: 'off', label: '', next: next };
    var st = liveStatus(masterId, s);
    if (!worksOn(m, n.date)) { res.tone = 'off'; res.label = 'Сегодня выходной'; return res; }
    if (!open) { res.tone = 'off'; res.label = n.min < SHOP.open ? 'Начнёт в ' + hm(SHOP.open) : 'Смена закончилась'; return res; }
    if (st && st.type === 'done') { res.tone = 'off'; res.label = 'Сегодня больше не принимает'; return res; }
    if (st && st.type === 'break') { res.tone = 'busy'; res.label = 'Перерыв до ' + hm(st.until); return res; }
    var cur = bookingsFor(masterId, n.date, { state: s }).filter(function (b) {
      return b.start <= n.min && n.min < b.start + b.block && b.state !== 'noshow' && b.state !== 'done';
    })[0];
    if (cur) { res.tone = 'busy'; res.label = 'В работе до ' + hm(cur.start + cur.block); return res; }
    if (!next || next.date !== n.date) { res.tone = 'off'; res.label = 'Сегодня окна закончились'; return res; }
    res.tone = 'free';
    res.label = next.start - n.min <= 30 ? (m.fem ? 'Свободна сейчас' : 'Свободен сейчас') : 'Свободное окно в ' + hm(next.start);
    return res;
  }
  function shopOpenLine() {
    var n = now();
    if (n.min < SHOP.open) return { open: false, text: 'Откроемся сегодня в ' + hm(SHOP.open) };
    if (n.min >= SHOP.close) return { open: false, text: 'Закрыто. Завтра с ' + hm(SHOP.open) };
    return { open: true, text: 'Открыто до ' + hm(SHOP.close) };
  }

  /* ---------- создание записи ---------- */
  function uid() { return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function createBooking(data) {
    var s = read();
    var tt = total(data.services);
    var free = freeSlots(data.master, data.date, tt.block, s);
    if (free.indexOf(data.start) === -1) return { ok: false, reason: 'taken' };
    var b = {
      id: uid(), master: data.master, date: data.date, start: data.start, services: data.services.slice(),
      price: tt.price, block: tt.block, client: { name: data.name, phone: data.phone }, comment: data.comment || '',
      source: 'site', state: 'booked', created: Date.now()
    };
    s.bookings.push(b);
    write(s, { type: 'booking', id: b.id });
    return { ok: true, booking: b };
  }
  function mark(id, state) {
    var s = read();
    if (state) s.marks[id] = state; else delete s.marks[id];
    write(s);
  }
  function setStatus(masterId, st) {
    var s = read();
    if (st) s.status[masterId] = st; else delete s.status[masterId];
    write(s);
  }
  function markSeen(masterId) {
    var s = read();
    s.seen[masterId] = Date.now();
    write(s, { type: 'seen' });
  }
  function findBooking(id) {
    var s = read();
    for (var i = 0; i < s.bookings.length; i++) if (s.bookings[i].id === id) return s.bookings[i];
    return null;
  }

  /* ---------- деньги ---------- */
  function earnings(masterId, from, to) {
    var m = master(masterId), s = read();
    var days = [], revenue = 0, clients = 0, bySvc = {};
    for (var d = from; d <= to; d = addDays(d, 1)) {
      var rev = 0;
      bookingsFor(masterId, d, { state: s }).forEach(function (b) {
        if (b.state !== 'done') return;
        rev += b.price; clients++;
        b.services.forEach(function (id) { bySvc[id] = (bySvc[id] || 0) + 1; });
      });
      revenue += rev;
      days.push({ date: d, revenue: rev, pay: Math.round(rev * m.pct / 100) });
    }
    var top = Object.keys(bySvc).sort(function (a, b) { return bySvc[b] - bySvc[a]; }).slice(0, 4)
      .map(function (id) { return { id: id, count: bySvc[id] }; });
    return { revenue: revenue, pay: Math.round(revenue * m.pct / 100), clients: clients,
      avg: clients ? Math.round(revenue / clients) : 0, days: days, top: top };
  }

  BR.util = { plural: plural, money: money, hm: hm, duration: duration, esc: esc, pad: pad };
  BR.time = { now: now, addDays: addDays, dow: dow, diffDays: diffDays, dayLong: dayLong, dayShort: dayShort,
    weekShort: weekShort, weekLong: weekLong, relDay: relDay, toUTC: toUTC };
  BR.core = {
    svc: svc, master: master, total: total, kindOf: kindOf, mastersFor: mastersFor, worksOn: worksOn,
    read: read, subscribe: subscribe, bookingsFor: bookingsFor, freeSlots: freeSlots, nextSlot: nextSlot,
    masterStatus: masterStatus, liveStatus: liveStatus, shopOpenLine: shopOpenLine, createBooking: createBooking,
    mark: mark, setStatus: setStatus, markSeen: markSeen, findBooking: findBooking, earnings: earnings
  };
})();
