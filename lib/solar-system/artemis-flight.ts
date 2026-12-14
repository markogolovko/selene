import * as THREE from 'three';
import { artemisTimeline as time } from '../astronomy/artemis';
import { artemisJoins, createArtemisTrajectory } from './artemis-trajectory';
import type { BodyScene } from './body-scene';
import { createFlightRoute, sampleFlightLegs } from './flight-route';
import type { ResourceRegistry } from './resources';

const flybyHoldSeconds = 4 * 3600;
const flybyOverviewSeconds = 28 * 3600;

const routeSeconds = sampleFlightLegs([
  [time.earthOrbit, 24], [time.translunar, 128], [time.flybyStart, 96],
  [time.closestApproach, 32], [time.flybyEnd, 32], [time.serviceSeparation, 96],
  [time.entry, 24], [time.splashdown, 24],
], artemisJoins);

export function createArtemisFlight(
  resources: ResourceRegistry,
  earth: Pick<BodyScene['earth'], 'group' | 'mesh'>,
  moon: Pick<BodyScene['moon'], 'group' | 'mesh'>,
) {
  const group = new THREE.Group();
  group.visible = false;
  const route = createFlightRoute(resources, group, routeSeconds, 0x7fe2ff);
  const orion = new THREE.Group();
  const serviceModule = new THREE.Group();
  const white = resources.material(new THREE.MeshBasicMaterial({ color: 0xf0f6fb, toneMapped: false }));
  const blue = resources.material(new THREE.MeshBasicMaterial({ color: 0x3589ba, toneMapped: false }));
  const capsule = new THREE.Mesh(resources.geometry(new THREE.CylinderGeometry(0.19, 0.51, 0.6, 16)), white);
  const service = new THREE.Mesh(resources.geometry(new THREE.CylinderGeometry(0.44, 0.44, 0.68, 16)), white);
  service.position.y = -0.64;
  serviceModule.add(service);
  const array = resources.geometry(new THREE.BoxGeometry(1.05, 0.045, 0.27));
  for (let wing = 0; wing < 4; wing++) {
    const mount = new THREE.Group();
    mount.rotation.y = Math.PI / 4 + wing * Math.PI / 2;
    const panel = new THREE.Mesh(array, blue);
    panel.position.set(0.93, -0.55, 0);
    mount.add(panel);
    serviceModule.add(mount);
  }
  orion.add(capsule, serviceModule);
  group.add(orion);

  const trajectory = createArtemisTrajectory();
  const moonOffset = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  const frameTarget = new THREE.Vector3();
  const cameraBearing = new THREE.Vector3();
  const flybyEdge = new THREE.Vector3();
  const surfaceBearing = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let lastSecond = Number.NaN;
  let lastEarthSize = 0;

  return {
    group,
    frameTarget,
    cameraBearing,
    update(second: number) {
      group.position.copy(earth.group.position);
      moonOffset.subVectors(moon.group.position, earth.group.position);
      const separation = moonOffset.length();
      const earthSize = earth.mesh.scale.x;
      const moonSize = moon.mesh.scale.x;
      if (earthSize !== lastEarthSize) orion.scale.setScalar(earthSize * 0.065);
      if (second !== lastSecond || earthSize !== lastEarthSize) {
        trajectory.setFrame(moonOffset, earth.mesh.getWorldQuaternion(orientation), earthSize, moonSize, second);
        route.update(second, trajectory.position);
        lastSecond = second;
        lastEarthSize = earthSize;
      }
      trajectory.position(second, orion.position);
      serviceModule.visible = second < time.serviceSeparation;
      if (second < time.earthOrbit || second >= time.entry) {
        tangent.copy(orion.position).normalize();
        orion.position.addScaledVector(tangent, orion.scale.x);
      } else {
        trajectory.position(second + 1, tangent).sub(orion.position).normalize();
      }
      if (tangent.lengthSq() > 0) orion.quaternion.setFromUnitVectors(up, tangent);

      // Hold the view on the Moon during the pass so tracking and zooming do
      // not cancel out or exaggerate Orion's motion against the lunar disk.
      const nearMoon = 1 - THREE.MathUtils.smootherstep(Math.abs(second - time.closestApproach), flybyHoldSeconds, flybyOverviewSeconds);
      const earthProximity = 1 - THREE.MathUtils.smoothstep(orion.position.length(), earthSize * 1.2, separation * 0.55 + earthSize);
      const nearEarth = earthProximity * (1 - nearMoon);
      const overview = 1 - nearEarth - nearMoon;
      frameTarget.copy(earth.group.position).addScaledVector(moonOffset, overview * 0.5 + nearMoon);
      side.crossVectors(up, moonOffset).normalize();
      cameraBearing.copy(up).addScaledVector(side, 0.3).normalize();
      trajectory.position(second >= time.flybyEnd ? time.splashdown : time.launch, surfaceBearing).normalize();
      cameraBearing.addScaledVector(surfaceBearing, 0.8 * nearEarth).normalize();

      const earthDistance = earthSize * 4.4;
      trajectory.position(time.closestApproach - flybyHoldSeconds, flybyEdge);
      const approachRadius = flybyEdge.distanceTo(moonOffset);
      trajectory.position(time.closestApproach + flybyHoldSeconds, flybyEdge);
      const moonDistance = 3.35 * Math.max(approachRadius, flybyEdge.distanceTo(moonOffset));
      const overviewDistance = Math.max(separation * 2.45, earthDistance, moonDistance);
      return nearEarth * earthDistance + nearMoon * moonDistance + overview * overviewDistance;
    },
  };
}
