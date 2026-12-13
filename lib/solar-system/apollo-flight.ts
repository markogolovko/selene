import * as THREE from 'three';
import { apolloTimeline as time } from '../astronomy/apollo';
import type { BodyScene } from './body-scene';
import { createApolloTrajectory } from './apollo-trajectory';
import type { ResourceRegistry } from './resources';

// Sample each leg independently so short maneuvers remain visible alongside
// the several-day transfers. The lander stays in one place on the surface.
const routeSeconds: number[] = [time.launch];
const routeLegs = [
  [time.earthOrbit, 20], [time.translunar, 80], [time.lunarOrbit, 100],
  [time.undock, 360], [time.lunarLanding, 64], [time.lunarLiftoff, 1],
  [time.docking, 64], [time.transEarth, 120], [time.entry, 100], [time.splashdown, 40],
] as const;
for (const [end, samples] of routeLegs) {
  const start = routeSeconds[routeSeconds.length - 1];
  for (let step = 1; step <= samples; step++) routeSeconds.push(THREE.MathUtils.lerp(start, end, step / samples));
}

export function createApolloFlight(resources: ResourceRegistry, earth: BodyScene['earth'], moon: BodyScene['moon']) {
  const group = new THREE.Group();
  group.visible = false;
  const route = resources.geometry(new THREE.BufferGeometry());
  const flown = resources.geometry(new THREE.BufferGeometry());
  const points = new THREE.BufferAttribute(new Float32Array(routeSeconds.length * 3), 3);
  points.setUsage(THREE.DynamicDrawUsage);
  route.setAttribute('position', points);
  flown.setAttribute('position', points);
  const aheadLine = new THREE.Line(route, resources.material(new THREE.LineBasicMaterial({ color: 0xa2bdca, opacity: 0.48, transparent: true, depthWrite: false, toneMapped: false })));
  const flownLine = new THREE.Line(flown, resources.material(new THREE.LineBasicMaterial({ color: 0xffc674, toneMapped: false })));
  aheadLine.frustumCulled = flownLine.frustumCulled = false;
  group.add(aheadLine, flownLine);

  const gold = resources.material(new THREE.MeshBasicMaterial({ color: 0xffc674, toneMapped: false }));
  const silver = resources.material(new THREE.MeshBasicMaterial({ color: 0xe6edf2, toneMapped: false }));
  const capsule = resources.geometry(new THREE.ConeGeometry(0.52, 0.85, 12));
  const serviceModule = resources.geometry(new THREE.CylinderGeometry(0.50, 0.50, 0.94, 12));
  const command = new THREE.Group();
  const service = new THREE.Mesh(serviceModule, silver);
  service.position.y = -0.5;
  command.add(new THREE.Mesh(capsule, gold), service);

  const eagle = new THREE.Group();
  const cabin = new THREE.Mesh(resources.geometry(new THREE.SphereGeometry(0.46, 8, 6)), silver);
  cabin.position.y = 0.43;
  const descentStage = new THREE.Group();
  descentStage.add(new THREE.Mesh(resources.geometry(new THREE.CylinderGeometry(0.52, 0.66, 0.38, 4)), gold));
  const landingLeg = resources.geometry(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 6));
  for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const leg = new THREE.Mesh(landingLeg, silver);
    leg.position.set(x * 0.52, -0.25, z * 0.52);
    leg.rotation.set(z * 0.58, 0, -x * 0.58);
    descentStage.add(leg);
  }
  eagle.add(cabin, descentStage);
  group.add(command, eagle);

  const trajectory = createApolloTrajectory();
  const moonOffset = new THREE.Vector3();
  const earthOrientation = new THREE.Quaternion();
  const moonOrientation = new THREE.Quaternion();
  const point = new THREE.Vector3();
  const spacecraft = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const frameTarget = new THREE.Vector3();
  const cameraBearing = new THREE.Vector3();
  const surfaceBearing = new THREE.Vector3();
  const viewSide = new THREE.Vector3();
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
      if (second !== lastSecond || earthSize !== lastEarthSize) {
        trajectory.setFrame(moonOffset, earth.mesh.getWorldQuaternion(earthOrientation), moon.mesh.getWorldQuaternion(moonOrientation), earthSize, moonSize, second);
        for (let index = 0; index < routeSeconds.length; index++) {
          trajectory.position(routeSeconds[index], point);
          points.setXYZ(index, point.x, point.y, point.z);
        }
        points.needsUpdate = true;
        const next = routeSeconds.findIndex((sample) => sample > second);
        const flownCount = next < 0 ? routeSeconds.length : next;
        flown.setDrawRange(0, flownCount);
        route.setDrawRange(Math.max(0, flownCount - 1), routeSeconds.length);
        lastSecond = second;
        lastEarthSize = earthSize;
      }
      trajectory.position(second, spacecraft);
      const split = second >= time.undock && second < time.docking;
      eagle.visible = split;
      descentStage.visible = second < time.lunarLiftoff;
      service.visible = second < time.entry;
      // Keep the command module visible during the lunar surface stay.
      if (split) {
        trajectory.columbia(second, command.position);
        trajectory.columbia(second + 1, tangent).sub(command.position);
        eagle.position.copy(spacecraft);
        point.subVectors(eagle.position, moonOffset).normalize();
        eagle.position.addScaledVector(point, moonSize * 0.035);
        eagle.quaternion.setFromUnitVectors(up, point);
      } else {
        command.position.copy(spacecraft);
        if (second < time.earthOrbit || second >= time.entry) {
          tangent.copy(command.position).normalize();
          command.position.addScaledVector(tangent, earthSize * 0.025);
        } else {
          trajectory.position(second + 1, tangent).sub(command.position);
        }
      }
      if (tangent.lengthSq() > 0) command.quaternion.setFromUnitVectors(up, tangent.normalize());

      const along = spacecraft.dot(moonOffset) / separation ** 2;
      const gapPosition = THREE.MathUtils.smoothstep(along, Math.max(0.05, earthSize / separation), 1 - Math.max(0.045, moonSize / separation));
      const inTransit = Math.sin(gapPosition * Math.PI);
      const markerSize = THREE.MathUtils.lerp(earthSize, moonSize, gapPosition) * 0.065 + separation * 0.017 * inTransit;
      command.scale.setScalar(markerSize);
      eagle.scale.setScalar(markerSize);

      frameTarget.copy(earth.group.position).addScaledVector(moonOffset, gapPosition);
      viewSide.crossVectors(up, moonOffset).normalize();
      cameraBearing.copy(up).addScaledVector(viewSide, 0.45).normalize();
      if (gapPosition > 0.5) {
        trajectory.position(time.lunarLanding, surfaceBearing).sub(moonOffset).normalize();
      } else {
        trajectory.position(second >= time.transEarth ? time.splashdown : time.launch, surfaceBearing).normalize();
      }
      cameraBearing.lerp(surfaceBearing, 0.8 * (1 - inTransit) ** 2).normalize();
      return THREE.MathUtils.lerp(earthSize * 3.9, moonSize * 5.3, gapPosition) + separation * 2.25 * inTransit;
    },
  };
}
