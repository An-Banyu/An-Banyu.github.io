(function () {
  'use strict';

  const AMAP_CONFIG_URL = 'https://blogadmin.anbanyu.cn/api/amap/config';
  // AMap JSAPI's secure mode requires the proxy to be mounted at the
  // first-level `/_AMapService` path.
  const AMAP_SERVICE_HOST = 'https://blogadmin.anbanyu.cn/_AMapService';
  const AMAP_SCRIPT_URL = 'https://webapi.amap.com/maps?v=2.0';
  const AMAP_INIT_URL = 'https://jsapi.amap.com/web/init';
  const AMAP_KEY_CACHE_KEY = 'photography:amap-key:v1';
  const AMAP_KEY_TTL_MS = 24 * 60 * 60 * 1000;
  const AMAP_KEY_REFRESH_MS = 6 * 60 * 60 * 1000;
  const AMAP_KEY_TIMEOUT_MS = 8000;
  const AMAP_KEY_RETRY_DELAY_MS = 500;
  const AMAP_INIT_PROBE_TIMEOUT_MS = 4000;
  const AMAP_SCRIPT_TIMEOUT_MS = 12000;
  const AMAP_RENDER_TIMEOUT_MS = 8000;
  const AMAP_TILE_ERROR_FALLBACK_MS = 1800;
  const OSM_TILE_TIMEOUT_MS = 3500;
  const OSM_TILE_ERROR_SWITCH_MS = 1200;
  const LEAFLET_BACKUP_CSS_URL = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
  const LEAFLET_BACKUP_JS_URL = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
  const LEAFLET_LOAD_TIMEOUT_MS = 8000;

  function readData() {
    const node = document.getElementById('photography-data');
    if (!node) return null;
    try {
      const data = JSON.parse(node.textContent || '{}');
      return data && typeof data === 'object' ? data : null;
    } catch (error) {
      console.warn('[photography] invalid page data', error);
      return null;
    }
  }

  function numberInRange(value, min, max) {
    const number = Number(value);
    return Number.isFinite(number) && number >= min && number <= max ? number : null;
  }

  function text(value, fallback) {
    return typeof value === 'string' && value.trim() ? value.trim() : fallback;
  }

  function itemCategory(item) {
    return item && item.category === 'people' ? 'people' : 'world';
  }

  function subpageUrl(data, category) {
    const subpages = data && data.subpages && typeof data.subpages === 'object' ? data.subpages : {};
    if (category === 'people') return text(subpages.people, '/photography/people/');
    return text(subpages.world, '/photography/');
  }

  function sanitizeImageUrl(value) {
    if (typeof value !== 'string') return '';
    const raw = value.trim();
    if (!raw) return '';
    if (raw.startsWith('https://')) return raw;
    if (raw.startsWith('/') && !raw.startsWith('//')) {
      const pathname = window.location && typeof window.location.pathname === 'string' ? window.location.pathname : '';
      if (pathname.startsWith('/__preview/') && !raw.startsWith('/__preview/')) {
        return `/__preview${raw}`;
      }
      return raw;
    }
    return '';
  }

  function resolvePopupThumbnail(item, card) {
    const cardImg = card && typeof card.querySelector === 'function' ? card.querySelector('img') : null;
    const cardSrc = cardImg && typeof cardImg.getAttribute === 'function' ? cardImg.getAttribute('src') : '';
    const primary = sanitizeImageUrl(item && item.thumbnail) || sanitizeImageUrl(cardSrc) || sanitizeImageUrl(item && item.image);
    const fallback = sanitizeImageUrl(item && item.image);
    return {
      src: primary,
      fallback: fallback && fallback !== primary ? fallback : '',
    };
  }

  function renderPopup(item, data, options) {
    const wrapper = document.createElement('div');
    wrapper.className = 'photography-marker-popup';
    const titleText = text(item && item.title, '未命名作品');
    const photoId = String((item && item.id) || '');
    const card = Array.from(document.querySelectorAll('.photography-card[data-photo-id]'))
      .find(candidate => candidate.dataset.photoId === photoId);
    let target = null;
    if (card) {
      const scrollToCard = () => {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.focus({ preventScroll: true });
      };
      target = {
        href: `#${card.id || ''}`,
        label: '查看作品',
        onClick: event => {
          event.preventDefault();
          if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
            Promise.resolve(document.exitFullscreen()).catch(() => {}).finally(scrollToCard);
          } else {
            scrollToCard();
          }
        },
      };
    } else if (photoId) {
      const category = itemCategory(item);
      const label = category === 'people' ? '阅人寰' : '观世界';
      target = {
        href: `${subpageUrl(data, category)}#photography-${encodeURIComponent(photoId)}`,
        label: `前往「${label}」查看`,
        onClick: null,
      };
    }

    const thumbInfo = resolvePopupThumbnail(item, card);
    if (thumbInfo.src) {
      const thumb = document.createElement(target ? 'a' : 'div');
      thumb.className = 'photography-marker-thumb';
      if (target) {
        thumb.href = target.href;
        thumb.setAttribute('aria-label', `${titleText} - ${target.label}`);
        if (target.onClick) thumb.addEventListener('click', target.onClick);
      }
      const img = document.createElement('img');
      img.className = 'photography-marker-thumb-img';
      img.src = thumbInfo.src;
      img.alt = titleText;
      img.decoding = 'async';
      if (item && Number.isInteger(item.thumbnailWidth) && item.thumbnailWidth > 0 && Number.isInteger(item.thumbnailHeight) && item.thumbnailHeight > 0) {
        img.width = item.thumbnailWidth;
        img.height = item.thumbnailHeight;
      }
      const notifyLayout = () => {
        if (options && typeof options.onLayoutChange === 'function') options.onLayoutChange();
      };
      img.addEventListener('load', notifyLayout);
      let triedFallback = false;
      img.addEventListener('error', () => {
        if (!triedFallback && thumbInfo.fallback) {
          triedFallback = true;
          img.src = thumbInfo.fallback;
          return;
        }
        if (typeof thumb.remove === 'function') thumb.remove();
        else if (thumb.parentNode) thumb.parentNode.removeChild(thumb);
        notifyLayout();
      });
      thumb.appendChild(img);
      wrapper.appendChild(thumb);
    }

    const title = document.createElement('div');
    title.className = 'photography-marker-label';
    title.textContent = titleText;
    wrapper.appendChild(title);
    const location = text(item && item.location, '');
    if (location) {
      const locationNode = document.createElement('div');
      locationNode.className = 'photography-marker-location';
      locationNode.textContent = location;
      wrapper.appendChild(locationNode);
    }
    if (target) {
      const link = document.createElement('a');
      link.className = 'photography-marker-link';
      link.href = target.href;
      link.textContent = target.label;
      if (target.onClick) link.addEventListener('click', target.onClick);
      wrapper.appendChild(link);
    }
    return wrapper;
  }

  const tileSources = [
    {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      crs: 'wgs84',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 19,
        subdomains: 'abc',
      },
    },
    {
      url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
      crs: 'wgs84',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 20,
        subdomains: 'abc',
      },
    },
    {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      crs: 'wgs84',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 19,
      },
    },
    {
      url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
      crs: 'wgs84',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 18,
      },
    },
    {
      url: 'https://wprd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&style=7&x={x}&y={y}&z={z}',
      crs: 'gcj02',
      options: {
        attribution: '&copy; AutoNavi',
        maxZoom: 18,
        subdomains: '1234',
      },
    },
  ];

  function outOfChina(lng, lat) {
    return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
  }

  function transformLatitude(x, y) {
    let ret = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    ret += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    ret += (20 * Math.sin(y * Math.PI) + 40 * Math.sin(y / 3 * Math.PI)) * 2 / 3;
    ret += (160 * Math.sin(y / 12 * Math.PI) + 320 * Math.sin(y * Math.PI / 30)) * 2 / 3;
    return ret;
  }

  function transformLongitude(x, y) {
    let ret = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    ret += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    ret += (20 * Math.sin(x * Math.PI) + 40 * Math.sin(x / 3 * Math.PI)) * 2 / 3;
    ret += (150 * Math.sin(x / 12 * Math.PI) + 300 * Math.sin(x / 30 * Math.PI)) * 2 / 3;
    return ret;
  }

  // Source coordinates are GPS/WGS-84. AMap's domestic map uses GCJ-02.
  function toAmapPoint(lat, lng) {
    if (outOfChina(lng, lat)) return [lng, lat];
    const axis = 6378245;
    const eccentricity = 0.006693421622965943;
    const dLat = transformLatitude(lng - 105, lat - 35);
    const dLng = transformLongitude(lng - 105, lat - 35);
    const radLat = lat / 180 * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - eccentricity * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    const adjustedLat = lat + (dLat * 180) / ((axis * (1 - eccentricity)) / (magic * sqrtMagic) * Math.PI);
    const adjustedLng = lng + (dLng * 180) / (axis / sqrtMagic * Math.cos(radLat) * Math.PI);
    return [adjustedLng, adjustedLat];
  }

  function mapSettings(data) {
    const settings = data.map && typeof data.map === 'object' ? data.map : {};
    const center = Array.isArray(settings.center) ? settings.center : [];
    return {
      latitude: numberInRange(center[0], -90, 90) ?? 35.8617,
      longitude: numberInRange(center[1], -180, 180) ?? 104.1954,
      zoom: Number.isFinite(Number(settings.zoom)) ? Math.min(18, Math.max(1, Number(settings.zoom))) : 4,
    };
  }

  function mapItems(data) {
    const source = Array.isArray(data.mapItems)
      ? data.mapItems
      : (Array.isArray(data.items) ? data.items : []);
    return source.filter(item => {
      if (!item || typeof item !== 'object') return false;
      return numberInRange(item.lat, -90, 90) !== null && numberInRange(item.lng, -180, 180) !== null;
    });
  }

  let activeOpenMarker = null;

  function attachCardActions(openMarker) {
    activeOpenMarker = openMarker;
    document.querySelectorAll('.photography-card[data-photo-id]').forEach(card => {
      if (card.dataset.mapClickBound === 'true') return;
      card.dataset.mapClickBound = 'true';
      card.addEventListener('click', event => {
        if (event.target.closest('a')) return;
        const marker = typeof activeOpenMarker === 'function' ? activeOpenMarker(card.dataset.photoId) : null;
        if (marker) marker();
      });
    });
  }

  function focusHashCard(openMarker) {
    const rawHash = window.location.hash || '';
    if (!rawHash.startsWith('#photography-')) return;
    let photoId = '';
    try {
      photoId = decodeURIComponent(rawHash.slice('#photography-'.length));
    } catch {
      return;
    }
    if (!photoId) return;
    const card = Array.from(document.querySelectorAll('.photography-card[data-photo-id]'))
      .find(candidate => candidate.dataset.photoId === photoId);
    if (card) {
      window.requestAnimationFrame(() => {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.focus({ preventScroll: true });
      });
    }
    if (typeof openMarker === 'function') {
      const marker = openMarker(photoId);
      if (marker) marker();
    }
  }

  function guardMapWheel(container) {
    if (container.dataset.wheelGuard === 'true') return;
    // Keep wheel zoom inside the map. AMap renders part of the map in an
    // internal document, so a listener on the map node alone cannot always
    // cancel the page's default scroll. Capture at the document level too.
    const preventPageWheel = event => event.preventDefault();
    container.addEventListener('wheel', preventPageWheel, {
      capture: true,
      passive: false,
    });
    let docWheelBound = false;
    const pageWheelHandler = event => {
      const rect = container.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (inside) preventPageWheel(event);
    };
    const lockPageScroll = () => {
      document.body.classList.add('photography-map-hovering');
      if (!docWheelBound) {
        document.addEventListener('wheel', pageWheelHandler, { capture: true, passive: false });
        docWheelBound = true;
      }
    };
    const unlockPageScroll = () => {
      document.body.classList.remove('photography-map-hovering');
      if (docWheelBound) {
        document.removeEventListener('wheel', pageWheelHandler, true);
        docWheelBound = false;
      }
    };
    const cleanup = () => {
      container.removeEventListener('mouseenter', lockPageScroll);
      container.removeEventListener('mouseleave', unlockPageScroll);
      unlockPageScroll();
    };
    container.addEventListener('mouseenter', lockPageScroll);
    container.addEventListener('mouseleave', unlockPageScroll);
    document.addEventListener('pjax:send', cleanup, { once: true });
    window.addEventListener('pagehide', cleanup, { once: true });
    container.style.overscrollBehavior = 'contain';
    container.dataset.wheelGuard = 'true';
  }

  function resizeActiveMap() {
    const map = window.__photographyMap;
    if (!map) return;
    if (typeof map.resize === 'function') map.resize();
    if (typeof map.invalidateSize === 'function') map.invalidateSize({ pan: false });
  }

  function ensureFullscreenButton(container) {
    if (container.querySelector('.photography-map-fullscreen')) return;
    if (typeof container.__fullscreenCleanup === 'function') {
      container.__fullscreenCleanup();
      container.__fullscreenCleanup = null;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'photography-map-fullscreen';
    button.title = '地图全屏';
    button.setAttribute('aria-label', '地图全屏');
    button.innerHTML = '<span aria-hidden="true">⛶</span>';
    const update = () => {
      const active = document.fullscreenElement === container;
      button.classList.toggle('is-active', active);
      button.title = active ? '退出地图全屏' : '地图全屏';
      button.setAttribute('aria-label', active ? '退出地图全屏' : '地图全屏');
      window.setTimeout(resizeActiveMap, 80);
    };
    button.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement === container) {
          await document.exitFullscreen();
        } else if (typeof container.requestFullscreen === 'function') {
          await container.requestFullscreen();
        }
      } catch (error) {
        console.warn('[photography] fullscreen unavailable', error);
      }
    });
    document.addEventListener('fullscreenchange', update);
    container.__fullscreenCleanup = () => document.removeEventListener('fullscreenchange', update);
    container.appendChild(button);
    update();
  }

  function sleep(ms) {
    return new Promise(resolve => window.setTimeout(resolve, ms));
  }

  function readCachedAmapKey() {
    try {
      const raw = window.localStorage.getItem(AMAP_KEY_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.key !== 'string' || !parsed.key.trim()) return null;
      const age = Date.now() - Number(parsed.savedAt || 0);
      if (!Number.isFinite(age) || age < 0 || age > AMAP_KEY_TTL_MS) {
        window.localStorage.removeItem(AMAP_KEY_CACHE_KEY);
        return null;
      }
      return { key: parsed.key.trim(), stale: age > AMAP_KEY_REFRESH_MS };
    } catch {
      return null;
    }
  }

  function writeCachedAmapKey(key) {
    try {
      window.localStorage.setItem(AMAP_KEY_CACHE_KEY, JSON.stringify({ key, savedAt: Date.now() }));
    } catch {
      // Ignore storage quota or privacy mode errors.
    }
  }

  function clearCachedAmapKey() {
    try {
      window.localStorage.removeItem(AMAP_KEY_CACHE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }

  async function fetchAmapKeyOnce() {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), AMAP_KEY_TIMEOUT_MS) : null;
    try {
      const response = await fetch(AMAP_CONFIG_URL, {
        credentials: 'omit',
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!response.ok) throw new Error(`amap_config_${response.status}`);
      const data = await response.json();
      if (!data || data.ok !== true || typeof data.key !== 'string' || !data.key.trim()) throw new Error('amap_key_missing');
      const key = data.key.trim();
      writeCachedAmapKey(key);
      return key;
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
  }

  async function readAmapKey({ bypassCache = false } = {}) {
    if (!bypassCache) {
      const cached = readCachedAmapKey();
      if (cached) {
        if (cached.stale) fetchAmapKeyOnce().catch(() => {});
        return { key: cached.key, fromCache: true };
      }
    }
    let lastError;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return { key: await fetchAmapKeyOnce(), fromCache: false };
      } catch (error) {
        lastError = error;
        if (attempt === 0) await sleep(AMAP_KEY_RETRY_DELAY_MS);
      }
    }
    throw lastError;
  }

  async function probeAmapInit(key) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), AMAP_INIT_PROBE_TIMEOUT_MS) : null;
    try {
      // AMap JSAPI v2.0 requires `jsapi.amap.com/web/init` to resolve its
      // vector tile/style manifest before fetching any base-map tiles. Under
      // proxy or overseas networks where `jsapi.amap.com` closes TLS, AMap
      // still mounts markers over a blank canvas and emits `complete`.
      // Probing `/web/init` first lets us fall back immediately without
      // downloading the 1 MB SDK or leaving a blank map.
      const response = await fetch(`${AMAP_INIT_URL}?key=${encodeURIComponent(key)}`, {
        credentials: 'omit',
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!response.ok) {
        const error = new Error(`amap_init_http_${response.status}`);
        error.code = 'amap_init_unreachable';
        throw error;
      }
      const payload = await response.json();
      if (payload && payload.status === '0') {
        const error = new Error(`amap_init_${payload.info || payload.infocode || 'invalid_key'}`);
        error.code = 'amap_init_invalid_key';
        throw error;
      }
      if (!payload || typeof payload.tile !== 'string' || !payload.tile.trim() || typeof payload.style !== 'string' || !payload.style.trim()) {
        const error = new Error('amap_init_manifest_invalid');
        error.code = 'amap_init_unreachable';
        throw error;
      }
      return payload;
    } catch (error) {
      if (error && (error.code === 'amap_init_invalid_key' || error.code === 'amap_init_unreachable')) throw error;
      const wrapped = new Error('amap_init_unreachable');
      wrapped.code = 'amap_init_unreachable';
      throw wrapped;
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
  }

  function hasAmapBaseMapConfig(amap) {
    try {
      const cfg = amap && typeof amap.getConfig === 'function' ? amap.getConfig() : null;
      return Boolean(
        cfg
        && typeof cfg.tileVersion === 'string' && cfg.tileVersion.trim()
        && typeof cfg.styleVersion === 'string' && cfg.styleVersion.trim()
      );
    } catch {
      return false;
    }
  }

  function ensureLeafletLoaded() {
    if (window.L && typeof window.L.map === 'function') return Promise.resolve(window.L);
    if (!document.querySelector('link[href*="leaflet@1.9.4/dist/leaflet.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_BACKUP_CSS_URL;
      link.crossOrigin = '';
      document.head.appendChild(link);
    }
    return new Promise(resolve => {
      const script = document.createElement('script');
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(window.L && typeof window.L.map === 'function' ? window.L : null);
      };
      script.async = true;
      script.crossOrigin = '';
      script.src = LEAFLET_BACKUP_JS_URL;
      script.onload = finish;
      script.onerror = finish;
      document.head.appendChild(script);
      const timer = window.setTimeout(finish, LEAFLET_LOAD_TIMEOUT_MS);
    });
  }

  function loadAmapScript(key) {
    if (window.AMap && typeof window.AMap.Map === 'function') return Promise.resolve(window.AMap);
    window._AMapSecurityConfig = { serviceHost: AMAP_SERVICE_HOST };
    return new Promise((resolve, reject) => {
      const callbackName = `__photographyAmapReady_${Date.now()}_${Math.random().toString(16).slice(2)}`;
      const script = document.createElement('script');
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        delete window[callbackName];
        script.remove();
        if (error) reject(error); else resolve(window.AMap);
      };
      window[callbackName] = () => finish(null);
      script.async = true;
      script.src = `${AMAP_SCRIPT_URL}&key=${encodeURIComponent(key)}&callback=${encodeURIComponent(callbackName)}`;
      script.onerror = () => finish(new Error('amap_script_failed'));
      document.head.appendChild(script);
      const timer = window.setTimeout(() => finish(new Error('amap_script_timeout')), AMAP_SCRIPT_TIMEOUT_MS);
    });
  }

  function addAmapMarkers(amap, map, data) {
    const markers = new Map();
    const openers = new Map();
    mapItems(data).forEach(item => {
      const point = toAmapPoint(Number(item.lat), Number(item.lng));
      const marker = new amap.Marker({ position: point, title: text(item.title, '未命名作品') });
      marker.setMap(map);
      let infoWindow = null;
      const openInfoWindow = () => {
        if (!infoWindow) {
          infoWindow = new amap.InfoWindow({
            content: renderPopup(item, data),
            offset: new amap.Pixel(0, -28),
            closeWhenClickMap: true,
          });
        }
        infoWindow.open(map, marker.getPosition());
      };
      marker.on('click', openInfoWindow);
      if (item.id !== undefined && item.id !== null) {
        const photoId = String(item.id);
        markers.set(photoId, marker);
        openers.set(photoId, openInfoWindow);
      }
    });
    const openMarker = photoId => {
      const marker = markers.get(photoId);
      const openInfoWindow = openers.get(photoId);
      if (!marker || typeof openInfoWindow !== 'function') return null;
      return () => {
        const point = marker.getPosition();
        map.setZoomAndCenter(Math.max(map.getZoom(), 8), [point.lng, point.lat]);
        openInfoWindow();
      };
    };
    attachCardActions(openMarker);
    focusHashCard(openMarker);
    return markers;
  }

  async function initAmap(container, data) {
    let { key, fromCache } = await readAmapKey();
    try {
      await probeAmapInit(key);
    } catch (error) {
      if (error && error.code === 'amap_init_invalid_key' && fromCache) {
        clearCachedAmapKey();
        ({ key } = await readAmapKey({ bypassCache: true }));
        fromCache = false;
        await probeAmapInit(key);
      } else {
        throw error;
      }
    }
    let amap;
    try {
      amap = await loadAmapScript(key);
    } catch (error) {
      if (!fromCache) throw error;
      clearCachedAmapKey();
      ({ key } = await readAmapKey({ bypassCache: true }));
      await probeAmapInit(key);
      amap = await loadAmapScript(key);
    }
    const settings = mapSettings(data);
    const center = toAmapPoint(settings.latitude, settings.longitude);
    const map = new amap.Map(container, {
      center,
      zoom: settings.zoom,
      resizeEnable: true,
      scrollWheel: true,
      zooms: [1, 20],
      viewMode: '2D',
    });
    if (typeof amap.plugin === 'function' && typeof amap.ToolBar === 'function') {
      amap.plugin(['AMap.ToolBar'], () => map.addControl(new amap.ToolBar({ position: 'LT' })));
    }
    addAmapMarkers(amap, map, data);
    container.dataset.initialized = 'true';
    container.dataset.mapProvider = 'amap';
    window.requestAnimationFrame(() => map.resize());
    window.setTimeout(() => map.resize(), 250);
    window.__photographyMap = map;

    // Watchdog: AMap v2.0 emits `complete` before vector tiles finish loading
    // (even when tile auth fails and leaves a blank canvas). In WebGL mode,
    // wait for `firstPaint` (emitted only after tiles actually render) and
    // react promptly to `TileDecodeError`.
    if (typeof map.on === 'function') {
      let painted = false;
      let completeFired = false;
      let fallenBack = false;
      let tileErrorTimer = null;
      const cancelTimers = () => {
        window.clearTimeout(watchdog);
        if (tileErrorTimer !== null) {
          window.clearTimeout(tileErrorTimer);
          tileErrorTimer = null;
        }
      };
      const markPainted = () => {
        if (painted || fallenBack) return;
        painted = true;
        cancelTimers();
      };
      const fallbackToLeaflet = reason => {
        if (painted || fallenBack || container.dataset.mapProvider !== 'amap') return;
        fallenBack = true;
        cancelTimers();
        console.warn(`[photography] AMap base map failed (${reason}), falling back to Leaflet`);
        try {
          if (typeof map.destroy === 'function') map.destroy();
        } catch {
          // Ignore teardown errors before fallback.
        }
        container.classList.remove('amap-container');
        delete container.dataset.initialized;
        delete container.dataset.mapProvider;
        void initLeaflet(container, data);
      };
      const watchdog = window.setTimeout(() => {
        if (completeFired && map.baseRender === 'd' && hasAmapBaseMapConfig(amap)) {
          markPainted();
          return;
        }
        fallbackToLeaflet('render_timeout');
      }, AMAP_RENDER_TIMEOUT_MS);
      map.on('firstPaint', () => {
        if (hasAmapBaseMapConfig(amap)) markPainted();
      });
      map.on('complete', () => {
        completeFired = true;
        if (map.baseRender === 'd' && hasAmapBaseMapConfig(amap)) {
          markPainted();
        }
      });
      map.on('TileDecodeError', () => {
        if (painted || fallenBack || tileErrorTimer !== null) return;
        tileErrorTimer = window.setTimeout(() => {
          tileErrorTimer = null;
          fallbackToLeaflet('tile_decode_error');
        }, AMAP_TILE_ERROR_FALLBACK_MS);
      });
    }
    return map;
  }

  function toLeafletCoords(lat, lng, crs) {
    if (crs === 'gcj02') {
      const [gcjLng, gcjLat] = toAmapPoint(lat, lng);
      return [gcjLat, gcjLng];
    }
    return [lat, lng];
  }

  async function initLeaflet(container, data) {
    const L = await ensureLeafletLoaded();
    if (container.dataset.initialized === 'true') return window.__photographyMap || null;
    if (!L || typeof L.map !== 'function') {
      let fallback = container.querySelector('.photography-map-fallback');
      if (!fallback) {
        fallback = document.createElement('p');
        fallback.className = 'photography-map-fallback';
        container.replaceChildren(fallback);
      }
      fallback.textContent = '地图暂时无法加载，作品列表仍可正常浏览。';
      return null;
    }
    container.classList.remove('amap-container');
    container.replaceChildren();
    ensureFullscreenButton(container);
    const settings = mapSettings(data);
    const map = L.map(container, { scrollWheelZoom: true, attributionControl: false }).setView([settings.latitude, settings.longitude], settings.zoom);
    const markers = new Map();
    const markerEntries = [];
    mapItems(data).forEach(item => {
      const lat = Number(item.lat);
      const lng = Number(item.lng);
      const marker = L.marker([lat, lng]).addTo(map);
      marker.bindPopup(() => renderPopup(item, data, {
        onLayoutChange: () => {
          const popup = typeof marker.getPopup === 'function' ? marker.getPopup() : null;
          const isOpen = typeof marker.isPopupOpen === 'function' ? marker.isPopupOpen() : false;
          if (popup && isOpen && typeof popup.update === 'function') popup.update();
        },
      }), { maxWidth: 260, minWidth: 168 });
      markerEntries.push({ marker, lat, lng });
      if (item.id !== undefined && item.id !== null) markers.set(String(item.id), marker);
    });
    let activeCrs = 'wgs84';
    const syncCoordinates = nextCrs => {
      const targetCrs = nextCrs === 'gcj02' ? 'gcj02' : 'wgs84';
      if (targetCrs === activeCrs) return;
      activeCrs = targetCrs;
      markerEntries.forEach(entry => {
        entry.marker.setLatLng(toLeafletCoords(entry.lat, entry.lng, activeCrs));
      });
      map.setView(toLeafletCoords(settings.latitude, settings.longitude, activeCrs), map.getZoom(), { animate: false });
    };
    let activeTileLayer = null;
    let tileSourceIndex = -1;
    let tileSourceTimer = null;
    const mountTileSource = index => {
      const source = tileSources[index];
      if (!source) return;
      if (tileSourceTimer) window.clearTimeout(tileSourceTimer);
      if (activeTileLayer) map.removeLayer(activeTileLayer);
      tileSourceIndex = index;
      syncCoordinates(source.crs);
      let loadedTile = false;
      const layer = L.tileLayer(source.url, source.options);
      layer.on('tileload', () => {
        loadedTile = true;
        if (tileSourceTimer) {
          window.clearTimeout(tileSourceTimer);
          tileSourceTimer = null;
        }
      });
      layer.on('tileerror', () => {
        if (loadedTile || tileSourceIndex !== index) return;
        if (tileSourceTimer) window.clearTimeout(tileSourceTimer);
        tileSourceTimer = window.setTimeout(() => {
          tileSourceTimer = null;
          mountTileSource(index + 1);
        }, OSM_TILE_ERROR_SWITCH_MS);
      });
      activeTileLayer = layer.addTo(map);
      tileSourceTimer = window.setTimeout(() => {
        tileSourceTimer = null;
        if (!loadedTile && tileSourceIndex === index) mountTileSource(index + 1);
      }, OSM_TILE_TIMEOUT_MS);
    };
    mountTileSource(0);
    const openMarker = photoId => {
      const marker = markers.get(photoId);
      if (!marker) return null;
      return () => {
        map.setView(marker.getLatLng(), Math.max(map.getZoom(), 8));
        marker.openPopup();
      };
    };
    attachCardActions(openMarker);
    focusHashCard(openMarker);
    container.dataset.initialized = 'true';
    container.dataset.mapProvider = 'osm';
    window.requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    window.setTimeout(() => map.invalidateSize({ pan: false }), 250);
    window.__photographyMap = map;
    return map;
  }

  async function initPhotography() {
    const container = document.getElementById('photography-map');
    if (!container || container.dataset.initialized === 'true') return;
    guardMapWheel(container);
    ensureFullscreenButton(container);
    const data = readData() || {};
    const fallback = container.querySelector('.photography-map-fallback');
    try {
      await initAmap(container, data);
      if (fallback) fallback.remove();
      return;
    } catch (error) {
      console.warn('[photography] AMap unavailable, using OSM fallback', error);
    }
    await initLeaflet(container, data);
  }

  document.addEventListener('DOMContentLoaded', initPhotography);
  document.addEventListener('pjax:complete', initPhotography);
})();
