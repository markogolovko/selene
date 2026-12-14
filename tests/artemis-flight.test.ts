import { BufferGeometry, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ARTEMIS_END_MS, ARTEMIS_LAUNCH_MS, artemisPhase, artemisTimeline as time } from '../lib/astronomy/artemis';
import { eventsForYear } from '../lib/astronomy/events';
import { createArtemisFlight } from '../lib/solar-system/artemis-flight';
import { createArtemisTrajectory } from '../lib/solar-system/artemis-trajectory';
import { createResourceRegistry } from '../lib/solar-system/resources';

describe('Artemis II playback', () => {
  it('registers launch in the calendar and uses the NASA flyby and splashdown times', () => {
    const launch = new Date(ARTEMIS_LAUNCH_MS);
    expect(eventsForYear(launch.getFullYear())).toContainEqual(expect.objectContaining({
      kind: 'spaceflight', mission: 'artemis-ii', label: 'Artemis II', date: launch,
    }));
    expect(launch.toISOString()).toBe('2026-04-01T22:35:12.000Z');
    expect(new Date(ARTEMIS_LAUNCH_MS + time.closestApproach * 1000).toISOString()).toBe('2026-04-06T23:00:00.000Z');
    expect(new Date(ARTEMIS_END_MS).toISOString()).toBe('2026-04-11T00:07:00.000Z');
    expect(artemisPhase(time.flybyStart - 1)).toBe('translunar');
    expect(artemisPhase(time.flybyStart)).toBe('flyby');
    expect(artemisPhase(time.flybyEnd)).toBe('transEarth');
    expect(artemisPhase(time.entry)).toBe('entry');
    expect(artemisPhase(time.splashdown)).toBe('splashdown');
  });

  it.each([2.3, 54])('joins its flight legs and clears both bodies at separation %s', (separation) => {
    const earthRadius = 0.9;
    const moonRadius = 0.245;
    const moonOffset = new Vector3(separation, 0.08, 0);
    const trajectory = createArtemisTrajectory();
    trajectory.setFrame(moonOffset, new Quaternion(), earthRadius, moonRadius, 0);
    const before = new Vector3();
    const point = new Vector3();
    for (const boundary of Object.values(time).slice(1)) {
      trajectory.position(boundary - 0.001, before);
      trajectory.position(boundary, point);
      expect(point.distanceTo(before)).toBeLessThan(0.001);
    }
    const departure = trajectory.position(time.translunar, point);
    const orbitHeading = new Vector3().subVectors(departure, trajectory.position(time.translunar - 1, before)).normalize();
    const transferHeading = trajectory.position(time.translunar + 1, before).sub(departure).normalize();
    expect(orbitHeading.dot(transferHeading)).toBeGreaterThan(0.99999);
    for (let second = 0; second < time.splashdown; second += 601) {
      trajectory.position(second, point);
      expect(point.length()).toBeGreaterThanOrEqual(earthRadius - 1e-10);
      expect(point.distanceTo(moonOffset)).toBeGreaterThan(moonRadius);
    }
    trajectory.position(time.closestApproach, point);
    expect(point.dot(moonOffset)).toBeGreaterThan(moonOffset.lengthSq());
    expect(point.distanceTo(moonOffset) / moonRadius).toBeCloseTo(1 + 6545 / 1738);
    expect(trajectory.position(time.splashdown, point).length()).toBeCloseTo(earthRadius);
  });

  it.each([[2.3, 0.9, 0.245], [0.036, 0.000597, 0.000163]])(
    'avoids speed dips through the full lunar transfer at separation %s',
    (separation, earthRadius, moonRadius) => {
      const trajectory = createArtemisTrajectory();
      const moon = new Vector3(1, 0.08, 0.25).setLength(separation);
      trajectory.setFrame(moon, new Quaternion(), earthRadius, moonRadius, time.closestApproach);
      const before = new Vector3();
      const after = new Vector3();
      const speedAt = (second: number) => trajectory.position(second - 30, before)
        .distanceTo(trajectory.position(second + 30, after)) / 60;
      const peak = speedAt(time.closestApproach);

      for (let second = time.translunar + 3600; second <= time.serviceSeparation - 3600; second += 900) {
        const speed = speedAt(second);
        const nextSpeed = speedAt(second + 900);
        expect(nextSpeed / speed).toBeGreaterThan(0.94);
        expect(nextSpeed / speed).toBeLessThan(1.06);
        expect(speed / peak).toBeGreaterThan(0.3);
        if (Math.abs(second - time.closestApproach) < 24 * 3600) expect(speed / peak).toBeGreaterThan(0.88);
      }
    },
  );

  it('holds a Moon-centered camera through the flyby instead of tracking Orion', () => {
    const resources = createResourceRegistry();
    const geometry = resources.geometry(new BufferGeometry());
    const material = resources.material(new MeshBasicMaterial());
    const earth = { group: new Group(), mesh: new Mesh(geometry, material) };
    const moon = { group: new Group(), mesh: new Mesh(geometry, material) };
    earth.mesh.scale.setScalar(0.9);
    moon.mesh.scale.setScalar(0.245);
    moon.group.position.set(2.3, 0.12, 0.3);
    try {
      const flight = createArtemisFlight(resources, earth, moon);
      const distance = flight.update(time.closestApproach);
      for (const second of [time.flybyStart + 1800, time.closestApproach, time.flybyEnd]) {
        expect(flight.update(second)).toBeCloseTo(distance, 8);
        expect(flight.frameTarget.distanceTo(moon.group.position)).toBeCloseTo(0, 8);
      }
    } finally {
      resources.dispose();
    }
  });
});
