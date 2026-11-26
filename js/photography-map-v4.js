(function () {
  'use strict';

  const AMAP_CONFIG_URL = 'https://blogadmin.anbanyu.cn/api/amap/config';
  // AMap JSAPI's secure mode requires the proxy to be mounted at the
  // first-level `/_AMapService` path.
  const AMAP_SERVICE_HOST = 'https://blogadmin.anbanyu.cn/_AMapService';
  const AMAP_SCRIPT_URL = 'https://webapi.amap.com/maps?v=2.0';
  const AMAP_KEY_CACHE_KEY = 'photography:amap-key:v1';
  const AMAP_KEY_TTL_MS = 24 * 60 * 60 * 1000;
  const AMAP_KEY_REFRESH_MS = 6 * 60 * 60 * 1000;
  const AMAP_KEY_TIMEOUT_MS = 8000;
  const AMAP_KEY_RETRY_DELAY_MS = 500;
  const AMAP_SCRIPT_TIMEOUT_MS = 12000;
  const AMAP_RENDER_TIMEOUT_MS = 8000;
  const OSM_TILE_TIMEOUT_MS = 3500;
  const OSM_TILE_ERROR_SWITCH_MS = 1200;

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

  function renderPopup(item, data) {
    const wrapper = document.createElement('div');
    wrapper.className = 'photography-marker-popup';
    const title = document.createElement('div');
    title.className = 'photography-marker-label';
    title.textContent = text(item.title, '未命名作品');
    wrapper.appendChild(title);
    const location = text(item.location, '');
    if (location) {
      const locationNode = document.createElement('div');
      locationNode.textContent = location;
      wrapper.appendChild(locationNode);
    }
    const photoId = String(item.id || '');
    const card = Array.from(document.querySelectorAll('.photography-card[data-photo-id]'))
      .find(candidate => candidate.dataset.photoId === photoId);
    if (card) {
      const link = document.createElement('a');
      link.href = `#${card.id || ''}`;
      link.textContent = '查看作品';
      link.addEventListener('click', event => {
        event.preventDefault();
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.focus({ preventScroll: true });
      });
      wrapper.appendChild(link);
    } else if (photoId) {
      const category = itemCategory(item);
      const label = category === 'people' ? '阅人寰' : '观世界';
      const link = document.createElement('a');
      link.href = `${subpageUrl(data, category)}#photography-${encodeURIComponent(photoId)}`;
      link.textContent = `前往「${label}」查看`;
      wrapper.appendChild(link);
    }
    return wrapper;
  }

  const tileSources = [
    {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 19,
        subdomains: 'abc',
      },
    },
    {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 19,
      },
    },
    {
      url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 20,
        subdomains: 'abc',
      },
    },
    {
      url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 18,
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
    const pageWheelHandler = event => {
      const rect = container.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (inside) preventPageWheel(event);
    };
    document.addEventListener('wheel', pageWheelHandler, {
      capture: true,
      passive: false,
    });
    const lockPageScroll = () => document.body.classList.add('photography-map-hovering');
    const unlockPageScroll = () => document.body.classList.remove('photography-map-hovering');
    const cleanup = () => {
      document.removeEventListener('wheel', pageWheelHandler, true);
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
    const windows = new Map();
    mapItems(data).forEach(item => {
      const point = toAmapPoint(Number(item.lat), Number(item.lng));
      const marker = new amap.Marker({ position: point, title: text(item.title, '未命名作品') });
      marker.setMap(map);
      const infoWindow = new amap.InfoWindow({ content: renderPopup(item, data), offset: new amap.Pixel(0, -28), closeWhenClickMap: true });
      marker.on('click', () => infoWindow.open(map, marker.getPosition()));
      if (item.id !== undefined && item.id !== null) {
        markers.set(String(item.id), marker);
        windows.set(String(item.id), infoWindow);
      }
    });
    const openMarker = photoId => {
      const marker = markers.get(photoId);
      if (!marker) return null;
      return () => {
        const point = marker.getPosition();
        map.setZoomAndCenter(Math.max(map.getZoom(), 8), [point.lng, point.lat]);
        windows.get(photoId)?.open(map, point);
      };
    };
    attachCardActions(openMarker);
    focusHashCard(openMarker);
    return markers;
  }

  async function initAmap(container, data) {
    let { key, fromCache } = await readAmapKey();
    let amap;
    try {
      amap = await loadAmapScript(key);
    } catch (error) {
      if (!fromCache) throw error;
      clearCachedAmapKey();
      ({ key } = await readAmapKey({ bypassCache: true }));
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

    // Watchdog: if AMap JS loaded but tiles/rendering stall (e.g. overseas or
    // restricted network), tear down AMap and fall back to Leaflet + OSM.
    if (typeof map.on === 'function') {
      let completed = false;
      const watchdog = window.setTimeout(() => {
        if (completed || container.dataset.mapProvider !== 'amap') return;
        console.warn('[photography] AMap render timed out, falling back to OSM');
        try {
          if (typeof map.destroy === 'function') map.destroy();
        } catch {
          // Ignore teardown errors before fallback.
        }
        delete container.dataset.initialized;
        delete container.dataset.mapProvider;
        initLeaflet(container, data);
      }, AMAP_RENDER_TIMEOUT_MS);
      map.on('complete', () => {
        completed = true;
        window.clearTimeout(watchdog);
      });
    }
    return map;
  }

  function initLeaflet(container, data) {
    if (!window.L || typeof window.L.map !== 'function') {
      const fallback = container.querySelector('.photography-map-fallback');
      if (fallback) fallback.textContent = '地图暂时无法加载，作品列表仍可正常浏览。';
      return null;
    }
    container.replaceChildren();
    ensureFullscreenButton(container);
    const settings = mapSettings(data);
    const map = window.L.map(container, { scrollWheelZoom: true, attributionControl: false }).setView([settings.latitude, settings.longitude], settings.zoom);
    let activeTileLayer = null;
    let tileSourceIndex = -1;
    let tileSourceTimer = null;
    const mountTileSource = index => {
      const source = tileSources[index];
      if (!source) return;
      if (tileSourceTimer) window.clearTimeout(tileSourceTimer);
      if (activeTileLayer) map.removeLayer(activeTileLayer);
      tileSourceIndex = index;
      let loadedTile = false;
      const layer = window.L.tileLayer(source.url, source.options);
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
    const markers = new Map();
    mapItems(data).forEach(item => {
      const marker = window.L.marker([Number(item.lat), Number(item.lng)]).addTo(map);
      marker.bindPopup(renderPopup(item, data));
      if (item.id !== undefined && item.id !== null) markers.set(String(item.id), marker);
    });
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
    initLeaflet(container, data);
  }

  document.addEventListener('DOMContentLoaded', initPhotography);
  document.addEventListener('pjax:complete', initPhotography);
})();
