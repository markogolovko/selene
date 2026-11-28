import { expect, it } from 'vitest';
import { findBody } from '../lib/solar-data';
import { createResourceRegistry } from '../lib/solar-system/resources';
import { LineSegments } from 'three';
import { createGravityField, rayHeight, relativityModel } from '../lib/solar-system/gravity-field';

it('gives the solar weak-field deflection and bends toward the lens', () => {
  const sun = relativityModel(findBody('Sun'))!;
  expect(sun.arcseconds * 1.2).toBeCloseTo(1.75, 2);
  const physical = { ...sun, bendGain: 1 };
  expect(rayHeight(4, physical)).toBeLessThan(rayHeight(0, physical));
  expect(rayHeight(0, physical)).toBeLessThan(rayHeight(-4, physical));
  expect(relativityModel(findBody('Apophis'))).toBeNull();
});

it('shows greater solar grid relief and light bending at equal body-relative distances', () => {
  const resources = createResourceRegistry();
  const field = createGravityField(resources);
  const grid = field.group.children[0] as LineSegments;
  const heights = grid.geometry.getAttribute('position');
  function outerHeight(name: 'Earth' | 'Sun') {
    field.update(findBody(name), 0);
    return heights.getY(heights.count - 1);
  }
  const earthHeight = outerHeight('Earth');
  expect(earthHeight).toBeGreaterThan(0);
  expect(outerHeight('Sun') / earthHeight).toBeCloseTo(55.2, 0);
  const earth = relativityModel(findBody('Earth'))!;
  const sun = relativityModel(findBody('Sun'))!;
  expect(earth.bendGain).toBe(sun.bendGain);
  expect(rayHeight(4, sun)).toBeLessThan(rayHeight(4, earth));
  resources.dispose();
});
