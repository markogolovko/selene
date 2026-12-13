import { englishMessage, locale, t, type MessageKey } from '../language';
import { Body as AstronomyBody, Equator, Horizon, Observer } from 'astronomy-engine';

export type SkyTarget = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune';
type ObserverLocationKey = Extract<MessageKey, `observerLocation.${string}`>;
export type ObserverLocation = { latitude: number; longitude: number; label: string; labelKey?: ObserverLocationKey; timeZone?: string };
export type SkyObservation = { visible: boolean; status: string };
export const SKY_TARGETS: SkyTarget[] = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
export function namedObserverLocation(labelKey: ObserverLocationKey, latitude: number, longitude: number, timeZone?: string): ObserverLocation {
  return { label: englishMessage(labelKey), labelKey, latitude, longitude, timeZone };
}
export function observerLocationLabel(location: ObserverLocation): string {
  return location.labelKey ? t(location.labelKey) : location.label;
}
export const DEFAULT_OBSERVER = namedObserverLocation('observerLocation.warsaw', 52.2297, 21.0122, 'Europe/Warsaw');
const targets: Record<SkyTarget, AstronomyBody> = {
  Sun: AstronomyBody.Sun, Moon: AstronomyBody.Moon, Mercury: AstronomyBody.Mercury, Venus: AstronomyBody.Venus,
  Mars: AstronomyBody.Mars, Jupiter: AstronomyBody.Jupiter, Saturn: AstronomyBody.Saturn, Uranus: AstronomyBody.Uranus, Neptune: AstronomyBody.Neptune,
};
export function astronomyBodyForTarget(target: SkyTarget): AstronomyBody { return targets[target]; }
export function skyObservation(date: Date, location: ObserverLocation, target: SkyTarget): SkyObservation {
  const observer = new Observer(location.latitude, location.longitude, 0);
  const equator = Equator(astronomyBodyForTarget(target), date, observer, true, true);
  const altitude = Horizon(date, observer, equator.ra, equator.dec, 'normal').altitude;
  const visible = altitude > 0;
  const angle = locale() === 'uk'
    ? Math.abs(altitude).toLocaleString('uk', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : Math.abs(altitude).toFixed(1);
  const status = t(visible ? 'observer.aboveHorizon' : 'observer.belowHorizon', { target: t(`body.${target}.name`), angle });
  return { visible, status };
}
