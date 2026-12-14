import * as THREE from 'three';
import type { FlightJoin } from './flight-trajectory';
import type { ResourceRegistry } from './resources';

export function sampleFlightLegs(legs: readonly (readonly [end: number, samples: number])[], joins: readonly FlightJoin[]) {
  const routeSeconds = [0];
  for (const [end, samples] of legs) {
    const start = routeSeconds[routeSeconds.length - 1];
    for (let step = 1; step <= samples; step++) routeSeconds.push(THREE.MathUtils.lerp(start, end, step / samples));
  }
  for (const [second, before, after = before] of joins) {
    for (let step = 0; step <= 16; step++) {
      routeSeconds.push(THREE.MathUtils.lerp(second - before, second + after, step / 16));
    }
  }
  return [...new Set(routeSeconds)].sort((first, second) => first - second);
}

export function createFlightRoute(resources: ResourceRegistry, group: THREE.Group, routeSeconds: number[], color: number) {
  const route = resources.geometry(new THREE.BufferGeometry());
  const flown = resources.geometry(new THREE.BufferGeometry());
  const points = new THREE.BufferAttribute(new Float32Array(routeSeconds.length * 3), 3);
  points.setUsage(THREE.DynamicDrawUsage);
  route.setAttribute('position', points);
  flown.setAttribute('position', points);
  const aheadLine = new THREE.Line(route, resources.material(new THREE.LineBasicMaterial({ color: 0xa2bdca, opacity: 0.48, transparent: true, depthWrite: false, toneMapped: false })));
  const flownLine = new THREE.Line(flown, resources.material(new THREE.LineBasicMaterial({ color, toneMapped: false })));
  aheadLine.frustumCulled = flownLine.frustumCulled = false;
  group.add(aheadLine, flownLine);

  const point = new THREE.Vector3();
  return {
    update(second: number, position: (second: number, target: THREE.Vector3) => THREE.Vector3) {
      for (let index = 0; index < routeSeconds.length; index++) {
        position(routeSeconds[index], point);
        points.setXYZ(index, point.x, point.y, point.z);
      }
      points.needsUpdate = true;
      const next = routeSeconds.findIndex((sample) => sample > second);
      const flownCount = next < 0 ? routeSeconds.length : next;
      flown.setDrawRange(0, flownCount);
      const remainingStart = Math.max(0, flownCount - 1);
      route.setDrawRange(remainingStart, routeSeconds.length - remainingStart);
    },
  };
}
