export const ARTEMIS_LAUNCH_MS = Date.UTC(2026, 3, 1, 22, 35, 12);
export const ARTEMIS_END_MS = Date.UTC(2026, 3, 11, 0, 7);

const elapsed = (utcMs: number) => (utcMs - ARTEMIS_LAUNCH_MS) / 1000;

// NASA's postflight reports give the flyby and return milestones to the minute.
export const artemisTimeline = {
  launch: 0,
  earthOrbit: 49 * 60,
  translunar: elapsed(Date.UTC(2026, 3, 2, 23, 54, 50)),
  flybyStart: elapsed(Date.UTC(2026, 3, 6, 18, 45)),
  closestApproach: elapsed(Date.UTC(2026, 3, 6, 23)),
  flybyEnd: elapsed(Date.UTC(2026, 3, 7, 1, 40)),
  serviceSeparation: elapsed(Date.UTC(2026, 3, 10, 23, 33)),
  entry: elapsed(Date.UTC(2026, 3, 10, 23, 53)),
  splashdown: elapsed(ARTEMIS_END_MS),
} as const;

export function artemisPhase(second: number) {
  if (second < artemisTimeline.earthOrbit) return 'launch';
  if (second < artemisTimeline.translunar) return 'earthOrbit';
  if (second < artemisTimeline.flybyStart) return 'translunar';
  if (second < artemisTimeline.flybyEnd) return 'flyby';
  if (second < artemisTimeline.entry) return 'transEarth';
  if (second < artemisTimeline.splashdown) return 'entry';
  return 'splashdown';
}
