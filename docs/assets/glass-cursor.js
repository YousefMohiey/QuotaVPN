/*
 * Solace glass cursor for the web.
 *
 * Port of the DirectX 11 pixel shader in solace-ui/src/ui/effects/glass_cursor.cpp:
 * a trailing signed-distance blob that refracts, blurs and tints a snapshot of the
 * page behind it, with chromatic edges, a border glow and specular highlights.
 * MIT licensed. See the Solace UI kit: https://github.com/YousefMohiey/solace-ui
 */
(function () {
  'use strict';

  var MAX_POINTS = 64;

  var DEFAULTS = {
    trailLength: 40,
    trailSeconds: 0.10,
    blobRadius: 22,
    threshold: 0.60,
    blurSpread: 0.30,
    refraction: 0.30,
    borderGlow: 0.30,
    specularGain: 0.50,
    chromatic: 0.05,
    tint: 0.18,
    saturation: 0.0,
    brightness: 0.0,
    opacity: 0.90,
    warpAmount: 25,
    warpScale: 5,
    warpSpeed: 0.9,
    tailFade: 0.30,
    flowAmount: 0,
    flowSpeed: 4.5,
    dampening: 0.0,
    background: [0, 0, 0, 1]
  };

  var VERTEX_SHADER = [
    '#version 300 es',
    'layout(location = 0) in vec2 a_pos;',
    'void main() {',
    '  gl_Position = vec4(a_pos, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAGMENT_SHADER = [
    '#version 300 es',
    'precision highp float;',
    '',
    'uniform vec4 u_res;',
    'uniform vec4 u_shape;',
    'uniform vec4 u_glass;',
    'uniform vec4 u_glass2;',
    'uniform vec4 u_warp;',
    'uniform vec4 u_bg;',
    'uniform vec4 u_snap;',
    'uniform vec4 u_pin;',
    'uniform vec2 u_pinTop;',
    'uniform float u_dpr;',
    'uniform vec4 u_points[' + MAX_POINTS + '];',
    'uniform sampler2D tBackdrop;',
    '',
    'out vec4 outColor;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    'float vnoise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  float a = hash21(i);',
    '  float b = hash21(i + vec2(1.0, 0.0));',
    '  float c = hash21(i + vec2(0.0, 1.0));',
    '  float d = hash21(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
    '}',
    '',
    'float fbm2(vec2 p) {',
    '  return vnoise(p) * 0.65 + vnoise(p * 2.03 + 11.7) * 0.35;',
    '}',
    '',
    'vec2 warp_point(vec2 p) {',
    '  vec2 q = p * u_warp.y;',
    '  float t = u_warp.z;',
    '  vec2 n = vec2(fbm2(q + vec2(0.0, t)), fbm2(q + vec2(37.4, -t)));',
    '  return p + (n - 0.5) * u_warp.x;',
    '}',
    '',
    'float link_sdf(vec2 p, vec4 a, vec4 b) {',
    '  vec2 ba = b.xy - a.xy;',
    '  float l2 = dot(ba, ba);',
    '  if (l2 < 1e-5) {',
    '    return length(p - a.xy) - max(a.z, b.z);',
    '  }',
    '  float rr = a.z - b.z;',
    '  float a2 = l2 - rr * rr;',
    '  float il2 = 1.0 / l2;',
    '  vec2 pa = p - a.xy;',
    '  float y = dot(pa, ba);',
    '  float z = y - l2;',
    '  vec2 w = pa * l2 - ba * y;',
    '  float x2 = dot(w, w);',
    '  float y2 = y * y * l2;',
    '  float z2 = z * z * l2;',
    '  float k = sign(rr) * rr * rr * x2;',
    '  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - b.z;',
    '  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - a.z;',
    '  return (sqrt(max(x2 * a2 * il2, 0.0)) + y * rr) * il2 - a.z;',
    '}',
    '',
    'float trail_sdf(vec2 p) {',
    '  vec2 w = warp_point(p);',
    '  int n = int(u_shape.w);',
    '  float d = 1e9;',
    '  for (int i = 0; i < ' + (MAX_POINTS - 1) + '; i++) {',
    '    if (i >= n - 1) break;',
    '    d = min(d, link_sdf(w, u_points[i], u_points[i + 1]));',
    '  }',
    '  return d + u_shape.y;',
    '}',
    '',
    'float erf_approx(float x) {',
    '  return tanh(1.7724538509 * x);',
    '}',
    '',
    'float dome_height(float inside, float blob, float zR) {',
    '  if (inside <= 0.0) return 0.0;',
    '  float s = max(blob - min(inside, blob), 0.0);',
    '  float R = (blob * blob + zR * zR) / (2.0 * zR);',
    '  return sqrt(max(R * R - s * s, 0.0)) - (R - zR);',
    '}',
    '',
    'vec4 sample_bg(vec2 uv) {',
    '  if (u_pinTop.y > 0.5) {',
    '    vec2 page = uv * u_snap.xy;',
    '    vec2 view = page - u_snap.zw;',
    '    if (view.x >= u_pin.x && view.x <= u_pin.z && view.y >= u_pin.y && view.y <= u_pin.w) {',
    '      page.y = u_pinTop.x + (view.y - u_pin.y);',
    '      uv = vec2(page.x / u_snap.x, page.y / u_snap.y);',
    '    }',
    '  }',
    '  return texture(tBackdrop, uv);',
    '}',
    '',
    'const vec2 k_ring[12] = vec2[12](',
    '  vec2( 1.000,  0.000), vec2( 0.500,  0.866), vec2(-0.500,  0.866),',
    '  vec2(-1.000,  0.000), vec2(-0.500, -0.866), vec2( 0.500, -0.866),',
    '  vec2( 0.383,  0.321), vec2(-0.117,  0.484), vec2(-0.484,  0.117),',
    '  vec2(-0.383, -0.321), vec2( 0.117, -0.484), vec2( 0.484, -0.117)',
    ');',
    '',
    'vec4 sample_blur(vec2 uv, float radius_px) {',
    '  if (radius_px < 0.5) return sample_bg(uv);',
    '  vec2 s = radius_px * vec2(1.0 / u_snap.x, 1.0 / u_snap.y);',
    '  vec4 acc = sample_bg(uv) * 0.16;',
    '  for (int i = 0; i < 6; i++) {',
    '    acc += sample_bg(uv + k_ring[i] * s) * 0.05;',
    '  }',
    '  for (int j = 6; j < 12; j++) {',
    '    acc += sample_bg(uv + k_ring[j] * s) * 0.09;',
    '  }',
    '  return acc;',
    '}',
    '',
    'void main() {',
    '  vec2 fc = gl_FragCoord.xy / u_dpr;',
    '  vec2 px = vec2(fc.x, u_res.y - fc.y);',
    '',
    '  float sdf = trail_sdf(px);',
    '  float mask = 1.0 - smoothstep(-2.5, 1.0, sdf);',
    '  if (mask <= 0.002) discard;',
    '',
    '  float blob = u_shape.x;',
    '  float inside = -sdf;',
    '  float edge = smoothstep(blob * 0.35, 0.0, inside);',
    '',
    '  float zR = blob * 0.75;',
    '  float e = 2.0;',
    '  float dC = inside;',
    '  float dR = -trail_sdf(px + vec2(e, 0.0));',
    '  float dL = -trail_sdf(px - vec2(e, 0.0));',
    '  float dU = -trail_sdf(px + vec2(0.0, e));',
    '  float dD = -trail_sdf(px - vec2(0.0, e));',
    '',
    '  float hC = dome_height(dC, blob, zR);',
    '  float hR = dome_height(dR, blob, zR);',
    '  float hL = dome_height(dL, blob, zR);',
    '  float hU = dome_height(dU, blob, zR);',
    '  float hD = dome_height(dD, blob, zR);',
    '',
    '  vec2 hGrad = vec2(hR - hL, hU - hD) / (2.0 * e);',
    '  vec3 N = normalize(vec3(-hGrad, 1.0));',
    '',
    '  float depth = smoothstep(0.0, zR, inside);',
    '',
    '  vec2 pxToUV = vec2(1.0 / u_snap.x, 1.0 / u_snap.y);',
    '  float ior = 1.5;',
    '  float refrPow = 1.0 - 1.0 / ior;',
    '  float thickness = hC * 2.0;',
    '  float thickNorm = thickness / max(zR * 2.0, 1.0);',
    '',
    '  vec2 exitRefr = hGrad * refrPow;',
    '  vec2 entryRefr = hGrad * refrPow;',
    '  vec2 throughRefr = entryRefr * thickNorm * 0.5;',
    '  vec2 refrPx = (exitRefr + entryRefr + throughRefr) * u_glass.x * 30.0;',
    '',
    '  float falloff = erf_approx(inside / max(blob * 0.5 * 1.41421356, 1e-3));',
    '  float rimLip = pow(edge, 10.0);',
    '',
    '  refrPx *= falloff * (1.0 - 0.35 * depth * depth);',
    '  refrPx += hGrad * rimLip * u_glass.x * 42.0;',
    '',
    '  vec2 gradSdf = vec2(dL - dR, dD - dU) / (2.0 * e);',
    '  vec2 centerDir = (length(gradSdf) > 1e-5) ? -normalize(gradSdf) : vec2(0.0, 0.0);',
    '  refrPx += centerDir * (1.0 - depth) * u_glass.x * 4.0 * depth;',
    '',
    '  vec2 refr = refrPx * pxToUV;',
    '',
    '  float caS = u_glass2.x * 18.0 * (edge * 0.7 + 0.3) * 2.0;',
    '  vec2 caD = N.xy * caS * pxToUV;',
    '',
    '  vec2 flat_uv = (px + u_snap.zw) * pxToUV;',
    '  vec2 base = flat_uv + refr;',
    '  float oob = max(max(-base.x, base.x - 1.0), max(-base.y, base.y - 1.0));',
    '  base = mix(base, flat_uv, smoothstep(0.0, 0.012, oob));',
    '',
    '  vec4 sG = sample_bg(base);',
    '  vec3 sharp = vec3(sample_bg(base + caD).r, sG.g, sample_bg(base - caD).b);',
    '',
    '  vec4 bG = sample_blur(base, u_glass.y);',
    '',
    '  float frost = clamp(u_shape.z, 0.0, 1.0);',
    '  float edgeMix = (0.20 + 0.80 * edge) * frost;',
    '  vec3 col = mix(sharp, bG.rgb, edgeMix);',
    '',
    '  float bga = mix(sG.a, bG.a, edgeMix);',
    '  col = mix(u_bg.rgb, col, clamp(bga, 0.0, 1.0));',
    '',
    '  col *= 1.0 + u_glass2.w;',
    '',
    '  float lum = dot(col, vec3(0.299, 0.587, 0.114));',
    '  col = mix(vec3(lum, lum, lum), col, 1.0 + u_glass2.z);',
    '',
    '  col = mix(col, col * vec3(0.92, 0.95, 1.05), u_glass2.y);',
    '  col *= 1.0 + 0.06 * depth;',
    '',
    '  float fres = pow(1.0 - abs(N.z), 4.0);',
    '',
    '  vec3 V = vec3(0.0, 0.0, 1.0);',
    '  vec3 L1 = normalize(vec3(0.4, 0.7, 1.0));',
    '  vec3 H1 = normalize(L1 + V);',
    '  float sp1 = pow(max(dot(N, H1), 0.0), 90.0);',
    '  vec3 L2 = normalize(vec3(-0.3, -0.5, 1.0));',
    '  vec3 H2 = normalize(L2 + V);',
    '  float sp2 = pow(max(dot(N, H2), 0.0), 50.0) * 0.3;',
    '  vec3 L3 = normalize(vec3(0.1, 0.3, 1.0));',
    '  float spB = pow(max(dot(N, L3), 0.0), 6.0) * 0.1;',
    '  vec3 L4 = normalize(vec3(0.0, 0.9, 0.4));',
    '  vec3 H4 = normalize(L4 + V);',
    '  float sp4 = pow(max(dot(N, H4), 0.0), 120.0) * 0.6;',
    '  float totalSpec = (sp1 + sp2 + spB + sp4) * u_glass.w;',
    '',
    '  float borderWidth = 1.5;',
    '  float innerStroke = smoothstep(-borderWidth - 1.0, -borderWidth, sdf)',
    '                    * (1.0 - smoothstep(-1.0, 0.0, sdf));',
    '  float topBias = 0.5 + 0.5 * centerDir.y;',
    '  innerStroke *= (0.4 + 0.6 * topBias);',
    '',
    '  float rim = edge * u_glass.z * 0.22;',
    '  float innerGlow = smoothstep(5.0, 0.0, -sdf) * u_glass.z * 0.15;',
    '  float envRefl = (N.y * 0.5 + 0.5) * fres * 0.08;',
    '',
    '  vec3 fin = col;',
    '  fin += totalSpec;',
    '  fin += rim + innerGlow;',
    '  fin += innerStroke * u_glass.z * 0.55;',
    '  fin += envRefl;',
    '',
    '  fin = mix(fin, vec3(1.0, 1.0, 1.0), fres * 0.2 * clamp(u_glass.z * 4.0, 0.0, 1.0));',
    '',
    '  float a = mask * u_warp.w;',
    '  if (a <= 0.002) discard;',
    '',
    '  outColor = vec4(fin, a);',
    '}'
  ].join('\n');

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function detectSupport() {
    if (!window.WebGL2RenderingContext) return false;
    if (window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
    if (navigator.userAgentData && navigator.userAgentData.mobile) return false;
    return true;
  }

  function toBase64(buffer) {
    var bytes = new Uint8Array(buffer);
    var binary = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  var GlassCursor = (function () {
    var options = {};
    var supported = detectSupport();
    var initialized = false;
    var enabled = false;
    var paused = false;
    var snapshotReady = false;

    var canvas = null;
    var gl = null;
    var program = null;
    var quad = null;
    var texture = null;
    var uniforms = {};
    var vw = 1, vh = 1, dpr = 1;

    var snapshot = { canvas: null, width: 0, height: 0 };
    var generation = 0;
    var refreshTimer = 0;
    var readyResolvers = [];

    var pointer = { x: 0, y: 0, present: false };
    var trail = {
      points: [],
      smoothed: { x: 0, y: 0 },
      time: 0,
      clock: 0,
      carry: 0,
      presence: 0,
      seeded: false
    };
    var pointData = new Float32Array(MAX_POINTS * 4);
    var raf = 0;
    var lastTime = 0;

    var fontCache = new Map();
    var imageCache = new Map();
    var cssCache = null;
    var sidebarEl = null;
    var shellEl = null;

    function compileShader(type, source) {
      var shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        var info = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error('glass cursor shader failed: ' + info);
      }
      return shader;
    }

    function initGL() {
      canvas = document.createElement('canvas');
      canvas.id = 'glass-cursor-canvas';
      canvas.setAttribute('data-cursor-layer', '');
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);

      gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance'
      });
      if (!gl) return false;

      var vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
      var fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error('glass cursor program failed: ' + gl.getProgramInfoLog(program));
      }

      quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var position = gl.getAttribLocation(program, 'a_pos');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

      ['u_res', 'u_shape', 'u_glass', 'u_glass2', 'u_warp', 'u_bg', 'u_snap', 'u_pin', 'u_pinTop', 'u_dpr', 'u_points', 'tBackdrop']
        .forEach(function (name) { uniforms[name] = gl.getUniformLocation(program, name); });

      gl.useProgram(program);
      gl.uniform1i(uniforms.tBackdrop, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      return true;
    }

    function resize() {
      vw = Math.max(1, window.innerWidth);
      vh = Math.max(1, window.innerHeight);
      dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      if (!canvas || !gl) return;
      canvas.style.width = vw + 'px';
      canvas.style.height = vh + 'px';
      var w = Math.round(vw * dpr);
      var h = Math.round(vh * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    }

    // ---- page snapshot -----------------------------------------------------

    function blip(url) {
      try {
        return new URL(url, document.baseURI).href;
      } catch (e) {
        return url;
      }
    }

    async function fetchDataUrl(url) {
      var key = blip(url);
      if (!fontCache.has(key)) {
        fontCache.set(key, fetch(key).then(function (response) {
          if (!response.ok) throw new Error('fetch failed ' + response.status + ' ' + key);
          return response.arrayBuffer();
        }).then(function (buffer) {
          return 'data:font/woff2;base64,' + toBase64(buffer);
        }));
      }
      return fontCache.get(key);
    }

    async function inlineCssUrls(text, base) {
      var urls = [];
      text.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, function (_, quote, url) {
        urls.push(url);
        return _;
      });
      if (!urls.length) return text;
      var out = text;
      for (var i = 0; i < urls.length; i++) {
        var raw = urls[i];
        if (/^data:/i.test(raw)) continue;
        try {
          var absolute = blip(new URL(raw, base || document.baseURI).href);
          var data = await fetchDataUrl(absolute);
          out = out.split(raw).join(data);
        } catch (e) {
          // Keep the original URL; the snapshot still renders with a fallback face.
        }
      }
      return out;
    }

    async function collectCss() {
      if (cssCache) return cssCache;
      cssCache = (async function () {
        var chunks = [];
        var sheets = Array.from(document.styleSheets || []);
        for (var s = 0; s < sheets.length; s++) {
          var sheet = sheets[s];
          var rules = null;
          try { rules = sheet.cssRules; } catch (e) { continue; }
          if (!rules) continue;
          var base = sheet.href || document.baseURI;
          for (var r = 0; r < rules.length; r++) {
            var rule = rules[r];
            var text = rule.cssText;
            if (rule.type === 5 || text.indexOf('@font-face') !== -1) {
              text = await inlineCssUrls(text, base);
            }
            chunks.push(text);
          }
        }
        return chunks.join('\n');
      })();
      try {
        return await cssCache;
      } catch (e) {
        cssCache = null;
        throw e;
      }
    }

    async function imageData(src) {
      var key = blip(src);
      if (!imageCache.has(key)) {
        imageCache.set(key, fetch(key).then(function (response) {
          if (!response.ok) throw new Error('image fetch failed ' + key);
          return response.blob();
        }).then(function (blob) {
          return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () { resolve(reader.result); };
            reader.onerror = function () { reject(reader.error || new Error('image read failed')); };
            reader.readAsDataURL(blob);
          });
        }));
      }
      return imageCache.get(key);
    }

    async function renderSnapshot() {
      var width = Math.max(320, document.documentElement.clientWidth);
      var height = Math.max(window.innerHeight, document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
      var css = await collectCss();

      var clone = document.documentElement.cloneNode(true);
      clone.querySelectorAll('script, iframe, canvas, link, template, noscript').forEach(function (n) { n.remove(); });
      clone.querySelectorAll('[data-cursor-layer]').forEach(function (n) { n.remove(); });
      clone.classList.remove('glass-cursor-active');
      clone.removeAttribute('data-theme-transitioning');

      var body = clone.querySelector('body');
      if (body) {
        body.querySelectorAll('[data-live-only]').forEach(function (n) { n.remove(); });
      }

      var fallback = clone.querySelector('.demo-fallback, .win-fallback');
      if (fallback) fallback.style.setProperty('display', 'block', 'important');

      var images = Array.from(clone.querySelectorAll('img'));
      for (var i = 0; i < images.length; i++) {
        var img = images[i];
        var src = img.getAttribute('src');
        if (!src || /^data:/i.test(src)) continue;
        try {
          img.setAttribute('src', await imageData(src));
          img.removeAttribute('srcset');
        } catch (e) {
          img.remove();
        }
      }

      var style = document.createElement('style');
      style.textContent = css + '\n' + [
        'html, body { overflow: visible !important; height: auto !important; scroll-behavior: auto !important; }',
        'html { width: ' + width + 'px !important; min-height: ' + height + 'px !important; }',
        'body { width: ' + width + 'px !important; min-height: ' + height + 'px !important; }',
        '*, *::before, *::after { animation: none !important; transition: none !important; }',
        '.demo-fallback, .win-fallback { display: block !important; }',
        '.demo.ready .demo-fallback, .win-body.ready .win-fallback { display: block !important; }',
        '.skip { display: none !important; }'
      ].join('\n');
      var head = clone.querySelector('head');
      if (head) head.appendChild(style);

      var xhtml = new XMLSerializer().serializeToString(clone);
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
        '" viewBox="0 0 ' + width + ' ' + height + '"><foreignObject x="0" y="0" width="' + width +
        '" height="' + height + '">' + xhtml + '</foreignObject></svg>';

      var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      var image = new Image();
      await new Promise(function (resolve, reject) {
        image.onload = function () { resolve(); };
        image.onerror = function () { reject(new Error('snapshot image failed to load')); };
        image.src = url;
      });

      var out = document.createElement('canvas');
      out.width = width;
      out.height = height;
      var ctx = out.getContext('2d', { alpha: false });
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0, width, height);

      // Force a readback now so a tainted canvas fails here, not in WebGL.
      ctx.getImageData(0, 0, 1, 1);
      return { canvas: out, width: width, height: height };
    }

    function uploadTexture() {
      if (!gl || !snapshot.canvas) return;
      if (!texture) {
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snapshot.canvas);
    }

    function refreshNow() {
      if (!supported || !gl) return;
      var token = ++generation;
      renderSnapshot().then(function (result) {
        if (token !== generation) return;
        snapshot = result;
        uploadTexture();
        snapshotReady = true;
        readyResolvers.splice(0).forEach(function (resolve) { resolve(true); });
        if (enabled && !paused) requestFrame();
      }).catch(function (error) {
        if (window.console && console.warn) console.warn('[glass-cursor] snapshot failed:', error);
      });
    }

    function scheduleRefresh() {
      if (!supported || !gl) return;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refreshNow, 120);
    }

    // ---- pointer and trail -------------------------------------------------

    function addClass() {
      if ((enabled && snapshotReady && !paused) && document.documentElement) {
        document.documentElement.classList.add('glass-cursor-active');
      }
    }

    function removeClass() {
      if (document.documentElement) document.documentElement.classList.remove('glass-cursor-active');
    }

    function clearCanvas() {
      if (!gl) return;
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    function requestFrame() {
      if (!raf && enabled && snapshotReady && !paused && gl) {
        lastTime = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

    function step(dt) {
      var opt = options;
      trail.time += dt * Math.max(opt.warpSpeed, 0);
      trail.clock += dt;

      var want = Math.round(clamp(opt.trailLength, 2, MAX_POINTS));
      var present = pointer.present;
      var toward = present ? 1 : 0;
      var rate = present ? 6 : 4.5;
      trail.presence += (toward - trail.presence) * Math.min(1, dt * rate);

      if (!present && trail.presence < 0.01) {
        trail.presence = 0;
        trail.seeded = false;
        trail.points.length = 0;
        return false;
      }

      if (present) {
        if (trail.seeded) {
          var dx = pointer.x - trail.smoothed.x;
          var dy = pointer.y - trail.smoothed.y;
          if (dx * dx + dy * dy > 0.25 * (vw * vw + vh * vh)) trail.seeded = false;
        }
        if (!trail.seeded) {
          trail.smoothed.x = pointer.x;
          trail.smoothed.y = pointer.y;
          trail.seeded = true;
          trail.carry = 0;
          trail.points = [];
          for (var k = 0; k < want; k++) trail.points.push({ x: pointer.x, y: pointer.y });
        }
        var damp = clamp(opt.dampening, 0, 0.999);
        var a = damp <= 0 ? 1 : 1 - Math.pow(damp, dt * 60);
        trail.smoothed.x += (pointer.x - trail.smoothed.x) * a;
        trail.smoothed.y += (pointer.y - trail.smoothed.y) * a;
      }

      if (!trail.seeded) return false;

      var stepSeconds = Math.max(opt.trailSeconds, 0.008) / Math.max(want - 1, 1);
      trail.carry += dt;
      var steps = Math.floor(trail.carry / stepSeconds);
      if (steps > 0) {
        trail.carry -= steps * stepSeconds;
        steps = Math.min(steps, want);
        var from = trail.points.length ? trail.points[0] : trail.smoothed;
        for (var i = 1; i <= steps; i++) {
          var t = i / steps;
          trail.points.unshift({
            x: from.x + (trail.smoothed.x - from.x) * t,
            y: from.y + (trail.smoothed.y - from.y) * t
          });
        }
      }
      if (trail.points.length > want) trail.points.length = want;
      while (trail.points.length < want && trail.points.length) {
        var last = trail.points[trail.points.length - 1];
        trail.points.push({ x: last.x, y: last.y });
      }
      return trail.points.length >= 2;
    }

    function pinnedSidebar() {
      // The sidebar is position: sticky on desktop. The full page snapshot
      // holds it at its natural top, so remap samples inside its viewport
      // rectangle back to that region while scrolling.
      var pin = { x0: 0, y0: 0, x1: 0, y1: 0, top: 0, active: 0 };
      if (!sidebarEl || !shellEl || vw <= 920) return pin;
      var rect = sidebarEl.getBoundingClientRect();
      if (rect.height < 1) return pin;
      var shellRect = shellEl.getBoundingClientRect();
      pin.x0 = rect.left;
      pin.y0 = rect.top;
      pin.x1 = rect.right;
      pin.y1 = rect.bottom;
      pin.top = shellRect.top + (window.scrollY || 0) + 1;
      pin.active = 1;
      return pin;
    }

    function draw() {
      var opt = options;
      var blob = Math.max(opt.blobRadius, 1);
      var warpPx = Math.max(opt.warpAmount, 0) * 0.15;
      var count = trail.points.length;

      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (var i = 0; i < count; i++) {
        var p = trail.points[i];
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      var pad = blob * 1.6 + warpPx + 8;
      minX = Math.max(0, minX - pad);
      minY = Math.max(0, minY - pad);
      maxX = Math.min(vw, maxX + pad);
      maxY = Math.min(vh, maxY + pad);
      if (maxX - minX < 1 || maxY - minY < 1) return;

      gl.disable(gl.BLEND);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      var position = gl.getAttribLocation(program, 'a_pos');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

      gl.uniform4f(uniforms.u_res, vw, vh, 1 / Math.max(vw, 1), 1 / Math.max(vh, 1));
      gl.uniform4f(uniforms.u_shape, blob, (clamp(opt.threshold, 0, 1) - 0.5) * 2 * blob,
        clamp(opt.blurSpread * 2, 0, 1), count);
      gl.uniform4f(uniforms.u_glass, opt.refraction, Math.max(opt.blurSpread, 0) * 24,
        opt.borderGlow, opt.specularGain);
      gl.uniform4f(uniforms.u_glass2, opt.chromatic, opt.tint, opt.saturation, opt.brightness);
      gl.uniform4f(uniforms.u_warp, warpPx, Math.max(opt.warpScale, 0) / Math.max(blob * 9, 1),
        trail.time, clamp(opt.opacity, 0, 1) * clamp(trail.presence, 0, 1));
      gl.uniform4f(uniforms.u_bg, opt.background[0], opt.background[1], opt.background[2], opt.background[3]);
      gl.uniform4f(uniforms.u_snap, snapshot.width, snapshot.height, window.scrollX || 0, window.scrollY || 0);
      var pin = pinnedSidebar();
      gl.uniform4f(uniforms.u_pin, pin.x0, pin.y0, pin.x1, pin.y1);
      gl.uniform2f(uniforms.u_pinTop, pin.top, pin.active);
      gl.uniform1f(uniforms.u_dpr, dpr);

      var fade = clamp(opt.tailFade, 0, 1);
      var last = Math.max(count - 1, 1);
      var flow = clamp(opt.flowAmount, 0, 0.9);
      for (var j = 0; j < count; j++) {
        var u = j / last;
        var r = blob * (1 - fade * u);
        r *= 1 + flow * Math.sin(u * 7.4 - trail.clock * opt.flowSpeed);
        pointData[j * 4] = trail.points[j].x;
        pointData[j * 4 + 1] = trail.points[j].y;
        pointData[j * 4 + 2] = Math.max(r, 1);
        pointData[j * 4 + 3] = 0;
      }
      for (var q = count; q < MAX_POINTS; q++) {
        pointData[q * 4] = 0;
        pointData[q * 4 + 1] = 0;
        pointData[q * 4 + 2] = 0;
        pointData[q * 4 + 3] = 0;
      }
      gl.uniform4fv(uniforms.u_points, pointData);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor(minX * dpr), Math.floor((vh - maxY) * dpr),
        Math.ceil((maxX - minX) * dpr), Math.ceil((maxY - minY) * dpr));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
    }

    function frame(now) {
      raf = 0;
      if (!enabled || !snapshotReady || paused || !gl) {
        removeClass();
        clearCanvas();
        return;
      }
      var dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      var alive = step(dt);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (alive) {
        draw();
        if (pointer.present) addClass(); else removeClass();
      } else {
        removeClass();
      }
      if (alive || pointer.present) raf = requestAnimationFrame(frame);
    }

    function onPointerMove(event) {
      if (!enabled || paused || !snapshotReady) return;
      if (event.pointerType === 'touch') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.present = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= vw && pointer.y <= vh;
      if (pointer.present) {
        addClass();
        requestFrame();
      }
    }

    function onPointerLeave(event) {
      var related = event && event.relatedTarget;
      if (related && related.nodeType === 1) return;
      pointer.present = false;
      removeClass();
      if (trail.seeded) requestFrame();
    }

    function bindEvents() {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      document.addEventListener('pointerout', onPointerLeave, true);
      document.documentElement.addEventListener('mouseleave', function () {
        pointer.present = false;
        removeClass();
        if (trail.seeded) requestFrame();
      });
      window.addEventListener('blur', function () {
        // Clicking into a same-origin iframe (the live app) moves focus there;
        // keep the glass cursor alive, the page feeds that frame's pointer in.
        var active = document.activeElement;
        if (active && active.tagName === 'IFRAME') return;
        pointer.present = false;
        removeClass();
        if (trail.seeded) requestFrame();
      });
      window.addEventListener('scroll', function () {
        if (trail.seeded && enabled && !paused && snapshotReady) requestFrame();
      }, { passive: true });
      window.addEventListener('resize', function () {
        resize();
        if (snapshotReady) scheduleRefresh();
      });
    }

    function activateIfPossible() {
      if (!supported || !enabled || !snapshotReady || paused) return;
      resize();
      requestFrame();
    }

    return {
      get supported() { return supported; },
      get enabled() { return enabled; },
      get ready() { return snapshotReady; },

      init: function (userOptions) {
        if (initialized) return supported;
        initialized = true;
        options = Object.assign({}, DEFAULTS, userOptions || {});
        if (!supported) return false;
        try {
          if (!initGL()) {
            supported = false;
            if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
            return false;
          }
        } catch (error) {
          supported = false;
          if (window.console && console.warn) console.warn('[glass-cursor] init failed:', error);
          if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
          return false;
        }
        resize();
        sidebarEl = document.querySelector('.sidebar');
        shellEl = document.querySelector('.shell');
        bindEvents();
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function () { refreshNow(); });
        } else {
          refreshNow();
        }
        window.addEventListener('load', function () { scheduleRefresh(); });
        return true;
      },

      whenReady: function () {
        if (snapshotReady) return Promise.resolve(true);
        if (!supported || !initialized) return Promise.resolve(false);
        return new Promise(function (resolve) { readyResolvers.push(resolve); });
      },

      setEnabled: function (on) {
        enabled = !!on;
        if (!supported || !initialized) return;
        if (!enabled) {
          removeClass();
          pointer.present = false;
          if (gl) clearCanvas();
        } else {
          activateIfPossible();
        }
      },

      suppress: function (on) {
        paused = !!on;
        if (paused) {
          removeClass();
          if (gl) clearCanvas();
        } else {
          activateIfPossible();
        }
      },

      refresh: function () {
        scheduleRefresh();
      }
    };
  })();

  window.GlassCursor = GlassCursor;
})();
