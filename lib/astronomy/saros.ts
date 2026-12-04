export const lunarCycles = [
  { kind: 'phase', color: 0xffc569, meaning: 'One month runs from new moon to new moon.', count: 223, days: 29.530589 },
  { kind: 'node', color: 0x80c5ff, meaning: 'One cycle runs from a northward crossing of Earth’s orbital plane to the next.', count: 242, days: 27.212221 },
  { kind: 'distance', color: 0x69e3bd, meaning: 'One cycle runs from the Moon’s closest approach to Earth to the next.', count: 239, days: 27.554550 },
] as const;

export const SAROS_DAYS = lunarCycles[0].count * lunarCycles[0].days;
