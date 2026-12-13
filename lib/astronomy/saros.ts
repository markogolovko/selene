export const lunarCycles = [
  { kind: 'phase', color: 0xffc569, meaning: 'lunarCycle.phaseMeaning', count: 223, days: 29.530589 },
  { kind: 'node', color: 0x80c5ff, meaning: 'lunarCycle.nodeMeaning', count: 242, days: 27.212221 },
  { kind: 'distance', color: 0x69e3bd, meaning: 'lunarCycle.distanceMeaning', count: 239, days: 27.554550 },
] as const;

export const SAROS_DAYS = lunarCycles[0].count * lunarCycles[0].days;
