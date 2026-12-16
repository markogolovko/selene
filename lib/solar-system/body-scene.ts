import { englishMessage } from '../language';
import * as THREE from 'three';
import type { Body as AstronomyBody } from 'astronomy-engine';
import { bodies, bodyExistsAt, type BodyName, type SolarBody, isDistantStar, isExoplanet, isSatellite } from '../solar-data';
import { DAY_MS, J2000_EPOCH_MS } from '../astronomy/time';
import { bodyRadius, initialOrbitalPhase, orbitalAngle, orbitalPosition, orbitPathPointCount, orbitRadius } from './orbit-math';
import { createEarthOverlayTexture } from './earth-overlays';
import { loadSrgbTexture, type ResourceRegistry } from './resources';
import type { EarthObserver, LandmarkSelection } from './types';
import { lunarEclipseStrength, type LunarCoordinates } from '../astronomy/moon';
import { apophisVisibleAtScale } from './apophis-display';
import { APOPHIS_PATH_POINT_COUNT } from './apophis-path';
import { createApophisGeometry, createApophisTexture } from './apophis-surface';
import { orbitPathNeedsRebase, writeKeplerOrbitPath } from './orbit-path';
import { planetEquatorialOrientation } from './orbit-frames';
import { projectDistantLabel } from './distant-label';
import { updateLabelDepth, type LabelDepth } from './label-depth';
import { createSpaceStationGeometry, orientSpaceStation } from './space-station-model';

export type SceneBody = { body: SolarBody; group: THREE.Group; mesh: THREE.Mesh; ring: THREE.Mesh | null; label: HTMLButtonElement; phase: number };
export type BodyScene = {
  paths: THREE.Group;
  geometry: THREE.SphereGeometry;
  objects: SceneBody[];
  objectByName: Map<BodyName, SceneBody>;
  orbitLines: { body: SolarBody; line: THREE.Line }[];
  earth: SceneBody;
  moon: SceneBody;
  sunGlow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  proximaGlow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  projected: THREE.Vector3;
  labelLayer: HTMLDivElement;
  labelDepth: LabelDepth[];
  earthOverlayOpacity: { value: number };
  refreshOrbitLines: () => void;
  rebaseFocusedOrbitLine: (name: BodyName | null) => void;
};
export type LunarShadowUniforms = {
  uEarthPosition: { value: THREE.Vector3 };
  uMoonPosition: { value: THREE.Vector3 };
  uSunPosition: { value: THREE.Vector3 };
  uEarthRadius: { value: number };
  uMoonRadius: { value: number };
  uSunRadius: { value: number };
  uEclipseStrength: { value: number };
};

const surfaceTexturePaths: Partial<Record<BodyName, string>> = {
  'Proxima b': '/textures/mercury.jpg', 'Proxima d': '/textures/mercury.jpg',
  'Proxima Centauri': '/textures/sun.jpg',
  Sun: '/textures/sun.jpg', Mercury: '/textures/mercury.jpg', Venus: '/textures/venus.jpg', Earth: '/earth.jpg', Moon: '/moon.jpg',
  Mars: '/textures/mars.jpg', Jupiter: '/textures/jupiter.jpg', Saturn: '/textures/saturn.jpg', Uranus: '/textures/uranus.jpg', Neptune: '/textures/neptune.jpg',
  Io: '/textures/io.jpg', Europa: '/textures/europa.jpg', Ganymede: '/textures/ganymede.jpg', Callisto: '/textures/callisto.jpg',
};
const missionMosaicBodies = new Set<BodyName>(['Io', 'Europa', 'Ganymede', 'Callisto']);
const degrees = Math.PI / 180;
const labelPlacement = { x: 0, y: 0, offscreen: false };
const labelCameraSpace = new THREE.Vector3();

