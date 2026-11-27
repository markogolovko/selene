import { describe, expect, it } from 'vitest';
import { calculateDistanceScale } from '../lib/solar-system/distance-scale';
import { KILOMETERS_PER_AU, KILOMETERS_PER_LIGHT_YEAR, SCENE_AU } from '../lib/solar-system/orbit-math';

describe('distance scale', () => {
  it('matches the perspective projection at the center-of-view plane', () => {
    for (const distance of [0.0001, 0.1, 100, 5000, 10_000_000]) {
      const result = { pixels: 0, label: '' };
      calculateDistanceScale(42, 720, distance, 160, result);
      const worldWidth = result.pixels / 720 * 2 * distance * Math.tan(21 * Math.PI / 180);
      const kilometers = worldWidth / SCENE_AU * KILOMETERS_PER_AU;
      expect(result.pixels).toBeGreaterThan(60);
      expect(result.pixels).toBeLessThanOrEqual(160.000001);
      const value = kilometers >= KILOMETERS_PER_LIGHT_YEAR * 0.009 ? kilometers / KILOMETERS_PER_LIGHT_YEAR : kilometers;
      const normalized = value / 10 ** Math.floor(Math.log10(value) + 1e-10);
      expect([1, 2, 5].some((tick) => Math.abs(tick - normalized) < 1e-8)).toBe(true);
    }
  });

  it('uses kilometers nearby and light-years at interstellar distances', () => {
    const result = { pixels: 0, label: '' };
    calculateDistanceScale(42, 720, 0.01, 160, result);
    expect(result.label).toBe('10,000 km');
    calculateDistanceScale(42, 720, 10_000_000, 160, result);
    expect(result.label).toBe('1 ly');
    calculateDistanceScale(42, 720, 0, 160, result);
    expect(result.pixels).toBe(0);
    expect(result.label).toBe('');
  });

  it('tracks zoom and viewport size while staying within a mobile scale bar', () => {
    const close = { pixels: 0, label: '' }, far = { pixels: 0, label: '' };
    calculateDistanceScale(42, 844, 1, 120, close);
    calculateDistanceScale(42, 844, 10, 120, far);
    expect(far.pixels).toBeCloseTo(close.pixels);
    expect(far.label).not.toBe(close.label);
    const zoomed = { pixels: 0, label: '' };
    calculateDistanceScale(20, 844, 1, 120, zoomed);
    expect(zoomed.label).not.toBe(close.label);
  });
});
