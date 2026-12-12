import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { VOSTOK_DURATION_SECONDS, VOSTOK_EJECTION_SECOND, VOSTOK_LAUNCH_MS, vostokAltitudeKm } from '../lib/astronomy/vostok';
import { eventPlaybackDate, eventsForYear, sameLocalDay } from '../lib/astronomy/events';
import { vostokPosition } from '../lib/solar-system/vostok-flight';

describe('Vostok 1 reconstructed flight', () => {
  it('lists the launch in the 1961 calendar and starts playback at liftoff', () => {
    const launch = new Date(VOSTOK_LAUNCH_MS);
    const events = eventsForYear(1961).filter((event) => sameLocalDay(event.date, launch) && event.kind === 'spaceflight');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ label: 'Vostok 1', mission: 'vostok-1' });
    expect(eventPlaybackDate(events[0])).toEqual(launch);
    expect(eventsForYear(1962).some((event) => event.kind === 'spaceflight')).toBe(false);
  });

  it('starts on the globe at Baikonur and ends on the globe near Engels', () => {
    const position = new Vector3();
    const coordinates = (second: number) => {
      vostokPosition(second, position);
      expect(position.length()).toBeCloseTo(1);
      return [
        Math.asin(position.y) * 180 / Math.PI,
        Math.atan2(-position.z, position.x) * 180 / Math.PI,
      ];
    };
    const launch = coordinates(0);
    expect(launch[0]).toBeCloseTo(45.92);
    expect(launch[1]).toBeCloseTo(63.34);
    const landing = coordinates(VOSTOK_DURATION_SECONDS);
    expect(landing[0]).toBeCloseTo(51.27);
    expect(landing[1]).toBeCloseTo(46);
  });

  it('keeps orbital points above Earth and crosses the date line continuously', () => {
    const west = vostokPosition(1350, new Vector3());
    const east = vostokPosition(1381, new Vector3());
    expect(west.length()).toBeGreaterThan(1.02);
    expect(east.length()).toBeGreaterThan(1.02);
    expect(west.angleTo(east)).toBeLessThan(0.06);
    expect(vostokAltitudeKm(3420)).toBe(327);
    expect(vostokAltitudeKm(VOSTOK_EJECTION_SECOND)).toBe(7);
  });
});
