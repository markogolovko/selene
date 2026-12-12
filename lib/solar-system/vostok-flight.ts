import * as THREE from 'three';
import { VOSTOK_ALTITUDE_REFERENCE_KM, VOSTOK_DURATION_SECONDS, VOSTOK_EJECTION_SECOND, VOSTOK_ENTRY_SECOND, vostokAltitudeKm, vostokGroundTrack } from '../astronomy/vostok';
import type { ResourceRegistry } from './resources';

const radians = Math.PI / 180;
const sampleInterval = 10;
const sampleCount = VOSTOK_DURATION_SECONDS / sampleInterval + 1;
const directions = vostokGroundTrack.map(([, latitude, longitude]) => new THREE.Vector3().setFromSphericalCoords(
  1, Math.PI / 2 - latitude * radians, Math.PI / 2 + longitude * radians,
));

export function vostokPosition(second: number, target: THREE.Vector3): THREE.Vector3 {
  const next = vostokGroundTrack.findIndex(([time]) => time > second);
  if (next === -1) return target.copy(directions[directions.length - 1]);
  if (next === 0) return target.copy(directions[0]);
  const start = vostokGroundTrack[next - 1][0];
  const end = vostokGroundTrack[next][0];
  // Interpolation in Cartesian directions crosses the date line without a jump.
  return target.copy(directions[next - 1]).lerp(directions[next], (second - start) / (end - start))
    .setLength(1 + vostokAltitudeKm(second) / VOSTOK_ALTITUDE_REFERENCE_KM);
}

export function createVostokFlight(resources: ResourceRegistry) {
  const group = new THREE.Group();
  group.visible = false;
  const position = new THREE.Vector3();
  const vertices = new Float32Array(sampleCount * 3);
  for (let index = 0; index < sampleCount; index++) {
    vostokPosition(index * sampleInterval, position).multiplyScalar(1.002).toArray(vertices, index * 3);
  }
  const routeGeometry = resources.geometry(new THREE.BufferGeometry());
  const flownGeometry = resources.geometry(new THREE.BufferGeometry());
  const routePositions = new THREE.BufferAttribute(vertices, 3);
  routeGeometry.setAttribute('position', routePositions);
  flownGeometry.setAttribute('position', routePositions);
  const routeMaterial = resources.material(new THREE.LineBasicMaterial({ color: 0xa2bdca, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  const flownMaterial = resources.material(new THREE.LineBasicMaterial({ color: 0xffc674, transparent: true, depthWrite: false, toneMapped: false }));
  group.add(
    new THREE.Line(routeGeometry, routeMaterial),
    new THREE.Line(flownGeometry, flownMaterial),
  );
  const marker = new THREE.Group();
  const capsule = new THREE.Mesh(resources.geometry(new THREE.SphereGeometry(0.023, 16, 12)), resources.material(new THREE.MeshBasicMaterial({ color: 0xffe6ad, transparent: true, depthWrite: false, toneMapped: false })));
  const serviceModule = new THREE.Mesh(resources.geometry(new THREE.CylinderGeometry(0.018, 0.021, 0.04, 12)), resources.material(new THREE.MeshBasicMaterial({ color: 0xb9cbd3, transparent: true, depthWrite: false, toneMapped: false })));
  serviceModule.position.y = -0.029;
  marker.add(capsule, serviceModule);
  group.add(marker);
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  return {
    group,
    setOpacity(opacity: number) {
      routeMaterial.opacity = opacity * 0.55;
      flownMaterial.opacity = opacity;
      capsule.material.opacity = opacity;
      serviceModule.material.opacity = opacity;
    },
    update(second: number) {
      vostokPosition(second, marker.position);
      vostokPosition(Math.min(second + 1, VOSTOK_DURATION_SECONDS), tangent).sub(marker.position);
      if (tangent.lengthSq() > 0) marker.quaternion.setFromUnitVectors(up, tangent.normalize());
      serviceModule.visible = second < VOSTOK_ENTRY_SECOND;
      capsule.scale.setScalar(second >= VOSTOK_EJECTION_SECOND ? 0.75 : 1);
      marker.position.multiplyScalar(1.01);
      const lastFlown = Math.floor(second / sampleInterval);
      flownGeometry.setDrawRange(0, lastFlown + 1);
      routeGeometry.setDrawRange(lastFlown, sampleCount - lastFlown);
      return marker.position;
    },
  };
}
