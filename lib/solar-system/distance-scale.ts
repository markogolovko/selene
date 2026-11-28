import { t, locale } from '../language';
import { KILOMETERS_PER_AU, KILOMETERS_PER_LIGHT_YEAR, SCENE_AU } from './orbit-math';

export type DistanceScale = { pixels: number; label: string };
const ukPrecise = new Intl.NumberFormat('uk', { maximumSignificantDigits: 3 });
const ukCompact = new Intl.NumberFormat('uk', { notation: 'compact', maximumSignificantDigits: 3 });
const precise = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 });

// Perspective scale applies to the camera-facing plane through the orbit
// controls' target. Objects closer to or farther from that plane differ.
export function calculateDistanceScale(fovDegrees: number, viewportHeight: number, targetDistance: number, maximumPixels: number, result: DistanceScale): void {
  const kilometersPerPixel = 2 * targetDistance * Math.tan(fovDegrees * Math.PI / 360)
    / viewportHeight * KILOMETERS_PER_AU / SCENE_AU;
  const maximumKilometers = kilometersPerPixel * maximumPixels;
  const lightYears = maximumKilometers >= KILOMETERS_PER_LIGHT_YEAR * 0.01;
  const unitKilometers = lightYears ? KILOMETERS_PER_LIGHT_YEAR : 1;
  const maximumValue = maximumKilometers / unitKilometers;
  if (!Number.isFinite(maximumValue) || maximumValue <= 0) {
    result.pixels = 0; result.label = ''; return;
  }
  const magnitude = 10 ** Math.floor(Math.log10(maximumValue));
  const fraction = maximumValue / magnitude;
  const value = (fraction >= 5 ? 5 : fraction >= 2 ? 2 : 1) * magnitude;
  result.pixels = value * unitKilometers / kilometersPerPixel;
  const abbreviated = !lightYears && value >= 1_000_000;
  const formatter = locale() === 'uk' ? (abbreviated ? ukCompact : ukPrecise) : (abbreviated ? compact : precise);
  result.label = `${formatter.format(value)} ${t(lightYears ? 'ly' : 'km')}`;
}

export function createDistanceScale(host: HTMLDivElement) {
  const element = document.createElement('div');
  element.className = 'distance-scale';
  element.setAttribute('role', 'img');
  const caption = document.createElement('span'); caption.className = 'distance-scale-caption';
  const value = document.createElement('span'); value.className = 'distance-scale-value';
  const bar = document.createElement('span'); bar.className = 'distance-scale-bar';
  element.appendChild(caption); element.appendChild(value); element.appendChild(bar);
  host.appendChild(element);
  const result: DistanceScale = { pixels: 0, label: '' };
  return {
    update(fov: number, width: number, height: number, distance: number, realScale: boolean, observing: boolean) {
      element.hidden = observing;
      if (observing) return;
      bar.hidden = !realScale;
      const heading = t(realScale ? 'PROJECTED SCALE AT VIEW CENTER' : 'COMPRESSED DISTANCES');
      if (caption.textContent !== heading) caption.textContent = heading;
      if (realScale) calculateDistanceScale(fov, height, distance, Math.min(160, width * 0.32), result);
      const text = realScale ? result.label : t('Enable True scale to measure');
      if (value.textContent !== text) {
        value.textContent = text;
        element.setAttribute('aria-label', realScale ? (locale() === 'uk' ? `Масштаб у центрі кадру: ${text}` : `Distance scale: ${text} at view center`) : t('Distances are compressed. Enable True scale to measure.'));
      }
      if (realScale) bar.style.width = `${result.pixels.toFixed(2)}px`;

    },
    dispose() { element.remove(); },
  };
}
