import { AstroTime, GeoMoon, RotateVector, Rotation_EQJ_ECL, Search, ApsisKind, NextLunarApsis, NextMoonNode, NodeEventKind, SearchLunarApsis, SearchMoonNode, SearchMoonQuarter, NextMoonQuarter } from 'astronomy-engine';

import { DAY_MS } from './time';

export type LunarCycle = 'phase' | 'node' | 'distance';

// Anchor the three stops to ephemeris events. Half a mean month need not
// coincide with full moon, the descending node, or apogee.
export function lunarCycleStops(kind: LunarCycle, from: Date): [Date, Date, Date] {
  if (kind === 'phase') {
    let first = SearchMoonQuarter(from);
    while (first.quarter !== 0) first = NextMoonQuarter(first);
    const middle = NextMoonQuarter(NextMoonQuarter(first));
    return [first.time.date, middle.time.date, NextMoonQuarter(NextMoonQuarter(middle)).time.date];
  }
  if (kind === 'node') {
    let first = SearchMoonNode(from);
    if (first.kind !== NodeEventKind.Ascending) first = NextMoonNode(first);
    const middle = NextMoonNode(first);
    return [first.time.date, middle.time.date, NextMoonNode(middle).time.date];
  }
  let first = SearchLunarApsis(from);
  if (first.kind !== ApsisKind.Pericenter) first = NextLunarApsis(first);
  const middle = NextLunarApsis(first);
  return [first.time.date, middle.time.date, NextLunarApsis(middle).time.date];
}


// Time the schematic ellipse from perigee through apogee back to perigee.
export function lunarDistanceCycleTurn(date: Date): number {
  const time = date.getTime();
  let previous = SearchLunarApsis(new Date(time - 25 * DAY_MS));
  let next = NextLunarApsis(previous);
  while (next.time.date.getTime() <= time) {
    previous = next;
    next = NextLunarApsis(previous);
  }
  const start = previous.time.date.getTime();
  const halfTurn = previous.kind === ApsisKind.Pericenter ? 0 : 0.5;
  return halfTurn + 0.5 * (time - start) / (next.time.date.getTime() - start);
}

export function lunarMonthStops(from: Date): [Date, Date, Date] {
  const [epoch, , end] = lunarCycleStops('phase', from);
  const rotation = Rotation_EQJ_ECL();
  const start = new AstroTime(epoch);
  const initial = RotateVector(rotation, GeoMoon(start));
  // The signed planar cross product crosses zero eastward at the
  // starting J2000 ecliptic longitude, even across the 360° boundary.
  const sidereal = Search(time => {
    const moon = RotateVector(rotation, GeoMoon(time));
    return initial.x * moon.y - initial.y * moon.x;
  }, start.AddDays(24), start.AddDays(29));
  if (!sidereal) throw new Error('Could not locate the lunar longitude return.');
  return [epoch, sidereal.date, end];
}
