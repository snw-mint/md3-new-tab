/*
 * MD3: Expressive New Tab
 * Copyright (c) 2026 SnowMint
 * Licensed under the GNU General Public License v3.0 (GPL-3.0)
 * You should have received a copy of the GNU General Public License along with this program.
 * If not, see <https://www.gnu.org/licenses/>.
 */

import type { SidebarPageModule } from '../../ui/sidebar-router';
import { globalState, getWallpaperCache } from '../../shared/state';
import { applyTranslations, t } from '../../shared/i18n';
import { syncVideoPlaybackState } from '../../boot/wallpaper-render';

export const template = `<div class="settings-inner-card">
    <div class="settings-back-card">
      <div class="back-card-header">
        <button type="button" class="back-chevron-btn" data-sidebar-back aria-label="Back to Appearance">
          <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="currentColor">
            <use href="#icon-chevron-left" />
          </svg>
        </button>
        <span class="back-card-label" data-i18n="appearanceTitle">Appearance</span>
      </div>
      <div class="mockup-card">
        <div class="chrome-corner-card">
          <div class="window-header">
            <div class="chrome-chevron-button">
              <svg class="chevron-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960">
                <path d="M465-363.5q-7-2.5-13-8.5L268-556q-11-11-11-28t11-28q11-11 28-11t28 11l156 156 156-156q11-11 28-11t28 11q11 11 11 28t-11 28L508-372q-6 6-13 8.5t-15 2.5q-8 0-15-2.5Z" />
              </svg>
            </div>

            <div class="chrome-tab">
              <div class="tab-favicon">
                <svg viewBox="0 0 380 380" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M303.126 76.863c-11.875-11.875-38.932-6.003-71.579 12.818C221.771 53.286 206.79 30 189.996 30c-16.793 0-31.773 23.284-41.549 59.678-32.645-18.82-59.7-24.69-71.575-12.817-11.875 11.876-6.002 38.935 12.823 71.585C53.29 158.222 30 173.204 30 190c0 16.793 23.283 31.773 59.675 41.549-18.825 32.651-24.7 59.712-12.824 71.588s38.939 6.001 71.593-12.827c9.776 36.401 24.757 59.69 41.552 59.69 16.796 0 31.778-23.291 41.554-59.693 32.655 18.829 59.72 24.705 71.596 12.829s6.002-38.936-12.823-71.587C326.716 221.773 350 206.793 350 190c0-16.796-23.292-31.778-59.696-41.554 18.824-32.649 24.697-59.708 12.822-71.583" fill="currentColor"/>
                </svg>
              </div>
              <span class="tab-title">New Tab</span>
              <div class="tab-close-btn">
                <svg class="close-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                  <use href="#icon-close" />
                </svg>
              </div>
            </div>
          </div>

          <div class="browser-viewport-band"></div>
        </div>
      </div>
    </div>

    <div class="settings-group-card">
      <h3 class="settings-group-title" data-i18n="advancedOptionsTitle">Advanced options</h3>

      <div class="input-with-action-row" style="margin-top: 1rem; margin-bottom: 1.25rem;">
        <div class="md3-outlined-text-field" id="advTabNameFieldWrapper">
          <input type="text" id="advTabNameInput" class="md3-input" placeholder=" " autocomplete="off" />
          <label for="advTabNameInput" class="md3-label" data-i18n="tabNameLabel">Tab name</label>
        </div>
      </div>

      <div class="md3-checkbox-group" style="margin-bottom: 1.25rem;">
        <label class="md3-checkbox-label">
          <input type="checkbox" id="advCustomFaviconToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-off" /></svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-on" /></svg>
          </span>
          <span class="checkbox-text" data-i18n="customFaviconLabel">Custom favicon</span>
        </label>
      </div>

      <div class="md3-checkbox-group" style="margin-bottom: 1.25rem;">
        <label class="md3-checkbox-label">
          <input type="checkbox" id="advHideGoogleShortcutsToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-off" /></svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-on" /></svg>
          </span>
          <span class="checkbox-text" data-i18n="hideGoogleShortcutsLabel">Hide Google shortcuts</span>
        </label>
      </div>

      <div class="md3-checkbox-group" id="advWallpaperColorGroup" style="margin-bottom: 1.25rem;">
        <label class="md3-checkbox-label">
          <input type="checkbox" id="advWallpaperColorToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-off" /></svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-on" /></svg>
          </span>
          <span class="checkbox-text" data-i18n="colorFromWallpaperLabel">Color from wallpaper</span>
        </label>
      </div>

      <div class="md3-checkbox-group">
        <label class="md3-checkbox-label">
          <input type="checkbox" id="advDisableAnimationsToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-off" /></svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-on" /></svg>
          </span>
          <span style="position: relative; display: inline-flex; align-items: center">
            <span class="checkbox-text" data-i18n="disableAnimationsLabel">Disable animations</span>
            <span class="new-feature-badge" data-i18n="newFeatureBadge">NEW</span>
          </span>
        </label>
      </div>
    </div>
  </div>
`;

