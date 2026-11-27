import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { findBody, isDistantStar, isSatellite } from '../lib/solar-data';
import { bodyRadius, KILOMETERS_PER_AU, KILOMETERS_PER_LIGHT_YEAR, orbitalPosition, SCENE_AU } from '../lib/solar-system/orbit-math';

describe('Proxima Centauri', () => {
  it('is a neighboring star rather than a solar planet or satellite', () => {
    const star = findBody('Proxima Centauri');
    expect(isDistantStar(star)).toBe(true);
    expect(isSatellite(star)).toBe(false);
    expect(star.period).toBe(0);
    expect(star.physicalRadiusKm).toBeCloseTo(findBody('Sun').physicalRadiusKm * 0.1542);
  });

  it('keeps its J2000 direction fixed through time and scale changes', () => {
    const star = findBody('Proxima Centauri');
    const display = orbitalPosition(star, 0);
    const physical = orbitalPosition(star, 0, true);
    expect(display.length()).toBeCloseTo(110);
    expect(physical.length() / SCENE_AU * KILOMETERS_PER_AU / KILOMETERS_PER_LIGHT_YEAR).toBeCloseTo(4.2465, 10);
    // Independently calculated from SIMBAD's RA/Dec and J2000 obliquity.
    expect(physical.clone().normalize().distanceTo(new THREE.Vector3(-0.364469724488, -0.704179879041, -0.609337769949))).toBeLessThan(1e-10);
    for (const anomaly of [-100, 1.4, 20_000]) {
      expect(orbitalPosition(star, anomaly).equals(display)).toBe(true);
      expect(orbitalPosition(star, anomaly, true).equals(physical)).toBe(true);
    }
    expect(display.clone().normalize().distanceTo(physical.clone().normalize())).toBeLessThan(1e-12);
    expect(bodyRadius(star, true)).toBeCloseTo(bodyRadius(findBody('Sun'), true) * 0.1542);
  });

  it('gives the Sun–Proxima light route a physical duration of 4.2465 years', () => {
    const distanceAu = orbitalPosition(findBody('Proxima Centauri'), 0, true).length() / SCENE_AU;
    expect(distanceAu * 499.004783836 / (365.25 * 86_400)).toBeCloseTo(4.2465, 8);
  });
});
