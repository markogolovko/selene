import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bodies, findBody, isExoplanet } from '../lib/solar-data';
import { updateBodyScene, type BodyScene, type SceneBody } from '../lib/solar-system/body-scene';
import { initialOrbitalPhase, orbitRadius } from '../lib/solar-system/orbit-math';
import { projectDistantLabel } from '../lib/solar-system/distant-label';
import { calculateFocusCameraPlan } from '../lib/solar-system/camera-controller';

function fixture() {
  const objects = bodies.map((body, index): SceneBody => ({ body, group: new THREE.Group(), mesh: new THREE.Mesh(), ring: null,
    phase: initialOrbitalPhase(body, index), label: { classList: { toggle() {} } } as unknown as HTMLButtonElement }));
  const objectByName = new Map(objects.map((item) => [item.body.name, item]));
  const scene = { objects, objectByName, earth: objectByName.get('Earth'), moon: objectByName.get('Moon') } as BodyScene;
  const uniforms = { uEarthPosition: { value: new THREE.Vector3() }, uMoonPosition: { value: new THREE.Vector3() },
    uSunPosition: { value: new THREE.Vector3() }, uEarthRadius: { value: 1 }, uMoonRadius: { value: 1 }, uSunRadius: { value: 1 }, uEclipseStrength: { value: 0 } };
  const update = (days: number, realScale: boolean) => updateBodyScene(scene, { days, realScale, earthObserver: null, selected: 'Proxima Centauri',
    lunarCoordinates: () => ({ phaseAngle: 0, latitude: 0 }), exactMoonPosition: (target) => target.set(15, 0, 0),
    apophisPosition: () => false, exactBodyPosition: (_, target) => target, astronomyBodyForTarget: () => undefined, lunarShadowUniforms: uniforms });
  return { scene, update };
}

describe('Proxima planetary system', () => {
  it('includes only confirmed planets and preserves measured periods and separations', () => {
    expect(bodies.filter(isExoplanet).map((body) => body.name)).toEqual(['Proxima b', 'Proxima d']);
    expect(findBody('Proxima b').period).toBe(11.18465);
    expect(findBody('Proxima d').period).toBe(5.12338);
    expect(orbitRadius(findBody('Proxima b'), true)).toBeCloseTo(0.04848 * 14, 12);
    expect(orbitRadius(findBody('Proxima d'), true)).toBeCloseTo(0.02881 * 14, 12);
  });

  it.each([false, true])('moves planets around Proxima rather than the Sun (true scale: %s)', (scale) => {
    const { scene, update } = fixture();
    for (const name of ['Proxima b', 'Proxima d'] as const) {
      const body = findBody(name);
      update(0, scale);
      const star = scene.objectByName.get('Proxima Centauri')!.group.position;
      const planet = scene.objectByName.get(name)!.group.position;
      const start = planet.clone().sub(star);
      expect(start.length()).toBeCloseTo(orbitRadius(body, scale), 8);
      update(body.period / 4, scale);
      const quarter = planet.clone().sub(star);
      expect(Math.abs(start.dot(quarter))).toBeLessThan(1e-8);
      update(body.period, scale);
      expect(planet.clone().sub(star).distanceTo(start)).toBeLessThan(1e-8);
    }
  });

  it('frames the planetary system while preserving a closer camera', () => {
    const input = { selected: true, realScale: true, radius: 0.01, displayRadius: 1.6, currentDistance: 100,
      homeVector: [0, 64, 89] as [number, number, number], mobile: false, systemRadius: 0.04848 * 14 };
    expect(calculateFocusCameraPlan(input).distance).toBeGreaterThan(input.systemRadius * 3);
    expect(calculateFocusCameraPlan({ ...input, currentDistance: 0.04 }).distance).toBe(0.04);
  });
});

describe('distant object labels', () => {
  it('projects objects beyond the far plane and rejects off-screen and rear directions', () => {
    const camera = new THREE.PerspectiveCamera(42, 1280 / 720, 0.001, 2500);
    const placement = { x: 0, y: 0, offscreen: false };
    projectDistantLabel(new THREE.Vector3(0, 0, -4_000_000), camera, 1280, 720, placement);
    expect(placement).toEqual({ x: 640, y: 360, offscreen: false });
    for (const position of [new THREE.Vector3(4_000_000, 0, -1), new THREE.Vector3(0, 0, 4_000_000), new THREE.Vector3(0, 4_000_000, -1)]) {
      projectDistantLabel(position, camera, 1280, 720, placement);
      expect(placement.offscreen).toBe(true);
    }
    projectDistantLabel(new THREE.Vector3(4_000_000, 0, -1), camera, 1280, 720, placement);
    expect(placement.x).toBeGreaterThan(1280);
  });
});
