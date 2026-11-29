(function (root) {
  'use strict';

  var STAGE_ID = 'theme-transition-stage';
  var APPLY_DELAY_MS = 220;
  var REVEAL_DELAY_DARK_MS = 1220;
  var REVEAL_DELAY_LIGHT_MS = 1040;
  var EXIT_DURATION_MS = 400;

  var STAR_SPECS = [
    { x: 12, y: 15, s: 18, d: 120, o: 0.96, five: true, r: -14 },
    { x: 25, y: 24, s: 14, d: 280, o: 0.92, five: true, r: 12 },
    { x: 66, y: 9, s: 16, d: 80, o: 0.95, five: true, r: 16 },
    { x: 89, y: 31, s: 17, d: 350, o: 0.94, five: true, r: -10 },
    { x: 11, y: 49, s: 19, d: 210, o: 0.96, five: true, r: 10 },
    { x: 70, y: 45, s: 12, d: 420, o: 0.9, five: true, r: -18 },
    { x: 79, y: 63, s: 13, d: 170, o: 0.92, five: true, r: 15 },
    { x: 28, y: 61, s: 11, d: 310, o: 0.88, five: true, r: -8 },
    { x: 26, y: 7, s: 11, d: 140, o: 0.94, sparkle: true },
    { x: 41, y: 12, s: 9, d: 360, o: 0.9, sparkle: true },
    { x: 54, y: 18, s: 10, d: 220, o: 0.92, sparkle: true },
    { x: 76, y: 21, s: 10, d: 410, o: 0.9, sparkle: true },
    { x: 18, y: 37, s: 10, d: 180, o: 0.88, sparkle: true },
    { x: 63, y: 54, s: 11, d: 290, o: 0.92, sparkle: true },
    { x: 84, y: 49, s: 9, d: 110, o: 0.86, sparkle: true },
    { x: 15, y: 64, s: 9, d: 390, o: 0.88, sparkle: true },
    { x: 7, y: 21, s: 3, d: 60, o: 0.78 },
    { x: 19, y: 11, s: 2, d: 240, o: 0.72 },
    { x: 32, y: 17, s: 3, d: 320, o: 0.84 },
    { x: 37, y: 29, s: 2, d: 150, o: 0.76 },
    { x: 45, y: 26, s: 3, d: 430, o: 0.88 },
    { x: 49, y: 33, s: 4, d: 90, o: 0.92 },
    { x: 53, y: 28, s: 2, d: 270, o: 0.8 },
    { x: 58, y: 36, s: 3, d: 340, o: 0.86 },
    { x: 62, y: 24, s: 2, d: 190, o: 0.74 },
    { x: 72, y: 14, s: 3, d: 380, o: 0.82 },
    { x: 86, y: 12, s: 2, d: 130, o: 0.75 },
    { x: 93, y: 22, s: 3, d: 260, o: 0.8 },
    { x: 44, y: 41, s: 2, d: 210, o: 0.76 },
    { x: 52, y: 44, s: 3, d: 450, o: 0.85 },
    { x: 36, y: 47, s: 2, d: 100, o: 0.72 },
    { x: 68, y: 35, s: 2, d: 300, o: 0.78 },
    { x: 22, y: 46, s: 2, d: 370, o: 0.74 },
    { x: 91, y: 56, s: 3, d: 230, o: 0.8 },
    { x: 8, y: 58, s: 2, d: 400, o: 0.72 },
    { x: 59, y: 11, s: 2, d: 160, o: 0.76 }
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
      if (star.five) {
        html += '<span class="lp-star lp-star--five" style="--lp-sx:' + star.x + '%;--lp-sy:' + star.y + '%;--lp-ss:' + star.s + 'px;--lp-sd:' + star.d + 'ms;--lp-so:' + star.o + ';--lp-sr:' + (star.r || 0) + 'deg">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4 L14.9 8.6 L21.7 9.4 L16.6 14.1 L18 20.8 L12 17.4 L6 20.8 L7.4 14.1 L2.3 9.4 L9.1 8.6 Z" fill="#ffe169"/></svg>' +
          '</span>';
      } else {
        var cls = star.sparkle ? 'lp-star lp-star--sparkle' : 'lp-star';
        html += '<span class="' + cls + '" style="--lp-sx:' + star.x + '%;--lp-sy:' + star.y + '%;--lp-ss:' + star.s + 'px;--lp-sd:' + star.d + 'ms;--lp-so:' + star.o + '"></span>';
      }
    }
    html += '<span class="lp-shooting-star"><span class="lp-shooting-star-head"></span></span>';
    return html;
  }

  function buildSceneMarkup() {
    return (
      '<div class="lp-sky-day"></div>' +
      '<div class="lp-sky-twilight"></div>' +
      '<div class="lp-sky-night"></div>' +
      '<div class="lp-watercolor-wash"></div>' +
      '<div class="lp-milkyway"></div>' +
      '<div class="lp-stars">' + buildStarsHtml() + '</div>' +
      '<div class="lp-clouds">' +
        '<span class="lp-cloud lp-cloud--left"></span>' +
        '<span class="lp-cloud lp-cloud--right"></span>' +
      '</div>' +
      '<svg class="lp-scene" viewBox="0 0 640 520" preserveAspectRatio="xMidYMax meet" role="presentation">' +
        '<defs>' +
          '<clipPath id="lp-planet-clip">' +
            '<circle cx="320" cy="685" r="298"/>' +
          '</clipPath>' +
          '<radialGradient id="lp-sun-bloom" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#fff8d6" stop-opacity="0.76"/>' +
            '<stop offset="42%" stop-color="#ffd56b" stop-opacity="0.32"/>' +
            '<stop offset="100%" stop-color="#ffae42" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-sun-corona" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#fffce8" stop-opacity="0.96"/>' +
            '<stop offset="56%" stop-color="#ffd873" stop-opacity="0.46"/>' +
            '<stop offset="100%" stop-color="#ffbe55" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-sun-core" cx="42%" cy="38%" r="58%">' +
            '<stop offset="0%" stop-color="#fffef2"/>' +
            '<stop offset="68%" stop-color="#ffd466"/>' +
            '<stop offset="100%" stop-color="#f59e2d"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-moon-halo" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#fff5cc" stop-opacity="0.58"/>' +
            '<stop offset="48%" stop-color="#b9d2ff" stop-opacity="0.22"/>' +
            '<stop offset="100%" stop-color="#7fa4ff" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<linearGradient id="lp-moon-core" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#fffbe6"/>' +
            '<stop offset="100%" stop-color="#f7df9c"/>' +
          '</linearGradient>' +
          '<radialGradient id="lp-aura-day" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#ffeab8" stop-opacity="0.58"/>' +
            '<stop offset="58%" stop-color="#f7c88a" stop-opacity="0.2"/>' +
            '<stop offset="100%" stop-color="#f7c88a" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-aura-night" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#90b8ff" stop-opacity="0.34"/>' +
            '<stop offset="55%" stop-color="#4e73b8" stop-opacity="0.14"/>' +
            '<stop offset="100%" stop-color="#1c356b" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-planet-day-grad" cx="48%" cy="14%" r="68%">' +
            '<stop offset="0%" stop-color="#fff1b8"/>' +
            '<stop offset="45%" stop-color="#ebc874"/>' +
            '<stop offset="100%" stop-color="#b5894d"/>' +
          '</radialGradient>' +
          '<radialGradient id="lp-planet-night-grad" cx="50%" cy="14%" r="68%">' +
            '<stop offset="0%" stop-color="#fbe7a2"/>' +
            '<stop offset="38%" stop-color="#d7af64"/>' +
            '<stop offset="75%" stop-color="#6c739e"/>' +
            '<stop offset="100%" stop-color="#3c446e"/>' +
          '</radialGradient>' +
          '<linearGradient id="lp-planet-shadow-grad" x1="50%" y1="0%" x2="50%" y2="100%">' +
            '<stop offset="0%" stop-color="#6c73a4" stop-opacity="0.72"/>' +
            '<stop offset="55%" stop-color="#4f5686" stop-opacity="0.88"/>' +
            '<stop offset="100%" stop-color="#353b64" stop-opacity="0.95"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-planet-rim-grad" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#fff8dc" stop-opacity="0"/>' +
            '<stop offset="22%" stop-color="#fff8dc" stop-opacity="0.5"/>' +
            '<stop offset="50%" stop-color="#fffbe6" stop-opacity="0.72"/>' +
            '<stop offset="78%" stop-color="#fff8dc" stop-opacity="0.5"/>' +
            '<stop offset="100%" stop-color="#fff8dc" stop-opacity="0"/>' +
          '</linearGradient>' +
          '<radialGradient id="lp-rose-aura" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#ff8da0" stop-opacity="0.56"/>' +
            '<stop offset="60%" stop-color="#d9383a" stop-opacity="0.18"/>' +
            '<stop offset="100%" stop-color="#d9383a" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<linearGradient id="lp-coat-grad" x1="25%" y1="0%" x2="75%" y2="100%">' +
            '<stop offset="0%" stop-color="#6ea64b"/>' +
            '<stop offset="55%" stop-color="#538637"/>' +
            '<stop offset="100%" stop-color="#3b6326"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-hair-grad" x1="25%" y1="0%" x2="75%" y2="100%">' +
            '<stop offset="0%" stop-color="#ffe57a"/>' +
            '<stop offset="58%" stop-color="#f2bd3e"/>' +
            '<stop offset="100%" stop-color="#cf8f24"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-scarf-grad" x1="0%" y1="0%" x2="100%" y2="30%">' +
            '<stop offset="0%" stop-color="#f2b838"/>' +
            '<stop offset="55%" stop-color="#ffd55a"/>' +
            '<stop offset="100%" stop-color="#fae078"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-fox-fur" x1="25%" y1="0%" x2="75%" y2="100%">' +
            '<stop offset="0%" stop-color="#f29b38"/>' +
            '<stop offset="55%" stop-color="#de7824"/>' +
            '<stop offset="100%" stop-color="#b55218"/>' +
          '</linearGradient>' +
          '<linearGradient id="lp-fox-tail-grad" x1="10%" y1="90%" x2="90%" y2="10%">' +
            '<stop offset="0%" stop-color="#c9601c"/>' +
            '<stop offset="48%" stop-color="#ee9336"/>' +
            '<stop offset="76%" stop-color="#fbe3a6"/>' +
            '<stop offset="100%" stop-color="#fff8df"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<g class="lp-celestial">' +
          '<g class="lp-sun-orbit">' +
            '<circle cx="320" cy="126" r="90" fill="url(#lp-sun-bloom)"/>' +
            '<circle cx="320" cy="126" r="46" fill="url(#lp-sun-corona)"/>' +
            '<circle class="lp-sun-rays" cx="320" cy="126" r="35" fill="none" stroke="#fff3c4" stroke-width="1.4" stroke-dasharray="3 9" opacity="0.58"/>' +
            '<circle cx="320" cy="126" r="30.5" fill="none" stroke="#fff9de" stroke-width="0.9" opacity="0.42"/>' +
            '<circle cx="320" cy="126" r="25" fill="url(#lp-sun-core)"/>' +
          '</g>' +
          '<g class="lp-moon-orbit">' +
            '<circle cx="320" cy="126" r="82" fill="url(#lp-moon-halo)"/>' +
            '<circle cx="320" cy="126" r="24" fill="#b7cbff" opacity="0.14"/>' +
            '<path d="M327 101 A25 25 0 1 0 344 143 A21 21 0 1 1 327 101 Z" fill="url(#lp-moon-core)"/>' +
            '<path d="M351 105 L352.6 109.4 L357 111 L352.6 112.6 L351 117 L349.4 112.6 L345 111 L349.4 109.4 Z" fill="#fff8de"/>' +
            '<path d="M359 122 L360.1 124.9 L363 126 L360.1 127.1 L359 130 L357.9 127.1 L355 126 L357.9 124.9 Z" fill="#fff8de" opacity="0.82"/>' +
          '</g>' +
        '</g>' +
        '<g class="lp-planet">' +
          '<circle class="lp-planet-aura-day" cx="320" cy="660" r="335" fill="url(#lp-aura-day)"/>' +
          '<circle class="lp-planet-aura-night" cx="320" cy="660" r="335" fill="url(#lp-aura-night)"/>' +
          '<g clip-path="url(#lp-planet-clip)">' +
            '<circle class="lp-planet-day" cx="320" cy="685" r="298" fill="url(#lp-planet-day-grad)"/>' +
            '<circle class="lp-planet-night" cx="320" cy="685" r="298" fill="url(#lp-planet-night-grad)"/>' +
            '<path class="lp-planet-shadow" d="M128 455 Q205 426 242 422 Q295 408 360 416 Q425 426 510 474 L590 540 L60 540 Z" fill="url(#lp-planet-shadow-grad)"/>' +
            '<ellipse cx="144" cy="488" rx="18" ry="8" transform="rotate(-14 144 488)" fill="#2d3054" opacity="0.28"/>' +
            '<ellipse cx="386" cy="480" rx="22" ry="9" transform="rotate(8 386 480)" fill="#2d3054" opacity="0.32"/>' +
            '<ellipse cx="478" cy="495" rx="15" ry="6.5" transform="rotate(14 478 495)" fill="#2d3054" opacity="0.25"/>' +
            '<ellipse cx="268" cy="440" rx="44" ry="12" fill="#3a3f6b" opacity="0.45"/>' +
            '<ellipse cx="418" cy="442" rx="34" ry="10" transform="rotate(6 418 442)" fill="#3a3f6b" opacity="0.4"/>' +
            '<ellipse cx="164" cy="434" rx="20" ry="6" transform="rotate(-14 164 434)" fill="#4a4870" opacity="0.36"/>' +
          '</g>' +
          '<circle cx="320" cy="685" r="297.5" fill="none" stroke="#4d3d30" stroke-width="1.2" opacity="0.45"/>' +
          '<path d="M72 520 A298 298 0 0 1 568 520" fill="none" stroke="url(#lp-planet-rim-grad)" stroke-width="2.4" stroke-linecap="round"/>' +
          '<g class="lp-grass" fill="#466931" stroke="#283d1d" stroke-width="0.6" opacity="0.88">' +
            '<path d="M118 468 Q115 458 111 455 Q117 458 120 466 Q123 457 126 455 Q125 462 123 467 Z"/>' +
            '<path d="M236 400 Q234 391 230 388 Q236 392 239 399 Q242 391 245 389 Q243 395 241 400 Z"/>' +
            '<path d="M362 392 Q361 384 358 381 Q364 385 366 392 Q369 385 372 383 Q370 389 368 393 Z"/>' +
            '<path d="M478 432 Q479 424 477 421 Q482 425 483 432 Q487 426 491 425 Q488 430 485 434 Z"/>' +
          '</g>' +
          '<g fill="#ffe89c" opacity="0.72">' +
            '<circle cx="485" cy="456" r="1.4"/><circle cx="502" cy="466" r="1.1"/><circle cx="516" cy="472" r="1.5"/>' +
            '<circle cx="534" cy="486" r="1.1"/><circle cx="520" cy="489" r="1.2"/><circle cx="110" cy="488" r="1.2"/>' +
          '</g>' +
        '</g>' +
        '<g class="lp-rose" transform="translate(178, 412) rotate(-14)">' +
          '<circle class="lp-rose-glow" cx="0" cy="-42" r="28" fill="url(#lp-rose-aura)"/>' +
          '<path d="M0 3 Q-3 -20 0 -42" fill="none" stroke="#3c6e2d" stroke-width="2.8" stroke-linecap="round"/>' +
          '<path d="M0 3 Q-3 -20 0 -42" fill="none" stroke="#223e18" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>' +
          '<path d="M-1 -13 L-4 -15 M1 -26 L4 -28" stroke="#2f5622" stroke-width="1.3" stroke-linecap="round"/>' +
          '<path d="M-1 -12 Q-14 -17 -16 -9 Q-8 -4 -1 -9 Z" fill="#5e9640" stroke="#24421a" stroke-width="0.9"/>' +
          '<path d="M-1 -11 Q-9 -12 -14 -9" fill="none" stroke="#2c5220" stroke-width="0.7"/>' +
          '<path d="M0.5 -19 Q14 -24 16 -15 Q7 -10 0.5 -15 Z" fill="#538a37" stroke="#24421a" stroke-width="0.9"/>' +
          '<path d="M0.5 -18 Q9 -19 14 -15" fill="none" stroke="#2c5220" stroke-width="0.7"/>' +
          '<path d="M-0.5 -28 Q-12 -33 -14 -26 Q-7 -22 -0.5 -25 Z" fill="#6aa348" stroke="#24421a" stroke-width="0.8"/>' +
          '<path d="M-4 -39 Q0 -35 4 -39 L2 -43 L-2 -43 Z" fill="#467a2f"/>' +
          '<path d="M-12 -47 C-14 -56 -7 -64 0 -64 C7 -64 14 -56 12 -47 C10 -40 5 -37 0 -37 C-5 -37 -10 -40 -12 -47 Z" fill="#a8181d" stroke="#590d11" stroke-width="1"/>' +
          '<path d="M-10 -49 C-10 -57 -4 -61 2 -60 C8 -59 11 -52 9 -45 C7 -40 2 -39 -3 -41 C-8 -42 -10 -45 -10 -49 Z" fill="#d92b2d" stroke="#6e1116" stroke-width="0.8"/>' +
          '<path d="M-6 -51 C-6 -57 0 -60 5 -57 C8 -54 7 -47 2 -45 C-3 -44 -6 -47 -6 -51 Z" fill="#ef4d46" stroke="#7d161b" stroke-width="0.8"/>' +
          '<path d="M-3 -52 C-2 -56 3 -56 4 -52 C4 -49 0 -48 -2 -50 Z" fill="#f78172"/>' +
          '<path d="M-7 -56 Q0 -60 7 -55 M-6 -47 Q0 -43 6 -47" fill="none" stroke="#ffd2c8" stroke-width="0.8" stroke-linecap="round" opacity="0.65"/>' +
        '</g>' +
        '<g class="lp-little-prince" transform="translate(306, 394)">' +
          '<path d="M-36 0 C-42 -12 -30 -24 -12 -24 L12 -24 C30 -24 42 -12 36 0 C22 6 -22 6 -36 0 Z" fill="#4b7b32" stroke="#223b16" stroke-width="1.2"/>' +
          '<path d="M-32 -2 Q-18 -14 -4 -8 M32 -2 Q18 -14 4 -8" fill="none" stroke="#29481b" stroke-width="1.1" stroke-linecap="round"/>' +
          '<path d="M-33 -1 Q-38 -7 -30 -12" fill="none" stroke="#85ba59" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>' +
          '<path d="M33 -1 Q38 -7 30 -12" fill="none" stroke="#85ba59" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>' +
          '<path d="M-19 -14 Q0 -11 19 -14 L18 -7 Q0 -3 -18 -7 Z" fill="#d85130" stroke="#5e2012" stroke-width="1.1"/>' +
          '<path d="M-16 -10 Q0 -7 16 -10" fill="none" stroke="#f07e59" stroke-width="0.9" opacity="0.75"/>' +
          '<path d="M-18 -46 Q0 -50 18 -46 C22 -34 22 -22 19 -13 Q0 -9 -19 -13 C-22 -22 -22 -34 -18 -46 Z" fill="url(#lp-coat-grad)" stroke="#223b16" stroke-width="1.2"/>' +
          '<path d="M-19 -43 Q-27 -29 -24 -14 Q-20 -11 -16 -15 Q-17 -26 -14 -37" fill="#46762e" stroke="#223b16" stroke-width="1.1" stroke-linecap="round"/>' +
          '<path d="M19 -43 Q27 -29 24 -14 Q20 -11 16 -15 Q17 -26 14 -37" fill="#46762e" stroke="#223b16" stroke-width="1.1" stroke-linecap="round"/>' +
          '<path d="M-8 -36 Q-5 -25 -6 -16 M8 -35 Q6 -24 7 -15" fill="none" stroke="#2a4a1b" stroke-width="1" stroke-linecap="round" opacity="0.6"/>' +
          '<path d="M-16 -45 Q0 -49 16 -45" fill="none" stroke="#b9e384" stroke-width="1.2" stroke-linecap="round" opacity="0.55"/>' +
          '<g class="lp-prince-scarf">' +
            '<path d="M12 -48 C28 -47 46 -58 64 -58 C74 -58 81 -62 86 -66 C78 -54 66 -46 50 -46 C34 -46 21 -39 11 -40 Z" fill="url(#lp-scarf-grad)" stroke="#8c5a18" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M15 -44 C31 -44 48 -54 64 -54 C72 -54 78 -57 82 -60" fill="none" stroke="#fff3a8" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>' +
            '<path d="M-15 -50 Q0 -45 15 -49 C16 -44 15 -40 0 -38 C-15 -40 -16 -44 -15 -50 Z" fill="#f5c245" stroke="#8c5a18" stroke-width="1"/>' +
            '<path d="M-12 -46 Q0 -42 12 -45" fill="none" stroke="#fff2a6" stroke-width="1" stroke-linecap="round" opacity="0.7"/>' +
          '</g>' +
          '<g class="lp-prince-head">' +
            '<ellipse cx="-14.5" cy="-64" rx="4.2" ry="5.5" transform="rotate(-12 -14.5 -64)" fill="#f9cea4" stroke="#8c5a32" stroke-width="0.9"/>' +
            '<path d="M-14 -64 C-16 -78 -6 -86 3 -85 C13 -84 18 -75 16 -63 C14 -55 7 -50 0 -50 C-7 -50 -12 -55 -14 -64 Z" fill="url(#lp-hair-grad)" stroke="#8a5a18" stroke-width="1.1"/>' +
            '<path d="M-12 -74 L-18 -81 L-8 -79 L-11 -89 L-1 -83 L5 -91 L9 -82 L18 -87 L15 -76 L24 -77 L17 -69 L23 -66 L15 -62" fill="url(#lp-hair-grad)" stroke="#8a5a18" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M-7 -76 Q-2 -68 -6 -59 M2 -78 Q6 -69 3 -59 M10 -74 Q12 -66 9 -58" fill="none" stroke="#b57a1c" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>' +
            '<path d="M-9 -82 Q2 -87 12 -80" fill="none" stroke="#fff7bf" stroke-width="1.3" stroke-linecap="round" opacity="0.78"/>' +
          '</g>' +
        '</g>' +
        '<g class="lp-fox" transform="translate(422, 410) rotate(9)">' +
          '<g class="lp-fox-tail">' +
            '<path d="M6 -6 C28 -5 54 -22 57 -48 C44 -48 26 -35 12 -16 Z" fill="url(#lp-fox-tail-grad)" stroke="#7a3512" stroke-width="1.1" stroke-linejoin="round"/>' +
            '<path d="M35 -36 Q46 -45 57 -48 Q54 -34 42 -26 Q38 -29 35 -36 Z" fill="#fff7dd"/>' +
            '<path d="M18 -15 Q32 -23 45 -37" fill="none" stroke="#fff0bf" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>' +
          '</g>' +
          '<path d="M-12 2 C-16 -14 -11 -29 -3 -35 C6 -34 14 -19 12 2 C4 5 -5 5 -12 2 Z" fill="url(#lp-fox-fur)" stroke="#7a3512" stroke-width="1.1"/>' +
          '<path d="M-10 -22 Q-14 -14 -10 -7 Q-6 -12 -6 -20 Z" fill="#fff4d6" opacity="0.9"/>' +
          '<path d="M-10 -8 L-12 3 Q-9 5 -7 2 L-6 -7 M-2 -6 L-3 3 Q0 5 2 2 L3 -6" fill="#de7824" stroke="#7a3512" stroke-width="1" stroke-linecap="round"/>' +
          '<g class="lp-fox-head" transform="translate(-3, -38)">' +
            '<path d="M-4 -9 L-8 -24 L1 -13 Z" fill="url(#lp-fox-fur)" stroke="#7a3512" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M-6 -19 L-8 -24 L-3 -20 Z" fill="#4f2210"/>' +
            '<path d="M4 -10 L10 -26 L12 -9 Z" fill="url(#lp-fox-fur)" stroke="#7a3512" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M6 -12 L9.5 -22 L10.5 -12 Z" fill="#fbe3ab"/>' +
            '<path d="M8 -21 L10 -26 L11 -20 Z" fill="#4f2210"/>' +
            '<path d="M-14 -4 C-18 -4 -21 -5 -22 -7 C-19 -9 -14 -10 -9 -12 C-5 -15 3 -15 8 -11 C13 -7 14 1 10 6 C5 10 -4 9 -9 5 C-11 2 -12 -1 -14 -4 Z" fill="url(#lp-fox-fur)" stroke="#7a3512" stroke-width="1.1"/>' +
            '<path d="M-13 -3 C-9 -1 -4 2 -1 6 C-6 7 -11 3 -13 -3 Z" fill="#fff5d8"/>' +
            '<circle cx="-21.5" cy="-6.8" r="1.6" fill="#2b1912"/>' +
            '<path d="M-11.5 -7.5 Q-9.5 -9.2 -7.5 -7.5" fill="none" stroke="#2b1912" stroke-width="1.2" stroke-linecap="round"/>' +
            '<path d="M-5 -13 Q2 -15 7 -10" fill="none" stroke="#ffe4b5" stroke-width="1" stroke-linecap="round" opacity="0.65"/>' +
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
