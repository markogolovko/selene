import { Body, Equator, Horizon, Observer } from 'astronomy-engine';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dateToSimulationDays } from '../lib/astronomy/time';
import { findBody } from '../lib/solar-data';
import { createCelestialMapper } from '../lib/solar-system/celestial-mapper';
import { bodyRadius, initialOrbitalPhase, orbitalAngle, orbitalPosition, SCENE_AU } from '../lib/solar-system/orbit-math';

const degrees = Math.PI / 180;

describe('Earth observer Sun path', () => {
  it.each([
    ['Warsaw in summer', 52.2297, 21.0122, '2026-06-21'],
    ['Warsaw in winter', 52.2297, 21.0122, '2026-12-21'],
    ['Sydney in summer', -33.8688, 151.2093, '2026-12-21'],
  ])('matches local azimuth and altitude throughout the day in %s', (_, latitude, longitude, day) => {
    const observer = new Observer(latitude, longitude, 0);
    const earth = findBody('Earth');
    const earthPosition = new THREE.Vector3();
    const sceneNorth = new THREE.Vector3(0, Math.cos(23.44 * degrees), -Math.sin(23.44 * degrees));
    const origin = new THREE.Vector3();
    const mapper = createCelestialMapper({ earthPosition, sceneNorth, origin, sceneAU: SCENE_AU });
    const north = new THREE.Vector3(), east = new THREE.Vector3(), up = new THREE.Vector3();
    for (let hour = 0; hour < 24; hour += 2) {
      const date = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
      const angle = orbitalAngle(earth, dateToSimulationDays(date), initialOrbitalPhase(earth, 3));
      orbitalPosition(earth, angle, true, earthPosition);
      mapper.observerFrame(date, observer, north, east, up);
      const cameraPosition = earthPosition.clone().addScaledVector(up, bodyRadius(earth, true) * 1.002);
      const direction = origin.clone().sub(cameraPosition).normalize();
      const altitude = Math.asin(direction.dot(up)) / degrees;
      const azimuth = Math.atan2(direction.dot(east), direction.dot(north)) / degrees;
      const equator = Equator(Body.Sun, date, observer, true, true);
      const expected = Horizon(date, observer, equator.ra, equator.dec);
      expect(Math.abs(altitude - expected.altitude)).toBeLessThan(0.01);
      expect(Math.abs(THREE.MathUtils.euclideanModulo(azimuth - expected.azimuth + 180, 360) - 180)).toBeLessThan(0.01);
    }
  });
});
