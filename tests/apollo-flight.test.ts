import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { APOLLO_END_MS, APOLLO_LAUNCH_MS, apolloPhase, apolloTimeline as time } from '../lib/astronomy/apollo';
import { eventsForYear, sameLocalDay } from '../lib/astronomy/events';
import { createApolloTrajectory } from '../lib/solar-system/apollo-trajectory';

describe('Apollo 11 playback', () => {
  it('lists the flight on the local calendar day of launch and preserves the mission timeline', () => {
    const launch = new Date(APOLLO_LAUNCH_MS);
    const events = eventsForYear(launch.getFullYear()).filter((event) => sameLocalDay(event.date, launch));
    expect(events).toContainEqual(expect.objectContaining({ kind: 'spaceflight', mission: 'apollo-11', date: launch }));
    expect(launch.toISOString()).toBe('1969-07-16T13:32:00.000Z');
    expect(new Date(APOLLO_END_MS).toISOString()).toBe('1969-07-24T16:50:35.000Z');
    expect(apolloPhase(time.lunarLanding - 0.001)).toBe('lunarDescent');
    expect(apolloPhase(time.lunarLanding)).toBe('lunarLanding');
    expect(apolloPhase(time.lunarLiftoff)).toBe('lunarAscent');
    expect(apolloPhase(time.splashdown)).toBe('splashdown');
  });

  it.each([[2.3, 0.9, 0.245], [0.036, 0.000597, 0.000163]])(
    'keeps the route continuous and outside both globes at a scene separation of %s',
    (separation, earthRadius, moonRadius) => {
      const trajectory = createApolloTrajectory();
      const moon = new Vector3(1, 0.08, 0.25).setLength(separation);
      const identity = new Quaternion();
      trajectory.setFrame(moon, identity, identity, earthRadius, moonRadius, time.lunarLanding);
      const position = new Vector3();
      const previous = new Vector3();
      for (const second of Object.values(time).slice(1)) {
        trajectory.position(second - 0.001, previous);
        trajectory.position(second, position);
        expect(position.distanceTo(previous)).toBeLessThan(separation * 0.00001);
      }
      for (let second = 0; second <= time.splashdown; second += 60) {
        trajectory.position(second, position);
        expect(position.length()).toBeGreaterThanOrEqual(earthRadius - 1e-10);
        expect(position.distanceTo(moon)).toBeGreaterThanOrEqual(moonRadius - 1e-10);
      }
      trajectory.position(time.lunarLanding, position);
      expect(position.distanceTo(moon)).toBeCloseTo(moonRadius, 10);
      expect(trajectory.position(time.lunarLiftoff, previous).distanceTo(position)).toBeCloseTo(0, 10);
      expect(trajectory.columbia(time.lunarLanding, previous).distanceTo(moon)).toBeGreaterThan(moonRadius);
      expect(trajectory.position(time.splashdown, position).length()).toBeCloseTo(earthRadius, 10);
    },
  );
});
