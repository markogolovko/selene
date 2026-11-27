import { describe, expect, it } from 'vitest';
import { navigationTouchAction, navigationZoomSpeed } from '../lib/solar-system/navigation';

describe('navigation across scales', () => {
  it('keeps local and compressed zoom precise and accelerates in empty interstellar space', () => {
    for (const distance of [0.000001, 0.01, 1, 100, 1000]) expect(navigationZoomSpeed(distance, true)).toBe(1);
    expect(navigationZoomSpeed(1_000_000, false)).toBe(1);
    let previous = 1;
    for (const distance of [1001, 2000, 10_000, 50_000, 100_000, 1_000_000]) {
      const speed = navigationZoomSpeed(distance, true);
      expect(speed).toBeGreaterThanOrEqual(previous);
      expect(speed).toBeLessThanOrEqual(8);
      previous = speed;
    }
    expect(navigationZoomSpeed(10_000, true)).toBeCloseTo(4.5);
    expect(navigationZoomSpeed(1_000_000, true)).toBe(8);
  });

  it('lets mobile star overview and sky mode own vertical drags while retaining local page scrolling', () => {
    expect(navigationTouchAction(true, false, true)).toBe('none');
    expect(navigationTouchAction(true, true, false)).toBe('none');
    expect(navigationTouchAction(true, false, false)).toBe('pan-y');
    expect(navigationTouchAction(false, false, false)).toBe('none');
  });
});
