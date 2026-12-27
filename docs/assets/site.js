(function () {
  'use strict';

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
  function setText(selector, text) { $$(selector).forEach(function (el) { el.textContent = text; }); }

  /* ---- glass cursor ------------------------------------------------------ */
  var GC = window.GlassCursor;
  var glassOK = false;
  if (GC) {
    try {
      glassOK = !!GC.init() && GC.supported;
      if (glassOK) GC.setEnabled(true);
    } catch (e) { glassOK = false; }
  }
  function refreshGlass(immediate) {
    if (!glassOK) return;
    if (immediate) GC.refresh(true); else GC.refresh();
  }

  /* ---- live app iframe, sized 1280x800 inside a 16:10 box ------------- */
  var demo = $('#preview');
  var frame = demo ? demo.querySelector('iframe') : null;
  var frameLoaded = false;
  function isSmall() { try { return matchMedia('(max-width: 640px)').matches; } catch (e) { return false; } }
  function sizeBody() {
    if (!demo) return;
    demo.style.setProperty('--s', (demo.clientWidth / 1280).toFixed(4));
  }
  function ensureFrame() {
    if (!demo || !frame || frameLoaded || isSmall()) return;
    frameLoaded = true;
    frame.addEventListener('load', function () {
      demo.classList.add('ready');
      sizeBody();
    });
    frame.src = frame.dataset.src;
  }
  if (demo && frame) {
    sizeBody();
    ensureFrame();
    window.addEventListener('resize', function () {
      sizeBody();
      ensureFrame();
      refreshGlass();
    });
  }

  /* ---- versions, sizes and links from the GitHub API -------------------- */
  var TTL = 10 * 60 * 1000;
  var FALLBACK_WIN = 'https://github.com/YousefMohiey/QuotaVPN/releases/download/v0.7.7/QuotaVPN_0.7.7_x64-setup.exe';
  var FALLBACK_APK = 'https://github.com/YousefMohiey/QuotaVPN/releases/download/v0.7.5/QuotaVPN-mobile-signed.apk';
  var winBytes = null, apkBytes = null, winTag = '0.7.7', apkTag = '0.7.5', winUrl = null, apkUrl = null;

  function mb(n) { return Math.round(n / 1048576) + ' MB'; }
  function clean(tag) { return String(tag || '').replace(/^v/i, ''); }
  function paintMeta() {
    if (winBytes) setText('[data-win-size]', mb(winBytes));
    if (apkBytes) setText('[data-apk-size]', mb(apkBytes));
    setText('[data-win-ver]', winTag);
    setText('[data-apk-ver]', apkTag);
    refreshGlass();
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

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { refreshGlass(true); });
  }
  window.addEventListener('load', function () {
    sizeBody();
    refreshGlass();
  });
})();
