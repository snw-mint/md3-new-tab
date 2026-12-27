import { globalState } from '../shared/state';
import { t } from '../shared/i18n';
import { CityData, WeatherAlert, WeatherApiResponse, WeatherCache } from '../shared/types';

interface WeatherSlide {
  iconSrc: string;
  primaryText: string;
  secondaryText: string;
  isAlert: boolean;
}

const SLIDE_INTERVAL_MS = 5500;
const SLIDE_SWITCH_DELAY_MS = 180;
const FORECAST_LOOKAHEAD_HOURS = 6;
const STORM_CODES = new Set([95, 96, 99]);
const WIND_HIGH_KMH = 45;
const UV_HIGH_THRESHOLD = 8;
const TEMP_DELTA_THRESHOLD_C = 6;

let activeSlides: WeatherSlide[] = [];
let currentSlideIndex = 0;
let slideTimer: ReturnType<typeof setInterval> | null = null;
let switchTimeout: ReturnType<typeof setTimeout> | null = null;
let isWidgetHovered = false;
let hoverBound = false;
let i18nBound = false;

function getCachedWeather(cityData: CityData): WeatherApiResponse | null {
  try {
    const cachedString = localStorage.getItem('ent_weather_cache');
    if (cachedString) {
      const cached = JSON.parse(cachedString) as WeatherCache;
      if (
        cached &&
        cached.lat === cityData.lat &&
        cached.lon === cityData.lon &&
        cached.data?.hourly &&
        Date.now() - cached.timestamp < 30 * 60 * 1000
      ) {
        return cached.data;
      }
    }
  } catch (error) {
    console.error('Error reading weather cache:', error);
  }
  return null;
}

function getFluentIconFilename(code: number, isDay: number | boolean): string {
  switch (code) {
    case 0:
    case 1:
      return isDay ? 'sunny.svg' : 'clear_night.svg';
    case 2:
      return isDay ? 'partly_cloudy_day.svg' : 'partly_cloudy_night.svg';
    case 3:
      return 'cloudy.svg';
    case 45:
    case 48:
      return 'fog.svg';
    case 51:
    case 53:
    case 55:
      return 'drizzle.svg';
    case 56:
    case 57:
    case 66:
    case 67:
      return 'rain_snow.svg';
    case 61:
    case 63:
    case 65:
      return 'rain.svg';
    case 71:
    case 73:
    case 75:
    case 77:
      return 'snow.svg';
    case 80:
    case 81:
    case 82:
      return isDay ? 'rain_showers_day.svg' : 'rain_showers_night.svg';
    case 85:
    case 86:
      return isDay ? 'snow_showers_day.svg' : 'snow_showers_night.svg';
    case 95:
      return 'thunderstorm.svg';
    case 96:
    case 99:
      return isDay ? 'hail_day.svg' : 'hail_night.svg';
    default:
      return 'cloudy.svg';
  }
}

