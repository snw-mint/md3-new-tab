import { WallpaperProvider, WallpaperCacheQueue } from '../shared/types';
import { globalState, getWallpaperCache } from '../shared/state';
import { t } from '../shared/i18n';

export const WALLPAPER_DB_NAME = 'MD3NewTabDB';
const WALLPAPER_DB_VERSION = 1;
export const WALLPAPER_STORE_NAME = 'wallpapers';
const WALLPAPER_PAUSED_KEY = 'ent_wallpaper_video_paused';
const LOW_BATTERY_THRESHOLD = 0.3;
const LOOP_FADE_SECONDS = 0.8;
const LOOP_FADE_MS = LOOP_FADE_SECONDS * 1000;

interface BatteryStatusManager extends EventTarget {
  charging: boolean;
  level: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;
let currentWallpaperObjectUrl: string | null = null;
let videoVisibilityBound = false;
let i18nControlBound = false;
let batteryMonitorPromise: Promise<void> | null = null;
let batteryLowActive = false;
let batteryOverrideInSession = false;
let activeVideoEl: HTMLVideoElement | null = null;
let standbyVideoEl: HTMLVideoElement | null = null;
let crossfadeInProgress = false;
let crossfadeCleanupTimer: ReturnType<typeof setTimeout> | null = null;

export function isVideoBlob(blob: Blob | null): boolean {
  return Boolean(blob && blob.type.startsWith('video/'));
}

function isUserVideoPaused(): boolean {
  return localStorage.getItem(WALLPAPER_PAUSED_KEY) === 'true';
}

function isBatteryAutoPauseEnabled(): boolean {
  return Boolean(globalState.current.wallpaperPauseOnLowBattery);
}

function isBatteryPauseActive(): boolean {
  return isBatteryAutoPauseEnabled() && batteryLowActive && !batteryOverrideInSession;
}

function isPlaybackEffectivelyPaused(): boolean {
  return isUserVideoPaused() || isBatteryPauseActive();
}

function shouldPauseVideo(): boolean {
  return document.hidden || globalState.current.disableAnimations || isPlaybackEffectivelyPaused();
}

export function updateVideoPlaybackControl(): void {
  const button = document.getElementById('wallpaperPlaybackControl') as HTMLButtonElement | null;
  if (!button) return;

  const paused = isPlaybackEffectivelyPaused();
  const labelText = paused
    ? t('playLiveWallpaperLabel', 'Play wallpaper')
    : t('pauseLiveWallpaperLabel', 'Pause wallpaper');

  button.setAttribute('aria-label', labelText);
  button.setAttribute('data-paused', String(paused));

  const useEl = button.querySelector('use');
  if (useEl) {
    useEl.setAttribute('href', paused ? '#icon-play' : '#icon-pause');
  }

  const labelEl = button.querySelector('.wallpaper-playback-label');
  if (labelEl) {
    labelEl.textContent = labelText;
  }
}

function removeVideoPlaybackControl(): void {
  document.getElementById('wallpaperPlaybackControl')?.remove();
}

function ensureVideoPlaybackControl(): void {
  let button = document.getElementById('wallpaperPlaybackControl') as HTMLButtonElement | null;
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.id = 'wallpaperPlaybackControl';
    button.className = 'wallpaper-playback-control';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const useEl = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    useEl.setAttribute('href', '#icon-pause');
    svg.appendChild(useEl);

    const label = document.createElement('span');
    label.className = 'wallpaper-playback-label';

    button.appendChild(svg);
    button.appendChild(label);

    button.addEventListener('click', () => {
      if (isPlaybackEffectivelyPaused()) {
        localStorage.setItem(WALLPAPER_PAUSED_KEY, 'false');
        if (batteryLowActive) {
          batteryOverrideInSession = true;
        }
      } else {
        localStorage.setItem(WALLPAPER_PAUSED_KEY, 'true');
      }
      syncVideoPlaybackState();
    });

    document.body.appendChild(button);
  }

  if (!i18nControlBound) {
    i18nControlBound = true;
    document.addEventListener('i18nReady', updateVideoPlaybackControl);
  }

  updateVideoPlaybackControl();
}

