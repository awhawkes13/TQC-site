/* The Quiet Collective — site search
   Adds a quiet "Search" link to the header. Press / (or Ctrl/Cmd+K) to open it
   from anywhere. It looks through every room, letter, and product on the site.
   The list it searches is assets/search-index.json — rebuild it with
   `node scripts/build-search-index.mjs` after adding or changing a page. */
(function () {
  'use strict';

  var index = null, loading = null, overlay = null, input = null, list = null, active = 0, shown = [];

  function clean(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[™®©]/g, '').replace(/[’‘]/g, "'").toLowerCase();
  }
  function words(s) { return clean(s).split(/[^a-z0-9']+/).filter(Boolean); }
  function startsWord(h, t) { return h.indexOf(t) === 0 || h.indexOf(' ' + t) !== -1; }
  function countOf(h, t, cap) {
    var n = 0, i = h.indexOf(t);
    while (i !== -1 && n < cap) { n++; i = h.indexOf(t, i + t.length); }
    return n;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function load() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    loading = fetch('/assets/search-index.json').then(function (r) { return r.json(); }).then(function (data) {
      index = data.map(function (e) {
        e._t = clean(e.title); e._d = clean(e.description); e._w = clean(e.when); e._x = clean(e.text);
        return e;
      });
      return index;
    });
    return loading;
  }

  function snippet(e, tokens, q) {
    var raw = e.text || e.description || '', at = -1, i;
    // Look for the whole phrase first, then each word, in the original text.
    var phrases = [q].concat(tokens);
    for (i = 0; at === -1 && i < phrases.length; i++) {
      if (!phrases[i] || (i === 0 && phrases[i].length < 3)) continue;
      var m = new RegExp(phrases[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'i').exec(raw);
      if (m) at = m.index;
    }
    if (at === -1) return raw.length > 150 ? raw.slice(0, 147).replace(/\s+\S*$/, '') + '…' : raw;
    var s = Math.max(0, at - 60), en = Math.min(raw.length, at + 110);
    return (s > 0 ? '…' : '') + raw.slice(s, en).trim() + (en < raw.length ? '…' : '');
  }

  function highlight(text, tokens) {
    var out = esc(text);
    tokens.forEach(function (t) {
      var safe = esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp('(' + safe + ')(?![^<]*>)', 'gi'), '<mark>$1</mark>');
    });
    return out;
  }

  function run(query) {
    var q = clean(query).trim(), tokens = words(query);
    if (!tokens.length) return [];
    var res = [];
    index.forEach(function (e) {
      var score = 0, ok = true;
      for (var i = 0; i < tokens.length; i++) {
        var t = tokens[i], s = 0;
        if (startsWord(e._t, t)) s += 10; else if (e._t.indexOf(t) !== -1) s += 5;
        if (startsWord(e._w, t)) s += 3;
        if (e._d.indexOf(t) !== -1) s += 3;
        var n = countOf(e._x, t, 6);
        if (n) s += 1 + n;
        if (!s) { ok = false; break; }
        score += s;
      }
      if (!ok) return;
      if (q.length > 2) {
        if (e._t.indexOf(q) !== -1) score += 15;
        if (e._x.indexOf(q) !== -1) score += 6;
      }
      res.push({ e: e, score: score, tokens: tokens, q: q });
    });
    res.sort(function (a, b) { return b.score - a.score; });
    return res.slice(0, 10);
  }

  function render() {
    if (!index) return; // still loading; open() renders once it arrives
    var val = input.value;
    if (!val.trim()) {
      shown = [];
      list.innerHTML = '<p class="qs-note">Type a word, a title, or a thing you are looking for. Every room and every letter is searched.</p>';
      return;
    }
    shown = run(val);
    active = 0;
    if (!shown.length) {
      list.innerHTML = '<p class="qs-note">Nothing found for “' + esc(val.trim()) + '”. Try a single word, or a different one.</p>';
      return;
    }
    list.innerHTML = shown.map(function (r, i) {
      var e = r.e;
      return '<a class="qs-hit' + (i === 0 ? ' is-active' : '') + '" href="' + esc(e.url) + '" data-i="' + i + '">' +
        '<span class="qs-top"><span class="qs-title">' + highlight(e.title, r.tokens) + '</span><span class="qs-type">' + esc(e.type) + '</span></span>' +
        '<span class="qs-snip">' + highlight(snippet(e, r.tokens, r.q), r.tokens) + '</span></a>';
    }).join('');
  }

  function setActive(n) {
    var hits = list.querySelectorAll('.qs-hit');
    if (!hits.length) return;
    active = Math.max(0, Math.min(n, hits.length - 1));
    hits.forEach(function (h, i) { h.classList.toggle('is-active', i === active); });
    hits[active].scrollIntoView({ block: 'nearest' });
  }

  function build() {
    overlay = document.createElement('div');
    overlay.className = 'qs-overlay';
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Search The Quiet Collective');
    overlay.innerHTML =
      '<div class="qs-box"><div class="qs-bar">' +
      '<input class="qs-input" type="search" placeholder="Search the rooms and letters…" aria-label="Search" autocomplete="off" spellcheck="false">' +
      '<button class="qs-close" type="button" aria-label="Close search">&times;</button></div>' +
      '<div class="qs-list"></div></div>';
    document.body.appendChild(overlay);
    input = overlay.querySelector('.qs-input');
    list = overlay.querySelector('.qs-list');
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    overlay.querySelector('.qs-close').addEventListener('click', close);
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter') {
        var hit = list.querySelectorAll('.qs-hit')[active];
        if (hit) window.location.href = hit.getAttribute('href');
      }
    });
    list.addEventListener('mousemove', function (e) {
      var a = e.target.closest && e.target.closest('.qs-hit');
      if (a) setActive(+a.getAttribute('data-i'));
    });
  }

  function open() {
    if (!overlay) build();
    overlay.hidden = false;
    document.documentElement.classList.add('qs-lock');
    input.value = '';
    list.innerHTML = '<p class="qs-note">One moment…</p>';
    input.focus();
    load().then(render).catch(function () {
      list.innerHTML = '<p class="qs-note">Search could not load just now. Please try again in a moment.</p>';
    });
  }
  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    if (input) input.blur();
    document.documentElement.classList.remove('qs-lock');
  }

  function init() {
    var nav = document.querySelector('.site-nav nav');
    if (nav) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'qs-trigger';
      b.textContent = 'Search';
      b.setAttribute('aria-label', 'Search the site');
      b.addEventListener('click', open);
      nav.appendChild(b);
    }
    document.addEventListener('keydown', function (e) {
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag);
      if (e.key === 'Escape') close();
      else if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); open(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