function extractWeatherAlerts(data: WeatherApiResponse): WeatherAlert[] {
  const hourly = data.hourly;
  if (!hourly?.time || hourly.time.length === 0) return [];

  const now = new Date();
  let startIndex = hourly.time.findIndex((iso) => new Date(iso).getTime() >= now.getTime());
  if (startIndex === -1) startIndex = 0;

  const endIndex = Math.min(hourly.time.length, startIndex + FORECAST_LOOKAHEAD_HOURS);
  const alerts: WeatherAlert[] = [];

  let hasStorm = false;
  let maxWind = 0;
  let maxUv = 0;
  let minTemp = Infinity;
  let maxTemp = -Infinity;

  for (let i = startIndex; i < endIndex; i++) {
    const code = hourly.weathercode?.[i];
    if (typeof code === 'number' && STORM_CODES.has(code)) {
      hasStorm = true;
    }

    const wind = hourly.windspeed_10m?.[i];
    if (typeof wind === 'number' && wind > maxWind) {
      maxWind = wind;
    }

    const uv = hourly.uv_index?.[i];
    if (typeof uv === 'number' && uv > maxUv) {
      maxUv = uv;
    }

    const temp = hourly.temperature_2m?.[i];
    if (typeof temp === 'number') {
      if (temp < minTemp) minTemp = temp;
      if (temp > maxTemp) maxTemp = temp;
    }
  }

  if (hasStorm) {
    alerts.push({ type: 'storm' });
  }

  if (maxWind >= WIND_HIGH_KMH) {
    alerts.push({ type: 'wind_high', value: Math.round(maxWind) });
  }

  if (maxUv >= UV_HIGH_THRESHOLD) {
    alerts.push({ type: 'uv_high', value: Math.round(maxUv) });
  }

  const currentTemp = data.current_weather.temperature;
  if (minTemp !== Infinity && currentTemp - minTemp >= TEMP_DELTA_THRESHOLD_C) {
    alerts.push({ type: 'temp_drop', value: Math.round(minTemp) });
  } else if (maxTemp !== -Infinity && maxTemp - currentTemp >= TEMP_DELTA_THRESHOLD_C) {
    alerts.push({ type: 'temp_rise', value: Math.round(maxTemp) });
  }

  return alerts;
}

function buildAlertSlide(alert: WeatherAlert, isCelsius: boolean): WeatherSlide {
  const unitSymbol = isCelsius ? '°C' : '°F';
  const formatTemp = (celsius: number): string => {
    const val = isCelsius ? celsius : (celsius * 9) / 5 + 32;
    return `${Math.round(val)}${unitSymbol}`;
  };

  switch (alert.type) {
    case 'storm':
      return {
        iconSrc: 'assets/weather/alerts/storm.svg',
        primaryText: t('alertStormTitle', 'Storm ahead'),
        secondaryText: t('alertStormSummary', 'Next few hours'),
        isAlert: true,
      };
    case 'wind_high':
      return {
        iconSrc: 'assets/weather/alerts/wind_high.svg',
        primaryText: t('alertWindHighTitle', 'Strong wind'),
        secondaryText: `${alert.value ?? WIND_HIGH_KMH} km/h`,
        isAlert: true,
      };
    case 'uv_high':
      return {
        iconSrc: 'assets/weather/alerts/uv_high.svg',
        primaryText: t('alertUvHighTitle', 'High UV'),
        secondaryText: `UV ${alert.value ?? UV_HIGH_THRESHOLD}`,
        isAlert: true,
      };
    case 'temp_drop':
      return {
        iconSrc: 'assets/weather/alerts/temp_drop.svg',
        primaryText: t('alertTempDropTitle', 'Temp drop'),
        secondaryText: formatTemp(alert.value ?? 0),
        isAlert: true,
      };
    case 'temp_rise':
      return {
        iconSrc: 'assets/weather/alerts/temp_rise.svg',
        primaryText: t('alertTempRiseTitle', 'Temp rise'),
        secondaryText: formatTemp(alert.value ?? 0),
        isAlert: true,
      };
  }
}

function stopSlideRotation(): void {
  if (slideTimer !== null) {
    clearInterval(slideTimer);
    slideTimer = null;
  }
  if (switchTimeout !== null) {
    clearTimeout(switchTimeout);
    switchTimeout = null;
  }
}

function renderSlideContent(slide: WeatherSlide, animate: boolean): void {
  const widgetEl = document.getElementById('weatherWidget');
  const cityEl = document.getElementById('weatherCity');
  const tempEl = document.getElementById('weatherTemp');
  const iconEl = document.getElementById('weatherIcon');
  if (!widgetEl || !cityEl || !tempEl || !iconEl) return;

  const applySlide = () => {
    tempEl.textContent = slide.primaryText;
    cityEl.textContent = slide.secondaryText;
    iconEl.innerHTML = `<img src="${slide.iconSrc}" alt="" class="fluent-icon" />`;
    if (slide.isAlert) {
      widgetEl.setAttribute('data-alert-active', 'true');
    } else {
      widgetEl.removeAttribute('data-alert-active');
    }
  };

  if (!animate || globalState.current.disableAnimations || globalState.current.weatherDisableAnimations) {
    widgetEl.classList.remove('is-switching');
    applySlide();
    return;
  }

  widgetEl.classList.add('is-switching');
  if (switchTimeout !== null) clearTimeout(switchTimeout);
  switchTimeout = setTimeout(() => {
    applySlide();
    requestAnimationFrame(() => {
      widgetEl.classList.remove('is-switching');
    });
  }, SLIDE_SWITCH_DELAY_MS);
}