function initBatteryMonitor(): Promise<void> {
  if (batteryMonitorPromise) return batteryMonitorPromise;
  const getBattery = (navigator as Navigator & { getBattery?: () => Promise<BatteryStatusManager> }).getBattery;
  if (typeof getBattery !== 'function') {
    batteryMonitorPromise = Promise.resolve();
    return batteryMonitorPromise;
  }

  batteryMonitorPromise = getBattery
    .call(navigator)
    .then((battery) => {
      const syncBatteryState = () => {
        batteryLowActive = battery.level <= LOW_BATTERY_THRESHOLD && !battery.charging;
        if (!batteryLowActive) {
          batteryOverrideInSession = false;
        }
        syncVideoPlaybackState();
      };

      syncBatteryState();
      battery.addEventListener('levelchange', syncBatteryState);
      battery.addEventListener('chargingchange', syncBatteryState);
    })
    .catch(() => {});

  return batteryMonitorPromise;
}

export function syncVideoPlaybackState(): void {
  if (!activeVideoEl) return;

  if (shouldPauseVideo()) {
    activeVideoEl.pause();
    standbyVideoEl?.pause();
  } else {
    activeVideoEl.play().catch(() => {});
    if (crossfadeInProgress) {
      standbyVideoEl?.play().catch(() => {});
    }
  }

  updateVideoPlaybackControl();
}

export function setBatteryAutoPauseEnabled(enabled: boolean): void {
  batteryOverrideInSession = false;
  if (enabled) {
    initBatteryMonitor().then(() => {
      syncVideoPlaybackState();
    });
  } else {
    syncVideoPlaybackState();
  }
}

export function syncWallpaperVideoState(isVideo: boolean): void {
  const activeVideo = globalState.current.wallpaperEnabled && isVideo;
  if (globalState.current.wallpaperIsVideo !== activeVideo) {
    globalState.current.wallpaperIsVideo = activeVideo;
  }
  if (activeVideo && globalState.current.colorFromWallpaper) {
    globalState.current.colorFromWallpaper = false;
  }
}

function clearCrossfadeTimer(): void {
  if (crossfadeCleanupTimer !== null) {
    clearTimeout(crossfadeCleanupTimer);
    crossfadeCleanupTimer = null;
  }
  crossfadeInProgress = false;
}

function disposeVideoElement(video: HTMLVideoElement | null): void {
  if (!video) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
}

export function removeVideoWallpaper(): void {
  clearCrossfadeTimer();
  disposeVideoElement(activeVideoEl);
  disposeVideoElement(standbyVideoEl);
  activeVideoEl = null;
  standbyVideoEl = null;
  document.querySelectorAll('.wallpaper-video-layer').forEach((el) => el.remove());
  removeVideoPlaybackControl();
  document.body?.removeAttribute('data-wallpaper-video');
}

function bindVideoVisibility(): void {
  if (videoVisibilityBound) return;
  videoVisibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    syncVideoPlaybackState();
  });
}

function createVideoLayer(id: string): HTMLVideoElement {
  const video = document.createElement('video');
  video.id = id;
  video.className = 'wallpaper-video-layer';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  return video;
}

function triggerLoopCrossfade(): void {
  if (crossfadeInProgress || !activeVideoEl || !standbyVideoEl || shouldPauseVideo()) return;

  const outgoing = activeVideoEl;
  const incoming = standbyVideoEl;

  if (incoming.readyState < 2) {
    outgoing.currentTime = 0;
    outgoing.play().catch(() => {});
    return;
  }

  crossfadeInProgress = true;
  incoming.currentTime = 0;
  outgoing.classList.remove('is-top');
  incoming.classList.add('is-top');
  incoming.play().catch(() => {});

  requestAnimationFrame(() => {
    incoming.classList.add('visible');
  });

  crossfadeCleanupTimer = setTimeout(() => {
    outgoing.pause();
    outgoing.classList.remove('visible', 'is-top');
    outgoing.currentTime = 0;
    activeVideoEl = incoming;
    standbyVideoEl = outgoing;
    crossfadeInProgress = false;
    crossfadeCleanupTimer = null;
  }, LOOP_FADE_MS + 60);
}

