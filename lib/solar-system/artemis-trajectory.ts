import * as THREE from 'three';
import { artemisTimeline as time } from '../astronomy/artemis';
import { createArc, createFlightPath, progress, siteDirection } from './flight-trajectory';

const turn = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const pad = siteDirection(28.627, -80.621);
const recoverySite = siteDirection(32, -119);
const entryDirection = siteDirection(30, -150);
const flybyAngle = 1.22;

export const artemisJoins = [
  [time.earthOrbit, 240], [time.translunar, 900],
  [time.serviceSeparation, 540], [time.entry, 300],
] as const;

const transferParameters = Float64Array.from({ length: 129 }, (_, index) => (
  (1 - Math.cos(Math.PI * index / 128)) * 0.5
));

// Concentrate arc-length samples at both ends, where the curve can bend
// tightly around a small body in true scale.
function createTransferCurve() {
  const curve = new THREE.CubicBezierCurve3();
  const distances = new Float64Array(transferParameters.length);
  const previous = new THREE.Vector3();
  const next = new THREE.Vector3();

  return {
    curve,
    measure() {
      curve.getPoint(0, previous);
      for (let index = 1; index < distances.length; index++) {
        curve.getPoint(transferParameters[index], next);
        distances[index] = distances[index - 1] + previous.distanceTo(next);
        previous.copy(next);
      }
      return distances[distances.length - 1];
    },
    at(distance: number, target: THREE.Vector3) {
      let low = 0;
      let high = distances.length - 1;
      while (high - low > 1) {
        const middle = (low + high) >>> 1;
        if (distances[middle] < distance) low = middle;
        else high = middle;
      }
      const fraction = progress(distance, distances[low], distances[high]);
      return curve.getPoint(THREE.MathUtils.lerp(transferParameters[low], transferParameters[high], fraction), target);
    },
  };
}

function distanceOverTime(fraction: number, duration: number, startSpeed: number, endSpeed: number) {
  // Integrate a smoothstep between the boundary speeds.
  return duration * fraction * (
    startSpeed + (endSpeed - startSpeed) * fraction ** 2 * (1 - 0.5 * fraction)
  );
}