export function init(container: HTMLElement): void {
  const toggle = container.querySelector<HTMLInputElement>('#advWallpaperColorToggle');
  const group = container.querySelector<HTMLElement>('#advWallpaperColorGroup');
  const tabNameInput = container.querySelector<HTMLInputElement>('#advTabNameInput');
  const faviconToggle = container.querySelector<HTMLInputElement>('#advCustomFaviconToggle');
  const hideGoogleShortcutsToggle = container.querySelector<HTMLInputElement>('#advHideGoogleShortcutsToggle');
  const disableAnimationsToggle = container.querySelector<HTMLInputElement>('#advDisableAnimationsToggle');
  const tabTitle = container.querySelector<HTMLElement>('.tab-title');
  const tabFavicon = container.querySelector<HTMLElement>('.tab-favicon');

  if (!toggle || !group) return;

  const syncState = () => {
    const state = globalState.current;
    const isVideo = state.wallpaperIsVideo || state.wallpaperProvider === 'pixabay';
    const canEnable =
      state.wallpaperEnabled &&
      !isVideo &&
      (state.wallpaperProvider !== 'upload' || !!state.wallpaperImage);
    toggle.disabled = !canEnable;
    toggle.checked = canEnable ? state.colorFromWallpaper : false;
    group.classList.toggle('disabled', !canEnable);

    if (tabNameInput && tabTitle) {
      tabNameInput.value = state.customTabName || '';
      tabTitle.textContent = state.customTabName || t('newTabPlaceholder', 'New Tab');
    }

    if (faviconToggle && tabFavicon) {
      faviconToggle.checked = state.customFavicon;
      if (state.customFavicon) {
        tabFavicon.innerHTML = `<svg viewBox="0 0 380 380" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M303.126 76.863c-11.875-11.875-38.932-6.003-71.579 12.818C221.771 53.286 206.79 30 189.996 30c-16.793 0-31.773 23.284-41.549 59.678-32.645-18.82-59.7-24.69-71.575-12.817-11.875 11.876-6.002 38.935 12.823 71.585C53.29 158.222 30 173.204 30 190c0 16.793 23.283 31.773 59.675 41.549-18.825 32.651-24.7 59.712-12.824 71.588s38.939 6.001 71.593-12.827c9.776 36.401 24.757 59.69 41.552 59.69 16.796 0 31.778-23.291 41.554-59.693 32.655 18.829 59.72 24.705 71.596 12.829s6.002-38.936-12.823-71.587C326.716 221.773 350 206.793 350 190c0-16.796-23.292-31.778-59.696-41.554 18.824-32.649 24.697-59.708 12.822-71.583" fill="currentColor"/></svg>`;
      } else {
        tabFavicon.innerHTML = `<img src="/assets/icon-128.png" width="100%" height="100%" style="object-fit: contain" alt="" />`;
      }
    }

    if (hideGoogleShortcutsToggle) {
      hideGoogleShortcutsToggle.checked = !!state.hideGoogleShortcuts;
    }

    if (disableAnimationsToggle) {
      disableAnimationsToggle.checked = !!state.disableAnimations;
    }
  };

  syncState();
  globalState.subscribe(syncState);

  toggle.addEventListener('change', (e) => {
    const target = e.target as HTMLInputElement;
    globalState.current.colorFromWallpaper = target.checked;

    if (target.checked && !globalState.current.wallpaperColor) {
      const state = globalState.current;
      let url = state.wallpaperImage;
      if (!url && state.wallpaperProvider !== 'upload') {
        const queue = getWallpaperCache(`wallpaper_cache_${state.wallpaperProvider}`);
        if (queue?.items && queue.currentIndex >= 0 && queue.items[queue.currentIndex]?.url) {
          url = queue.items[queue.currentIndex].url;
        }
      }
      if (url) {
        import('../../boot/wallpaper-render').then(async ({ extractDominantColorFromUrl, getWallpaperFromDB }) => {
          let targetUrl = url;
          let revokedUrl: string | null = null;
          if (state.wallpaperProvider === 'upload' && url === 'idb') {
            const blob = await getWallpaperFromDB('custom_wallpaper');
            if (!blob) return;
            revokedUrl = URL.createObjectURL(blob);
            targetUrl = revokedUrl;
          }
          const color = await extractDominantColorFromUrl(targetUrl);
          if (revokedUrl) URL.revokeObjectURL(revokedUrl);
          if (color) globalState.current.wallpaperColor = color;
        });
      }
    }
  });

  if (tabNameInput) {
    tabNameInput.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.customTabName = target.value;
    });
  }

  if (faviconToggle) {
    faviconToggle.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.customFavicon = target.checked;
    });
  }

  if (hideGoogleShortcutsToggle) {
    hideGoogleShortcutsToggle.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.hideGoogleShortcuts = target.checked;
    });
  }

  if (disableAnimationsToggle) {
    disableAnimationsToggle.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.disableAnimations = target.checked;
      syncVideoPlaybackState();
    });
  }

  applyTranslations(container);
}

export default { template, init } satisfies SidebarPageModule;
