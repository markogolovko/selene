import { EclipticGeoMoon, GeoMoon, RotateVector, Rotation_EQJ_ECL, MoonPhase } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { lunarCycleStops, lunarMonthStops, lunarDistanceCycleTurn } from '../lib/astronomy/lunar-cycle';
import { DAY_MS } from '../lib/astronomy/time';

describe('lunar orbit study', () => {
  const from = new Date('2026-11-29T12:00:00Z');
  it('frames a new moon, full moon and following new moon', () => {
    const [start, middle, end] = lunarCycleStops('phase', from);
    expect(start.getTime()).toBeGreaterThan(from.getTime());
    for (const date of [start, end]) {
      const phase = MoonPhase(date);
      expect(Math.min(phase, 360 - phase)).toBeLessThan(0.01);
    }
    expect(MoonPhase(middle)).toBeCloseTo(180, 2);
  });
  it('returns to its starting stellar longitude before the next new moon', () => {
    const [start, stellar, end] = lunarMonthStops(from);
    const longitude = (date: Date) => {
      const moon = RotateVector(Rotation_EQJ_ECL(), GeoMoon(date));
      return Math.atan2(moon.y, moon.x);
    };
    expect(longitude(stellar)).toBeCloseTo(longitude(start), 5);
    expect((stellar.getTime() - start.getTime()) / DAY_MS).toBeGreaterThan(26);
    expect(stellar.getTime()).toBeLessThan(end.getTime());
    for (const date of [start, end]) {
      const phase = MoonPhase(date);
      expect(Math.min(phase, 360 - phase)).toBeLessThan(0.01);
    }
  });
  it('alternates ascending and descending crossings', () => {
    lunarCycleStops('node', from).forEach((date, i) => {
      expect(Math.abs(EclipticGeoMoon(date).lat)).toBeLessThan(0.01);
      expect(Math.sign(EclipticGeoMoon(new Date(date.getTime() + DAY_MS)).lat)).toBe(i === 1 ? -1 : 1);
    });
  });
  it('keeps the distance icon moving forward through both halves of the ellipse', () => {
    const [perigee, apogee, nextPerigee] = lunarCycleStops('distance', from);
    const midpoint = (a: Date, b: Date) => new Date((a.getTime() + b.getTime()) / 2);
    const initialTurn = lunarDistanceCycleTurn(perigee);
    expect(Math.min(initialTurn, 1 - initialTurn)).toBeCloseTo(0, 5);
    expect(lunarDistanceCycleTurn(midpoint(perigee, apogee))).toBeCloseTo(0.25, 5);
    expect(lunarDistanceCycleTurn(apogee)).toBeCloseTo(0.5, 5);
    expect(lunarDistanceCycleTurn(midpoint(apogee, nextPerigee))).toBeCloseTo(0.75, 5);
    const turn = lunarDistanceCycleTurn(nextPerigee);
    expect(Math.min(turn, 1 - turn)).toBeCloseTo(0, 5);
  });
  it('returns to perigee after apogee', () => {
    const [start, middle, end] = lunarCycleStops('distance', from);
    expect(EclipticGeoMoon(middle).dist).toBeGreaterThan(EclipticGeoMoon(start).dist);
    expect(EclipticGeoMoon(middle).dist).toBeGreaterThan(EclipticGeoMoon(end).dist);
    expect((end.getTime() - start.getTime()) / DAY_MS).toBeGreaterThan(24);
  });
});

it('shows both direction lines and the orbital plane at the same Earth position', async () => {
  const { Vector3, Line, Mesh } = await import('three');
  const { createLunarCycleGuide, lunarGuideRadius } = await import('../lib/solar-system/lunar-cycle-guide');
  const { createResourceRegistry } = await import('../lib/solar-system/resources');
  const resources = createResourceRegistry();
  const guide = createLunarCycleGuide(resources);
  const earth = new Vector3(2, 0, 0);
  guide.update('all', earth, new Vector3(2, 0.1, 0.2));
  expect(guide.group.position.equals(earth)).toBe(true);
  expect(guide.group.children.some(child => child instanceof Mesh && child.visible)).toBe(true);
  const endpoints = guide.group.children.filter(child => child instanceof Line && child.visible)
    .map(line => new Vector3().fromBufferAttribute((line as InstanceType<typeof Line>).geometry.getAttribute('position'), 1));
  expect(endpoints.some(point => Math.abs(point.x + lunarGuideRadius * 1.35) < 1e-7)).toBe(true);
  expect(endpoints.some(point => point.distanceTo(new Vector3(0, 0.1, 0.2)) < 1e-7)).toBe(true);
  resources.dispose();
});