function bindVideoLoopEvents(video: HTMLVideoElement): void {
  video.addEventListener('timeupdate', () => {
    if (video !== activeVideoEl || crossfadeInProgress) return;
    if (!Number.isFinite(video.duration) || video.duration <= LOOP_FADE_SECONDS * 2) return;
    const remaining = video.duration - video.currentTime;
    if (remaining <= LOOP_FADE_SECONDS) {
      triggerLoopCrossfade();
    }
  });

  video.addEventListener('ended', () => {
    if (video !== activeVideoEl) return;
    if (!crossfadeInProgress) {
      triggerLoopCrossfade();
    }
  });
}

export function applyVideoWallpaper(
  url: string,
  overlay: number,
  provider: WallpaperProvider,
  inverted: boolean = false,
): void {
  const wallpaperLayer = document.getElementById('wallpaperLayer');
  if (wallpaperLayer) {
    wallpaperLayer.style.backgroundImage = 'none';
  }

  const needsNewElements = !activeVideoEl || !standbyVideoEl || !activeVideoEl.isConnected || !standbyVideoEl.isConnected;
  const urlChanged = activeVideoEl?.src !== url;

  if (needsNewElements) {
    clearCrossfadeTimer();
    document.querySelectorAll('.wallpaper-video-layer').forEach((el) => el.remove());

    activeVideoEl = createVideoLayer('wallpaperVideo');
    standbyVideoEl = createVideoLayer('wallpaperVideoStandby');
    bindVideoLoopEvents(activeVideoEl);
    bindVideoLoopEvents(standbyVideoEl);

    if (wallpaperLayer) {
      wallpaperLayer.insertAdjacentElement('beforebegin', standbyVideoEl);
      wallpaperLayer.insertAdjacentElement('beforebegin', activeVideoEl);
    } else {
      document.body.prepend(standbyVideoEl);
      document.body.prepend(activeVideoEl);
    }
  }

  const primary = activeVideoEl!;
  const secondary = standbyVideoEl!;

  primary.autoplay = !shouldPauseVideo();
  secondary.autoplay = false;

  const revealVideo = () => {
    requestAnimationFrame(() => {
      primary.classList.add('visible', 'is-top');
    });
  };

  if (urlChanged) {
    clearCrossfadeTimer();
    primary.classList.remove('visible', 'is-top');
    secondary.classList.remove('visible', 'is-top');
    secondary.pause();

    primary.addEventListener('loadeddata', revealVideo, { once: true });
    primary.src = url;
    secondary.src = url;
    setTrackedWallpaperObjectUrl(url);
  } else if (primary.readyState >= 2) {
    revealVideo();
  }

  bindVideoVisibility();
  ensureVideoPlaybackControl();
  document.body.classList.add('has-wallpaper');
  document.body.setAttribute('data-wallpaper-video', 'true');
  updateOverlay(overlay, true, inverted);
  syncWallpaperVideoState(true);

  if (isBatteryAutoPauseEnabled()) {
    initBatteryMonitor();
  }
  syncVideoPlaybackState();

  if (provider !== 'upload') {
    showCredits(provider);
  } else {
    hideCredits();
  }
}

export function setTrackedWallpaperObjectUrl(nextUrl: string | null): void {
  if (currentWallpaperObjectUrl && currentWallpaperObjectUrl !== nextUrl) {
    URL.revokeObjectURL(currentWallpaperObjectUrl);
  }
  currentWallpaperObjectUrl = nextUrl && nextUrl.startsWith('blob:') ? nextUrl : null;
}

export function openWallpaperDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(WALLPAPER_DB_NAME, WALLPAPER_DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(WALLPAPER_STORE_NAME)) {
        db.createObjectStore(WALLPAPER_STORE_NAME);
      }
    };

    request.onsuccess = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = (event) => {
      dbPromise = null;
      const errorMsg = (event.target as IDBOpenDBRequest).error?.name || 'UnknownError';
      reject('Error opening database: ' + errorMsg);
    };
  });
  return dbPromise;
}

