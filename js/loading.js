(function () {
  'use strict';
  var KEY = 'anbanyu.loader.lastShown.v2';
  var COOLDOWN = 60000;
  var MIN_DISPLAY = 1200;
  var FADE_DURATION = 320;
  var SCENE_URL = '/media/loading-night-scene.svg?v=20261130-3';

  var existingWrapper = document.getElementById('loader-wrapper');
  var preActivated = Boolean(existingWrapper && existingWrapper.dataset && existingWrapper.dataset.loaderActive === '1');
  var shownAt = preActivated && existingWrapper.dataset.loaderStarted
    ? (Number(existingWrapper.dataset.loaderStarted) || performance.now())
    : performance.now();
  var now = Date.now();
  var lastShown = 0;

  if (!preActivated) {
    try { lastShown = Number(localStorage.getItem(KEY)) || 0; } catch (_) {}
    var isPreview = typeof location === 'object' && location.pathname && location.pathname.indexOf('/__preview/') === 0;
    if (isPreview || document.readyState === 'complete' || (lastShown > 0 && now >= lastShown && now - lastShown < COOLDOWN)) {
      if (existingWrapper) existingWrapper.remove();
      return;
    }
    try { localStorage.setItem(KEY, String(now)); } catch (_) {}
  }

  var reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wrapper = existingWrapper || document.createElement('div');
  if (!existingWrapper) {
    wrapper.id = 'loader-wrapper';
    wrapper.setAttribute('role', 'status');
    wrapper.setAttribute('aria-label', '页面加载中');
    wrapper.setAttribute('aria-live', 'polite');
    wrapper.innerHTML =
      '<div class="loader-stage">' +
        '<div class="loader-bg"></div>' +
        '<div class="loader-wash"></div>' +
        '<div class="loader-milkyway"></div>' +
        '<div class="loader-stars" aria-hidden="true">' +
          '<span class="loader-shooting-star"><span class="loader-shooting-star-head"></span></span>' +
        '</div>' +
        '<div class="loader-scene-wrap" aria-hidden="true">' +
          '<div class="loader-moon">' +
            '<svg viewBox="0 0 180 180" aria-hidden="true">' +
              '<path d="M97.5 63 A27 27 0 1 0 115.5 109 A23 23 0 1 1 97.5 63 Z" fill="#fffbe6"/>' +
            '</svg>' +
          '</div>' +
          '<img id="loader-scene-img" class="loader-scene-img" alt="" loading="eager" decoding="async" fetchpriority="high">' +
        '</div>' +
      '</div>' +
      '<div class="loading-text">loading...</div>';
    if (document.body) document.body.appendChild(wrapper);
  }

  function blockPointerEvent(event) {
    if (wrapper.classList && wrapper.classList.contains('loaded')) return;
    if (typeof event.preventDefault === 'function') event.preventDefault();
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
  }

  if (!wrapper.dataset || wrapper.dataset.loaderBlockerBound !== '1') {
    ['click', 'mousedown', 'pointerdown', 'touchstart', 'auxclick'].forEach(function (type) {
      wrapper.addEventListener(type, blockPointerEvent);
    });
    if (wrapper.dataset) wrapper.dataset.loaderBlockerBound = '1';
  }

  var sceneImg = (typeof wrapper.querySelector === 'function' ? wrapper.querySelector('#loader-scene-img') : null)
    || (typeof document.getElementById === 'function' ? document.getElementById('loader-scene-img') : null);

  if (!reduced && sceneImg) {
    var markReady = function () {
      if (sceneImg.classList) sceneImg.classList.add('is-ready');
    };
    if (!sceneImg.getAttribute('src')) {
      sceneImg.addEventListener('load', markReady, { once: true });
      sceneImg.fetchPriority = 'high';
      sceneImg.setAttribute('fetchpriority', 'high');
      sceneImg.src = SCENE_URL;
    }
    if (sceneImg.complete && sceneImg.naturalWidth > 0) {
      markReady();
    }
  }

  var ending = false;
  var removed = false;
  var finishTimer;
  var minimumTimer;
  var deadline = setTimeout(finish, 3500);

  function remove() {
    if (removed) return;
    removed = true;
    clearTimeout(deadline);
    clearTimeout(finishTimer);
    clearTimeout(minimumTimer);
    wrapper.remove();
    window.removeEventListener('load', finish);
    if (typeof document.removeEventListener === 'function') {
      document.removeEventListener('DOMContentLoaded', finish);
    }
  }

  function finish() {
    if (ending || removed) return;
    var remaining = MIN_DISPLAY - (performance.now() - shownAt);
    if (!reduced && remaining > 0) {
      clearTimeout(minimumTimer);
      minimumTimer = setTimeout(finish, remaining);
      return;
    }
    ending = true;
    wrapper.classList.add('finishing');
    wrapper.classList.add('loaded');
    if (reduced) {
      remove();
      return;
    }
    finishTimer = setTimeout(remove, FADE_DURATION);
  }

  window.addEventListener('load', finish, { once: true });
  window.addEventListener('pagehide', remove, { once: true });
  if (typeof document.addEventListener === 'function') {
    if (document.readyState === 'interactive' || document.readyState === 'complete') finish();
    else document.addEventListener('DOMContentLoaded', finish, { once: true });
  } else if (document.readyState === 'complete') {
    finish();
  }
})();
