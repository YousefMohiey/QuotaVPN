(function () {
  'use strict';

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
  var root = document.documentElement;

  function refreshCursor() {
    if (window.GlassCursor && window.GlassCursor.supported) window.GlassCursor.refresh();
  }

  /* ---- live Windows preview: scale the 1280x800 app to the window width ---- */
  var winBody = $('#winBody');
  var frame = winBody ? winBody.querySelector('iframe') : null;
  function isPhone() { try { return matchMedia('(max-width: 920px)').matches; } catch (e) { return false; } }
  if (winBody && frame) {
    function sizeBody() { winBody.style.setProperty('--s', (winBody.clientWidth / 1280).toFixed(4)); }
    sizeBody();
    window.addEventListener('resize', sizeBody);
    var loaded = false;
    function loadFrame() {
      if (loaded || isPhone()) return;
      loaded = true;
      frame.addEventListener('load', function () { winBody.classList.add('ready'); });
      frame.src = frame.dataset.src;
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { loadFrame(); io.disconnect(); }
        });
      }, { rootMargin: '500px 0px' });
      io.observe(winBody);
    } else {
      loadFrame();
    }
    window.addEventListener('resize', function () { if (!isPhone()) loadFrame(); });
  }

  /* ---- theme toggle with a circular reveal ---- */
  var themeToggle = $('#themeToggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var reducingMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function currentTheme() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }

  function paintTheme() {
    var light = currentTheme() === 'light';
    if (themeToggle) {
      var label = light ? 'Switch to dark theme' : 'Switch to light theme';
      themeToggle.setAttribute('aria-label', label);
      themeToggle.setAttribute('title', label);
    }
    if (themeMeta) themeMeta.setAttribute('content', light ? '#f4f4f9' : '#07070b');
  }

  function applyTheme(theme, animate, origin) {
    if (theme === currentTheme() || root.hasAttribute('data-theme-transitioning')) return;
    var persist = function () {
      try { localStorage.setItem('qv-theme', theme); } catch (e) {}
    };
    if (!animate || reducingMotion || !document.startViewTransition) {
      root.setAttribute('data-theme', theme);
      persist();
      paintTheme();
      refreshCursor();
      return;
    }

    var x = origin ? origin.x : window.innerWidth / 2;
    var y = origin ? origin.y : 24;
    var radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.style.setProperty('--vt-x', x + 'px');
    root.style.setProperty('--vt-y', y + 'px');
    root.style.setProperty('--vt-r', Math.ceil(radius) + 'px');
    root.setAttribute('data-theme-transitioning', '');
    if (window.GlassCursor && window.GlassCursor.supported) window.GlassCursor.suppress(true);

    var transition = document.startViewTransition(function () {
      root.setAttribute('data-theme', theme);
      persist();
      paintTheme();
    });
    transition.finished.then(function () {
      root.removeAttribute('data-theme-transitioning');
      if (window.GlassCursor && window.GlassCursor.supported) {
        window.GlassCursor.suppress(false);
        refreshCursor();
      }
    }).catch(function () {
      root.removeAttribute('data-theme-transitioning');
      if (window.GlassCursor && window.GlassCursor.supported) window.GlassCursor.suppress(false);
    });
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var rect = themeToggle.getBoundingClientRect();
      applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true, {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      });
    });
  }
  paintTheme();

  /* ---- glass cursor toggle ---- */
  var cursorToggle = $('#cursorToggle');
  var GC = window.GlassCursor;
  var glassReady = false;
  if (GC) {
    try { glassReady = !!GC.init() && GC.supported; } catch (e) { glassReady = false; }
  }
  if (cursorToggle) {
    if (!glassReady) {
      cursorToggle.hidden = true;
    } else {
      var wantCursor = true;
      try { wantCursor = localStorage.getItem('qv-cursor') !== 'off'; } catch (e) {}
      function paintCursorToggle() {
        var on = GC.enabled;
        cursorToggle.classList.toggle('is-on', on);
        cursorToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
        cursorToggle.title = on ? 'Glass cursor on. Click to turn it off.' : 'Glass cursor off. Click to turn it on.';
      }
      GC.setEnabled(wantCursor);
      paintCursorToggle();
      GC.whenReady().then(function (ready) {
        if (!ready) cursorToggle.hidden = true;
      });
      cursorToggle.addEventListener('click', function () {
        var next = !GC.enabled;
        GC.setEnabled(next);
        try { localStorage.setItem('qv-cursor', next ? 'on' : 'off'); } catch (e) {}
        paintCursorToggle();
        if (next) refreshCursor();
      });
    }
  }

  /* ---- sidebar scrollspy and sliding indicator ---- */
  var navItems = $$('.nav-item');
  var sections = $$('[data-section]').filter(function (el) { return el.classList.contains('section'); });
  var navIndicator = $('.nav-indicator');
  var activeSection = '';

  function positionIndicator(item) {
    if (!navIndicator || !item) return;
    if (window.matchMedia && window.matchMedia('(max-width: 920px)').matches) {
      navIndicator.style.opacity = '0';
      return;
    }
    var nav = item.parentElement;
    var itemRect = item.getBoundingClientRect();
    var navRect = nav.getBoundingClientRect();
    navIndicator.style.height = itemRect.height + 'px';
    navIndicator.style.transform = 'translate3d(0,' + (itemRect.top - navRect.top) + 'px,0)';
    navIndicator.style.opacity = '1';
  }

  function setActive(id, force) {
    if (!force && id === activeSection) return;
    activeSection = id;
    var item = null;
    navItems.forEach(function (el) {
      var on = el.getAttribute('data-section') === id;
      el.classList.toggle('is-active', on);
      if (on) item = el;
    });
    positionIndicator(item);
  }

  function updateSpy() {
    if (!sections.length) return;
    var y = window.scrollY || window.pageYOffset || 0;
    var threshold = y + Math.min(window.innerHeight * 0.34, 300);
    var found = sections[0].id;
    sections.forEach(function (section) {
      var top = section.getBoundingClientRect().top + y;
      if (top <= threshold) found = section.id;
    });
    if (window.innerHeight + y >= document.documentElement.scrollHeight - 4) {
      found = sections[sections.length - 1].id;
    }
    setActive(found);
  }

  var scrollTicking = false;
  window.addEventListener('scroll', function () {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () { scrollTicking = false; updateSpy(); });
  }, { passive: true });
  window.addEventListener('resize', function () {
    if (activeSection) {
      var current = navItems.filter(function (el) { return el.getAttribute('data-section') === activeSection; })[0];
      if (current) positionIndicator(current);
    }
    updateSpy();
  });
  navItems.forEach(function (item) {
    item.addEventListener('click', function () {
      setActive(item.getAttribute('data-section'), true);
    });
  });
  updateSpy();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      if (activeSection) {
        var current = navItems.filter(function (el) { return el.getAttribute('data-section') === activeSection; })[0];
        if (current) positionIndicator(current);
      }
      updateSpy();
    });
  }
  window.addEventListener('load', function () { updateSpy(); });

  /* ---- versions, sizes and links from the GitHub API ---- */
  var TTL = 10 * 60 * 1000;
  var FALLBACK_WIN = 'https://github.com/YousefMohiey/QuotaVPN/releases/download/v0.7.7/QuotaVPN_0.7.7_x64-setup.exe';
  var FALLBACK_APK = 'https://github.com/YousefMohiey/QuotaVPN/releases/download/v0.7.5/QuotaVPN-mobile-signed.apk';
  var winBytes = null, apkBytes = null, winTag = '0.7.7', apkTag = '0.7.5', winUrl = null, apkUrl = null;

  function mb(n) { return Math.round(n / 1048576) + ' MB'; }
  function clean(tag) { return String(tag || '').replace(/^v/i, ''); }
  function setText(sel, text) { $$(sel).forEach(function (el) { el.textContent = text; }); }

  function paintMeta() {
    if (winBytes) setText('[data-win-size]', mb(winBytes));
    if (apkBytes) setText('[data-apk-size]', mb(apkBytes));
    setText('[data-win-ver]', winTag);
    setText('[data-apk-ver]', apkTag);
    refreshCursor();
  }
  function paintLinks() {
    $$('.dl-win').forEach(function (el) { el.setAttribute('href', winUrl || FALLBACK_WIN); });
    $$('.dl-apk').forEach(function (el) { el.setAttribute('href', apkUrl || FALLBACK_APK); });
  }
  function cachePut(key, value) { try { localStorage.setItem(key, JSON.stringify({ d: value, t: Date.now() })); } catch (e) {} }
  function cacheGet(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (o && o.d && (Date.now() - (o.t || 0)) < TTL) return o.d;
    } catch (e) {}
    return null;
  }
  function applyWin(rel) {
    if (!rel || !rel.tag_name) return;
    var setup = null;
    (rel.assets || []).forEach(function (a) { if (/-setup\.exe$/i.test(a.name)) setup = a; });
    if (!setup) return;
    winTag = clean(rel.tag_name); winBytes = setup.size; winUrl = setup.browser_download_url;
    paintMeta(); paintLinks();
  }
  function applyApk(rel) {
    if (!rel || !rel.tag_name) return;
    var apk = null;
    (rel.assets || []).forEach(function (a) { if (/\.apk$/i.test(a.name)) apk = a; });
    if (!apk) return;
    apkTag = clean(rel.tag_name); apkBytes = apk.size; apkUrl = apk.browser_download_url;
    paintMeta(); paintLinks();
  }

  paintLinks(); paintMeta();
  var cw = cacheGet('qvWin'); if (cw) applyWin(cw);
  var ca = cacheGet('qvApk'); if (ca) applyApk(ca);
  fetch('https://api.github.com/repos/YousefMohiey/QuotaVPN/releases/latest', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) { if (d && d.tag_name) { applyWin(d); cachePut('qvWin', d); } })
    .catch(function () {});
  fetch('https://api.github.com/repos/YousefMohiey/QuotaVPN/releases?per_page=15', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var rel = list[i];
        if (!rel || rel.draft) continue;
        if (!(rel.assets || []).some(function (a) { return /\.apk$/i.test(a.name); })) continue;
        applyApk(rel); cachePut('qvApk', rel); return;
      }
    })
    .catch(function () {});
})();
