// Answers the pages' /api/... requests inside the browser, for the GitHub Pages version (no server there).
// build_site.py writes the data files in /site-data/. The rules here mirror app.py: change both together.
(function () {
  'use strict';
  var API = '/api/', DATA = '/site-data/', realFetch = window.fetch.bind(window), cache = {};
  var MACH_MS = 340.3;

  function load(name) {
    if (!cache[name]) {
      cache[name] = realFetch(DATA + name).then(function (r) { if (!r.ok) throw new Error('Could not load ' + name); return r.json(); });
      cache[name].catch(function () { delete cache[name]; });
    }
    return cache[name];
  }
  function json(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json' } }); }
  function Bad(msg, status) { this.message = msg; this.status = status || 400; }
  function bad(msg, status) { throw new Bad(msg, status); }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : '';
    if (url.indexOf(API) !== 0) return realFetch(input, init);
    var u = new URL(url, location.origin), name = u.pathname.slice(API.length), args = u.searchParams;
    return Promise.resolve().then(function () {
      switch (name) {
        case 'news': return news(args);
        case 'research/options': return load('research.json').then(function (d) { return json(d.options); });
        case 'research': return research(args);
        case 'research/landscape': return landscape(args);
        case 'research/export': return exportFile(args);
        case 'standards': return init && init.method === 'POST' ? stdEdit(JSON.parse(init.body)) : stdList().then(json);
        case 'standards/detail': return stdDetail(args.get('num'));
        case 'standards/ask': return stdAsk(args.get('num'), args.get('q'));
      }
      bad('Not found.', 404);
    }).catch(function (ex) { if (ex instanceof Bad) return json({ error: ex.message }, ex.status); throw ex; });
  };

  /* ---- news ---- */
  function news(args) { return load('news.json').then(function (d) { return json(d[args.get('topic') || ''] || d['']); }); }

  /* ---- market research ---- */
  var NUMERIC = [['range', 'Range', 'km', 1000, 'Range', 1.5], ['speed', 'Speed', 'Mach', MACH_MS, 'Speed', 1], ['warhead', 'Warhead mass', 'kg', 1, 'Warhead', 1]];
  var CHOICE = [['seeker', 'Seeker', 1.2, 'seekers', 'Unknown seeker capability.'], ['guidance', 'Guidance', 0.8, 'guidance', 'Unknown guidance type.'],
                ['platform', 'Launch platform', 0.8, 'platforms', 'Unknown launch platform.']];
  function byText(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function num(v) { return v < 1e6 ? String(+v.toPrecision(6)) : (+v.toPrecision(3)).toExponential().replace(/e\+(\d)$/, 'e+0$1'); }

  function parseQuery(args, o) {
    var q = { num: {}, types: o.types, asked: 0 };
    NUMERIC.forEach(function (n) {
      var raw = (args.get(n[0]) || '').trim().replace(/,/g, '');
      if (!raw) return;
      var v = Number(raw);
      if (isNaN(v)) bad(n[1] + ' must be a number.');
      if (!(v > 0 && v < 1e7)) bad(n[1] + ' must be a positive number.');
      q.num[n[0]] = v; q.asked++;
    });
    var t = (args.get('type') || '').trim();
    if (t) { if (o.types.indexOf(t) < 0) bad('Unknown system type.'); q.types = [t]; }
    CHOICE.forEach(function (c) {
      var v = (args.get(c[0]) || '').trim();
      if (!v) return;
      if (o[c[3]].indexOf(v) < 0) bad(c[4]);
      q[c[0]] = v; q.asked++;
    });
    if (!q.asked) bad('Enter at least one parameter to compare.');
    return q;
  }
  function pool(d, types) {
    var m = new Map();
    types.forEach(function (t) { (d.entries[t] || []).forEach(function (e) { if (!m.has(e.t)) m.set(e.t, e); }); });
    return Array.from(m.values());
  }
  function rank(d, q) {
    var all = pool(d, q.types), out = [];
    all.forEach(function (e) {
      var got = 0, den = 0, known = 0, marks = {};
      NUMERIC.forEach(function (n) {
        var want = q.num[n[0]];
        if (want == null) return;
        den += n[5];
        var vals = e.num[n[4]], yours = num(want) + ' ' + n[2];
        if (!vals) { marks[n[4]] = { state: 'unknown', yours: yours }; return; }
        var best = Math.min.apply(null, vals.map(function (v) { return Math.abs(Math.log(v / (want * n[3]))); })), ratio = Math.exp(best);
        got += n[5] * Math.max(0, 1 - best / Math.log(3)); known++;
        marks[n[4]] = { state: ratio <= 1.15 ? 'close' : ratio <= 1.6 ? 'near' : 'far', yours: yours };
      });
      CHOICE.forEach(function (c) {
        var want = q[c[0]];
        if (!want) return;
        den += c[2];
        if (!e[c[0]].length) { marks[c[1]] = { state: 'unknown', yours: want }; return; }
        var hit = e[c[0]].indexOf(want) >= 0;
        known++; got += hit ? c[2] : 0;
        marks[c[1]] = { state: hit ? 'close' : 'far', yours: want };
      });
      if (known) out.push({ score: 100 * got / den, known: known, e: e, marks: marks });
    });
    out.sort(function (a, b) { return b.score - a.score || b.known - a.known || byText(a.e.t, b.e.t); });
    return { ranked: out, considered: all.length };
  }
  function resultCard(d, q, r) {
    var e = r.e, rows = [];
    function add(label, text, at) {
      var row = { label: label, text: text };
      if (r.marks[label]) row.match = r.marks[label];
      if (at == null) rows.push(row); else rows.splice(at, 0, row);
    }
    d.rows.forEach(function (label) {
      if (e.raw[label] != null || r.marks[label]) add(label, e.raw[label] || (label === 'Launch platform' ? e.o : '') || 'Not published');
    });
    var seekers = e.seeker.filter(function (s) { return s !== 'Infrared' || e.seeker.indexOf('Imaging infrared') < 0; });
    if (seekers.length || r.marks.Seeker) {
      var at = rows.findIndex(function (x) { return x.label === 'Guidance'; });
      add('Seeker', seekers.join(', ') || 'Not published', at < 0 ? rows.length : at);
    }
    return { title: e.t, url: e.u, image: e.i, score: Math.round(r.score), sub: e.s, specs: rows, known: r.known, asked: q.asked };
  }
  function needTypes(d, types) {
    if (types.some(function (t) { return !(d.entries[t] || []).length; })) {
      bad('Some public specifications could not be loaded in the last update. Pick another type, or try again tomorrow.', 503);
    }
  }
  function research(args) {
    return load('research.json').then(function (d) {
      var q = parseQuery(args, d.options);
      if (q.types.length === 1) needTypes(d, q.types);
      var offset = Math.max(0, Math.min(parseInt(args.get('offset') || '0', 10) || 0, 5000)), r = rank(d, q);
      return json({ state: 'ready', considered: r.considered, total: r.ranked.length, offset: offset,
        results: r.ranked.slice(offset, offset + 5).map(function (x) { return resultCard(d, q, x); }) });
    });
  }
  function landscape(args) {
    return load('research.json').then(function (d) {
      var t = args.get('type') || '', one = d.options.types.indexOf(t) >= 0, all = pool(d, one ? [t] : d.options.types), pts = [];
      function top(v, by, lo, hi) { var x = v ? Math.max.apply(null, v) / by : 0; return x >= lo && x <= hi ? +x.toFixed(2) : null; }
      all.forEach(function (e) {
        var km = top(e.num.Range, 1000, 0.1, 20000), mach = top(e.num.Speed, MACH_MS, 0.05, 40);
        if (km != null || mach != null) pts.push({ title: e.t, url: e.u, km: km, mach: mach });
      });
      return json({ state: 'ready', type: one ? t : null, points: pts, total: all.length });
    });
  }

  /* ---- export ---- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function column(n) { var s = ''; while (n) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; }
  function exportFile(args) {
    var fmt = args.get('format') || 'xlsx';
    if (fmt !== 'xlsx' && fmt !== 'csv') bad('Unknown export format.');
    return Promise.all([load('research.json'), load('research_export.json')]).then(function (both) {
      var d = both[0], x = both[1], q = parseQuery(args, d.options);
      var count = Math.max(1, Math.min(parseInt(args.get('count') || '5', 10) || 5, 100));
      var rows = rank(d, q).ranked.slice(0, count).map(function (r) { return r.e; });
      if (!rows.length) bad('There are no matches to export.', 404);
      var ad = new Set();
      q.types.forEach(function (t) { if (x.airDefence.indexOf(t) >= 0) d.entries[t].forEach(function (e) { ad.add(e.t); }); });
      var cols = rows.map(function (e) { var c = x.cells[e.t], v = c.c.slice(); if (ad.has(e.t)) { v[2] = c.ad[0]; v[3] = c.ad[1]; } return v; });
      var now = new Date(), day = pad(now.getDate()) + ' ' + now.toLocaleString('en-GB', { month: 'short' }) + ' ' + now.getFullYear();
      var notes = ['Exported from GW University · Market Research on ' + day + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + '.',
        'Values are published figures from each system\'s Wikipedia infobox and may be incomplete, rounded or disputed.',
        'm/s and Mach are converted at 340.3 m/s = Mach 1 (sea level). \'' + x.notFound + '\' means the source does not state it.',
        'Wikipedia text is available under CC BY-SA; see each source link for credits.',
        'Photos are freely licensed files from Wikimedia Commons; the author and licence are on each file\'s page (open the photo on the source article).'];
      var name = 'market-research-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes()) + '.' + fmt;
      var body = fmt === 'csv' ? Promise.resolve(csv(rows, cols, x, notes)) : xlsx(rows, cols, x, notes);
      return body.then(function (b) { return new Response(b, { headers: { 'Content-Disposition': 'attachment; filename="' + name + '"' } }); });
    });
  }
  function csv(rows, cols, x, notes) {
    function safe(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }   // published text is never read as a formula
    var link = 2 + x.rows.length + 2, lines = [['Specification'].concat(rows.map(function (e, i) { return '#' + (i + 1) + ' ' + e.t; }))];
    lines.push(['Photo'].concat(rows.map(function (e, i) { return e.p ? '=IMAGE(' + column(i + 2) + link + ')' : x.notFound; })));
    x.rows.forEach(function (label, i) { lines.push([label].concat(cols.map(function (c) { return safe(c[i]); }))); });
    lines.push(['Source'].concat(rows.map(function (e) { return e.u; })), ['Photo link'].concat(rows.map(function (e) { return e.p || x.notFound; })), []);
    notes.forEach(function (n) { lines.push([n]); });
    return '\ufeff' + lines.map(function (l) { return l.map(function (v) { return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n') + '\r\n';
  }
  function excelLib() {   // only downloaded when someone exports to Excel
    if (window.ExcelJS) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'; s.crossOrigin = 'anonymous';
      s.integrity = 'sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz';
      s.onload = ok; s.onerror = function () { s.remove(); no(new Error('Could not load the Excel tool. Try the CSV export.')); };
      document.head.append(s);
    });
  }
  function photo(url) {   // the picture as PNG, sized to fit its cell; null if it cannot be fetched
    if (!url) return Promise.resolve(null);
    return new Promise(function (ok) {
      var im = new Image(), timer = setTimeout(function () { ok(null); }, 8000);
      im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer';
      im.onerror = function () { clearTimeout(timer); ok(null); };
      im.onload = function () {
        clearTimeout(timer);
        try {
          var c = document.createElement('canvas'), s = Math.min(260 / im.naturalWidth, 180 / im.naturalHeight, 1);
          c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
          ok({ data: c.toDataURL('image/png'), w: Math.floor(c.width * s), h: Math.floor(c.height * s) });
        } catch (e) { ok(null); }
      };
      im.src = url;
    });
  }
  function xlsx(rows, cols, x, notes) {
    return excelLib().then(function () { return Promise.all(rows.map(function (e) { return photo(e.p); })); }).then(function (pics) {
      var wb = new window.ExcelJS.Workbook(), ws = wb.addWorksheet('Market research', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] }), tall = 0;
      var wrap = { wrapText: true, vertical: 'top' };
      function put(r, c, v, font, fill) { var cell = ws.getCell(r, c); cell.value = v; cell.alignment = wrap; if (font) cell.font = font; if (fill) cell.fill = fill; return cell; }
      var head = { bold: true, color: { argb: 'FF1C1505' } }, gold = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3B34A' } };
      put(1, 1, 'Specification', head, gold); ws.getColumn(1).width = 34;
      ['Photo'].concat(x.rows, ['Source']).forEach(function (l, i) { put(i + 2, 1, l, { bold: true }); });
      rows.forEach(function (e, i) {
        var c = i + 2;
        ws.getColumn(c).width = 42; put(1, c, '#' + (i + 1) + ' ' + e.t, head, gold);
        if (pics[i]) {
          ws.addImage(wb.addImage({ base64: pics[i].data, extension: 'png' }), { tl: { col: c - 1, row: 1 }, ext: { width: pics[i].w, height: pics[i].h } });
          tall = Math.max(tall, pics[i].h);
        } else put(2, c, x.notFound);
        cols[i].forEach(function (v, k) { put(k + 3, c, v); });
        put(x.rows.length + 3, c, { text: e.u, hyperlink: e.u }, { color: { argb: 'FF0563C1' }, underline: true });
      });
      if (tall) ws.getRow(2).height = tall * 0.75 + 6;
      notes.forEach(function (n, i) { var cell = put(x.rows.length + 5 + i, 1, n, { italic: true, color: { argb: 'FF666666' } }); cell.alignment = {}; });
      return wb.xlsx.writeBuffer();
    });
  }

  /* ---- standards: the shared list, plus what this visitor added (kept in their own browser) ---- */
  var KEEP = 'gw-standards';
  function mine() { try { var v = JSON.parse(localStorage.getItem(KEEP)) || {}; return { standards: v.standards || [], notes: v.notes || {} }; } catch (e) { return { standards: [], notes: {} }; } }
  function keep(v) { try { localStorage.setItem(KEEP, JSON.stringify(v)); } catch (e) { bad('This browser does not allow saving.'); } }
  function key(n) { return (n || '').toUpperCase().replace(/[^A-Z0-9.]/g, ''); }
  function stdList() {
    return load('standards.json').then(function (d) {
      var my = mine(), have = new Set(d.standards.map(function (s) { return key(s.num); }));
      var all = d.standards.concat(my.standards.filter(function (s) { return !have.has(key(s.num)); }));
      return { standards: all.map(function (s) { return Object.assign({}, s, { note: my.notes[key(s.num)] || '' }); }),
        areas: d.areas, kinds: d.kinds, sources: d.sources, persistent: false };
    });
  }
  function find(list, n) { return list.filter(function (s) { return key(s.num) === key(n); })[0]; }
  function field(d, k, limit, required) {
    var v = String(d[k] || '').replace(/\s+/g, ' ').trim();
    if (required && !v) bad('Please fill in ' + k + '.');
    if (v.length > limit) bad(k.charAt(0).toUpperCase() + k.slice(1) + ' is too long (max ' + limit + ' characters).');
    return v;
  }
  function stdEdit(d) {
    return Promise.all([stdList(), load('standards.json')]).then(function (both) {
      var L = both[0], my = mine(), k = key(d.num);
      if (d.action === 'note') {
        if (!find(L.standards, d.num)) bad('Unknown standard.');
        var note = String(d.note || '').trim();
        if (note.length > 1500) bad('Notes are limited to 1500 characters.');
        if (note) my.notes[k] = note; else delete my.notes[k];
      } else if (d.action === 'add') {
        var n = field(d, 'num', 40, true), area = field(d, 'area', 40, true), kind = field(d, 'kind', 20) || 'Standard', link = field(d, 'link', 300);
        if (find(L.standards, n)) bad(n + ' is already in the library.');
        if (L.areas.indexOf(area) < 0) bad('Pick an area from the list.');
        if (L.kinds.indexOf(kind) < 0) bad('Pick a type from the list.');
        if (link && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(link)) bad('The link must be a full https:// address.');
        my.standards.push({ num: n, source: field(d, 'source', 40) || 'Other', kind: kind, area: area, title: field(d, 'title', 200, true),
          summary: field(d, 'summary', 400), status: '', link: link, custom: true, has_overview: false, has_search: false,
          reference_only: both[1].standards.some(function (s) { return s.area === area && s.reference_only; }) });
      } else if (d.action === 'delete') {
        var left = my.standards.filter(function (s) { return key(s.num) !== k; });
        if (left.length === my.standards.length) bad('Only standards you added in this browser can be removed.');
        my.standards = left; delete my.notes[k];
      } else bad('Unknown action.');
      keep(my);
      return stdList().then(function (now) { return json({ ok: true, standards: now.standards }); });
    });
  }
  function stdDetail(n) {
    return Promise.all([stdList(), load('standards.json')]).then(function (both) {
      var s = find(both[0].standards, n), x = both[1].details[key(n)] || {};
      if (!s) bad('Unknown standard.', 404);
      return json({ standard: s, overview: x.overview || null, search: x.search || null });
    });
  }

  /* ---- "Ask this standard": the same keyword ranking as std_search and direct_answer in app.py ---- */
  var STOP = new Set(('a an and are as at be been but by can could do does for from had has have how i if in into is it its me my no not of on or our ' +
    'should so than that the their them then there these they this to us was we were what when where which who why will with would you your about any all ' +
    'also more most must need needs shall such tell standard document please give show explain say says find requirement requirements required comply purpose').split(' '));
  var SUF = [['ies', 'y', 5], ['ing', '', 6], ['ed', '', 5], ['es', '', 5], ['s', '', 4]], indexes = {};
  var SYN = { apply: ['applicable', 'applicability'], frequency: ['hz', 'khz', 'mhz', 'ghz'], far: ['distance', 'cm', 'meter', 'metre'],
    distance: ['cm', 'meter', 'metre'], long: ['duration', 'minute', 'hour', 'second'], limit: ['exceed', 'maximum'] };
  var QUANT = /\b(how (long|many|much|far|often|high|low)|limit|level|minimum|maximum|frequency|duration|value|range|temperature|voltage|current|distance|time|rate)\b/i;
  var HEADING = /^(?:[A-Z]\.)?\d{1,3}(?:\.\d{1,3}){0,5}\.?\s+[^.]{2,90}\.\s+(?=[A-Z])/;
  function tokens(t) { return t.toLowerCase().match(/[a-z0-9]+(?:[.\-][a-z0-9]+)*/g) || []; }
  function stem(w) {
    if (/^\d/.test(w)) return w;
    for (var i = 0; i < SUF.length; i++) { var s = SUF[i]; if (w.length >= s[2] && w.endsWith(s[0]) && !w.endsWith('ss')) return w.slice(0, -s[0].length) + s[1]; }
    return w;
  }
  function terms(t) { return tokens(t).filter(function (w) { return !STOP.has(w) && w.length > 1; }).map(stem); }
  function stdIndex(k) {
    if (!indexes[k]) {
      indexes[k] = load('standards/' + k + '.json').then(function (m) {
        var df = new Map(), sum = 0, docs = m.chunks.map(function (c) {
          var tf = new Map(), list = terms(c[2] + ' ' + (c[3] || ''));
          list.forEach(function (t) { tf.set(t, (tf.get(t) || 0) + 1); });
          tf.forEach(function (_, t) { df.set(t, (df.get(t) || 0) + 1); });
          sum += list.length || 1;
          return { page: c[0], sec: c[1], text: c[2], ctx: c[3] || '', tf: tf, dl: list.length || 1 };
        });
        return { meta: m, docs: docs, df: df, avg: sum / Math.max(1, docs.length) };
      });
      indexes[k].catch(function () { delete indexes[k]; });
    }
    return indexes[k];
  }
  function idf(x, t) { var n = x.docs.length, f = x.df.get(t) || 0; return Math.log(1 + (n - f + 0.5) / (f + 0.5)); }
  function chars(t) { return Array.from(t); }   // whole characters, as Python counts them (some maths symbols are two units in JS)
  function snippet(text, words) {
    var size = 900, all = chars(text);
    if (all.length <= size) return text;
    var low = text.toLowerCase(), hits = words.map(function (w) { return low.indexOf(w); }).filter(function (i) { return i >= 0; });
    var from = hits.length ? Math.max(0, chars(text.slice(0, Math.min.apply(null, hits))).length - 200) : 0;
    var start = all.slice(0, from).join('').lastIndexOf(' ') + 1;
    var out = chars(text.slice(start)).slice(0, size).join('');
    if (chars(out).length === size && out.indexOf(' ') >= 0) out = out.slice(0, out.lastIndexOf(' '));
    return (start ? '… ' : '') + out + (start + out.length < text.length ? ' …' : '');
  }
  function stdAsk(n, question) {
    return stdList().then(function (L) {
      var s = find(L.standards, n);
      if (!s) bad('Unknown standard.', 404);
      if (!s.has_search) bad('Search is not available for this standard yet.', 404);
      question = (question || '').replace(/\s+/g, ' ').trim();
      if (question.length < 2) bad('Type a question or a few keywords.');
      if (question.length > 300) bad('Keep the question under 300 characters.');
      return stdIndex(key(n)).then(function (x) {
        var r = search(x, question), m = x.meta;
        return json({ answers: r.answers, answer: r.answer, words: r.words, file: m.file, revision: m.revision, pages: m.pages });
      });
    });
  }
  function search(x, question) {
    var q = Array.from(new Set(terms(question)));
    if (!q.length) return { answers: [], answer: [], words: [] };
    var toks = tokens(question), k1 = 1.2, b = 0.75, scored = [];
    var words = Array.from(new Set(toks)).filter(function (w) { return !STOP.has(w) && w.length > 2; }), pairs = [];
    for (var i = 0; i + 1 < toks.length; i++) if (!STOP.has(toks[i]) && !STOP.has(toks[i + 1])) pairs.push(toks[i] + ' ' + toks[i + 1]);
    x.docs.forEach(function (d, i) {
      var s = 0;
      q.forEach(function (t) { var f = d.tf.get(t); if (f) s += idf(x, t) * f * (k1 + 1) / (f + k1 * (1 - b + b * d.dl / x.avg)); });
      if (!s) return;
      var low = d.text.toLowerCase();
      s *= 1 + 0.25 * pairs.filter(function (p) { return low.indexOf(p) >= 0; }).length;
      if (/\bshall\b/.test(low)) s *= 1.3;
      if (/^3(\.|$)/.test(d.sec || '') && question.toLowerCase().indexOf('defin') < 0) s *= 0.6;
      if (/\.{6,}|(?:\s\d+\s*){12,}/.test(d.text)) s *= 0.35;
      scored.push([s, i]);
    });
    scored.sort(function (a, c) { return c[0] - a[0] || c[1] - a[1]; });
    var out = [], used = new Set();
    for (var j = 0; j < scored.length && out.length < 5; j++) {
      var d = x.docs[scored[j][1]], id = d.page + '|' + d.sec;
      if (used.has(id)) continue;
      used.add(id);
      out.push({ page: d.page, section: d.sec, context: d.ctx, text: snippet(d.text, words), score: +scored[j][0].toFixed(2) });
    }
    return { answers: out, words: words, answer: direct(x, scored.slice(0, 12).map(function (v) { return v[1]; }), q, question) };
  }
  function direct(x, ids, q, question) {
    var w = new Map(q.map(function (t) { return [t, idf(x, t)]; })), total = 0, extra = new Map(), cands = [];
    w.forEach(function (v) { total += v; });
    total = total || 1;
    var wantNum = QUANT.test(question), wantDef = /^\s*(what\s+(is|are|does)|define|meaning\s+of)\b/i.test(question) &&
      !/\b(requirements?|required|need|must|shall|how|limits?|test(ing)?)\b/i.test(question);
    var qw = tokens(question).filter(function (t) { return !STOP.has(t); }), phrases = [];
    for (var i = 0; i + 1 < qw.length; i++) phrases.push(new RegExp('(?:^|[^a-z])' + (qw[i] + ' ' + qw[i + 1]).replace(/[.\-]/g, '\\$&') + '(?![a-z])'));
    q.forEach(function (t) { (SYN[t] || []).forEach(function (alt) { extra.set(alt, w.get(t) * 0.8); }); });
    ids.forEach(function (id, place) {
      var d = x.docs[id], heading = '', first = false;
      d.text.replace(/([.;:])\s+(?=[A-Z("“]|(?:[A-Z]\.)?\d{1,3}(?:\.\d{1,3})+\.?\s+[A-Z])/g, '$1\u0000').split('\u0000').forEach(function (sent) {
        sent = sent.trim();
        var m = HEADING.exec(sent);
        if (m) { heading = m[0]; sent = sent.slice(m[0].length); first = true; }
        else if (/^(?:[A-Z]\.)?\d{1,3}(?:\.\d{1,3}){0,5}\.?\s/.test(sent) && sent.split(/\s+/).length <= 12) { heading = sent; first = true; return; }
        var lead = first; first = false;
        var letters = (sent.match(/\p{L}/gu) || []).length, size = chars(sent).length;
        if (size < 40 || size > 480 || letters < 0.6 * size || /^(FIGURE|TABLE)\b/.test(sent)) return;
        var have = new Set(terms(sent + ' ' + heading)), hit = 0;
        w.forEach(function (v, t) { if (have.has(t)) hit += v; });
        extra.forEach(function (v, t) { if (have.has(t) && !w.has(t)) hit += v; });
        if (!hit) return;
        var s = Math.min(1, hit / total), hl = heading.toLowerCase().replace(/\s+/g, ' '), defs = /^3(\.|$)/.test(d.sec || '');
        if (phrases.some(function (p) { return p.test(hl); })) s *= 1.3;
        if (d.ctx.toLowerCase().indexOf('appendix') === 0) s *= 0.8;
        if (/\b(shall|must)\b/i.test(sent)) s *= 1.35;
        if (wantNum && /\d/.test(sent)) s *= 1.3;
        if (defs) s *= wantDef ? 1.5 * (lead ? 1.4 : 1) : 0.7;
        s *= 1 / (1 + 0.08 * place);
        s *= 1 / (1 + Math.max(0, size - 260) / 400);
        cands.push([s, sent, d]);
      });
    });
    cands.sort(function (a, c) { return c[0] - a[0]; });
    var out = [], seen = new Set();
    for (var j = 0; j < cands.length && out.length < 3; j++) {
      var c = cands[j], id = c[1].toLowerCase().replace(/[^a-z]/g, '').slice(0, 90);
      if (seen.has(id) || (out.length && c[0] < 0.6 * out[0].score)) continue;
      seen.add(id);
      out.push({ text: c[1], page: c[2].page, section: c[2].sec, context: c[2].ctx, score: +c[0].toFixed(3) });
    }
    return out;
  }
})();
