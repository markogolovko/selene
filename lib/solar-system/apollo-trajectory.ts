import * as THREE from 'three';
import { apolloTimeline as time } from '../astronomy/apollo';
import { createArc, createFlightPath, progress, siteDirection } from './flight-trajectory';

const turn = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);

const kennedy = siteDirection(28.6084, -80.6043);
const tranquility = siteDirection(0.67408, 23.47297);
const splashdown = siteDirection(13.30, -169.15);

export const apolloJoins = [
  [time.earthOrbit, 60], [time.translunar, 240], [time.lunarOrbit, 420],
  [time.undock, 0, 180], [time.docking, 360, 0], [time.transEarth, 420], [time.entry, 120],
] as const;

// A schematic route in the current Earth–Moon frame. Surface events use the
// globe textures' coordinates and transfer legs curve between the displayed bodies.
export function createApolloTrajectory() {
  const axis = new THREE.Vector3();
  const side = new THREE.Vector3();
  const moon = new THREE.Vector3();
  const launch = new THREE.Vector3();
  const landing = new THREE.Vector3();
  const recovery = new THREE.Vector3();
  const departure = new THREE.Vector3();
  const entry = new THREE.Vector3();
  const launchOrbit = new THREE.Vector3();
  const orbitDirection = new THREE.Vector3();
  const lunarHeading = new THREE.Vector3();
  const maneuverHeading = new THREE.Vector3();
  const outbound = new THREE.CubicBezierCurve3();
  const inbound = new THREE.CubicBezierCurve3();
  const ascent = createArc();
  const parking = createArc();
  const descent = createArc();
  const rendezvous = createArc();
  const reentry = createArc();
  let earthRadius = 0;
  let moonRadius = 0;
  let parkingRadius = 0;
  let lunarOrbitRadius = 0;
  let entryRadius = 0;

  function lunarDirection(second: number, target: THREE.Vector3) {
    const angle = Math.PI - 0.65 + (30 * turn + 1.3) * progress(second, time.lunarOrbit, time.transEarth);
    return target.copy(axis).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
  }

  function columbia(second: number, target: THREE.Vector3) {
    return lunarDirection(second, target).multiplyScalar(lunarOrbitRadius).add(moon);
  }

  function position(second: number, target: THREE.Vector3) {
    if (second < time.earthOrbit) {
      const fraction = progress(second, time.launch, time.earthOrbit);
      return ascent.at(fraction, THREE.MathUtils.lerp(earthRadius, parkingRadius, fraction), target);
    }
    if (second < time.translunar) return parking.at(progress(second, time.earthOrbit, time.translunar), parkingRadius, target);
    if (second < time.lunarOrbit) return outbound.getPoint(progress(second, time.translunar, time.lunarOrbit), target);
    if (second < time.undock) return columbia(second, target);
    if (second < time.lunarLanding) {
      const fraction = progress(second, time.undock, time.lunarLanding);
      return descent.at(fraction, THREE.MathUtils.lerp(lunarOrbitRadius, moonRadius, fraction ** 5), target).add(moon);
    }
    if (second < time.lunarLiftoff) return target.copy(landing).multiplyScalar(moonRadius).add(moon);
    if (second < time.docking) {
      const fraction = progress(second, time.lunarLiftoff, time.docking);
      return rendezvous.at(fraction, THREE.MathUtils.lerp(moonRadius, lunarOrbitRadius, 1 - (1 - fraction) ** 5), target).add(moon);
    }
    if (second < time.transEarth) return columbia(second, target);
    if (second < time.entry) return inbound.getPoint(progress(second, time.transEarth, time.entry), target);
    const fraction = progress(second, time.entry, time.splashdown);
    return reentry.at(fraction, THREE.MathUtils.lerp(entryRadius, earthRadius, fraction), target);
  }

  const path = createFlightPath(position, apolloJoins);

  return {
    setFrame(moonOffset: THREE.Vector3, earthOrientation: THREE.Quaternion, moonOrientation: THREE.Quaternion, earthSize: number, moonSize: number, second: number) {
      moon.copy(moonOffset);
      axis.copy(moon).normalize();
      side.crossVectors(up, axis).normalize();
      earthRadius = earthSize;
      moonRadius = moonSize;
      parkingRadius = earthRadius * (1 + 185 / 6378);
      lunarOrbitRadius = moonRadius * (1 + 110 / 1738);
      entryRadius = earthRadius * (1 + 122 / 6378);
      const gap = moon.length() - earthRadius - moonRadius;
      // Hold Earth endpoints at the globe orientations of their historical events.
      launch.copy(kennedy).applyAxisAngle(up, -second * turn / 86_400).applyQuaternion(earthOrientation);
      recovery.copy(splashdown).applyAxisAngle(up, (time.splashdown - second) * turn / 86_400).applyQuaternion(earthOrientation);
      landing.copy(tranquility).applyQuaternion(moonOrientation);
      departure.copy(side).addScaledVector(axis, 0.3).normalize();
      entry.copy(axis).multiplyScalar(0.8).addScaledVector(side, -0.6);
      launchOrbit.copy(launch).addScaledVector(side, 0.34).normalize();
      ascent.set(launch, launchOrbit, 0);
      parking.set(launchOrbit, departure, 1);
      if (parking.directionAt(1, maneuverHeading).dot(axis) < 0) {
        parking.set(launchOrbit, departure, -1);
        parking.directionAt(1, maneuverHeading);
      }
      outbound.v0.copy(departure).multiplyScalar(parkingRadius);
      outbound.v1.copy(outbound.v0).addScaledVector(maneuverHeading, gap * 0.25);
      columbia(time.lunarOrbit, outbound.v3);
      outbound.v2.lerpVectors(outbound.v0, outbound.v3, 0.7).addScaledVector(side, gap * 0.2);

      descent.set(lunarDirection(time.undock, orbitDirection), landing, 1);
      lunarHeading.crossVectors(axis, side).cross(orbitDirection);
      if (descent.directionAt(0, maneuverHeading).dot(lunarHeading) < 0) {
        descent.set(orbitDirection, landing, -1);
      }
      rendezvous.set(landing, lunarDirection(time.docking, orbitDirection), 1);
      lunarHeading.crossVectors(axis, side).cross(orbitDirection);
      if (rendezvous.directionAt(1, maneuverHeading).dot(lunarHeading) < 0) {
        rendezvous.set(landing, orbitDirection, -1);
      }
      reentry.set(entry, recovery, 0);
      columbia(time.transEarth, inbound.v0);
      inbound.v3.copy(entry).multiplyScalar(entryRadius);
      inbound.v1.lerpVectors(inbound.v0, inbound.v3, 0.3).addScaledVector(side, -gap * 0.2);
      inbound.v2.copy(inbound.v3).addScaledVector(reentry.directionAt(0, maneuverHeading), -gap * 0.13);
      path.update();
    },
    columbia,
    position: path.position,
  };
}