export async function getWallpaperFromDB(keyName = 'custom_wallpaper'): Promise<Blob | null> {
  try {
    const db = await openWallpaperDB();

    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const transaction = db.transaction([WALLPAPER_STORE_NAME], 'readonly');
      const store = transaction.objectStore(WALLPAPER_STORE_NAME);
      const request = store.get(keyName);

      request.onsuccess = (event) => resolve((event.target as IDBRequest<Blob | undefined>).result ?? null);
      request.onerror = () => reject(new Error('Error reading from DB'));
    });

    if (blob) {
      return blob;
    }

    if (keyName === 'custom_wallpaper') {
      const legacyBase64 = globalState.current.wallpaperImage;
      if (legacyBase64 && legacyBase64.startsWith('data:image/')) {
        const res = await fetch(legacyBase64);
        const migratedBlob = await res.blob();
        await new Promise<void>((resolve) => {
          const tx = db.transaction([WALLPAPER_STORE_NAME], 'readwrite');
          tx.objectStore(WALLPAPER_STORE_NAME).put(migratedBlob, 'custom_wallpaper');
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
        globalState.current.wallpaperImage = 'idb';
        return migratedBlob;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function extractDominantColor(img: HTMLImageElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = 10;
  canvas.height = 10;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '#0B57D0';

  ctx.drawImage(img, 0, 0, 10, 10);
  const data = ctx.getImageData(0, 0, 10, 10).data;

  let r = 0,
    g = 0,
    b = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  const count = data.length / 4;
  r = Math.floor(r / count);
  g = Math.floor(g / count);
  b = Math.floor(b / count);

  const hex =
    '#' +
    [r, g, b]
      .map((x) => {
        const hexStr = x.toString(16);
        return hexStr.length === 1 ? '0' + hexStr : hexStr;
      })
      .join('');

  return hex;
}

export async function extractDominantColorFromUrl(imageUrl: string): Promise<string> {
  let blobUrl: string | null = null;
  let srcToLoad = imageUrl;

  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    try {
      const res = await fetch(imageUrl);
      if (res.ok) {
        const blob = await res.blob();
        blobUrl = URL.createObjectURL(blob);
        srcToLoad = blobUrl;
      }
    } catch (e) {}
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (!blobUrl && !imageUrl.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }

    const cleanup = () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    };

    img.onload = () => {
      try {
        const color = extractDominantColor(img);
        cleanup();
        resolve(color);
      } catch (error) {
        cleanup();
        resolve('#0B57D0');
      }
    };

    img.onerror = () => {
      cleanup();
      resolve('#0B57D0');
    };

    img.src = srcToLoad;
  });
}

export function isDarkModeActive(): boolean {
  const theme = document.documentElement.getAttribute('data-theme');
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

const DARK_TEXT_OVERLAY_THRESHOLD = 0.4;

export function updateOverlay(sliderValue: number, isEnabled: boolean, inverted: boolean = false): void {
  let val = Number(sliderValue);
  if (isNaN(val)) val = 0.3;
  if (val > 1) val = val / 100;
  const overlayOpacity = isEnabled ? val : 0;
  document.documentElement.style.setProperty(
    '--wallpaper-overlay',
    String(overlayOpacity),
  );
  const isInverted = inverted && !isDarkModeActive();
  document.documentElement.classList.toggle('invert-overlay', isInverted);
  document.documentElement.classList.toggle(
    'invert-overlay-dark-text',
    isInverted && overlayOpacity >= DARK_TEXT_OVERLAY_THRESHOLD,
  );
}

export function hideCredits(): void {
  const creditsDiv = document.getElementById('wallpaperCredits');
  if (creditsDiv) {
    creditsDiv.style.display = 'none';
  }
}

function safeRenderCreditHtml(
  container: HTMLElement,
  htmlString: string,
): void {
  container.textContent = '';
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, 'text/html');
    const nodes = doc.body.childNodes;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.nodeType === Node.TEXT_NODE) {
        container.appendChild(document.createTextNode(node.textContent || ''));
      } else if (
        node.nodeType === Node.ELEMENT_NODE &&
        node.nodeName.toLowerCase() === 'a'
      ) {
        const anchorNode = node as HTMLAnchorElement;
        const href = anchorNode.getAttribute('href') || '';

        if (/^https?:\/\//i.test(href)) {
          const a = document.createElement('a');
          a.href = href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'wallpaper-credit-link';
          a.textContent = anchorNode.textContent || '';
          container.appendChild(a);
        } else {
          container.appendChild(
            document.createTextNode(anchorNode.textContent || ''),
          );
        }
      }
    }
  } catch (e) {
    container.textContent = htmlString.replace(/<[^>]*>?/gm, '');
  }
}

