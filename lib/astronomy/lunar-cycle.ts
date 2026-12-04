import { ApsisKind, NextLunarApsis, NextMoonNode, NodeEventKind, SearchLunarApsis, SearchMoonNode, SearchMoonQuarter, NextMoonQuarter } from 'astronomy-engine';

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
