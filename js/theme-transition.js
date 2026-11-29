(function (root) {
  'use strict';

  var STAGE_ID = 'theme-transition-stage';
  var APPLY_DELAY_MS = 220;
  var REVEAL_DELAY_DARK_MS = 1220;
  var REVEAL_DELAY_LIGHT_MS = 1040;
  var EXIT_DURATION_MS = 400;

  var STAR_SPECS = [
    { x: 8, y: 12, s: 2, d: 0, o: 0.72 },
    { x: 14, y: 24, s: 7, d: 180, o: 0.92, sparkle: true },
    { x: 19, y: 8, s: 3, d: 320, o: 0.8 },
    { x: 24, y: 31, s: 2, d: 90, o: 0.65 },
    { x: 28, y: 15, s: 3, d: 440, o: 0.85 },
    { x: 33, y: 22, s: 2, d: 210, o: 0.7 },
    { x: 38, y: 9, s: 8, d: 120, o: 0.95, sparkle: true },
    { x: 43, y: 28, s: 2, d: 380, o: 0.68 },
    { x: 48, y: 14, s: 3, d: 260, o: 0.82 },
    { x: 52, y: 6, s: 2, d: 50, o: 0.75 },
    { x: 57, y: 21, s: 3, d: 300, o: 0.86 },
    { x: 61, y: 11, s: 7, d: 410, o: 0.92, sparkle: true },
    { x: 66, y: 30, s: 2, d: 160, o: 0.68 },
    { x: 71, y: 16, s: 3, d: 290, o: 0.84 },
    { x: 76, y: 7, s: 2, d: 80, o: 0.74 },
    { x: 81, y: 25, s: 8, d: 350, o: 0.95, sparkle: true },
    { x: 86, y: 13, s: 3, d: 190, o: 0.82 },
    { x: 91, y: 28, s: 2, d: 420, o: 0.7 },
    { x: 11, y: 38, s: 2, d: 240, o: 0.65 },
    { x: 21, y: 42, s: 3, d: 150, o: 0.76 },
    { x: 35, y: 37, s: 2, d: 390, o: 0.64 },
    { x: 46, y: 39, s: 2, d: 110, o: 0.68 },
    { x: 59, y: 36, s: 3, d: 280, o: 0.78 },
    { x: 74, y: 39, s: 2, d: 460, o: 0.66 },
    { x: 88, y: 38, s: 3, d: 140, o: 0.78 },
    { x: 16, y: 19, s: 2, d: 330, o: 0.72 },
    { x: 68, y: 20, s: 2, d: 200, o: 0.7 },
    { x: 93, y: 17, s: 2, d: 270, o: 0.74 }
  ];

  var activeStage = null;
  var activeTimers = [];
  var pendingTargetMode = null;

  function isReducedMotion(win) {
    if (!win || typeof win.matchMedia !== 'function') return false;
    try {
      return Boolean(win.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_error) {
      return false;
    }
  }

  function resolveOrigin(origin, doc, win) {
    if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)) {
      return { x: Math.round(origin.x), y: Math.round(origin.y) };
    }
    var button = doc && typeof doc.getElementById === 'function' ? doc.getElementById('darkmode') : null;
    if (button && typeof button.getBoundingClientRect === 'function') {
      var rect = button.getBoundingClientRect();
      if (rect && (rect.width > 0 || rect.height > 0)) {
        return {
          x: Math.round(rect.left + rect.width / 2),
          y: Math.round(rect.top + rect.height / 2)
        };
      }
    }
    var width = win && Number.isFinite(win.innerWidth) ? win.innerWidth : 1280;
    var height = win && Number.isFinite(win.innerHeight) ? win.innerHeight : 720;
    return {
      x: Math.round(width * 0.92),
      y: Math.round(height * 0.82)
    };
  }

  function buildStarsHtml() {
    var html = '';
    for (var i = 0; i < STAR_SPECS.length; i += 1) {
      var star = STAR_SPECS[i];
      var cls = star.sparkle ? 'lp-star lp-star--sparkle' : 'lp-star';
      html += '<span class="' + cls + '" style="--lp-sx:' + star.x + '%;--lp-sy:' + star.y + '%;--lp-ss:' + star.s + 'px;--lp-sd:' + star.d + 'ms;--lp-so:' + star.o + '"></span>';
    }
    html += '<span class="lp-shooting-star"></span>';
    return html;
  }

  function buildSceneMarkup() {
    return (
      '<div class="lp-sky-day"></div>' +
      '<div class="lp-sky-twilight"></div>' +
      '<div class="lp-sky-night"></div>' +
      '<div class="lp-milkyway"></div>' +
      '<div class="lp-stars">' + buildStarsHtml() + '</div>' +
      '<div class="lp-clouds">' +
        '<span class="lp-cloud lp-cloud--left"></span>' +
        '<span class="lp-cloud lp-cloud--right"></span>' +
      '</div>' +
      '<svg class="lp-scene" viewBox="0 0 640 520" preserveAspectRatio="xMidYMax meet" role="presentation">' +
        '<defs>' +
          '<clipPath id="lp-planet-clip">' +
            '<circle cx="320" cy="625" r="258"/>' +
          '</clipPath>' +
          '<radialGradient id="lp-sun-bloom" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#fff8d6" stop-opacity="0.72"/>' +
            '<stop offset="38%" stop-color="#ffd56b" stop-opacity="0.28"/>' +
            '<stop offset="100%" stop-color="#ffae42" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-sun-corona" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#fffbe6" stop-opacity="0.95"/>' +
            '<stop offset="55%" stop-color="#ffd873" stop-opacity="0.45"/>' +
            '<stop offset="100%" stop-color="#ffbe55" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-sun-core" cx="42%" cy="38%" r="58%">' +
            '<stop offset="0%" stop-color="#fffdf0"/>' +
            '<stop offset="68%" stop-color="#ffd466"/>' +
            '<stop offset="100%" stop-color="#f59e2d"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-moon-halo" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#fff5cc" stop-opacity="0.55"/>' +
            '<stop offset="48%" stop-color="#b9d2ff" stop-opacity="0.2"/>' +
            '<stop offset="100%" stop-color="#7fa4ff" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<linearGradient id="lp-moon-core" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#fffbe6"/>' +
            '<stop offset="100%" stop-color="#f7df9c"/>' +
          '</linearGradient>' +
          '<radialGradient id="lp-aura-day" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#ffe7b8" stop-opacity="0.52"/>' +
            '<stop offset="60%" stop-color="#f7c08a" stop-opacity="0.18"/>' +
            '<stop offset="100%" stop-color="#f7c08a" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-aura-night" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#a8c4ff" stop-opacity="0.42"/>' +
            '<stop offset="55%" stop-color="#5c7bc2" stop-opacity="0.16"/>' +
            '<stop offset="100%" stop-color="#2a3d7a" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-planet-day-grad" cx="48%" cy="18%" r="72%">' +
            '<stop offset="0%" stop-color="#e8cca0"/>' +
            '<stop offset="52%" stop-color="#b99162"/>' +
            '<stop offset="100%" stop-color="#76563b"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-planet-night-grad" cx="54%" cy="18%" r="72%">' +
            '<stop offset="0%" stop-color="#5a6c96"/>' +
            '<stop offset="52%" stop-color="#313d61"/>' +
            '<stop offset="100%" stop-color="#171f38"/>' +
          '</radialGradient>' +
          '<linearGradient id="lp-planet-rim-grad" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#fff7df" stop-opacity="0"/>' +
            '<stop offset="20%" stop-color="#fff7df" stop-opacity="0.34"/>' +
            '<stop offset="50%" stop-color="#fff7df" stop-opacity="0.48"/>' +
            '<stop offset="80%" stop-color="#fff7df" stop-opacity="0.34"/>' +
            '<stop offset="100%" stop-color="#fff7df" stop-opacity="0"/>' +
          '</linearGradient>' +
          '<radialGradient id="lp-rose-aura" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#ff8da8" stop-opacity="0.72"/>' +
            '<stop offset="60%" stop-color="#e64c6c" stop-opacity="0.22"/>' +
            '<stop offset="100%" stop-color="#e64c6c" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<linearGradient id="lp-dome-glass" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.32"/>' +
            '<stop offset="55%" stop-color="#d4f1ff" stop-opacity="0.08"/>' +
            '<stop offset="100%" stop-color="#ffffff" stop-opacity="0.2"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-coat-grad" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#2c5951"/>' +
            '<stop offset="100%" stop-color="#162e2b"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-hair-grad" x1="25%" y1="0%" x2="75%" y2="100%">' +
            '<stop offset="0%" stop-color="#fae084"/>' +
            '<stop offset="60%" stop-color="#eac056"/>' +
            '<stop offset="100%" stop-color="#c68e32"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-scarf-grad" x1="100%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#f7cd5c"/>' +
            '<stop offset="65%" stop-color="#ebb43a"/>' +
            '<stop offset="100%" stop-color="#d89222"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-fox-fur" x1="30%" y1="0%" x2="70%" y2="100%">' +
            '<stop offset="0%" stop-color="#e3793b"/>' +
            '<stop offset="62%" stop-color="#c85c27"/>' +
            '<stop offset="100%" stop-color="#8b3b18"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<g class="lp-celestial">' +
          '<g class="lp-sun-orbit">' +
            '<circle cx="320" cy="124" r="92" fill="url(#lp-sun-bloom)"/>' +
            '<circle cx="320" cy="124" r="46" fill="url(#lp-sun-corona)"/>' +
            '<circle class="lp-sun-rays" cx="320" cy="124" r="35" fill="none" stroke="#fff3c4" stroke-width="1.4" stroke-dasharray="3 9" opacity="0.55"/>' +
            '<circle cx="320" cy="124" r="30.5" fill="none" stroke="#fff9de" stroke-width="0.9" opacity="0.4"/>' +
            '<circle cx="320" cy="124" r="25" fill="url(#lp-sun-core)"/>' +
          '</g>' +
          '<g class="lp-moon-orbit">' +
            '<circle cx="320" cy="124" r="84" fill="url(#lp-moon-halo)"/>' +
            '<circle cx="320" cy="124" r="24" fill="#b7cbff" opacity="0.12"/>' +
            '<path d="M327 99 A25 25 0 1 0 344 141 A21 21 0 1 1 327 99 Z" fill="url(#lp-moon-core)"/>' +
            '<path d="M351 103 L352.6 107.4 L357 109 L352.6 110.6 L351 115 L349.4 110.6 L345 109 L349.4 107.4 Z" fill="#fff8de"/>' +
            '<path d="M359 120 L360.1 122.9 L363 124 L360.1 125.1 L359 128 L357.9 125.1 L355 124 L357.9 122.9 Z" fill="#fff8de" opacity="0.82"/>' +
          '</g>' +
        '</g>' +
        '<g class="lp-planet">' +
          '<circle class="lp-planet-aura-day" cx="320" cy="605" r="292" fill="url(#lp-aura-day)"/>' +
          '<circle class="lp-planet-aura-night" cx="320" cy="605" r="292" fill="url(#lp-aura-night)"/>' +
          '<g clip-path="url(#lp-planet-clip)">' +
            '<circle class="lp-planet-day" cx="320" cy="625" r="258" fill="url(#lp-planet-day-grad)"/>' +
            '<circle class="lp-planet-night" cx="320" cy="625" r="258" fill="url(#lp-planet-night-grad)"/>' +
            '<path d="M84 480 Q320 432 556 480 L556 540 L84 540 Z" fill="#000000" opacity="0.06"/>' +
            '<ellipse cx="212" cy="456" rx="19" ry="7.5" transform="rotate(-14 212 456)" fill="#000000" opacity="0.11"/>' +
            '<ellipse cx="426" cy="462" rx="23" ry="8.5" transform="rotate(14 426 462)" fill="#000000" opacity="0.11"/>' +
            '<ellipse cx="322" cy="492" rx="15" ry="5.5" fill="#000000" opacity="0.09"/>' +
            '<ellipse cx="268" cy="505" rx="11" ry="4" transform="rotate(-6 268 505)" fill="#000000" opacity="0.08"/>' +
          '</g>' +
          '<path d="M150 431 L159 415 L168 414 L177 423 Z" fill="#3c3448" opacity="0.72"/>' +
          '<path d="M162 414 Q165 406 169 407 Q173 403 175 398" fill="none" stroke="#c8d6f0" stroke-width="1.1" stroke-linecap="round" opacity="0.42"/>' +
          '<path d="M90 502 A258 258 0 0 1 550 502" fill="none" stroke="url(#lp-planet-rim-grad)" stroke-width="2" stroke-linecap="round"/>' +
          '<g class="lp-grass" fill="#20303b" opacity="0.78">' +
            '<path d="M202 396 Q199 387 195 384 Q202 387 205 394 Q207 386 211 383 Q210 390 208 395 Z"/>' +
            '<path d="M249 378 Q247 370 244 367 Q250 370 252 377 Q255 369 258 367 Q256 373 255 377 Z"/>' +
            '<path d="M284 370 Q282 362 279 359 Q285 363 287 369 Q290 361 293 360 Q291 366 290 369 Z"/>' +
            '<path d="M337 368 Q336 360 333 357 Q339 361 341 368 Q344 361 347 359 Q345 365 343 368 Z"/>' +
            '<path d="M398 380 Q398 372 396 369 Q401 373 402 380 Q406 374 410 372 Q407 378 405 381 Z"/>' +
            '<path d="M425 390 Q426 383 424 380 Q428 384 429 390 Q433 385 436 384 Q433 389 431 392 Z"/>' +
          '</g>' +
        '</g>' +
        '<g class="lp-rose" transform="translate(228, 386) rotate(-19)">' +
          '<circle class="lp-rose-glow" cx="0" cy="-24" r="30" fill="url(#lp-rose-aura)"/>' +
          '<path d="M0 2 Q-2.8 -13 0.2 -26" fill="none" stroke="#45825b" stroke-width="2.2" stroke-linecap="round"/>' +
          '<path d="M-1 -9 Q-10 -13 -11 -6.5 Q-5 -3.5 -1 -7.5 Z" fill="#529869"/>' +
          '<path d="M0.5 -15 Q9.5 -18.5 10.5 -12 Q4.5 -9 0.5 -13 Z" fill="#468b5d"/>' +
          '<circle cx="0" cy="-28" r="6.8" fill="#9f2242"/>' +
          '<path d="M-5.5 -29 Q0 -37 5.5 -29 Q3.8 -22.5 0 -22.5 Q-3.8 -22.5 -5.5 -29 Z" fill="#d43d5e"/>' +
          '<path d="M-2.8 -30 Q0 -34.8 2.8 -30 Q1.2 -26.5 0 -26.5 Q-1.2 -26.5 -2.8 -30 Z" fill="#f5829a"/>' +
          '<path d="M-0.8 -32.2 Q1.2 -33.2 2 -31" fill="none" stroke="#ffdbe4" stroke-width="0.9" stroke-linecap="round"/>' +
          '<circle cx="-5" cy="-21" r="0.8" fill="#ffe8b8" opacity="0.8"/>' +
          '<circle cx="6" cy="-16" r="0.7" fill="#ffe8b8" opacity="0.7"/>' +
          '<circle cx="3" cy="-35" r="0.7" fill="#ffe8b8" opacity="0.75"/>' +
          '<path d="M-14.5 1 L-14.5 -30 C-14.5 -44 14.5 -44 14.5 -30 L14.5 1 Z" fill="url(#lp-dome-glass)" stroke="#e1f2ff" stroke-width="1.2" stroke-opacity="0.7"/>' +
          '<path d="M-10.5 -27 C-10.5 -35 -4.5 -38.5 -0.5 -39" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.62"/>' +
          '<circle cx="0" cy="-42.5" r="2.1" fill="#e6f5ff" fill-opacity="0.85"/>' +
          '<rect x="-17" y="1" width="34" height="3.8" rx="1.9" fill="#5b483a"/>' +
        '</g>' +
        '<g class="lp-little-prince" transform="translate(310, 372)">' +
          '<g class="lp-prince-scarf">' +
            '<path d="M-10 -43 C-28 -48 -46 -39 -72 -45 C-56 -35 -36 -33 -10 -39 Z" fill="url(#lp-scarf-grad)"/>' +
            '<path d="M-9 -40 C-26 -35 -42 -26 -56 -28 C-41 -22 -24 -27 -8 -36 Z" fill="#df9c24"/>' +
            '<path d="M-13 -42 C-30 -45 -47 -39 -66 -43" fill="none" stroke="#ffe596" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/>' +
          '</g>' +
          '<path d="M-13 -42 Q0 -45 13 -42 Q17 -24 19 -4 Q6 3 -17 -2 Q-16 -22 -13 -42 Z" fill="url(#lp-coat-grad)"/>' +
          '<path d="M-13 -40 Q-19 -28 -17 -11 Q-14 -8 -11 -12 Q-12 -24 -10 -36 Z" fill="#1b3a35"/>' +
          '<path d="M13 -40 Q19 -28 17 -11 Q14 -8 11 -12 Q12 -24 10 -36 Z" fill="#1b3a35"/>' +
          '<path d="M-6 -29 Q0 -26 6 -29" fill="none" stroke="#112421" stroke-width="1.1" opacity="0.45"/>' +
          '<path d="M-13 -41 Q0 -45 13 -41" fill="none" stroke="#fff4d6" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.34"/>' +
          '<path d="M-11 -45 Q0 -41 11 -44 Q11 -39 0 -37 Q-11 -39 -11 -45 Z" fill="#f4c24d"/>' +
          '<g class="lp-prince-head">' +
            '<circle cx="0" cy="-56" r="10.8" fill="url(#lp-hair-grad)"/>' +
            '<path d="M-11 -56 C-12 -65 -5 -71 2 -69 C9 -68 12 -61 10 -53 C7 -48 2 -46 -2 -47 C-7 -47 -10 -51 -11 -56 Z" fill="url(#lp-hair-grad)"/>' +
            '<path d="M-6 -67 L-10 -73 L-2 -69 L3 -74 L6 -67 L11 -70 L9 -63" fill="url(#lp-hair-grad)"/>' +
            '<path d="M-10 -59 Q-16 -61 -19 -58 Q-14 -56 -10 -56 Z" fill="#f2ca63"/>' +
            '<path d="M-9 -53 Q-14 -53 -16 -50 Q-12 -49 -8 -51 Z" fill="#e2b144"/>' +
            '<path d="M-7 -65 Q0 -69 7 -64" fill="none" stroke="#fff4c2" stroke-width="1.1" stroke-linecap="round" opacity="0.68"/>' +
          '</g>' +
        '</g>' +
        '<g class="lp-fox" transform="translate(370, 376) rotate(11)">' +
          '<g class="lp-fox-tail">' +
            '<path d="M4 -6 C20 -6 36 -18 33 -35 C25 -32 16 -22 10 -12 Z" fill="url(#lp-fox-fur)"/>' +
            '<path d="M25 -31 C29 -34 33 -35 33 -30 C30 -25 26 -24 23 -26 Z" fill="#f8ead4"/>' +
          '</g>' +
          '<path d="M-11 2 C-12 -14 -8 -26 0 -29 C8 -26 11 -13 10 2 C3 4 -5 4 -11 2 Z" fill="url(#lp-fox-fur)"/>' +
          '<path d="M-2 -25 Q2 -12 3 1" fill="none" stroke="#6f2d10" stroke-width="2" stroke-linecap="round" opacity="0.28"/>' +
          '<path d="M-10 -4 C-10 -16 -6 -25 0 -28" fill="none" stroke="#ffd8b4" stroke-width="1" stroke-linecap="round" stroke-opacity="0.3"/>' +
          '<g class="lp-fox-head">' +
            '<path d="M-8 -42 Q-13 -54 -11 -59 Q-5 -54 -2 -44 Z" fill="url(#lp-fox-fur)"/>' +
            '<path d="M-10 -55 Q-11 -59 -11 -59 Q-8 -56 -7 -53 Z" fill="#472114"/>' +
            '<path d="M2 -44 Q5 -54 11 -59 Q13 -54 8 -42 Z" fill="url(#lp-fox-fur)"/>' +
            '<path d="M7 -53 Q9 -56 11 -59 Q11 -55 10 -52 Z" fill="#472114"/>' +
            '<path d="M-9.5 -35 C-10.5 -41 -6 -46 0 -46 C6 -46 10.5 -41 9.5 -35 C7 -30 4 -28 0 -28 C-4 -28 -7 -30 -9.5 -35 Z" fill="url(#lp-fox-fur)"/>' +
            '<path d="M-5 -45 Q0 -47 5 -45" fill="none" stroke="#ffe1c2" stroke-width="1" stroke-linecap="round" opacity="0.48"/>' +
          '</g>' +
        '</g>' +
      '</svg>'
    );
  }

  function clearTimers(win) {
    var clear = win && typeof win.clearTimeout === 'function' ? win.clearTimeout.bind(win) : clearTimeout;
    for (var i = 0; i < activeTimers.length; i += 1) {
      clear(activeTimers[i]);
    }
    activeTimers = [];
  }

  function removeStage(stage) {
    if (stage && stage.parentNode) {
      stage.parentNode.removeChild(stage);
    }
  }

  function createThemeTransitionController(deps) {
    var win = (deps && deps.window) || root;
    var doc = (deps && deps.document) || (win && win.document);

    function getPendingThemeMode() {
      return pendingTargetMode;
    }

    function cancelThemeTransition() {
      clearTimers(win);
      pendingTargetMode = null;
      if (activeStage) {
        removeStage(activeStage);
        activeStage = null;
      }
      if (doc && typeof doc.getElementById === 'function') {
        var existing = doc.getElementById(STAGE_ID);
        if (existing) removeStage(existing);
      }
    }

    function playThemeTransition(targetMode, options) {
      if (targetMode !== 'dark' && targetMode !== 'light') {
        throw new Error('Invalid target theme mode: ' + targetMode);
      }
      var opts = options || {};
      var applyTheme = typeof opts.applyTheme === 'function' ? opts.applyTheme : function () {};
      var onReveal = typeof opts.onReveal === 'function' ? opts.onReveal : function () {};

      if (activeStage || isReducedMotion(win) || !doc || !doc.body || typeof doc.createElement !== 'function') {
        cancelThemeTransition();
        applyTheme();
        onReveal();
        return { animated: false, stage: null };
      }

      var scheduleTimer = typeof win.setTimeout === 'function' ? win.setTimeout.bind(win) : setTimeout;
      var scheduleFrame = typeof win.requestAnimationFrame === 'function'
        ? win.requestAnimationFrame.bind(win)
        : function (cb) { return scheduleTimer(cb, 16); };

      var coords = resolveOrigin(opts.origin, doc, win);
      var stage = doc.createElement('div');
      stage.id = STAGE_ID;
      stage.className = 'lp-theme-stage';
      stage.setAttribute('data-target', targetMode);
      stage.setAttribute('aria-hidden', 'true');
      if (stage.style && typeof stage.style.setProperty === 'function') {
        stage.style.setProperty('--lp-origin-x', coords.x + 'px');
        stage.style.setProperty('--lp-origin-y', coords.y + 'px');
      }
      stage.innerHTML = buildSceneMarkup();

      activeStage = stage;
      pendingTargetMode = targetMode;
      doc.body.appendChild(stage);

      scheduleFrame(function () {
        if (activeStage !== stage) return;
        stage.classList.add('is-active');
      });

      var revealDelay = targetMode === 'dark' ? REVEAL_DELAY_DARK_MS : REVEAL_DELAY_LIGHT_MS;

      activeTimers.push(scheduleTimer(function () {
        if (activeStage !== stage) return;
        pendingTargetMode = null;
        applyTheme();
      }, APPLY_DELAY_MS));

      activeTimers.push(scheduleTimer(function () {
        if (activeStage !== stage) return;
        stage.classList.add('is-exiting');
        onReveal();
      }, revealDelay));

      activeTimers.push(scheduleTimer(function () {
        if (activeStage !== stage) return;
        removeStage(stage);
        activeStage = null;
        clearTimers(win);
      }, revealDelay + EXIT_DURATION_MS));

      return { animated: true, stage: stage };
    }

    return {
      STAGE_ID: STAGE_ID,
      APPLY_DELAY_MS: APPLY_DELAY_MS,
      REVEAL_DELAY_DARK_MS: REVEAL_DELAY_DARK_MS,
      REVEAL_DELAY_LIGHT_MS: REVEAL_DELAY_LIGHT_MS,
      EXIT_DURATION_MS: EXIT_DURATION_MS,
      buildSceneMarkup: buildSceneMarkup,
      getPendingThemeMode: getPendingThemeMode,
      cancelThemeTransition: cancelThemeTransition,
      playThemeTransition: playThemeTransition
    };
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    var controller = createThemeTransitionController({ window: window, document: document });
    window.playThemeTransition = controller.playThemeTransition;
    window.cancelThemeTransition = controller.cancelThemeTransition;
    window.getPendingThemeMode = controller.getPendingThemeMode;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      STAGE_ID: STAGE_ID,
      APPLY_DELAY_MS: APPLY_DELAY_MS,
      REVEAL_DELAY_DARK_MS: REVEAL_DELAY_DARK_MS,
      REVEAL_DELAY_LIGHT_MS: REVEAL_DELAY_LIGHT_MS,
      EXIT_DURATION_MS: EXIT_DURATION_MS,
      buildSceneMarkup: buildSceneMarkup,
      createThemeTransitionController: createThemeTransitionController
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