export function createArtemisTrajectory() {
  const moon = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const side = new THREE.Vector3();
  const launch = new THREE.Vector3();
  const orbitStart = new THREE.Vector3();
  const departure = new THREE.Vector3();
  const departureTangent = new THREE.Vector3();
  const lunarTangent = new THREE.Vector3();
  const approach = new THREE.Vector3();
  const entry = new THREE.Vector3();
  const recovery = new THREE.Vector3();
  const ascent = createArc();
  const orbit = createArc();
  const approachArc = createArc();
  const reentry = createArc();
  const outbound = createTransferCurve();
  const inbound = createTransferCurve();
  const outboundDuration = time.closestApproach - time.translunar;
  const inboundDuration = time.serviceSeparation - time.closestApproach;
  let earthRadius = 0;
  let orbitRadius = 0;
  let orbitHeight = 0;
  let approachRadius = 0;
  let entryRadius = 0;
  let flybyRadius = 0;
  let outboundLength = 0;
  let inboundLength = 0;
  let halfFlybyLength = 0;
  let departureSpeed = 0;
  let closestSpeed = 0;
  let arrivalSpeed = 0;

  function lunarPass(angle: number, target: THREE.Vector3) {
    return target.copy(moon).addScaledVector(axis, flybyRadius * Math.cos(angle))
      .addScaledVector(side, flybyRadius * Math.sin(angle));
  }

  function lunarPassHeading(angle: number, target: THREE.Vector3) {
    return target.copy(axis).multiplyScalar(Math.sin(angle)).addScaledVector(side, -Math.cos(angle));
  }

  function position(second: number, target: THREE.Vector3) {
    if (second < time.earthOrbit) {
      const fraction = progress(second, time.launch, time.earthOrbit);
      return ascent.at(fraction, THREE.MathUtils.lerp(earthRadius, orbitRadius, fraction), target);
    }
    if (second < time.translunar) {
      const fraction = progress(second, time.earthOrbit, time.translunar);
      return orbit.at(fraction, orbitRadius + orbitHeight * Math.sin(Math.PI * fraction) ** 2, target);
    }
    if (second < time.closestApproach) {
      const fraction = progress(second, time.translunar, time.closestApproach);
      const distance = distanceOverTime(fraction, outboundDuration, departureSpeed, closestSpeed);
      if (distance < outboundLength) return outbound.at(distance, target);
      return lunarPass((outboundLength + halfFlybyLength - distance) / flybyRadius, target);
    }
    if (second < time.serviceSeparation) {
      const fraction = progress(second, time.closestApproach, time.serviceSeparation);
      const distance = distanceOverTime(fraction, inboundDuration, closestSpeed, arrivalSpeed);
      if (distance < halfFlybyLength) return lunarPass(-distance / flybyRadius, target);
      return inbound.at(distance - halfFlybyLength, target);
    }
    if (second < time.entry) {
      const fraction = progress(second, time.serviceSeparation, time.entry);
      return approachArc.at(fraction, THREE.MathUtils.lerp(approachRadius, entryRadius, fraction), target);
    }
    const fraction = progress(second, time.entry, time.splashdown);
    return reentry.at(fraction, THREE.MathUtils.lerp(entryRadius, earthRadius, fraction), target);
  }

  const path = createFlightPath(position, artemisJoins);

  return {
    setFrame(moonOffset: THREE.Vector3, earthOrientation: THREE.Quaternion, earthSize: number, moonSize: number, second: number) {
      moon.copy(moonOffset);
      const separation = moon.length();
      axis.copy(moon).normalize();
      side.crossVectors(up, axis).normalize();
      earthRadius = earthSize;
      orbitRadius = earthRadius * (1 + 185 / 6378);
      orbitHeight = Math.min(earthRadius * 5.9, (separation - earthRadius - moonSize) * 0.6);
      approachRadius = Math.min(earthRadius * 2, earthRadius + (separation - earthRadius - moonSize) * 0.55);
      entryRadius = earthRadius * (1 + 122 / 6378);
      flybyRadius = moonSize * (1 + 6545 / 1738);

      // Rotate the globe-fixed sites to the Earth orientation at the event.
      launch.copy(pad).applyAxisAngle(up, -second * turn / 86_400).applyQuaternion(earthOrientation);
      entry.copy(entryDirection).applyAxisAngle(up, (time.entry - second) * turn / 86_400).applyQuaternion(earthOrientation);
      recovery.copy(recoverySite).applyAxisAngle(up, (time.splashdown - second) * turn / 86_400).applyQuaternion(earthOrientation);
      orbitStart.copy(launch).addScaledVector(side, 0.3).normalize();
      departure.copy(side).addScaledVector(axis, 0.3).normalize();
      approach.copy(axis).addScaledVector(side, -0.8).normalize();
      ascent.set(launch, orbitStart, 0);
      orbit.set(orbitStart, departure, 1);
      if (orbit.directionAt(1, departureTangent).dot(axis) < 0) {
        orbit.set(orbitStart, departure, -1);
        orbit.directionAt(1, departureTangent);
      }
      approachArc.set(approach, entry, 0);
      reentry.set(entry, recovery, 0);

      // Join either side of the transfer to a single pass around the lunar far side.
      outbound.curve.v0.copy(departure).multiplyScalar(orbitRadius);
      outbound.curve.v1.copy(outbound.curve.v0).addScaledVector(departureTangent, separation * 0.2);
      lunarPass(flybyAngle, outbound.curve.v3);
      outbound.curve.v2.copy(outbound.curve.v3).addScaledVector(lunarPassHeading(flybyAngle, lunarTangent), -flybyRadius * 0.75);

      lunarPass(-flybyAngle, inbound.curve.v0);
      inbound.curve.v1.copy(inbound.curve.v0).addScaledVector(lunarPassHeading(-flybyAngle, lunarTangent), flybyRadius * 0.75);
      inbound.curve.v3.copy(approach).multiplyScalar(approachRadius);
      inbound.curve.v2.copy(inbound.curve.v3).addScaledVector(approach, separation * 0.2);
      outboundLength = outbound.measure();
      inboundLength = inbound.measure();
      halfFlybyLength = flybyRadius * flybyAngle;
      const outboundAverage = (outboundLength + halfFlybyLength) / outboundDuration;
      const inboundAverage = (inboundLength + halfFlybyLength) / inboundDuration;
      closestSpeed = Math.min(1.12 * Math.max(outboundAverage, inboundAverage), 1.65 * Math.min(outboundAverage, inboundAverage));
      departureSpeed = 2 * outboundAverage - closestSpeed;
      arrivalSpeed = 2 * inboundAverage - closestSpeed;
      path.update();
    },
    position: path.position,
  };
}
