/* The Quiet Collective — shared script
   Three small jobs: set the room's atmosphere, switch on the letter sign-up,
   and keep a product cover looking right if its image is missing. */
(function () {
  'use strict';

  /* ── Turn on the letter sign-up ─────────────────────────────
     When the Substack exists, put its address between the quotes
     (for example "https://thequietcollective.substack.com").
     While this is empty, the sign-up blocks stay hidden. */
  var SUBSTACK = 'https://thequietcollectiveco.substack.com';

  function setupSubscribe() {
    var base = SUBSTACK.replace(/\/+$/, '');
    var blocks = document.querySelectorAll('[data-subscribe]');
    if (!base) return;
    blocks.forEach(function (block) {
      var form = block.querySelector('form');
      if (form) {
        form.action = base + '/api/v1/free?nojs=true';
        var first = form.querySelector('input[name="first_url"]');
        if (first) first.value = window.location.href;
      }
      block.hidden = false;
    });
    document.querySelectorAll('[data-substack-link]').forEach(function (a) {
      a.href = base;
      a.hidden = false;
    });
  }

  /* ── Atmosphere ─────────────────────────────────────────── */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function rnd(min, max) { return min + Math.random() * (max - min); }

  function spawn(hero) {
    var kind = hero.getAttribute('data-fx');
    var layer = hero.querySelector('.fx');
    if (!kind || !layer || reduce) return;

    var plan = {
      motes: { n: 18, cls: 'mote' },
      steam: { n: 7, cls: 'wisp' },
      stars: { n: 46, cls: 'star' },
      mist:  { n: 3, cls: 'band' }
    }[kind];
    if (!plan) return;

    for (var i = 0; i < plan.n; i++) {
      var el = document.createElement('i');
      el.className = plan.cls;
      var st = el.style;
      if (kind === 'motes') {
        st.setProperty('--x', rnd(46, 96).toFixed(1) + '%');
        st.setProperty('--y', rnd(8, 78).toFixed(1) + '%');
        st.setProperty('--s', rnd(2, 5).toFixed(1) + 'px');
        st.setProperty('--dx', rnd(-40, 20).toFixed(0) + 'px');
        st.setProperty('--dy', rnd(20, 90).toFixed(0) + 'px');
        st.setProperty('--d', rnd(11, 22).toFixed(1) + 's');
        st.setProperty('--t', rnd(0, 14).toFixed(1) + 's');
      } else if (kind === 'steam') {
        st.setProperty('--x', rnd(4, 86).toFixed(1) + '%');
        st.setProperty('--s', rnd(110, 220).toFixed(0) + 'px');
        st.setProperty('--d', rnd(12, 20).toFixed(1) + 's');
        st.setProperty('--t', (-rnd(0, 16)).toFixed(1) + 's');
      } else if (kind === 'stars') {
        st.setProperty('--x', rnd(0, 100).toFixed(1) + '%');
        st.setProperty('--y', rnd(0, 78).toFixed(1) + '%');
        st.setProperty('--s', rnd(1, 2.6).toFixed(1) + 'px');
        st.setProperty('--d', rnd(3.5, 8).toFixed(1) + 's');
        st.setProperty('--t', (-rnd(0, 8)).toFixed(1) + 's');
      } else if (kind === 'mist') {
        st.setProperty('--y', (14 + i * 26 + rnd(-6, 6)).toFixed(0) + '%');
        st.setProperty('--s', rnd(70, 120).toFixed(0) + 'px');
        st.setProperty('--d', rnd(30, 46).toFixed(0) + 's');
        st.setProperty('--t', (-rnd(0, 20)).toFixed(0) + 's');
      }
      layer.appendChild(el);
    }
  }

  /* ── Cover fallback ─────────────────────────────────────── */
  function setupCovers() {
    document.querySelectorAll('.cover img').forEach(function (img) {
      function miss() { img.parentNode.classList.add('missing'); }
      if (img.complete && img.naturalWidth === 0) miss();
      img.addEventListener('error', miss);
    });
  }


  /* ── Room photograph: fade in once loaded ──────────────── */
  function setupPhotos() {
    document.querySelectorAll('.hero-photo').forEach(function (img) {
      function ok() { requestAnimationFrame(function () { img.classList.add('in'); }); }
      function bad() { img.classList.add('failed'); document.body.classList.remove('has-photo'); }
      if (img.complete) { if (img.naturalWidth) ok(); else bad(); }
      else { img.addEventListener('load', ok); img.addEventListener('error', bad); }
    });
  }

  /* ── Room sound: off by default, one tap to turn on ────── */
  function setupSound() {
    var src = document.body.getAttribute('data-sound');
    if (!src) return;
    var KEY = 'tqc-sound', TARGET = 0.35;
    var audio = new Audio();
    audio.src = src; audio.loop = true; audio.preload = 'none'; audio.volume = 0;

    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'sound-toggle';
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/>' +
      '<path class="wave" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' +
      '<path class="off-slash" d="M16 9.5l5 5M21 9.5l-5 5"/></svg><span>Room sound</span>';

    var fade;
    function ramp(to, done) {
      clearInterval(fade);
      fade = setInterval(function () {
        var v = audio.volume, d = to - v;
        if (Math.abs(d) < 0.03) { audio.volume = to; clearInterval(fade); if (done) done(); return; }
        audio.volume = Math.max(0, Math.min(1, v + (d > 0 ? 0.03 : -0.05)));
      }, 90);
    }
    function on(remember) {
      var p = audio.play();
      var go = function () {
        btn.setAttribute('aria-pressed', 'true');
        ramp(TARGET);
        if (remember) { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }
      };
      if (p && p.then) p.then(go, function () { /* autoplay blocked: wait for a tap */ }); else go();
    }
    function off(remember) {
      btn.setAttribute('aria-pressed', 'false');
      ramp(0, function () { audio.pause(); });
      if (remember) { try { sessionStorage.setItem(KEY, '0'); } catch (e) {} }
    }
    btn.addEventListener('click', function () {
      if (btn.getAttribute('aria-pressed') === 'true') off(true); else on(true);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) audio.pause();
      else if (btn.getAttribute('aria-pressed') === 'true') audio.play().catch(function () {});
    });

    // only show the button once the file proves it exists
    audio.addEventListener('error', function () { btn.remove(); });
    fetch(src, { method: 'HEAD' }).then(function (r) {
      if (!r.ok) return;
      document.body.appendChild(btn);
      requestAnimationFrame(function () { btn.classList.add('ready'); });
      var saved = null; try { saved = sessionStorage.getItem(KEY); } catch (e) {}
      if (saved === '1') on(false);
    }).catch(function () {});
  }

  function init() {
    setupSubscribe();
    setupCovers();
    setupPhotos();
    setupSound();
    document.querySelectorAll('.hero[data-fx]').forEach(spawn);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* Site search lives in its own file; load it on every page. */
  var ss = document.createElement('script');
  ss.src = '/assets/search.js';
  ss.defer = true;
  document.head.appendChild(ss);
})();
