import type { SidebarPageModule } from '../../ui/sidebar-router';
import { globalState } from '../../shared/state';
import { applyTranslations } from '../../shared/i18n';

export const template = `<div class="settings-inner-card">
    <div class="settings-back-card">
      <div class="back-card-header">
        <button type="button" class="back-chevron-btn" data-sidebar-back aria-label="Back to Weather">
          <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="currentColor">
            <use href="#icon-chevron-left" />
          </svg>
        </button>
        <span class="back-card-label" data-i18n="weatherTitle">Weather</span>
      </div>
    </div>

    <div class="settings-group-card">
      <h3 class="settings-group-title" data-i18n="weatherUnitTitle">Temperature unit</h3>

      <div class="md3-radio-group" style="margin-top: 1rem;">
        <label class="md3-radio">
          <span class="radio-text" data-i18n="weatherCelsius">Celsius (°C)</span>
          <input type="radio" name="advTempUnit" value="C" />
          <span class="md3-radio-icon">
            <svg class="radio-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-radio-off" />
            </svg>
            <svg class="radio-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-radio-on" />
            </svg>
          </span>
        </label>

        <label class="md3-radio">
          <span class="radio-text" data-i18n="weatherFahrenheit">Fahrenheit (°F)</span>
          <input type="radio" name="advTempUnit" value="F" />
          <span class="md3-radio-icon">
            <svg class="radio-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-radio-off" />
            </svg>
            <svg class="radio-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-radio-on" />
            </svg>
          </span>
        </label>
      </div>
    </div>

    <div class="settings-group-card">
      <h3 class="settings-group-title" data-i18n="advancedOptionsTitle">Advanced options</h3>

      <div class="md3-checkbox-group" style="margin-top: 1rem;">
        <label class="md3-checkbox-label">
          <input type="checkbox" id="advWeatherAlertsToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-checkbox-off" />
            </svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-checkbox-on" />
            </svg>
          </span>
          <span style="position: relative; display: inline-flex; align-items: center">
            <span class="checkbox-text" data-i18n="weatherAlertsLabel">Weather alerts</span>
            <span class="new-feature-badge" data-i18n="newFeatureBadge">NEW</span>
          </span>
        </label>

        <label class="md3-checkbox-label">
          <input type="checkbox" id="advWeatherDisableAnimationsToggle" class="md3-checkbox-input" />
          <span class="md3-checkbox-box">
            <svg class="checkbox-inactive" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-checkbox-off" />
            </svg>
            <svg class="checkbox-active" xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
              <use href="#icon-checkbox-on" />
            </svg>
          </span>
          <span style="position: relative; display: inline-flex; align-items: center">
            <span class="checkbox-text" data-i18n="weatherDisableAnimationsLabel">Disable widget animations</span>
            <span class="new-feature-badge" data-i18n="newFeatureBadge">NEW</span>
          </span>
        </label>
      </div>
    </div>
  </div>
`;

export function init(container: HTMLElement): void {
  const unitRadios = container.querySelectorAll<HTMLInputElement>('input[name="advTempUnit"]');
  const alertsToggle = container.querySelector<HTMLInputElement>('#advWeatherAlertsToggle');
  const disableAnimationsToggle = container.querySelector<HTMLInputElement>('#advWeatherDisableAnimationsToggle');

  unitRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        globalState.current.tempUnit = radio.value as 'C' | 'F';
      }
    });
  });

  if (alertsToggle) {
    alertsToggle.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.weatherAlertsEnabled = target.checked;
    });
  }

  if (disableAnimationsToggle) {
    disableAnimationsToggle.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      globalState.current.weatherDisableAnimations = target.checked;
    });
  }

  const syncState = () => {
    const state = globalState.current;
    unitRadios.forEach((radio) => {
      radio.checked = radio.value === state.tempUnit;
    });
    if (alertsToggle && alertsToggle.checked !== state.weatherAlertsEnabled) {
      alertsToggle.checked = state.weatherAlertsEnabled;
    }
    if (disableAnimationsToggle && disableAnimationsToggle.checked !== state.weatherDisableAnimations) {
      disableAnimationsToggle.checked = state.weatherDisableAnimations;
    }
  };

  syncState();
  globalState.subscribe(syncState);
  applyTranslations(container);
}

export default { template, init } satisfies SidebarPageModule;
