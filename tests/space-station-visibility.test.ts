import { expect, it } from 'vitest';
import * as THREE from 'three';
import { spaceflightMissions } from '../lib/astronomy/spaceflights';
import { dateToSimulationDays } from '../lib/astronomy/time';
import { findBody } from '../lib/solar-data';
import { updateBodyScene, type BodyScene, type SceneBody } from '../lib/solar-system/body-scene';

it.each([false, true])('shows the ISS only from Zarya’s launch (true scale: %s)', (realScale) => {
  const objects: SceneBody[] = (['Sun', 'Earth', 'Moon', 'International Space Station'] as const).map((name) => ({
    body: findBody(name), group: new THREE.Group(), mesh: new THREE.Mesh(), ring: null,
    phase: 0, label: { classList: { toggle() {} } } as unknown as HTMLButtonElement,
  }));
  const [, earth, moon, station] = objects;
  const objectByName = new Map(objects.map((item) => [item.body.name, item]));
  const scene = { objects, objectByName, earth, moon } as BodyScene;
  const lunarShadowUniforms = {
    uEarthPosition: { value: new THREE.Vector3() }, uMoonPosition: { value: new THREE.Vector3() },
    uSunPosition: { value: new THREE.Vector3() }, uEarthRadius: { value: 1 }, uMoonRadius: { value: 1 },
    uSunRadius: { value: 1 }, uEclipseStrength: { value: 0 },
  };
  const launch = Date.UTC(1998, 10, 20, 6, 40);
  for (const [timestamp, visible] of [
    [spaceflightMissions['vostok-1'].launch, false],
    [spaceflightMissions['apollo-11'].launch, false],
    [launch, true],
    [launch - 1, false],
    [spaceflightMissions['artemis-ii'].launch, true],
  ] as const) {
    updateBodyScene(scene, {
      days: dateToSimulationDays(new Date(timestamp)), realScale, earthObserver: null, selected: 'Earth',
      lunarCoordinates: () => ({ phaseAngle: 0, latitude: 0 }), exactMoonPosition: (target) => target.set(15, 0, 0),
      apophisPosition: () => false, exactBodyPosition: (_, target) => target,
      astronomyBodyForTarget: () => undefined, lunarShadowUniforms,
    });
    expect(station.mesh.visible).toBe(visible);
  }
});
