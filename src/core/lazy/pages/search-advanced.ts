import type { SidebarPageModule } from '../../ui/sidebar-router';
import { globalState } from '../../shared/state';
import { applyTranslations } from '../../shared/i18n';

const MIN_SEARCH_BAR_WIDTH = 24;
const MAX_SEARCH_BAR_WIDTH = 49.95;

export const template = `<div class="settings-inner-card">
    <div class="settings-back-card">
      <div class="back-card-header">
        <button type="button" class="back-chevron-btn" data-sidebar-back aria-label="Back to Search bar">
          <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="currentColor">
            <use href="#icon-chevron-left" />
          </svg>
        </button>
        <span class="back-card-label" data-i18n="searchTitle">Search bar</span>
      </div>
    </div>

    <div class="settings-group-card">
      <h3 class="settings-group-title" data-i18n="searchControlsTitle">Search controls</h3>

      <div class="md3-checkbox-group" style="margin-top: 1rem;">
        <label class="md3-checkbox-label">
          <input type="checkbox" id="advVoiceSearchToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-off" /></svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-on" /></svg>
          </span>
          <span class="checkbox-text" data-i18n="voiceSearchOption">Voice search</span>
        </label>

        <label class="md3-checkbox-label">
          <input type="checkbox" id="advAskAiToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-off" /></svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><use href="#icon-checkbox-on" /></svg>
          </span>
          <span class="checkbox-text" data-i18n="askAiOption">Ask to AI</span>
        </label>
      </div>
    </div>

    <div class="settings-group-card">
      <div style="display: flex; align-items: center; margin-bottom: 1.5rem;">
        <h3 class="settings-group-title" data-i18n="searchBarWidthTitle" style="margin-bottom: 0;">Search bar size</h3>
        <span class="new-feature-badge" data-i18n="newFeatureBadge">NEW</span>
      </div>

      <div class="slider-group">
        <div class="slider-header" style="margin-bottom: 0.5rem">
          <span style="position: relative; display: inline-flex; align-items: center">
            <span class="slider-label" style="font-size: 0.875rem; color: var(--color-on-surface); font-weight: 500" data-i18n="searchBarWidthLabel">Width</span>
          </span>
        </div>
        <div class="md3-slider-wrapper">
          <input type="range" id="advSearchBarWidthSlider" class="md3-custom-slider" min="${MIN_SEARCH_BAR_WIDTH}" max="${MAX_SEARCH_BAR_WIDTH}" step="0.5" />
        </div>
      </div>
    </div>
  </div>
`;

function updateWidthSlider(slider: HTMLInputElement, value: number): void {
  const clamped = Math.min(MAX_SEARCH_BAR_WIDTH, Math.max(MIN_SEARCH_BAR_WIDTH, value));
  slider.value = clamped.toString();
  const progress = ((clamped - MIN_SEARCH_BAR_WIDTH) / (MAX_SEARCH_BAR_WIDTH - MIN_SEARCH_BAR_WIDTH)) * 100;
  slider.style.setProperty('--slider-progress', `${progress}%`);
}

export function init(container: HTMLElement): void {
  const voiceSearchToggle = container.querySelector<HTMLInputElement>('#advVoiceSearchToggle');
  const askAiToggle = container.querySelector<HTMLInputElement>('#advAskAiToggle');
  const widthSlider = container.querySelector<HTMLInputElement>('#advSearchBarWidthSlider');

  if (voiceSearchToggle) {
    voiceSearchToggle.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.voiceSearchEnabled = target.checked;
    });
  }

  if (askAiToggle) {
    askAiToggle.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.askAiEnabled = target.checked;
    });
  }

  if (widthSlider) {
    widthSlider.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      const width = parseFloat(target.value);
      globalState.current.searchBarWidth = width;
      updateWidthSlider(widthSlider, width);
    });
  }

  const syncState = () => {
    const state = globalState.current;
    if (voiceSearchToggle && voiceSearchToggle.checked !== state.voiceSearchEnabled) {
      voiceSearchToggle.checked = state.voiceSearchEnabled;
    }
    if (askAiToggle && askAiToggle.checked !== state.askAiEnabled) {
      askAiToggle.checked = state.askAiEnabled;
    }
    if (widthSlider) {
      updateWidthSlider(widthSlider, state.searchBarWidth);
    }
  };

  syncState();
  globalState.subscribe(syncState);
  applyTranslations(container);
}

export default { template, init } satisfies SidebarPageModule;
