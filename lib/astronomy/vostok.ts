export const VOSTOK_LAUNCH_MS = Date.UTC(1961, 3, 12, 6, 7);
export const VOSTOK_DURATION_SECONDS = 108 * 60;
export const VOSTOK_END_MS = VOSTOK_LAUNCH_MS + VOSTOK_DURATION_SECONDS * 1000;
export const VOSTOK_ALTITUDE_REFERENCE_KM = 6378;
export const VOSTOK_ENTRY_SECOND = 5494;
export const VOSTOK_EJECTION_SECOND = 5921;

// Seconds after 06:07 UTC, geodetic latitude and east longitude in degrees.
// Orbital samples follow the Energia ground track in Gammal and Tuchin (2025),
// Reconstruction of the Vostok 1 Spacecraft Trajectory, table 7. Ascent and
// descent use approximate waypoints tied to the launch/landing sites and the
// reconstruction's milestone times. The flight ends at the published 07:55 time.
export const vostokGroundTrack = [
  [0, 45.92, 63.34],
  [150, 47.4, 65.2],
  [300, 51.3, 71.4],
  [480, 57.4, 82.4],
  [687, 61.5, 96.6],
  [974, 63.6, 143.8],
  [1274, 51.94, 174.86],
  [1381, 45.93, -177.90],
  [1574, 35.47, -169.48],
  [1874, 17.55, -159.94],
  [2174, -0.73, -152.47],
  [2474, -18.83, -145.02],
  [2774, -36.25, -135.55],
  [3074, -52.04, -120.32],
  [3374, -62.32, -91.11],
  [3674, -63.64, -47.81],
  [3974, -52.66, -17.64],
  [4101, -46.03, -9.84],
  [4274, -36.88, -1.93],
  [4574, -19.34, 7.74],
  [4685, -12.63, 10.66],
  [5100, 13, 23.6],
  [VOSTOK_ENTRY_SECOND, 36, 34],
  [5780, 47.8, 41.8],
  [VOSTOK_EJECTION_SECOND, 51.1, 45.7],
  [VOSTOK_DURATION_SECONDS, 51.27, 46.0],
] as const;

// Approximate altitude profile using the published 181 × 327 km orbit.
function orbitalAltitude(second: number): number {
  return 254 + 73 * Math.cos((second - 3420) * (2 * Math.PI / 5366));
}

const altitudeStops: readonly (readonly [number, number])[] = [
  [0, 0],
  [150, 52],
  [300, 128],
  [480, 165],
  [687, orbitalAltitude(687)],
  [4685, orbitalAltitude(4685)],
  [VOSTOK_ENTRY_SECOND, 100],
  [5780, 23],
  [VOSTOK_EJECTION_SECOND, 7],
  [VOSTOK_DURATION_SECONDS, 0],
];

export function vostokAltitudeKm(second: number): number {
  if (second >= 687 && second <= 4685) return orbitalAltitude(second);
  const index = altitudeStops.findIndex(([time]) => time > second);
  if (index < 1) return 0;
  const [startTime, startAltitude] = altitudeStops[index - 1];
  const [endTime, endAltitude] = altitudeStops[index];
  return startAltitude + (endAltitude - startAltitude) * (second - startTime) / (endTime - startTime);
}