function startSlideRotation(widgetEl: HTMLElement): void {
  stopSlideRotation();

  if (!hoverBound) {
    hoverBound = true;
    widgetEl.addEventListener('pointerenter', () => {
      isWidgetHovered = true;
    });
    widgetEl.addEventListener('pointerleave', () => {
      isWidgetHovered = false;
    });
  }

  if (activeSlides.length <= 1) return;

  slideTimer = setInterval(() => {
    if (document.hidden || isWidgetHovered || activeSlides.length <= 1) return;
    currentSlideIndex = (currentSlideIndex + 1) % activeSlides.length;
    renderSlideContent(activeSlides[currentSlideIndex], true);
  }, SLIDE_INTERVAL_MS);
}

export async function updateWeatherWidget(): Promise<void> {
  const widgetEl = document.getElementById('weatherWidget') as HTMLAnchorElement | null;
  if (!widgetEl) return;

  if (!i18nBound) {
    i18nBound = true;
    document.addEventListener('i18nReady', () => {
      if (globalState.current.weatherEnabled) {
        void updateWeatherWidget();
      }
    });
  }

  if (!globalState.current.weatherEnabled) {
    stopSlideRotation();
    widgetEl.style.display = 'none';
    return;
  }

  let cityString = localStorage.getItem('ent_weather_city');
  if (!cityString) {
    const defaultCity: CityData = {
      name: 'New York',
      lat: 40.7128,
      lon: -74.006,
      country: 'United States',
    };
    localStorage.setItem('ent_weather_city', JSON.stringify(defaultCity));
    cityString = JSON.stringify(defaultCity);
  }

  const cityData = JSON.parse(cityString) as CityData;
  let data = getCachedWeather(cityData);
  if (!data) {
    const { fetchWeatherData } = await import('../lazy/providers/weather-api');
    data = await fetchWeatherData(cityData);
  }

  if (!data?.current_weather) return;

  const { temperature, weathercode, is_day } = data.current_weather;
  const isCelsius = globalState.current.tempUnit === 'C';
  const tempValue = isCelsius ? temperature : (temperature * 9) / 5 + 32;
  const unitSymbol = isCelsius ? '°C' : '°F';
  const filename = getFluentIconFilename(weathercode, is_day);

  const baseSlide: WeatherSlide = {
    iconSrc: `assets/weather/${filename}`,
    primaryText: `${Math.round(tempValue)}${unitSymbol}`,
    secondaryText: cityData.name.split(',')[0].trim(),
    isAlert: false,
  };

  const alerts = globalState.current.weatherAlertsEnabled ? extractWeatherAlerts(data) : [];
  const nextSlides: WeatherSlide[] = [
    baseSlide,
    ...alerts.map((alert) => buildAlertSlide(alert, isCelsius)),
  ];

  activeSlides = nextSlides;
  if (currentSlideIndex >= activeSlides.length) {
    currentSlideIndex = 0;
  }

  renderSlideContent(activeSlides[currentSlideIndex], false);
  startSlideRotation(widgetEl);

  if (globalState.current.weatherDisableAnimations) {
    widgetEl.setAttribute('data-animations-disabled', 'true');
  } else {
    widgetEl.removeAttribute('data-animations-disabled');
  }

  widgetEl.href = `https://www.google.com/search?q=google+weather&oq=google+weather`;
  widgetEl.style.display = 'flex';
}
