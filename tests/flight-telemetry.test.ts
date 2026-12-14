import { describe, expect, it } from 'vitest';
import { apolloTimeline } from '../lib/astronomy/apollo';
import { artemisTimeline } from '../lib/astronomy/artemis';
import { flightReading } from '../lib/astronomy/flight-telemetry';
import { spaceflightMissions, type SpaceflightMission } from '../lib/astronomy/spaceflights';
import { VOSTOK_EJECTION_SECOND } from '../lib/astronomy/vostok';

function at(mission: SpaceflightMission, second: number) {
  return flightReading(mission, new Date(spaceflightMissions[mission].launch + second * 1000));
}

describe('flight dashboard telemetry', () => {
  it.each(Object.keys(spaceflightMissions) as SpaceflightMission[])('bounds the mission clock and telemetry for %s', (mission) => {
    const start = at(mission, -60);
    const end = at(mission, start.duration + 60);
    expect(start.elapsed).toBe(0);
    expect(end.elapsed).toBe(start.duration);
    expect(start.speedKmPerSecond).toBe(0);
    expect(end.speedKmPerSecond).toBe(0);
    expect(start.altitudeKm).toBe(0);
    expect(end.altitudeKm).toBe(0);
  });

  it('switches the Apollo reference and reports Eagle while it is on the Moon', () => {
    expect(at('apollo-11', apolloTimeline.earthOrbit)).toMatchObject({ reference: 'earth' });
    expect(at('apollo-11', apolloTimeline.lunarLanding + 1)).toMatchObject({
      reference: 'moon', vehicle: 'eagle', speedKmPerSecond: 0, altitudeKm: 0,
    });
    expect(at('apollo-11', apolloTimeline.transEarth)).toMatchObject({ reference: 'earth', vehicle: undefined });
  });

  it('shows lunar-relative JPL velocity and altitude during the Artemis II pass', () => {
    const flyby = at('artemis-ii', artemisTimeline.closestApproach);
    expect(flyby.reference).toBe('moon');
    expect(flyby.speedKmPerSecond).toBeCloseTo(1.38, 2);
    expect(flyby.altitudeKm).toBeCloseTo(6545, 0);
    expect(at('artemis-ii', artemisTimeline.flybyEnd).reference).toBe('earth');
  });

  it('identifies the Vostok readout as Gagarin’s parachute after ejection', () => {
    const before = at('vostok-1', VOSTOK_EJECTION_SECOND - 1);
    const after = at('vostok-1', VOSTOK_EJECTION_SECOND);
    expect(before.vehicle).toBeUndefined();
    expect(after).toMatchObject({ vehicle: 'parachute', altitudeKm: 7 });
    expect(after.speedKmPerSecond).toBeLessThan(before.speedKmPerSecond);
  });
});
