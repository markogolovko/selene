import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { artemisTimeline } from '../lib/astronomy/artemis';
import { vostokGroundTrack } from '../lib/astronomy/vostok';
import { apolloJoins, createApolloTrajectory } from '../lib/solar-system/apollo-trajectory';
import { artemisJoins, createArtemisTrajectory } from '../lib/solar-system/artemis-trajectory';
import { vostokPosition } from '../lib/solar-system/vostok-flight';

const up = new Vector3(0, 1, 0);
const dotTolerance = Math.cos(5 * Math.PI / 180);

function motionAt(position: (second: number, target: Vector3) => Vector3, second: number, step: number) {
  const point = position(second, new Vector3());
  return {
    incoming: point.clone().sub(position(second - step, new Vector3())),
    outgoing: position(second + step, new Vector3()).sub(point),
  };
}

it.each([[2.3, 0.9, 0.245], [0.036, 0.000597, 0.000163]])(
  'joins Apollo and Artemis maneuvers smoothly at scene separation %s',
  (separation, earthRadius, moonRadius) => {
    const moon = new Vector3(1, 0.08, 0.25).setLength(separation);
    const earthRotation = new Quaternion();
    const moonRotation = new Quaternion();
    const point = new Vector3();
    const apollo = createApolloTrajectory();
    const artemis = createArtemisTrajectory();

    for (const rotation of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      earthRotation.setFromAxisAngle(up, rotation);
      moonRotation.setFromAxisAngle(up, rotation);
      apollo.setFrame(moon, earthRotation, moonRotation, earthRadius, moonRadius, 0);
      artemis.setFrame(moon, earthRotation, earthRadius, moonRadius, 0);
      for (const [trajectory, joins] of [[apollo, apolloJoins], [artemis, artemisJoins]] as const) {
        for (const [second, before, after = before] of joins) {
          const start = second - before;
          const end = second + after;
          for (const boundary of [start, second, end]) {
            const { incoming, outgoing } = motionAt(trajectory.position, boundary, 0.01);
            expect(incoming.clone().normalize().dot(outgoing.clone().normalize())).toBeGreaterThan(dotTolerance);
            expect(outgoing.length() / incoming.length()).toBeCloseTo(1, 1);
          }
          for (let step = 0; step <= 24; step++) {
            trajectory.position(start + (end - start) * step / 24, point);
            expect(point.length()).toBeGreaterThan(earthRadius);
            expect(point.distanceTo(moon)).toBeGreaterThan(moonRadius);
          }
        }
      }
      const flyby = artemisTimeline.closestApproach;
      const { incoming, outgoing } = motionAt(artemis.position, flyby, 1);
      expect(outgoing.length() / incoming.length()).toBeCloseTo(1, 4);
      expect(incoming.length()).toBeGreaterThan(motionAt(artemis.position, flyby - 3600, 1).incoming.length());
      expect(outgoing.length()).toBeGreaterThan(motionAt(artemis.position, flyby + 3600, 1).outgoing.length());
    }
  },
);

it('checks Vostok ground-track headings on either side of every waypoint', () => {
  for (const [second] of vostokGroundTrack.slice(1, -1)) {
    const { incoming, outgoing } = motionAt(vostokPosition, second, 1);
    expect(incoming.angleTo(outgoing)).toBeLessThan(16 * Math.PI / 180);
  }
});
