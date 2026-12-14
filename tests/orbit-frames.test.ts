import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bodies, findBody, isSatellite } from '../lib/solar-data';
import { bodyRadius, initialOrbitalPhase, KILOMETERS_PER_AU, orbitalAngle, orbitalPosition, orbitRadius, SCENE_AU, solveEccentricAnomaly } from '../lib/solar-system/orbit-math';
import { planetEquatorialOrientation } from '../lib/solar-system/orbit-frames';
import { writeKeplerOrbitPath } from '../lib/solar-system/orbit-path';

const radians = Math.PI / 180;
const obliquity = 23.439279444181295 * radians;

// Independent closed-form ICRF -> ecliptic calculation (scene X, Z, Y).
function sceneVector(vector: THREE.Vector3): THREE.Vector3 {
  return new THREE.Vector3(vector.x,
    -Math.sin(obliquity) * vector.y + Math.cos(obliquity) * vector.z,
    Math.cos(obliquity) * vector.y + Math.sin(obliquity) * vector.z);
}

function poleAt(ra: number, dec: number): THREE.Vector3 {
  return new THREE.Vector3(Math.cos(dec * radians) * Math.cos(ra * radians),
    Math.cos(dec * radians) * Math.sin(ra * radians), Math.sin(dec * radians));
}

function orbitPole(name: Parameters<typeof findBody>[0], realScale: boolean): THREE.Vector3 {
  const body = findBody(name);
  // Scene's axis permutation reverses cross products.
  return orbitalPosition(body, Math.PI / 2, realScale).cross(orbitalPosition(body, 0, realScale)).normalize();
}

describe('orbital reference frames', () => {
  it('includes the J2000 node longitude for every planet', () => {
    const nodes = { Mercury: 48.3308, Venus: 76.6798, Earth: 0, Mars: 49.5595,
      Jupiter: 100.4739, Saturn: 113.6624, Uranus: 74.0169, Neptune: 131.7842 } as const;
    for (const [name, node] of Object.entries(nodes)) {
      expect(findBody(name as keyof typeof nodes)).toHaveProperty('ascendingNode', node);
    }
  });

  it('matches JPL Cartesian element equations for every heliocentric Kepler orbit at both scales', () => {
    for (const body of bodies.filter((item) => item.period && !isSatellite(item))) {
      const w = body.periapsis * radians;
      const i = body.inclination * radians;
      const node = ('ascendingNode' in body ? body.ascendingNode : 0) * radians;
      for (const realScale of [false, true]) {
        for (const mean of [0, 0.8, 2.4, 4.9]) {
          const eccentric = solveEccentricAnomaly(mean, body.eccentricity);
          const x = Math.cos(eccentric) - body.eccentricity;
          const y = Math.sqrt(1 - body.eccentricity ** 2) * Math.sin(eccentric);
          const expected = new THREE.Vector3(
            (Math.cos(w) * Math.cos(node) - Math.sin(w) * Math.sin(node) * Math.cos(i)) * x
              + (-Math.sin(w) * Math.cos(node) - Math.cos(w) * Math.sin(node) * Math.cos(i)) * y,
            Math.sin(w) * Math.sin(i) * x + Math.cos(w) * Math.sin(i) * y,
            (Math.cos(w) * Math.sin(node) + Math.sin(w) * Math.cos(node) * Math.cos(i)) * x
              + (-Math.sin(w) * Math.sin(node) + Math.cos(w) * Math.cos(node) * Math.cos(i)) * y,
          ).multiplyScalar(orbitRadius(body, realScale));
          expect(orbitalPosition(body, mean, realScale).distanceTo(expected)).toBeLessThan(1e-10);
        }
      }
    }
  });

  it('tilts every satellite orbit around its own JPL reference pole and node', () => {
    // J2000 equatorial poles, including Neptune's periodic correction.
    // Uranian satellites follow the spin pole, opposite the IAU north pole.
    const equatorialPoles = new Map<string, [number, number]>([
      ['Earth', [-90, 90]], ['Uranus', [77.311, 15.175]], ['Neptune', [299.33373897169497, 42.950359021491394]],
    ]);
    for (const body of bodies) {
      if (!('orbitReferencePlane' in body)) continue;
      const plane = body.orbitReferencePlane;
      const [ra, dec] = plane.kind === 'Laplace' ? [plane.poleRA, plane.poleDec] : equatorialPoles.get(body.parent)!;
      const pole = poleAt(ra, dec);
      const node = new THREE.Vector3(-Math.sin(ra * radians), Math.cos(ra * radians), 0);
      const tangent = new THREE.Vector3().crossVectors(pole, node);
      const inclination = body.inclination * radians;
      const longitude = body.ascendingNode * radians;
      const expected = sceneVector(pole.clone().multiplyScalar(Math.cos(inclination))
        .addScaledVector(node, Math.sin(inclination) * Math.sin(longitude))
        .addScaledVector(tangent, -Math.sin(inclination) * Math.cos(longitude)));
      for (const realScale of [false, true]) {
        expect(orbitPole(body.name, realScale).distanceTo(expected)).toBeLessThan(1e-8);
        const attribute = new THREE.Float32BufferAttribute(256 * 3, 3);
        writeKeplerOrbitPath(body, realScale, attribute, new THREE.Vector3());
        const point = new THREE.Vector3();
        for (let index = 0; index < attribute.count; index++) {
          point.fromBufferAttribute(attribute, index);
          expect(Math.abs(point.dot(expected)) / orbitRadius(body, realScale)).toBeLessThan(1e-7);
        }
      }
    }
  });

  it('keeps the station in low Earth orbit while following simulation time at both scales', () => {
    const station = findBody('International Space Station');
    const earth = findBody('Earth');
    const phase = initialOrbitalPhase(station, 0);
    for (const realScale of [false, true]) {
      const start = orbitalPosition(station, orbitalAngle(station, 0, phase), realScale);
      const halfOrbit = orbitalPosition(station, orbitalAngle(station, 92.5 / (2 * 1440), phase), realScale);
      expect(start.length()).toBeGreaterThan(bodyRadius(earth, realScale) + bodyRadius(station, realScale));
      expect(halfOrbit.distanceTo(start.clone().negate())).toBeLessThan(1e-10);
    }
    expect(orbitRadius(station, true) / SCENE_AU * KILOMETERS_PER_AU - earth.physicalRadiusKm).toBeCloseTo(400);
    expect(orbitPole(station.name, true).angleTo(sceneVector(new THREE.Vector3(0, 0, 1))) / radians).toBeCloseTo(51.6);
  });

  it('keeps Uranian moons nearly polar to the ecliptic and Triton retrograde to Neptune', () => {
    const up = new THREE.Vector3(0, 1, 0);
    const arielPole = orbitPole('Ariel', false);
    expect(arielPole.angleTo(up) / radians).toBeCloseTo(97.72, 1);
    expect(arielPole.clone().negate().distanceTo(up.clone().applyQuaternion(planetEquatorialOrientation('Uranus')!))).toBeLessThan(1e-10);
    const neptunePole = up.clone().applyQuaternion(planetEquatorialOrientation('Neptune')!);
    expect(orbitPole('Triton', true).angleTo(neptunePole) / radians).toBeCloseTo(157.3, 8);
    const saturnPole = up.clone().applyQuaternion(planetEquatorialOrientation('Saturn')!);
    expect(orbitPole('Enceladus', true).angleTo(saturnPole) / radians).toBeLessThan(0.1);
    expect(orbitPole('Iapetus', true).angleTo(saturnPole) / radians).toBeGreaterThan(7);
  });
});
