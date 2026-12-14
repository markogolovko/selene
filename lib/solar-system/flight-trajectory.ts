import * as THREE from 'three';

const radians = Math.PI / 180;
const turn = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3(1, 0, 0);

export function siteDirection(latitude: number, longitude: number) {
  return new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - latitude * radians, Math.PI / 2 + longitude * radians);
}

export function progress(second: number, start: number, end: number) {
  return THREE.MathUtils.clamp((second - start) / (end - start), 0, 1);
}

export function createArc() {
  const start = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  let angle = 0;
  return {
    set(from: THREE.Vector3, to: THREE.Vector3, revolutions: number) {
      start.copy(from);
      const cosine = from.dot(to);
      tangent.copy(to).addScaledVector(from, -cosine);
      if (tangent.lengthSq() < 1e-12) tangent.crossVectors(Math.abs(from.y) < 0.9 ? up : right, from);
      tangent.normalize();
      angle = Math.acos(THREE.MathUtils.clamp(cosine, -1, 1)) + revolutions * turn;
    },
    at(fraction: number, radius: number, target: THREE.Vector3) {
      return target.copy(start).multiplyScalar(Math.cos(angle * fraction))
        .addScaledVector(tangent, Math.sin(angle * fraction)).multiplyScalar(radius);
    },
    directionAt(fraction: number, target: THREE.Vector3) {
      return target.copy(start).multiplyScalar(-Math.sin(angle * fraction))
        .addScaledVector(tangent, Math.cos(angle * fraction)).multiplyScalar(Math.sign(angle));
    },
  };
}

// Blend a short section of each adjoining leg with the tangents at the edges
// of the blend. The timeline and the trajectory outside these windows stay intact.
export type FlightJoin = readonly [second: number, before: number, after?: number];

export function createFlightPath(
  position: (second: number, target: THREE.Vector3) => THREE.Vector3,
  joins: readonly FlightJoin[],
) {
  const windows = joins.map(([second, before, after = before]) => ({
    start: second - before,
    end: second + after,
    curve: new THREE.CubicBezierCurve3(),
  }));
  const sample = new THREE.Vector3();
  const step = 0.1;

  return {
    update() {
      for (const { start, end, curve } of windows) {
        const handle = (end - start) / (3 * step);
        position(start, curve.v0);
        position(end, curve.v3);
        position(start - step, sample);
        curve.v1.copy(curve.v0).addScaledVector(sample.subVectors(curve.v0, sample), handle);
        position(end + step, sample);
        curve.v2.copy(curve.v3).addScaledVector(sample.subVectors(curve.v3, sample), handle);
      }
    },
    position(this: void, second: number, target: THREE.Vector3) {
      for (const { start, end, curve } of windows) {
        if (second > start && second < end) return curve.getPoint(progress(second, start, end), target);
      }
      return position(second, target);
    },
  };
}
