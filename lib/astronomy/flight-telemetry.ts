import { apolloTimeline as apollo } from './apollo';
import { artemisTimeline as artemis } from './artemis';
import artemisSamples from './artemis-telemetry.json';
import { spaceflightMissions, type SpaceflightMission } from './spaceflights';
import { VOSTOK_EJECTION_SECOND, VOSTOK_ENTRY_SECOND, vostokAltitudeKm } from './vostok';

type Sample = readonly [second: number, speedKmPerSecond: number, altitudeKm: number];
type FlightReading = {
  elapsed: number;
  duration: number;
  speedKmPerSecond: number;
  altitudeKm: number;
  reference: 'earth' | 'moon';
  vehicle?: 'eagle' | 'parachute';
};

const hour = 3600;
const earthOrbitVostok = 687;
const vostokSamples: readonly Sample[] = ([
  [0, 0], [150, 1.8], [300, 4.1], [earthOrbitVostok, 7.86],
  [3420, 7.69], [4685, 7.76], [VOSTOK_ENTRY_SECOND, 7.6],
  [5780, 0.58], [VOSTOK_EJECTION_SECOND, 0.126],
] as const).map(([second, speed]) => [second, speed, vostokAltitudeKm(second)]);

export function vostokPhase(second: number) {
  if (second < earthOrbitVostok) return 'launch';
  if (second < VOSTOK_ENTRY_SECOND) return 'earthOrbit';
  if (second < VOSTOK_EJECTION_SECOND) return 'entry';
  return 'parachute';
}

// Apollo by the Numbers and Apollo 11 Mission Report tables 7-II and 7-VII.
// The sparse milestones depict estimated speeds and altitudes between maneuvers.
const apolloEarth: readonly Sample[] = [
  [0, 0, 0], [apollo.earthOrbit, 7.793, 191],
  [apollo.translunar - 350, 7.79, 190], [apollo.translunar, 10.834, 334],
  [3 * hour + 17 * 60, 7.454, 7613], [8 * hour, 4.06, 43000],
  [24 * hour, 2.12, 150000], [48 * hour, 1.27, 278000], [apollo.lunarOrbit, 0.9, 373000],
  [apollo.transEarth, 1.1, 370000], [152 * hour, 1.53, 275000],
  [178 * hour, 2.69, 137000], [apollo.entry - hour, 6, 16000],
  [apollo.entry, 11.032, 122], [195 * hour + 12 * 60 + 7, 0.14, 7],
  [apollo.splashdown, 0, 0],
];
const apolloMoon: readonly Sample[] = [
  [apollo.lunarOrbit, 1.67, 111], [apollo.lunarOrbit + 2 * hour, 1.63, 206],
  [apollo.undock, 1.626, 116], [apollo.docking, 1.63, 110], [apollo.transEarth, 2.65, 110],
];
const eagle: readonly Sample[] = [
  [apollo.undock, 1.626, 116], [101.5 * hour, 1.62, 109], [102.55 * hour, 1.68, 15.7],
  [apollo.lunarLanding, 0, 0], [apollo.lunarLiftoff, 0, 0],
  [apollo.lunarLiftoff + 435, 1.68, 18], [apollo.docking, 1.63, 110],
];

// JPL Horizons target -1024, vector table 3, geometric UTC states in km and km/s.
// Earth center 500@399 at 30 min then 5 min before reentry; Moon center 500@301
// at 30 min. Supplement the uncovered ascent and entry with NASA milestones.
const artemisEarth: readonly Sample[] = [
  [0, 0, 0], [8 * 60, 7.65, 144], [artemis.earthOrbit, 7.8, 185],
  [108 * 60, 9.8, 225],
  ...artemisSamples.earth.map(([second, speed, altitude]): Sample => [second, speed, altitude]),
  [artemis.entry, 10.9, 122], [artemis.splashdown - 180, 0.07, 3],
  [artemis.splashdown, 0, 0],
];
const artemisMoon = artemisSamples.moon.map(([second, speed, altitude]): Sample => [second, speed, altitude]);

function measurements(samples: readonly Sample[], second: number) {
  let low = 0;
  let high = samples.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >>> 1;
    if (samples[middle][0] <= second) low = middle;
    else high = middle;
  }
  const [startTime, startSpeed, startAltitude] = samples[low];
  const [endTime, endSpeed, endAltitude] = samples[high];
  const fraction = Math.max(0, Math.min(1, (second - startTime) / (endTime - startTime)));
  return {
    speedKmPerSecond: startSpeed + (endSpeed - startSpeed) * fraction,
    altitudeKm: startAltitude + (endAltitude - startAltitude) * fraction,
  };
}

export function flightReading(mission: SpaceflightMission, date: Date): FlightReading {
  const { launch, end } = spaceflightMissions[mission];
  const duration = (end - launch) / 1000;
  const elapsed = Math.max(0, Math.min(duration, (date.getTime() - launch) / 1000));
  const clock = { elapsed, duration };

  if (mission === 'vostok-1') {
    const parachuting = elapsed >= VOSTOK_EJECTION_SECOND;
    return {
      ...clock,
      reference: 'earth',
      vehicle: parachuting ? 'parachute' : undefined,
      altitudeKm: vostokAltitudeKm(elapsed),
      speedKmPerSecond: parachuting
        ? 0.008 * (1 - (elapsed - VOSTOK_EJECTION_SECOND) / (duration - VOSTOK_EJECTION_SECOND))
        : measurements(vostokSamples, elapsed).speedKmPerSecond,
    };
  }
  if (mission === 'apollo-11') {
    const lunar = elapsed >= apollo.lunarOrbit && elapsed < apollo.transEarth;
    const inEagle = elapsed >= apollo.undock && elapsed < apollo.docking;
    const samples = inEagle ? eagle : lunar ? apolloMoon : apolloEarth;
    return { ...clock, ...measurements(samples, elapsed), reference: lunar ? 'moon' : 'earth', vehicle: inEagle ? 'eagle' : undefined };
  }

  const lunar = elapsed >= artemis.flybyStart && elapsed < artemis.flybyEnd;
  return { ...clock, ...measurements(lunar ? artemisMoon : artemisEarth, elapsed), reference: lunar ? 'moon' : 'earth' };
}
