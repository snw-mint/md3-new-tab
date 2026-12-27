import { DOM } from '../shared/dom-refs';
import { globalState } from '../shared/state';
import {
  bootWallpaper,
  updateOverlay,
} from './wallpaper-render';

export function initWallpaper(): void {
  const {
    wallpaperUploadBtn,
    wallpaperLayer,
    wallpaperUploadWrapper,
  } = DOM.settings;

  if (!wallpaperUploadBtn || !wallpaperLayer) {
    return;
  }

  bootWallpaper(
    globalState.current.wallpaperEnabled,
    globalState.current.wallpaperProvider || 'upload',
    globalState.current.wallpaperImage,
    globalState.current.wallpaperOverlay,
    globalState.current.wallpaperOverlayInverted,
  );

  const initialIsUpload = (globalState.current.wallpaperProvider || 'upload') === 'upload';
  if (globalState.current.wallpaperEnabled && !initialIsUpload) {
    import('../lazy/wallpaper-engine').then(({ WallpaperEngine }) => {
      WallpaperEngine.render({
        enabled: true,
        provider: globalState.current.wallpaperProvider || 'upload',
        image: globalState.current.wallpaperImage,
        overlay: globalState.current.wallpaperOverlay,
        inverted: globalState.current.wallpaperOverlayInverted,
      });
    });
  }

  let lastProvider = globalState.current.wallpaperProvider || 'upload';
  let lastEnabled = globalState.current.wallpaperEnabled;
  let lastRefreshInterval = globalState.current.wallpaperRefreshInterval || 'daily';

  const updateUI = (state: typeof globalState.current) => {
    const isUpload = (state.wallpaperProvider || 'upload') === 'upload';
    const currentInterval = state.wallpaperRefreshInterval || 'daily';
    if (wallpaperUploadWrapper) {
      wallpaperUploadWrapper.style.display = isUpload ? '' : 'none';
    }

    if (isUpload) {
      if (state.wallpaperEnabled && state.wallpaperImage) {
        wallpaperUploadBtn.classList.add('active-state');
      } else {
        wallpaperUploadBtn.classList.remove('active-state');
        if (state.wallpaperEnabled && !state.wallpaperImage) {
          wallpaperLayer.style.backgroundImage = 'none';
          document.body.classList.remove('has-wallpaper');
        }
      }
    }

    if (
      state.wallpaperProvider !== lastProvider ||
      state.wallpaperEnabled !== lastEnabled ||
      currentInterval !== lastRefreshInterval
    ) {
      const enabledJustTurnedOn = !lastEnabled && state.wallpaperEnabled;
      const switchedToUpload = lastProvider !== 'upload' && isUpload;
      lastProvider = state.wallpaperProvider || 'upload';
      lastEnabled = state.wallpaperEnabled;
      lastRefreshInterval = currentInterval;

      if (!isUpload || !state.wallpaperEnabled) {
        import('../lazy/wallpaper-engine').then(({ WallpaperEngine }) => {
          WallpaperEngine.render({
            enabled: state.wallpaperEnabled,
            provider: state.wallpaperProvider || 'upload',
            image: state.wallpaperImage,
            overlay: state.wallpaperOverlay,
            inverted: state.wallpaperOverlayInverted,
          });
        });
      } else if (enabledJustTurnedOn || switchedToUpload) {
        bootWallpaper(
          state.wallpaperEnabled,
          'upload',
          state.wallpaperImage,
          state.wallpaperOverlay,
          state.wallpaperOverlayInverted,
        );
      }
    }

    updateOverlay(state.wallpaperOverlay, state.wallpaperEnabled, state.wallpaperOverlayInverted);
  };

  globalState.subscribe(updateUI);
  updateUI(globalState.current);

  const syncThemeOverlay = () => {
    const state = globalState.current;
    updateOverlay(state.wallpaperOverlay, state.wallpaperEnabled, state.wallpaperOverlayInverted);
  };

  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', syncThemeOverlay);
  new MutationObserver(syncThemeOverlay).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  wallpaperUploadBtn.addEventListener('click', async () => {
    const { openWallpaperEditModal } = await import('../lazy/wallpaper-modal');
    await openWallpaperEditModal();
  });
}
