export const APOLLO_LAUNCH_MS = Date.UTC(1969, 6, 16, 13, 32);

const elapsed = (hours: number, minutes: number, seconds: number) => hours * 3600 + minutes * 60 + seconds;

// Ground elapsed times from NASA's Apollo by the Numbers mission timeline.
export const apolloTimeline = {
  launch: 0,
  earthOrbit: elapsed(0, 11, 49.3),
  translunar: elapsed(2, 50, 13.03),
  lunarOrbit: elapsed(75, 55, 52),
  undock: elapsed(100, 12, 0),
  lunarLanding: elapsed(102, 45, 39.9),
  lunarLiftoff: elapsed(124, 22, 0.79),
  docking: elapsed(128, 3, 0),
  transEarth: elapsed(135, 26, 13.69),
  entry: elapsed(195, 3, 5.7),
  splashdown: elapsed(195, 18, 35),
} as const;

export const APOLLO_END_MS = APOLLO_LAUNCH_MS + apolloTimeline.splashdown * 1000;

export function apolloPhase(second: number) {
  if (second < apolloTimeline.earthOrbit) return 'launch';
  if (second < apolloTimeline.translunar) return 'earthOrbit';
  if (second < apolloTimeline.lunarOrbit) return 'translunar';
  if (second < apolloTimeline.undock) return 'lunarOrbit';
  if (second < apolloTimeline.lunarLanding) return 'lunarDescent';
  if (second < apolloTimeline.lunarLiftoff) return 'lunarLanding';
  if (second < apolloTimeline.docking) return 'lunarAscent';
  if (second < apolloTimeline.transEarth) return 'lunarOrbit';
  if (second < apolloTimeline.entry) return 'transEarth';
  if (second < apolloTimeline.splashdown) return 'entry';
  return 'splashdown';
}