export function createBodyScene(options: {
  scene: THREE.Scene;
  host: HTMLDivElement;
  renderer: THREE.WebGLRenderer;
  resources: ResourceRegistry;
  realScale: () => boolean;
  lunarShadowUniforms: Record<string, { value: THREE.Vector3 | number }>;
  focus: (name: BodyName) => void;
  onSelect: (name: BodyName) => void;
  onLandmarkSelect: (selection: LandmarkSelection) => void;
  onError: (message: string) => void;
}): BodyScene {
  const { scene, host, renderer, resources, realScale, lunarShadowUniforms, focus, onSelect, onLandmarkSelect, onError } = options;
  const labelLayer = document.createElement('div'); labelLayer.className = 'scene-labels'; host.appendChild(labelLayer);
  const loader = new THREE.TextureLoader();
  const texture = (url: string) => loadSrgbTexture(loader, renderer, resources, url, () => onError(englishMessage('sceneError.textureLoadFailed')));
  const paths = new THREE.Group();
  scene.add(paths);
  const geometry = resources.geometry(new THREE.SphereGeometry(1, 64, 40));
  const asteroidGeometry = resources.geometry(createApophisGeometry());
  const stationGeometry = resources.geometry(createSpaceStationGeometry());
  const asteroidTexture = createApophisTexture(renderer, resources);
  const earthOverlayOpacity = { value: 1 };

  const objects = bodies.map((body, index): SceneBody => {
    const material = new THREE.MeshStandardMaterial({ color: body.color, roughness: 0.95 });
    if (body.name === 'Apophis') {
      material.map = asteroidTexture;
      material.color.set('white');
      material.emissive.set('#32281d');
      material.emissiveIntensity = 0.35;
    }
    if (body.name === 'International Space Station') {
      material.color.set('white');
      material.vertexColors = true;
      material.emissive.set('#263246');
      material.emissiveIntensity = 0.55;
    }
    const texturePath = surfaceTexturePaths[body.name];
    if (texturePath) {
      material.map = texture(texturePath);
      if (!missionMosaicBodies.has(body.name) && !isExoplanet(body)) material.color.set('white');
    }
    if (body.name === 'Sun') {
      material.emissive.set('white'); material.emissiveMap = material.map; material.emissiveIntensity = 1.65;
    }
    if (isDistantStar(body)) {
      material.color.set(body.color);
      material.emissive.set(body.color); material.emissiveMap = material.map; material.emissiveIntensity = 1.4;
    }
    if (body.name === 'Moon') {
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, lunarShadowUniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vMoonWorldPosition;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMoonWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vMoonWorldPosition;\nuniform vec3 uEarthPosition;\nuniform vec3 uSunPosition;\nuniform float uEarthRadius;\nuniform float uSunRadius;\nuniform float uEclipseStrength;')
          .replace('#include <opaque_fragment>', `
            vec3 moonToEarth = uEarthPosition - vMoonWorldPosition;
            vec3 moonToSun = uSunPosition - vMoonWorldPosition;
            float earthDistance = length(moonToEarth);
            float sunDistance = length(moonToSun);
            float earthAngularRadius = asin(clamp(uEarthRadius / earthDistance, 0.0, 0.9999));
            float sunAngularRadius = asin(clamp(uSunRadius / sunDistance, 0.0, 0.9999));
            float centerSeparation = acos(clamp(dot(normalize(moonToEarth), normalize(moonToSun)), -1.0, 1.0));
            float fullShadowEdge = max(earthAngularRadius - sunAngularRadius, 0.0);
            float shadowCoverage = (1.0 - smoothstep(fullShadowEdge, earthAngularRadius + sunAngularRadius, centerSeparation)) * uEclipseStrength;
            outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.18, 0.07, 0.045), shadowCoverage * 0.94);
            #include <opaque_fragment>
          `);
      };
      material.customProgramCacheKey = () => 'moon-earth-shadow-v1';
    }
    if (body.name === 'Earth') {
      const overlay = resources.texture(createEarthOverlayTexture());
      overlay.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, lunarShadowUniforms);
        shader.uniforms.uEarthOverlay = { value: overlay };
        shader.uniforms.uEarthOverlayOpacity = earthOverlayOpacity;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vEarthWorldPosition;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEarthWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vEarthWorldPosition;\nuniform sampler2D uEarthOverlay;\nuniform float uEarthOverlayOpacity;\nuniform vec3 uEarthPosition;\nuniform vec3 uMoonPosition;\nuniform vec3 uSunPosition;\nuniform float uEarthRadius;\nuniform float uMoonRadius;\nuniform float uSunRadius;')
          .replace('#include <opaque_fragment>', `
            vec3 sunToMoon = normalize(uMoonPosition - uSunPosition);
            vec3 moonToEarth = uEarthPosition - uMoonPosition;
            float shadowAxisDistance = dot(moonToEarth, sunToMoon);
            vec3 shadowAxisOffset = moonToEarth - sunToMoon * shadowAxisDistance;
            float shadowImpactDistance = length(shadowAxisOffset);
            float shadowIntersectionRadius = sqrt(max(uEarthRadius * uEarthRadius - shadowImpactDistance * shadowImpactDistance, 0.0));
            float shadowDistance = shadowAxisDistance - shadowIntersectionRadius;
            float sunMoonDistance = length(uMoonPosition - uSunPosition);
            vec3 shadowCenter = uMoonPosition + sunToMoon * shadowDistance;
            float umbraRadius = max(uMoonRadius - shadowDistance * (uSunRadius - uMoonRadius) / max(sunMoonDistance, 0.000001), 0.0);
            float penumbraRadius = uMoonRadius + shadowDistance * (uSunRadius + uMoonRadius) / max(sunMoonDistance, 0.000001);
            float surfaceDistanceToShadow = length(vEarthWorldPosition - shadowCenter);
            float shadowCoverage = (1.0 - smoothstep(umbraRadius, max(penumbraRadius, umbraRadius + 0.000001), surfaceDistanceToShadow))
              * step(0.0, shadowAxisDistance) * step(shadowImpactDistance, uEarthRadius);
            outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.12, 0.10, 0.16), shadowCoverage * 0.86);
            vec4 overlay = texture2D(uEarthOverlay, vMapUv);
            outgoingLight = mix(outgoingLight, overlay.rgb, overlay.a * uEarthOverlayOpacity);
            #include <opaque_fragment>
          `);
      };
      material.customProgramCacheKey = () => 'earth-shadow-overlays';
    }
    if (missionMosaicBodies.has(body.name)) {
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          float mosaicCoverage = smoothstep(0.012, 0.05, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
          diffuseColor.rgb = mix(diffuse, diffuseColor.rgb, mosaicCoverage);
        `);
      };
      material.customProgramCacheKey = () => `mission-mosaic-${body.name}`;
    }
    resources.material(material);
    const group = new THREE.Group(); scene.add(group);
    const axialTilt = new THREE.Group(); group.add(axialTilt);
    const bodyGeometry = body.name === 'Apophis' ? asteroidGeometry
      : body.name === 'International Space Station' ? stationGeometry : geometry;
    const mesh = new THREE.Mesh(bodyGeometry, material);
    mesh.scale.setScalar(bodyRadius(body, realScale()));
    if (body.name === 'Earth') axialTilt.rotation.x = -23.44 * degrees;
    else {
      const equatorialOrientation = planetEquatorialOrientation(body.name);
      if (equatorialOrientation) axialTilt.quaternion.copy(equatorialOrientation);
    }
    mesh.userData.name = body.name; axialTilt.add(mesh);
    const label = document.createElement('button');
    label.className = 'planet-label';
    label.dataset.body = body.name;
    label.style.setProperty('--marker-color', body.color);
    label.onclick = () => { focus(body.name); onSelect(body.name); onLandmarkSelect(null); };
    labelLayer.appendChild(label);
    let ring: THREE.Mesh | null = null;
    if (body.name === 'Saturn') {
      const ringGeometry = resources.geometry(new THREE.RingGeometry(2.15, 3.5, 128, 6));
      const ringMaterial = resources.material(new THREE.MeshStandardMaterial({ color: '#bca67b', side: THREE.DoubleSide, transparent: true, opacity: 0.7, roughness: 1 }));
      ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = Math.PI / 2;
      ring.quaternion.premultiply(planetEquatorialOrientation('Saturn')!);
      group.add(ring);
    }
    const phase = initialOrbitalPhase(body, index);
    return { body, group, mesh, ring, label, phase };
  });
  const objectByName = new Map(objects.map((item) => [item.body.name, item]));
  const labelDepth = objects.map(({ group, label }) => ({ position: group.position, label, depth: 0 }));
  const orbitLines = objects.flatMap(({ body }) => {
    if (!body.period) return [];
    const parent = isSatellite(body) ? objectByName.get(body.parent)?.group : paths;
    const apophisPath = body.name === 'Apophis';
    const count = apophisPath ? APOPHIS_PATH_POINT_COUNT : orbitPathPointCount(body);
    const points = Array.from({ length: count }, (_, i) => orbitalPosition(body, i / (apophisPath ? count - 1 : count) * Math.PI * 2, realScale()));
    const orbitGeometry = resources.geometry(new THREE.BufferGeometry().setFromPoints(points));
    const orbitMaterial = resources.material(new THREE.LineBasicMaterial({ color: 0x75829c, transparent: true, opacity: 0.23 }));
    const line = apophisPath ? new THREE.Line(orbitGeometry, orbitMaterial) : new THREE.LineLoop(orbitGeometry, orbitMaterial);
    line.userData.orbitBody = body; parent?.add(line);
    return [{ body, line }];
  });
  const sunGlowMaterial = resources.material(new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color('#ff9c38') } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 vUv; uniform vec3 tint; void main(){float d=length(vUv-0.5)*2.0;float a=pow(max(0.0,1.0-d),3.5)*0.8;gl_FragColor=vec4(tint,a);}',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const sunGlowGeometry = resources.geometry(new THREE.PlaneGeometry(23, 23));
  const sunGlow = new THREE.Mesh(sunGlowGeometry, sunGlowMaterial);
  scene.add(sunGlow);
  const proximaGlowMaterial = resources.material(sunGlowMaterial.clone());
  proximaGlowMaterial.uniforms.tint.value.set('#ff7952');
  const proximaGlow = new THREE.Mesh(sunGlowGeometry, proximaGlowMaterial);
  scene.add(proximaGlow);
  return {
    paths, geometry, objects, objectByName, orbitLines, labelLayer, labelDepth, earthOverlayOpacity,
    sunGlow, proximaGlow,
    earth: objectByName.get('Earth')!, moon: objectByName.get('Moon')!, projected: new THREE.Vector3(),
    refreshOrbitLines() {
      orbitLines.forEach(({ body, line }) => {
        // The ephemeris path owns its local origin and also handles fallback dates.
        if (body.name === 'Apophis') return;
        const attribute = line.geometry.getAttribute('position') as THREE.BufferAttribute;
        writeKeplerOrbitPath(body, realScale(), attribute, line.position);
        line.geometry.computeBoundingSphere();
      });
    },
    rebaseFocusedOrbitLine(name) {
      const focused = name && objectByName.get(name);
      if (!focused || isSatellite(focused.body) || focused.body.name === 'Apophis' || !focused.body.period) return;
      const orbit = orbitLines.find(({ body }) => body.name === name)?.line;
      if (!orbit || !orbitPathNeedsRebase(focused.body, orbit.position, focused.group.position)) return;
      orbit.position.copy(focused.group.position);
      writeKeplerOrbitPath(focused.body, realScale(), orbit.geometry.getAttribute('position') as THREE.BufferAttribute, orbit.position);
      orbit.geometry.computeBoundingSphere();
    },
  };
}

export function updateBodyScene(bodyScene: BodyScene, frame: {
  days: number;
  realScale: boolean;
  earthObserver: EarthObserver | null;
  selected: BodyName | null;
  lunarCoordinates: () => LunarCoordinates;
  exactMoonPosition: (target: THREE.Vector3) => THREE.Vector3;
  apophisPosition: (target: THREE.Vector3) => boolean;
  exactBodyPosition: (body: AstronomyBody, target: THREE.Vector3) => THREE.Vector3;
  astronomyBodyForTarget: (name: BodyName) => AstronomyBody | undefined;
  lunarShadowUniforms: LunarShadowUniforms;
}): BodyName | null {
  const { days, realScale, earthObserver, selected, lunarCoordinates, exactMoonPosition, apophisPosition, exactBodyPosition, astronomyBodyForTarget, lunarShadowUniforms } = frame;
  const { objects, objectByName, earth, moon } = bodyScene;
  const selectedBody = selected ? objectByName.get(selected)?.body : undefined;
  let selectedSystem = selectedBody && isSatellite(selectedBody) ? selectedBody.parent as BodyName : selected;
  const timestamp = J2000_EPOCH_MS + days * DAY_MS;
  objects.forEach(({ body, group, mesh, ring, phase, label }) => {
    const angle = orbitalAngle(body, days, phase);
    if (body.name === 'Moon') {
      const { phaseAngle } = lunarCoordinates();
      exactMoonPosition(group.position);
      mesh.rotation.y = -phaseAngle;
    } else if (body.name === 'Apophis' && apophisPosition(group.position)) {
      mesh.rotation.y = days / body.rotationPeriod * Math.PI * 2;
    } else if (body.name === 'International Space Station') {
      orbitalPosition(body, angle, realScale, group.position).add(earth.group.position);
      orientSpaceStation(mesh, group.position, earth.group.position);
    } else {
      if (body.distance) {
        const astronomyBody = astronomyBodyForTarget(body.name);
        if (earthObserver && astronomyBody && !isSatellite(body)) exactBodyPosition(astronomyBody, group.position);
        else group.position.copy(orbitalPosition(body, angle, realScale));
        if (isSatellite(body)) {
          const parent = objectByName.get(body.parent);
          if (parent) group.position.add(parent.group.position);
        }
      }
      mesh.rotation.y = days / body.rotationPeriod * Math.PI * 2;
    }
    if (isExoplanet(body)) mesh.rotation.y = -angle;
    mesh.scale.setScalar(bodyRadius(body, realScale));
    mesh.visible = !earthObserver && bodyExistsAt(body.name, timestamp) && (body.name !== 'Apophis' || apophisVisibleAtScale(realScale));
    ring?.scale.setScalar(bodyRadius(body, realScale) / body.radius);
    if (ring) ring.visible = !earthObserver;
    label.classList.toggle('selected', earthObserver ? earthObserver.target === body.name : selected === body.name);
  });
  if (selected === 'Apophis' && !objectByName.get('Apophis')!.mesh.visible) selectedSystem = 'Earth';
  if (!realScale) {
    const offset = moon.group.position.sub(earth.group.position);
    offset.setLength(orbitRadius(moon.body, false)).add(earth.group.position);
  }
  lunarShadowUniforms.uEarthPosition.value.copy(earth.group.position);
  lunarShadowUniforms.uMoonPosition.value.copy(moon.group.position);
  lunarShadowUniforms.uSunPosition.value.set(0, 0, 0);
  lunarShadowUniforms.uEarthRadius.value = earth.mesh.scale.x;
  lunarShadowUniforms.uMoonRadius.value = moon.mesh.scale.x;
  lunarShadowUniforms.uSunRadius.value = bodyRadius(objects[0].body, realScale);
  lunarShadowUniforms.uEclipseStrength.value = lunarEclipseStrength(lunarCoordinates());
  return selectedSystem;
}

const sightline = new THREE.Vector3();
const toBlocker = new THREE.Vector3();
const perpendicular = new THREE.Vector3();

// DOM labels bypass the depth buffer. Hide a label only when a nearer
// sphere covers the whole apparent disk, including its farthest limb.
function fullyOccluded(item: SceneBody, objects: SceneBody[], camera: THREE.Camera): boolean {
  sightline.subVectors(item.group.position, camera.position);
  const distance = sightline.length();
  if (distance <= item.mesh.scale.x) return false;
  sightline.divideScalar(distance);
  const targetSin = item.mesh.scale.x / distance;
  const targetCos = Math.sqrt(1 - targetSin * targetSin);
  for (const blocker of objects) {
    if (blocker === item || !blocker.mesh.visible) continue;
    toBlocker.subVectors(blocker.group.position, camera.position);
    const blockerDistance = toBlocker.length();
    const radius = blocker.mesh.scale.x;
    if (blockerDistance >= distance || blockerDistance <= radius || toBlocker.dot(sightline) <= 0) continue;
    const blockerSin = radius / blockerDistance;
    if (blockerSin < targetSin) continue;
    const margin = radius * targetCos - Math.sqrt(blockerDistance * blockerDistance - radius * radius) * targetSin;
    if (perpendicular.crossVectors(toBlocker, sightline).lengthSq() <= margin * margin) return true;
  }
  return false;
}

export function updateBodyLabels(bodyScene: BodyScene, frame: {
  camera: THREE.Camera;
  observerMarkers: Map<BodyName, THREE.Sprite>;
  earthObserver: EarthObserver | null;
  selectedSystem: BodyName | null;
  labels: boolean;
  realScale: boolean;
  width: number;
  height: number;
}): void {
  const { camera, observerMarkers, earthObserver, selectedSystem, labels, realScale, width, height } = frame;
  if (bodyScene.labelDepth) updateLabelDepth(camera, bodyScene.labelDepth);
  const interstellar = realScale && !earthObserver && (camera as THREE.PerspectiveCamera).far > 2500;
  bodyScene.objects.forEach((item) => {
    const { body, group, mesh, label } = item;
    const star = body.name === 'Sun' || isDistantStar(body);
    label.classList.toggle('object-marker', false);
    if (interstellar && !star) { label.hidden = true; return; }
    if (!earthObserver) {
      const perspective = camera as THREE.PerspectiveCamera;
      projectDistantLabel(group.position, perspective, width, height, labelPlacement);
      if (!labels || !mesh.visible || labelPlacement.offscreen || (!interstellar && fullyOccluded(item, bodyScene.objects, camera))) { label.hidden = true; return; }
      const depth = -labelCameraSpace.copy(group.position).applyMatrix4(camera.matrixWorldInverse).z;
      const radiusPixels = mesh.scale.x * height / (2 * Math.max(depth, 1e-12) * Math.tan(perspective.getEffectiveFOV() * Math.PI / 360));
      const marker = (interstellar && star) || radiusPixels < 3;
      label.classList.toggle('object-marker', marker);
      if (marker) {
        const inSelectedSystem = !isSatellite(body) || selectedSystem === body.parent;
        label.hidden = !labels || !mesh.visible || !inSelectedSystem || labelPlacement.offscreen;
        label.style.transform = `translate(-50%, -100%) translate(${labelPlacement.x}px, ${labelPlacement.y - 8}px)`;
        return;
      }
    }
    const radius = mesh.scale.x;
    const labelOffset = (realScale || body.name === 'International Space Station')
      ? radius * (body.name === 'Apophis' ? 2 : 0.25)
      : 0.55 * radius / body.radius;
    const observerMarker = observerMarkers.get(body.name);
    const projected = bodyScene.projected.copy(observerMarker?.visible ? observerMarker.position : group.position);
    if (!earthObserver) projected.y += radius + labelOffset;
    projected.project(camera);
    const inSelectedSystem = !isSatellite(body) || selectedSystem === body.parent;
    const visibleInObserver = Boolean(earthObserver && observerMarker?.visible && !observerMarker.userData.eclipseHidden);
    const visible = labels && (visibleInObserver || (!earthObserver && mesh.visible && inSelectedSystem)) && projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1;
    label.classList.toggle('below-horizon', Boolean(earthObserver && observerMarker && observerMarker.userData.aboveHorizon === false));
    label.hidden = !visible;
    if (visible) {
      const labelAnchor = earthObserver && width < 700 ? 'translate(-50%, 8px)' : 'translate(-50%, -100%)';
      label.style.transform = `${labelAnchor} translate(${(projected.x * 0.5 + 0.5) * width}px, ${(-projected.y * 0.5 + 0.5) * height}px)`;
    }
  });
}
