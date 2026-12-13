import * as THREE from 'three';
import { apolloTimeline as time } from '../astronomy/apollo';

const radians = Math.PI / 180;
const turn = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3(1, 0, 0);

function siteDirection(latitude: number, longitude: number) {
  return new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - latitude * radians, Math.PI / 2 + longitude * radians);
}

const kennedy = siteDirection(28.6084, -80.6043);
const tranquility = siteDirection(0.67408, 23.47297);
const splashdown = siteDirection(13.30, -169.15);

function progress(second: number, start: number, end: number) {
  return THREE.MathUtils.clamp((second - start) / (end - start), 0, 1);
}

function createArc() {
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
  };
}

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
  const transferStart = new THREE.Vector3();
  const transferEnd = new THREE.Vector3();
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
  let bend = 0;

  function lunarDirection(second: number, target: THREE.Vector3) {
    const angle = Math.PI - 0.65 + (30 * turn + 1.3) * progress(second, time.lunarOrbit, time.transEarth);
    return target.copy(axis).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
  }

  function columbia(second: number, target: THREE.Vector3) {
    return lunarDirection(second, target).multiplyScalar(lunarOrbitRadius).add(moon);
  }

  function transfer(fraction: number, outbound: boolean, target: THREE.Vector3) {
    if (outbound) {
      transferStart.copy(departure).multiplyScalar(parkingRadius);
      columbia(time.lunarOrbit, transferEnd);
    } else {
      columbia(time.transEarth, transferStart);
      transferEnd.copy(entry).multiplyScalar(entryRadius);
    }
    return target.lerpVectors(transferStart, transferEnd, fraction)
      .addScaledVector(side, Math.sin(Math.PI * fraction) * bend * (outbound ? 1 : -1));
  }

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
      bend = (moon.length() - earthRadius - moonRadius) * 0.24;
      // Hold Earth endpoints at the globe orientations of their historical events.
      launch.copy(kennedy).applyAxisAngle(up, -second * turn / 86_400).applyQuaternion(earthOrientation);
      recovery.copy(splashdown).applyAxisAngle(up, (time.splashdown - second) * turn / 86_400).applyQuaternion(earthOrientation);
      landing.copy(tranquility).applyQuaternion(moonOrientation);
      departure.copy(axis).multiplyScalar(0.8).addScaledVector(side, 0.6);
      entry.copy(axis).multiplyScalar(0.8).addScaledVector(side, -0.6);
      launchOrbit.copy(launch).addScaledVector(side, 0.34).normalize();
      ascent.set(launch, launchOrbit, 0);
      parking.set(launchOrbit, departure, 1);
      descent.set(lunarDirection(time.undock, orbitDirection), landing, 1);
      rendezvous.set(landing, lunarDirection(time.docking, orbitDirection), 1);
      reentry.set(entry, recovery, 0);
    },
    columbia,
    position(second: number, target: THREE.Vector3) {
      if (second < time.earthOrbit) {
        const fraction = progress(second, time.launch, time.earthOrbit);
        return ascent.at(fraction, THREE.MathUtils.lerp(earthRadius, parkingRadius, fraction), target);
      }
      if (second < time.translunar) return parking.at(progress(second, time.earthOrbit, time.translunar), parkingRadius, target);
      if (second < time.lunarOrbit) return transfer(progress(second, time.translunar, time.lunarOrbit), true, target);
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
      if (second < time.entry) return transfer(progress(second, time.transEarth, time.entry), false, target);
      const fraction = progress(second, time.entry, time.splashdown);
      return reentry.at(fraction, THREE.MathUtils.lerp(entryRadius, earthRadius, fraction), target);
    },
  };
}
