import { englishMessage, t, locale } from '../language';
import * as THREE from 'three';
import meridianData from '../earth-meridian-lengths.json';
import type { Landmark } from './types';

const degrees = Math.PI / 180;
const WGS84_SEMI_MAJOR_METERS = 6_378_137;
const WGS84_INVERSE_FLATTENING = 298.257223563;
const WGS84_MERIDIONAL_CIRCUMFERENCE_KM = 40_007.863;
const terrainMeridianLengthKm = new Map(meridianData.loops.map((loop) => [loop.orientationDegrees, loop.lengthKm]));

export const EARTH_LANDMARKS = [
  { name: 'Stonehenge', location: englishMessage('landmark.Stonehenge.location'), latitude: 51.1789, longitude: -1.8262, description: englishMessage('landmark.Stonehenge.description') },
  { name: 'Great Pyramid of Giza', location: englishMessage('landmark.Great Pyramid of Giza.location'), latitude: 29.9792, longitude: 31.1342, description: englishMessage('landmark.Great Pyramid of Giza.description') },
  { name: 'Machu Picchu', location: englishMessage('landmark.Machu Picchu.location'), latitude: -13.1631, longitude: -72.5459, description: englishMessage('landmark.Machu Picchu.description') },
] as const satisfies readonly Landmark[];
export type EarthGridReading = { label: string; className: string; measurement: string };

export function landmarkText(landmark: Landmark, field: 'name' | 'location' | 'description'): string {
  const known = EARTH_LANDMARKS.find(({ name }) => name === landmark.name);
  return known ? t(`landmark.${known.name}.${field}`) : landmark[field];
}

export function parallelCircumferenceKm(latitudeDegrees: number): number {
  const flattening = 1 / WGS84_INVERSE_FLATTENING;
  const eccentricitySquared = 2 * flattening - flattening ** 2;
  const latitude = latitudeDegrees * degrees;
  const primeVerticalRadius = WGS84_SEMI_MAJOR_METERS / Math.sqrt(1 - eccentricitySquared * Math.sin(latitude) ** 2);
  return 2 * Math.PI * primeVerticalRadius * Math.cos(latitude) / 1_000;
}

export function physicalMeridianLengthKm(longitudeDegrees: number): number {
  const orientation = THREE.MathUtils.euclideanModulo(longitudeDegrees, 180);
  return terrainMeridianLengthKm.get(orientation) ?? WGS84_MERIDIONAL_CIRCUMFERENCE_KM;
}

const landmarkRadius = 0.035;
const landmarkDirections = EARTH_LANDMARKS.map(({ latitude, longitude }) =>
  new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - latitude * degrees, Math.PI / 2 + longitude * degrees));

export function earthLandmarkAt(localDirection: THREE.Vector3): Landmark | undefined {
  return EARTH_LANDMARKS.find((_, index) => localDirection.dot(landmarkDirections[index]) >= Math.cos(landmarkRadius));
}

// Equirectangular overlay shares the globe's UVs, depth and silhouette.
export function createEarthOverlayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const x = (longitude: number) => (longitude + 180) / 360 * canvas.width;
  const y = (latitude: number) => (90 - latitude) / 180 * canvas.height;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.48;
  for (let lon = -180; lon <= 180; lon += 30) {
    ctx.strokeStyle = lon % 180 === 0 ? '#74dec0' : '#718ca5';
    ctx.beginPath(); ctx.moveTo(x(lon), 0); ctx.lineTo(x(lon), canvas.height); ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    ctx.strokeStyle = lat === 0 ? '#f2c96d' : '#718ca5';
    ctx.beginPath(); ctx.moveTo(0, y(lat)); ctx.lineTo(canvas.width, y(lat)); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d9e895';
  const radius = landmarkRadius * canvas.height / Math.PI;
  for (const { latitude, longitude } of EARTH_LANDMARKS) {
    ctx.beginPath();
    ctx.ellipse(x(longitude), y(latitude), radius / Math.cos(latitude * degrees), radius, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function readEarthGridAt(local: THREE.Vector3): EarthGridReading | null {
  const latitude = Math.asin(THREE.MathUtils.clamp(local.y, -1, 1)) / degrees;
  const longitude = Math.atan2(-local.z, local.x) / degrees;
  const nearestLatitude = Math.round(latitude / 30) * 30;
  const nearestLongitude = Math.round(longitude / 30) * 30;
  const latitudeDelta = Math.abs(nearestLatitude) <= 60 ? Math.abs(latitude - nearestLatitude) : Infinity;
  const longitudeDelta = Math.abs(longitude - nearestLongitude) * Math.cos(latitude * degrees);
  if (Math.min(latitudeDelta, longitudeDelta) > 1.5) return null;
  const showLatitude = latitudeDelta <= longitudeDelta;
  const value = showLatitude ? nearestLatitude : nearestLongitude;
  const suffix = value === 0 || (!showLatitude && Math.abs(value) === 180) ? '' : showLatitude ? value > 0 ? 'compass.N' : 'compass.S' : value > 0 ? 'compass.E' : 'compass.W';
  const isLargest = showLatitude && value === 0;
  const isSmallest = !showLatitude && THREE.MathUtils.euclideanModulo(value, 180) === 0;
  const measurement = showLatitude
    ? `${t(isLargest ? 'earthGrid.equatorCircumference' : 'earthGrid.parallelCircumference')} · ${parallelCircumferenceKm(value).toLocaleString(locale(), { maximumFractionDigits: 3 })} ${t('unit.km')}`
    : `${t(isSmallest ? 'earthGrid.smallestMeridian' : 'earthGrid.approximateMeridian')} · ${physicalMeridianLengthKm(value).toLocaleString(locale(), { maximumFractionDigits: 0 })} ${t('unit.km')}`;
  return { label: `${Math.abs(value)}°${suffix && ' ' + t(suffix)} ${t(showLatitude ? 'earthGrid.latitude' : 'earthGrid.longitude')}`, className: isLargest ? 'largest' : isSmallest ? 'smallest' : '', measurement };
}
