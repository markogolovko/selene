// Satellite radii and GM values: JPL Planetary Satellite Physical Parameters.
// Mean orbital elements: https://ssd.jpl.nasa.gov/sats/elem/ (J2000).
// Nodes are relative to each reference plane’s node on the ICRF equator;
// Laplace pole RA/Dec are ICRF degrees. Equatorial planes use the parent pole.
// Planet nodes: https://ssd.jpl.nasa.gov/planets/approx_pos.html (J2000).
// Satellite masses are converted from GM with G = 6.67430 × 10⁻¹¹ m³ kg⁻¹ s⁻².
// Dwarf planet physical parameters: https://ssd.jpl.nasa.gov/planets/phys_par.html
// Dwarf planet orbital elements: https://ssd-api.jpl.nasa.gov/sbdb.api (J2000 equinox,
// epoch 2461200.5 except Pluto at 2457588.5). Their paths are two-body approximations.
// Apophis orbital/physical parameters: https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=99942&full-prec=true&phys-par=true
// J2000 equinox, epoch 2461200.5. These elements are the fallback outside the
// bundled 2026-2031 Horizons ephemeris, which models the 2029 Earth encounter.
export const bodies = [
  { name: 'Sun', color: '#ffc56a', radius: 3.6, physicalRadiusKm: 695_700, radiusBasis: 'Mean', massKg: 1.9884e30, distance: 0, eccentricity: 0, inclination: 0, periapsis: 0, rotationPeriod: 25.38, period: 0, kind: 'G-TYPE STAR' },
  { name: 'Mercury', color: '#aea69a', radius: 0.48, physicalRadiusKm: 2_440.53, radiusBasis: 'Equatorial', massKg: 0.330103e24, distance: 7, eccentricity: 0.2056, inclination: 7.0, periapsis: 29.1, ascendingNode: 48.3308, rotationPeriod: 58.65, period: 87.97, kind: 'TERRESTRIAL PLANET' },
  { name: 'Venus', color: '#e4bb7f', radius: 0.83, physicalRadiusKm: 6_051.8, radiusBasis: 'Equatorial', massKg: 4.86731e24, distance: 10, eccentricity: 0.0068, inclination: 3.4, periapsis: 54.9, ascendingNode: 76.6798, rotationPeriod: -243.03, period: 224.7, kind: 'TERRESTRIAL PLANET' },
  { name: 'Earth', color: '#68b6e7', radius: 0.9, physicalRadiusKm: 6_378.137, radiusBasis: 'Equatorial', massKg: 5.97217e24, distance: 14, eccentricity: 0.0167, inclination: 0, periapsis: 102.9, ascendingNode: 0, rotationPeriod: 1, period: 365.25, kind: 'TERRESTRIAL PLANET' },
  { name: 'Moon', parent: 'Earth', orbitRadiusKm: 384_400, phaseDegrees: 135.27, color: '#c6c7cc', radius: 0.245, physicalRadiusKm: 1_738.1, radiusBasis: 'Equatorial', massKg: 0.07346e24, distance: 2.3, eccentricity: 0.0549, inclination: 5.1, periapsis: 318.2, ascendingNode: 125.08, rotationPeriod: 27.32, period: 27.32, kind: 'EARTH’S NATURAL SATELLITE' },
  { name: 'Mars', color: '#e68e68', radius: 0.65, physicalRadiusKm: 3_396.19, radiusBasis: 'Equatorial', massKg: 0.641691e24, distance: 18.5, eccentricity: 0.0934, inclination: 1.9, periapsis: 250.0, ascendingNode: 49.5595, rotationPeriod: 1.03, period: 686.98, kind: 'TERRESTRIAL PLANET' },
  { name: 'Ceres', color: '#aea99f', radius: 0.22, physicalRadiusKm: 469.7, radiusBasis: 'Mean', massKg: 938.416e18, distance: 22.5, semiMajorAxisAU: 2.77, eccentricity: 0.0797, inclination: 10.6, periapsis: 73.3, ascendingNode: 80.2, meanAnomalyDegrees: 274, orbitalEpochJulianDay: 2461200.5, rotationPeriod: 0.37809042, period: 4.61 * 365.25, kind: 'DWARF PLANET' },
  { name: 'Phobos', parent: 'Mars', orbitRadiusKm: 9_375, phaseDegrees: 189.7, color: '#9b8876', radius: 0.075, physicalRadiusKm: 11.08, radiusBasis: 'Mean', massKg: 1.0618342e16, distance: 1.2, eccentricity: 0.015, inclination: 1.1, periapsis: 216.3, orbitReferencePlane: { kind: 'Laplace', poleRA: 317.7, poleDec: 52.9 }, ascendingNode: 169.2, rotationPeriod: 0.3187, period: 0.3187, kind: 'MARS’S NATURAL SATELLITE' },
  { name: 'Deimos', parent: 'Mars', orbitRadiusKm: 23_457, phaseDegrees: 205, color: '#aaa092', radius: 0.065, physicalRadiusKm: 6.2, radiusBasis: 'Mean', massKg: 1.4413497e15, distance: 1.8, eccentricity: 0, inclination: 1.8, periapsis: 0, orbitReferencePlane: { kind: 'Laplace', poleRA: 316.6, poleDec: 53.5 }, ascendingNode: 54.3, rotationPeriod: 1.2625, period: 1.2625, kind: 'MARS’S NATURAL SATELLITE' },
  { name: 'Jupiter', color: '#d5b79a', radius: 2.05, physicalRadiusKm: 71_492, radiusBasis: 'Equatorial', massKg: 1_898.125e24, distance: 25, eccentricity: 0.0484, inclination: 1.3, periapsis: 273.9, ascendingNode: 100.4739, rotationPeriod: 0.41, period: 4332.59, kind: 'GAS GIANT' },
  { name: 'Io', parent: 'Jupiter', orbitRadiusKm: 421_800, phaseDegrees: 330.9, color: '#d9c36b', radius: 0.11, physicalRadiusKm: 1_821.49, radiusBasis: 'Mean', massKg: 8.9296488e22, distance: 2.8, eccentricity: 0.004, inclination: 0, periapsis: 49.1, orbitReferencePlane: { kind: 'Laplace', poleRA: 268.1, poleDec: 64.5 }, ascendingNode: 0, rotationPeriod: 1.762732, period: 1.762732, kind: 'JUPITER’S NATURAL SATELLITE' },
  { name: 'Europa', parent: 'Jupiter', orbitRadiusKm: 671_100, phaseDegrees: 345.4, color: '#c8b894', radius: 0.10, physicalRadiusKm: 1_560.8, radiusBasis: 'Mean', massKg: 4.7985738e22, distance: 3.5, eccentricity: 0.009, inclination: 0.5, periapsis: 45, orbitReferencePlane: { kind: 'Laplace', poleRA: 268.1, poleDec: 64.5 }, ascendingNode: 184, rotationPeriod: 3.525463, period: 3.525463, kind: 'JUPITER’S NATURAL SATELLITE' },
  { name: 'Ganymede', parent: 'Jupiter', orbitRadiusKm: 1_070_400, phaseDegrees: 324.8, color: '#938879', radius: 0.14, physicalRadiusKm: 2_631.2, radiusBasis: 'Mean', massKg: 1.4814786e23, distance: 4.4, eccentricity: 0.001, inclination: 0.2, periapsis: 198.3, orbitReferencePlane: { kind: 'Laplace', poleRA: 268.2, poleDec: 64.6 }, ascendingNode: 58.5, rotationPeriod: 7.155588, period: 7.155588, kind: 'JUPITER’S NATURAL SATELLITE' },
  { name: 'Callisto', parent: 'Jupiter', orbitRadiusKm: 1_882_700, phaseDegrees: 87.4, color: '#756d64', radius: 0.13, physicalRadiusKm: 2_410.3, radiusBasis: 'Mean', massKg: 1.0756609e23, distance: 5.6, eccentricity: 0.007, inclination: 0.3, periapsis: 43.8, orbitReferencePlane: { kind: 'Laplace', poleRA: 268.7, poleDec: 64.8 }, ascendingNode: 309.1, rotationPeriod: 16.69044, period: 16.69044, kind: 'JUPITER’S NATURAL SATELLITE' },
  { name: 'Saturn', color: '#d9c696', radius: 1.7, physicalRadiusKm: 60_268, radiusBasis: 'Equatorial', massKg: 568.317e24, distance: 33, eccentricity: 0.0539, inclination: 2.5, periapsis: 339.4, ascendingNode: 113.6624, rotationPeriod: 0.44, period: 10759.22, kind: 'GAS GIANT' },
  { name: 'Mimas', parent: 'Saturn', orbitRadiusKm: 186_000, phaseDegrees: 275.3, color: '#b9b5ab', radius: 0.08, physicalRadiusKm: 198.2, radiusBasis: 'Mean', massKg: 3.7509402e19, distance: 4.1, eccentricity: 0.020, inclination: 1.6, periapsis: 160.4, orbitReferencePlane: { kind: 'Laplace', poleRA: 40.6, poleDec: 83.5 }, ascendingNode: 66.2, rotationPeriod: 0.942422, period: 0.942422, kind: 'SATURN’S NATURAL SATELLITE' },
  { name: 'Enceladus', parent: 'Saturn', orbitRadiusKm: 238_400, phaseDegrees: 57, color: '#e2e6e5', radius: 0.08, physicalRadiusKm: 252.1, radiusBasis: 'Mean', massKg: 1.0803185e20, distance: 4.7, eccentricity: 0.005, inclination: 0, periapsis: 119.5, orbitReferencePlane: { kind: 'Laplace', poleRA: 40.6, poleDec: 83.5 }, ascendingNode: 0, rotationPeriod: 1.370218, period: 1.370218, kind: 'SATURN’S NATURAL SATELLITE' },
  { name: 'Tethys', parent: 'Saturn', orbitRadiusKm: 295_000, phaseDegrees: 0, color: '#d3d3ca', radius: 0.09, physicalRadiusKm: 531.1, radiusBasis: 'Mean', massKg: 6.1749592e20, distance: 5.3, eccentricity: 0.001, inclination: 1.1, periapsis: 335.3, orbitReferencePlane: { kind: 'Laplace', poleRA: 40.6, poleDec: 83.5 }, ascendingNode: 273, rotationPeriod: 1.887802, period: 1.887802, kind: 'SATURN’S NATURAL SATELLITE' },
  { name: 'Dione', parent: 'Saturn', orbitRadiusKm: 377_700, phaseDegrees: 212, color: '#c7c8c2', radius: 0.09, physicalRadiusKm: 561.4, radiusBasis: 'Mean', massKg: 1.0954867e21, distance: 6, eccentricity: 0.002, inclination: 0, periapsis: 116, orbitReferencePlane: { kind: 'Laplace', poleRA: 40.6, poleDec: 83.5 }, ascendingNode: 0, rotationPeriod: 2.736916, period: 2.736916, kind: 'SATURN’S NATURAL SATELLITE' },
  { name: 'Rhea', parent: 'Saturn', orbitRadiusKm: 527_200, phaseDegrees: 31.5, color: '#b9bab5', radius: 0.10, physicalRadiusKm: 763.5, radiusBasis: 'Mean', massKg: 2.3064853e21, distance: 7, eccentricity: 0.001, inclination: 0.3, periapsis: 44.3, orbitReferencePlane: { kind: 'Laplace', poleRA: 40.6, poleDec: 83.5 }, ascendingNode: 133.7, rotationPeriod: 4.517503, period: 4.517503, kind: 'SATURN’S NATURAL SATELLITE' },
  { name: 'Titan', parent: 'Saturn', orbitRadiusKm: 1_221_900, phaseDegrees: 11.7, color: '#d49a54', radius: 0.14, physicalRadiusKm: 2_574.76, radiusBasis: 'Mean', massKg: 1.3451803e23, distance: 8.5, eccentricity: 0.029, inclination: 0.3, periapsis: 78.3, orbitReferencePlane: { kind: 'Laplace', poleRA: 36.4, poleDec: 84 }, ascendingNode: 78.6, rotationPeriod: 15.945448, period: 15.945448, kind: 'SATURN’S NATURAL SATELLITE' },
  { name: 'Iapetus', parent: 'Saturn', orbitRadiusKm: 3_561_700, phaseDegrees: 74.8, color: '#9c9588', radius: 0.10, physicalRadiusKm: 734.3, radiusBasis: 'Mean', massKg: 1.8056592e21, distance: 10.5, eccentricity: 0.028, inclination: 7.6, periapsis: 254.5, orbitReferencePlane: { kind: 'Laplace', poleRA: 288.7, poleDec: 78.9 }, ascendingNode: 86.5, rotationPeriod: 79.331002, period: 79.331002, kind: 'SATURN’S NATURAL SATELLITE' },
  { name: 'Uranus', color: '#9ad7df', radius: 1.18, physicalRadiusKm: 25_559, radiusBasis: 'Equatorial', massKg: 86.8099e24, distance: 41, eccentricity: 0.0473, inclination: 0.8, periapsis: 96.7, ascendingNode: 74.0169, rotationPeriod: -0.72, period: 30688.5, kind: 'ICE GIANT' },
  { name: 'Miranda', parent: 'Uranus', orbitRadiusKm: 129_846, phaseDegrees: 73, color: '#b9bab6', radius: 0.08, physicalRadiusKm: 235.8, radiusBasis: 'Mean', massKg: 6.4426232e19, distance: 2, eccentricity: 0.001, inclination: 4.4, periapsis: 154.8, orbitReferencePlane: { kind: 'equatorial' }, ascendingNode: 100.9, rotationPeriod: 1.413479, period: 1.413479, kind: 'URANUS’S NATURAL SATELLITE' },
  { name: 'Ariel', parent: 'Uranus', orbitRadiusKm: 190_929, phaseDegrees: 193.5, color: '#d0d2ce', radius: 0.09, physicalRadiusKm: 578.9, radiusBasis: 'Mean', massKg: 1.2510675e21, distance: 2.6, eccentricity: 0.001, inclination: 0, periapsis: 9.6, orbitReferencePlane: { kind: 'equatorial' }, ascendingNode: 0, rotationPeriod: 2.520379, period: 2.520379, kind: 'URANUS’S NATURAL SATELLITE' },
  { name: 'Umbriel', parent: 'Uranus', orbitRadiusKm: 265_986, phaseDegrees: 253, color: '#777a78', radius: 0.09, physicalRadiusKm: 584.7, radiusBasis: 'Mean', massKg: 1.2750401e21, distance: 3.2, eccentricity: 0.004, inclination: 0.1, periapsis: 183.4, orbitReferencePlane: { kind: 'equatorial' }, ascendingNode: 174.8, rotationPeriod: 4.144177, period: 4.144177, kind: 'URANUS’S NATURAL SATELLITE' },
  { name: 'Titania', parent: 'Uranus', orbitRadiusKm: 436_298, phaseDegrees: 68.1, color: '#a9aaa6', radius: 0.11, physicalRadiusKm: 788.9, radiusBasis: 'Mean', massKg: 3.3996074e21, distance: 4, eccentricity: 0.002, inclination: 0.1, periapsis: 184, orbitReferencePlane: { kind: 'equatorial' }, ascendingNode: 29.5, rotationPeriod: 8.705869, period: 8.705869, kind: 'URANUS’S NATURAL SATELLITE' },
  { name: 'Oberon', parent: 'Uranus', orbitRadiusKm: 583_511, phaseDegrees: 143.6, color: '#8d8983', radius: 0.105, physicalRadiusKm: 761.4, radiusBasis: 'Mean', massKg: 3.075978e21, distance: 4.8, eccentricity: 0.002, inclination: 0.1, periapsis: 132.2, orbitReferencePlane: { kind: 'equatorial' }, ascendingNode: 76.8, rotationPeriod: 13.463237, period: 13.463237, kind: 'URANUS’S NATURAL SATELLITE' },
  { name: 'Neptune', color: '#638ce9', radius: 1.14, physicalRadiusKm: 24_764, radiusBasis: 'Equatorial', massKg: 102.4092e24, distance: 49, eccentricity: 0.0086, inclination: 1.8, periapsis: 273.2, ascendingNode: 131.7842, rotationPeriod: 0.67, period: 60182, kind: 'ICE GIANT' },
  { name: 'Triton', parent: 'Neptune', orbitRadiusKm: 354_800, phaseDegrees: 63, color: '#c9b9ad', radius: 0.11, physicalRadiusKm: 1_352.6, radiusBasis: 'Mean', massKg: 2.1402926e22, distance: 2.7, eccentricity: 0, inclination: 157.3, periapsis: 0, orbitReferencePlane: { kind: 'equatorial' }, ascendingNode: 177.7, rotationPeriod: -5.876994, period: 5.876994, kind: 'NEPTUNE’S NATURAL SATELLITE' },
  { name: 'Pluto', color: '#c9aa98', radius: 0.34, physicalRadiusKm: 1_188.3, radiusBasis: 'Mean', massKg: 13_024.6e18, distance: 59, semiMajorAxisAU: 39.6, eccentricity: 0.252, inclination: 17.1, periapsis: 114, ascendingNode: 110, meanAnomalyDegrees: 38.7, orbitalEpochJulianDay: 2457588.5, rotationPeriod: -6.3872, period: 247.92065 * 365.25, kind: 'DWARF PLANET' },
  { name: 'Haumea', color: '#d8d7d0', radius: 0.30, physicalRadiusKm: 715, radiusBasis: 'Mean', massKg: 4_006e18, distance: 65, semiMajorAxisAU: 43.1, eccentricity: 0.194, inclination: 28.2, periapsis: 241, ascendingNode: 122, meanAnomalyDegrees: 223, orbitalEpochJulianDay: 2461200.5, rotationPeriod: 0.1631, period: 284.81 * 365.25, kind: 'DWARF PLANET' },
  { name: 'Makemake', color: '#ba785c', radius: 0.28, physicalRadiusKm: 714, radiusBasis: 'Mean', massKg: 3_100e18, distance: 71, semiMajorAxisAU: 45.6, eccentricity: 0.159, inclination: 29, periapsis: 297, ascendingNode: 79.3, meanAnomalyDegrees: 170, orbitalEpochJulianDay: 2461200.5, rotationPeriod: 0.937, period: 307.54 * 365.25, kind: 'DWARF PLANET' },
  { name: 'Eris', color: '#c8d3d7', radius: 0.34, physicalRadiusKm: 1_200, radiusBasis: 'Mean', massKg: 16_600e18, distance: 91, semiMajorAxisAU: 67.9, eccentricity: 0.438, inclination: 43.9, periapsis: 151, ascendingNode: 36, meanAnomalyDegrees: 212, orbitalEpochJulianDay: 2461200.5, rotationPeriod: 1.079, period: 557.56 * 365.25, kind: 'DWARF PLANET' },
  { name: 'Apophis', color: '#aba18d', radius: 0.13, physicalRadiusKm: 0.17, radiusBasis: 'Mean', massKg: null, distance: 12.9, semiMajorAxisAU: 0.9223592206975018, eccentricity: 0.1911492279663492, inclination: 3.340996879880978, periapsis: 126.6795706895841, ascendingNode: 203.8936514240762, meanAnomalyDegrees: 175.3304026592739, orbitalEpochJulianDay: 2461200.5, rotationPeriod: 30.56 / 24, period: 323.5553366891694, kind: 'NEAR-EARTH ASTEROID' },
  // Stellar properties: https://exoplanetarchive.ipac.caltech.edu/overview/Proxima
  // J2000 position: https://simbad.cds.unistra.fr/simbad/sim-id?Ident=Proxima+Centauri
  // Fixed direction and distance; proper motion and the Alpha Centauri orbit are not modeled.
  { name: 'Proxima Centauri', color: '#ff9678', radius: 1.6, physicalRadiusKm: 0.1542 * 695_700, radiusBasis: 'Mean', massKg: 0.1221 * 1.9884e30, distance: 110, distanceLightYears: 4.2465, rightAscensionHours: 14 + 29 / 60 + 42.9461331854 / 3600, declinationDegrees: -(62 + 40 / 60 + 46.164680672 / 3600), eccentricity: 0, inclination: 0, periapsis: 0, rotationPeriod: 83, period: 0, kind: 'RED DWARF STAR' },
  // Confirmed planets, 2025 RV solution: https://exoplanetarchive.ipac.caltech.edu/overview/Proxima
  // Masses are m sin(i), not true masses. Radii, planes, phases and synchronous
  // spins are illustrative; these non-transiting planets have no measured radii.
  { name: 'Proxima b', parent: 'Proxima Centauri', orbitRadiusKm: 0.04848 * 149_597_870.7, phaseDegrees: 130, color: '#b9a28c', radius: 0.18, physicalRadiusKm: 6_378.137, radiusBasis: 'Illustrative', massKg: 1.055 * 5.97217e24, distance: 4.2, eccentricity: 0, inclination: 0, periapsis: 0, rotationPeriod: 11.18465, period: 11.18465, kind: 'CONFIRMED EXOPLANET' },
  { name: 'Proxima d', parent: 'Proxima Centauri', orbitRadiusKm: 0.02881 * 149_597_870.7, phaseDegrees: 300, color: '#a88e81', radius: 0.13, physicalRadiusKm: 0.65 * 6_378.137, radiusBasis: 'Illustrative', massKg: 0.260 * 5.97217e24, distance: 2.6, eccentricity: 0, inclination: 0, periapsis: 0, rotationPeriod: 5.12338, period: 5.12338, kind: 'CONFIRMED EXOPLANET' },
  // Representative circular orbit, with an illustrative node and phase.
  // https://science.nasa.gov/earth/earth-observatory/human-spaceflight-factsheet/
  // https://www.nasa.gov/international-space-station/space-station-facts-and-figures/
  { name: 'International Space Station', parent: 'Earth', orbitRadiusKm: 6_778.137, phaseDegrees: 0, color: '#8bb8ff', radius: 0.005, physicalRadiusKm: 0.0545, radiusBasis: 'Half-span', massKg: 419_725, distance: 0.9 * (6_778.137 / 6_378.137), eccentricity: 0, inclination: 51.6, periapsis: 0, ascendingNode: 0, orbitReferencePlane: { kind: 'equatorial' }, rotationPeriod: 92.5 / 1440, period: 92.5 / 1440, kind: 'SPACE STATION' },
] as const;

export type BodyName = (typeof bodies)[number]['name'];
export type SolarBody = (typeof bodies)[number];
export type SatelliteBody = Extract<SolarBody, { readonly parent: string }>;
export type DistantStarBody = Extract<SolarBody, { readonly distanceLightYears: number }>;

// Zarya was the first ISS module to launch.
// https://www.nasa.gov/history/20-years-ago-space-station-construction-begins/
const zaryaLaunchMs = Date.UTC(1998, 10, 20, 6, 40);

export function bodyExistsAt(name: BodyName, timestamp: number): boolean {
  return name !== 'International Space Station' || timestamp >= zaryaLaunchMs;
}

export function isDistantStar(body: SolarBody): body is DistantStarBody {
  return 'distanceLightYears' in body;
}

export function isExoplanet(body: SolarBody): boolean {
  return body.kind === 'CONFIRMED EXOPLANET';
}

export function isSatellite(body: SolarBody): body is SatelliteBody {
  return 'parent' in body;
}

export function findBody(name: BodyName): SolarBody {
  const body = bodies.find((candidate) => candidate.name === name);
  if (!body) throw new Error(`Unknown solar body: ${name}`);
  return body;
}
