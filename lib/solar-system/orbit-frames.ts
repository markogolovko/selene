import * as THREE from 'three';
import { Body, RotationAxis, Rotation_EQJ_ECL } from 'astronomy-engine';
import { bodies, isDistantStar, type BodyName } from '../solar-data';

const degrees = Math.PI / 180;
const ecliptic = Rotation_EQJ_ECL().rot;

// ICRF -> J2000 ecliptic -> scene (ecliptic X, Z, Y). The final
// permutation matches the Moon and Apophis mappers, with north at scene +Y.
function equatorialToScene(vector: THREE.Vector3): THREE.Vector3 {
  const { x, y, z } = vector;
  return vector.set(
    ecliptic[0][0] * x + ecliptic[1][0] * y + ecliptic[2][0] * z,
    ecliptic[0][2] * x + ecliptic[1][2] * y + ecliptic[2][2] * z,
    ecliptic[0][1] * x + ecliptic[1][1] * y + ecliptic[2][1] * z,
  );
}

export const distantStarDirections = new Map<BodyName, THREE.Vector3>();
for (const body of bodies) {
  if (!isDistantStar(body)) continue;
  const ra = body.rightAscensionHours * 15 * degrees;
  const dec = body.declinationDegrees * degrees;
  distantStarDirections.set(body.name, equatorialToScene(new THREE.Vector3(
    Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec),
  )).normalize());
}

function planeOrientation(ra: number, dec: number): THREE.Quaternion {
  const longitude = ra * degrees;
  const latitude = dec * degrees;
  const pole = new THREE.Vector3(Math.cos(latitude) * Math.cos(longitude), Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude));
  // JPL measures satellite nodes from the reference plane's ascending node
  // on the ICRF equator, not from its ascending node on the ecliptic.
  const node = new THREE.Vector3(-Math.sin(longitude), Math.cos(longitude), 0);
  const tangent = new THREE.Vector3().crossVectors(pole, node);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    equatorialToScene(node), equatorialToScene(pole), equatorialToScene(tangent),
  ));
}

const j2000 = new Date('2000-01-01T12:00:00Z');
const equatorialPlanes = new Map<BodyName, THREE.Quaternion>();
const satelliteEquatorialPlanes = new Map<BodyName, THREE.Quaternion>([
  // The J2000 Earth equator uses the equinox (+X) as its node reference.
  ['Earth', planeOrientation(-90, 90)],
]);
for (const name of ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'] as const) {
  const axis = RotationAxis(Body[name], j2000);
  equatorialPlanes.set(name, planeOrientation(axis.ra * 15, axis.dec));
  // Uranus's regular moons advance about its rotation pole, opposite the
  // IAU north pole. Their tabulated near-zero inclinations use that equator.
  satelliteEquatorialPlanes.set(name, name === 'Uranus'
    ? planeOrientation(axis.ra * 15 + 180, -axis.dec)
    : equatorialPlanes.get(name)!);
}

// These are fixed J2000 mean planes, just like the catalog's Kepler elements.
// Cache their rotations so the animation loop only transforms a vector.
export const satelliteReferencePlanes = new Map<BodyName, THREE.Quaternion>();
for (const body of bodies) {
  if (!('orbitReferencePlane' in body)) continue;
  const plane = body.orbitReferencePlane;
  satelliteReferencePlanes.set(body.name, plane.kind === 'Laplace'
    ? planeOrientation(plane.poleRA, plane.poleDec)
    : satelliteEquatorialPlanes.get(body.parent)!);
}

export function planetEquatorialOrientation(name: BodyName): THREE.Quaternion | undefined {
  return equatorialPlanes.get(name);
}