export function showCredits(provider: WallpaperProvider): void {
  const creditsDiv = document.getElementById('wallpaperCredits');
  const creditTextSpan = document.getElementById('wallpaperCreditText');
  if (!creditsDiv || !creditTextSpan) return;

  const cacheKey = `wallpaper_cache_${provider}`;
  try {
    const queue = getWallpaperCache(cacheKey) as WallpaperCacheQueue | null;
    let cached = null;
    if (queue && Array.isArray(queue.items) && queue.currentIndex >= 0) {
      cached = queue.items[queue.currentIndex];
    }
    if (cached && (cached.creditHtml || cached.credit || cached.creditUrl)) {
      if (cached.creditHtml) {
        safeRenderCreditHtml(creditTextSpan, cached.creditHtml);
      } else {
        let text = cached.credit || 'Daily Wallpaper';
        if (text.length > 30) {
          text = text.substring(0, 30).trim() + '...';
        }
        const url = cached.creditUrl || '';

        if (url) {
          creditTextSpan.textContent = '';
          const a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'wallpaper-credit-link';
          a.textContent = text;
          creditTextSpan.appendChild(a);
        } else {
          creditTextSpan.textContent = text;
        }
      }
      creditsDiv.style.display = 'flex';
    } else {
      creditsDiv.style.display = 'none';
    }
  } catch (e) {
    creditsDiv.style.display = 'none';
  }
}

export function clearWallpaper(): void {
  removeVideoWallpaper();
  setTrackedWallpaperObjectUrl(null);
  const wallpaperLayer = document.getElementById('wallpaperLayer');
  if (wallpaperLayer) {
    wallpaperLayer.style.backgroundImage = 'none';
  }
  document.body.classList.remove('has-wallpaper');
  updateOverlay(0, false, false);
  syncWallpaperVideoState(false);
  hideCredits();
}

export async function bootWallpaper(
  enabled: boolean,
  provider: WallpaperProvider,
  image: string,
  overlay: number,
  inverted: boolean = false,
): Promise<void> {
  if (!enabled) {
    clearWallpaper();
    return;
  }

  updateOverlay(overlay, true, inverted);

  let url = '';
  let appliedEarly = false;
  let isVideo = provider === 'pixabay';

  const earlyPromise = (window as any).__earlyWallpaperPromise as Promise<{ url: string } | null> | undefined;
  if (earlyPromise) {
    try {
      const earlyResult = await earlyPromise;
      if (earlyResult && earlyResult.url) {
        url = earlyResult.url;
        appliedEarly = true;
        setTrackedWallpaperObjectUrl(url);
      }
    } catch {}
    delete (window as any).__earlyWallpaperPromise;
  }

  if (!url) {
    if (provider === 'upload') {
      if (image) {
        const blob = await getWallpaperFromDB('custom_wallpaper');
        if (blob) {
          isVideo = isVideoBlob(blob);
          url = URL.createObjectURL(blob);
          if (!isVideo) {
            setTrackedWallpaperObjectUrl(url);
          }
        }
      }
    } else {
      const cacheKey = `wallpaper_cache_${provider}`;
      try {
        const queue = getWallpaperCache(cacheKey) as WallpaperCacheQueue | null;
        const today = new Date().toISOString().slice(0, 10);
        if (queue && queue.date === today && Array.isArray(queue.items) && queue.currentIndex >= 0) {
          const item = queue.items[queue.currentIndex];
          if (item && item.url) {
            if (provider === 'pixabay' || item.isVideo) {
              isVideo = true;
              const cachedBlob = await getWallpaperFromDB('pixabay_daily_video');
              url = cachedBlob ? URL.createObjectURL(cachedBlob) : item.url;
            } else {
              url = item.url;
            }
          }
        }
      } catch {}
    }
  }

  if (url) {
    if (isVideo) {
      applyVideoWallpaper(url, overlay, provider, inverted);
      return;
    }

    removeVideoWallpaper();
    syncWallpaperVideoState(false);

    if (!appliedEarly) {
      const wallpaperLayer = document.getElementById('wallpaperLayer');
      if (wallpaperLayer) {
        wallpaperLayer.style.backgroundImage = `url('${url}')`;
      }
      requestAnimationFrame(() => {
        document.body.classList.add('has-wallpaper');
      });
    }

    if (provider !== 'upload') {
      showCredits(provider);
    } else {
      hideCredits();
    }
  } else if (provider === 'upload') {
    clearWallpaper();
  }
}
