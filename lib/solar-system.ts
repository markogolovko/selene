import { SAROS_DAYS } from './astronomy/saros';
import type { LunarCycle } from './astronomy/lunar-cycle';
import { createLunarCycleGuide, lunarGuideRadius, studyOrbitScale } from './solar-system/lunar-cycle-guide';
import { subscribeLanguage, t } from './language';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Body as AstronomyBody } from 'astronomy-engine';
import { type BodyName, bodyExistsAt, isDistantStar, isSatellite } from './solar-data';
import { dateToSimulationDays, simulationDaysToDate } from './astronomy/time';
import { lunarCoordinates as calculateLunarCoordinates, moonPhaseFromAngle, classifySceneEclipse } from './astronomy/moon';
import { bodyRadius as calculateBodyRadius, orbitRadius, orbitalAngle, orbitalPosition, KILOMETERS_PER_AU, SCENE_AU } from './solar-system/orbit-math';
import { createFocusCameraController } from './solar-system/camera-controller';
import { astronomyBodyForTarget, SKY_TARGETS, type SkyTarget } from './astronomy/observer';
import { createResourceRegistry } from './solar-system/resources';
import { createCelestialMapper } from './solar-system/celestial-mapper';
import { createBodyScene, updateBodyScene, updateBodyLabels } from './solar-system/body-scene';
import { createEarthObserverView, type EarthObserverView } from './solar-system/earth-observer-view';
import { bindSceneInput } from './solar-system/input-controller';
import { createMoonOrbitMapper, writeMoonOrbitPath } from './solar-system/moon-orbit';
import { createApophisSceneMapper, usesFixedApophisFlybyPath } from './solar-system/apophis-path';
import { createLightPulse } from './solar-system/light-pulse';
import { createDistanceScale } from './solar-system/distance-scale';
import { navigationTouchAction, navigationZoomSpeed } from './solar-system/navigation';
import { createVostokFlight } from './solar-system/vostok-flight';
import { createApolloFlight } from './solar-system/apollo-flight';
import { createArtemisFlight } from './solar-system/artemis-flight';
import { spaceflightMissions, type SpaceflightMission } from './astronomy/spaceflights';
import { VOSTOK_DURATION_SECONDS, VOSTOK_END_MS, VOSTOK_LAUNCH_MS } from './astronomy/vostok';

import type { SolarSystem, LandmarkSelection, EarthObserver, SolarSystemOptions, LightTravel } from './solar-system/types';
export type { SolarSystem, Landmark, LandmarkSelection, EarthObserver, SolarSystemOptions, LightTravel } from './solar-system/types';
type Options = SolarSystemOptions;
type LunarFlight = Exclude<SpaceflightMission, 'vostok-1'>;
const sceneAU = 14;
export function createSolarSystem(host: HTMLDivElement, onSelect: (name: BodyName | null) => void, onLandmarkSelect: (selection: LandmarkSelection) => void, onError: (message: string) => void, onReady: () => void, onObserverFreeLook: () => void): SolarSystem {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  host.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2500);
  const controls = new OrbitControls(camera, renderer.domElement);
  // Preserve page scrolling in the local explorer; dedicated sky and star
  // overview modes own one-finger drags in every direction.
  const mobileMedia = window.matchMedia('(max-width: 700px)');
  const previousHostTouchAction = host.style.touchAction;
  let observerView: EarthObserverView | null = null;
  let starNavigation = false;
  let vostokActive = false;
  let lunarFlight: LunarFlight | null = null;
  const updateTouchAction = () => {
    const action = navigationTouchAction(mobileMedia.matches, Boolean(observerView?.active), starNavigation || camera.far > 2500);
    if (renderer.domElement.style.touchAction !== action) renderer.domElement.style.touchAction = action;
    // A gesture that starts on a label uses the host's touch policy, even
    // after OrbitControls captures that pointer onto the sibling canvas.
    if (host.style.touchAction !== action) host.style.touchAction = action;
  };
  updateTouchAction();
  mobileMedia.addEventListener('change', updateTouchAction);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 1;
  controls.maxDistance = 260;
  controls.enablePan = false;
  const home = new THREE.Vector3(0, 64, 89);
  camera.position.copy(home);
  const ambientLight = new THREE.AmbientLight(0xb4c9e8, 0.32);
  scene.add(ambientLight);
  const solarLight = new THREE.PointLight(0xfff1d9, 3.2, 0, 0);
  scene.add(solarLight);
  const proximaLight = new THREE.PointLight(0xffb195, 3.2, 20, 0);
  scene.add(proximaLight);
  const resources = createResourceRegistry();
  const lunarGuide = createLunarCycleGuide(resources);
  scene.add(lunarGuide.group);
  let lunarCycle: LunarCycle | 'all' | 'months' | null = null;
  let cycleStartDay = 0;
  let cycleEndDay = 0;
  const studyOffset = new THREE.Vector3();
  const distanceScale = createDistanceScale(host);
  const degrees = Math.PI / 180;
  let realScale = false;
  let width = 1, height = 1;
  const origin = new THREE.Vector3();
  const lunarShadowUniforms = {
    uEarthPosition: { value: new THREE.Vector3() },
    uMoonPosition: { value: new THREE.Vector3() },
    uSunPosition: { value: new THREE.Vector3() },
    uEarthRadius: { value: 1 },
    uMoonRadius: { value: 1 },
    uSunRadius: { value: 1 },
    uEclipseStrength: { value: 0 },
  };
  const bodyScene = createBodyScene({ scene, host, renderer, resources, realScale: () => realScale, lunarShadowUniforms, focus: (name) => focus(name), onSelect, onLandmarkSelect, onError });
  const { paths, objects, objectByName, orbitLines, earth, moon, refreshOrbitLines } = bodyScene;
  const vostok = createVostokFlight(resources);
  earth.mesh.add(vostok.group);
  function addLunarFlight(mission: LunarFlight, flight: ReturnType<typeof createApolloFlight>) {
    const { launch, end } = spaceflightMissions[mission];
    scene.add(flight.group);
    return {
      ...flight,
      startDay: dateToSimulationDays(new Date(launch)),
      endDay: dateToSimulationDays(new Date(end)),
      duration: (end - launch) / 1000,
    };
  }
  const lunarFlights = {
    'apollo-11': addLunarFlight('apollo-11', createApolloFlight(resources, earth, moon)),
    'artemis-ii': addLunarFlight('artemis-ii', createArtemisFlight(resources, earth, moon)),
  };
  const lunarFlightList = Object.values(lunarFlights);
  const vostokStartDay = dateToSimulationDays(new Date(VOSTOK_LAUNCH_MS));
  const vostokEndDay = dateToSimulationDays(new Date(VOSTOK_END_MS));
  const vostokBearing = new THREE.Vector3();
  const vostokUp = new THREE.Vector3(0, 1, 0);
  const normalEarthBearing = new THREE.Vector3(0.4, 0.6, 1).normalize();
  const landingBearing = new THREE.Vector3();
  const landingTurn = new THREE.Quaternion();
  const landingRotation = new THREE.Quaternion();
  let landingElapsed = 0;
  let landingDistance = 0;
  let onVostokComplete: (() => void) | undefined;
  let followingFlight = false;
  function updateLanguage() {
    renderer.domElement.setAttribute('aria-label', t('scene.canvasLabel'));
    for (const { body, label } of objects) {
      label.textContent = t(`body.${body.name}.name`);
      label.setAttribute('aria-label', `${t('scene.focus')} ${t(`body.${body.name}.name`)}`);
    }
  }
  updateLanguage();
  const unsubscribeLanguage = subscribeLanguage(updateLanguage);
  const interstellarMaximumDistance = objects.reduce((maximum, { body }) => isDistantStar(body) ? Math.max(maximum, orbitRadius(body, true) * 10) : maximum, 260);
  const lightPulse = createLightPulse(resources, renderer.getPixelRatio());
  scene.add(lightPulse.group);
  let lightPulseFrom: BodyName | null = null;
  let lightPulseTo: BodyName | null = null;
  let lightPulseStartedDay = 0;
  let lightArrivalTime: number | null = null;
  let lightPulseTravelSeconds = 0;
  const physicalPositions = new Map(objects.map(({ body }) => [body.name, new THREE.Vector3()]));
  const scaleCameraOffset = new THREE.Vector3();
  const lightDifference = new THREE.Vector3();
  const getPhysicalPosition = (name: BodyName, target: THREE.Vector3): THREE.Vector3 => {
    const item = objectByName.get(name)!;
    if (name === 'Sun') return target.set(0, 0, 0);
    orbitalPosition(item.body, orbitalAngle(item.body, days, item.phase), true, target);
    if ('parent' in item.body) {
      const parentPosition = physicalPositions.get(item.body.parent as BodyName)!;
      getPhysicalPosition(item.body.parent as BodyName, parentPosition);
      target.add(parentPosition);
    }
    return target;
  };
  const moonOrbitLine = orbitLines.find(({ body }) => body.name === 'Moon')!.line;
  const apophisOrbitLine = orbitLines.find(({ body }) => body.name === 'Apophis')!.line;
  let moonOrbitDay = Number.NaN;
  let apophisOrbitDay = Number.NaN;
  let apophisOrbitFixed = false;
  const bodyRadius = (body: (typeof objects)[number]['body']) => calculateBodyRadius(body, realScale);
  const focusCamera = createFocusCameraController({ camera, controls, bodyScene, home, origin, isRealScale: () => realScale, width: () => width, radiusFor: (name) => bodyRadius(objectByName.get(name)!.body) });
  let lunarCoordinateDay = Number.NaN;
  let cachedLunarPhaseAngle = 0;
  let cachedLunarLatitude = 0;
  const lunarCoordinates = () => {
    if (days !== lunarCoordinateDay) {
      const coordinates = calculateLunarCoordinates(simulationDaysToDate(days));
      cachedLunarPhaseAngle = coordinates.phaseAngle;
      cachedLunarLatitude = coordinates.latitude;
      lunarCoordinateDay = days;
    }
    return { phaseAngle: cachedLunarPhaseAngle, latitude: cachedLunarLatitude };
  };
  const moonPhase = () => {
    return moonPhaseFromAngle(lunarCoordinates().phaseAngle);
  };
  const eclipseState = () => {
    return classifySceneEclipse(earth.group.position, moon.group.position);
  };
  const { sunGlow, proximaGlow } = bodyScene;
  const sun = objectByName.get('Sun')!;
  const proxima = objectByName.get('Proxima Centauri')!;
  let options: Options = { paused: false, speed: 12, orbits: true, labels: true, realScale: false };
  let days = dateToSimulationDays(new Date());
  let selected: BodyName | null = null;
  const sceneNorth = new THREE.Vector3(0, Math.cos(23.44 * degrees), -Math.sin(23.44 * degrees));
  const celestialMapper = createCelestialMapper({ earthPosition: earth.group.position, sceneNorth, origin, sceneAU });
  const moonOrbitMapper = createMoonOrbitMapper(earth.group.position);
  const apophisMapper = createApophisSceneMapper();
  const exactMoonPosition = (target: THREE.Vector3) => celestialMapper.moonPosition(simulationDaysToDate(days), target);
  const displayMoonPosition = (target: THREE.Vector3) => moonOrbitMapper.moonPosition(simulationDaysToDate(days), target);
  const apophisPosition = (target: THREE.Vector3) => apophisMapper.positionAt(simulationDaysToDate(days), earth.group.position, target);
  const exactBodyPosition = (body: AstronomyBody, target: THREE.Vector3) => celestialMapper.bodyPosition(body, simulationDaysToDate(days), target);
  const astronomyBodyForObserverTarget = (name: string) => SKY_TARGETS.includes(name as SkyTarget) ? astronomyBodyForTarget(name as SkyTarget) : undefined;
  observerView = createEarthObserverView({ scene, host, resources, realScale: () => realScale, camera, controls, bodyScene, mapper: celestialMapper, origin, width: () => width, height: () => height, onFreeLook: onObserverFreeLook, lunarEclipseStrength: () => lunarShadowUniforms.uEclipseStrength.value });
  function updateBodies() {
    const earthObserver = observerView!.current;
    sun.group.position.set(0, 0, 0);
    return updateBodyScene(bodyScene, {
      days, realScale, earthObserver, selected, lunarCoordinates, exactMoonPosition: earthObserver ? exactMoonPosition : displayMoonPosition, apophisPosition, exactBodyPosition,
      astronomyBodyForTarget: astronomyBodyForObserverTarget,
      lunarShadowUniforms,
    });
  }
  function focus(name: BodyName | null) {
    if (name && !bodyExistsAt(name, simulationDaysToDate(days).getTime())) return;
    starNavigation = false;
    if (observerView?.active) {
      observerView.exitForFocus();
      updateTouchAction();
    }
    selected = name;
    updateTouchAction();
    // Calendar actions may change the date and focus in the same browser tick.
    // Frame the new encounter geometry, not positions left from the previous date.
    updateBodies();
    focusCamera.focus(name);
  }
  function setEarthObserver(next: EarthObserver | null) {
    if (next) starNavigation = false;
    const wasObserving = observerView!.setObserver(next);
    updateTouchAction();
    focusCamera.cancel();
    if (next) {
      selected = 'Earth';
      camera.near = Math.max(bodyRadius(earth.body) * 0.0005, 0.000000001);
    } else if (wasObserving) {
      focus('Earth');
      return;
    }
    camera.updateProjectionMatrix();
  }
  function zoomEarthObserver(delta: number) {
    observerView!.zoom(delta);
  }
  function cancelCameraFollow() {
    focusCamera.cancel();
    followingFlight = false;
  }
  function setVostokCameraLimits(radius: number) {
    controls.minDistance = radius * 1.7;
    camera.near = radius * 0.05;
    camera.updateProjectionMatrix();
  }
  function setVostokFlight(active: boolean, onComplete?: () => void) {
    if (active === vostokActive) return;
    vostokActive = active;
    followingFlight = active;
    landingElapsed = 0;
    onVostokComplete = active ? onComplete : undefined;
    vostok.setOpacity(1);
    bodyScene.earthOverlayOpacity.value = active ? 0 : 1;
    ambientLight.intensity = active ? 1.65 : 0.32;
    if (active) {
      focusCamera.cancel();
      setVostokCameraLimits(bodyRadius(earth.body));
    } else if (selected === 'Earth') {
      focusCamera.focus('Earth', true);
    }
  }
  function setLunarFlight(mission: LunarFlight | null) {
    if (mission === lunarFlight) return;
    lunarFlight = mission;
    const active = mission !== null;
    followingFlight = active;
    bodyScene.earthOverlayOpacity.value = active ? 0 : 1;
    ambientLight.intensity = active ? 1.65 : 0.32;
    if (active) {
      focusCamera.cancel();
      setLunarFlightCameraLimits();
    } else if (selected === 'Earth') {
      focusCamera.focus('Earth', true);
    }
  }
  function setLunarFlightCameraLimits() {
    const radius = bodyRadius(moon.body);
    controls.minDistance = radius * 1.8;
    camera.near = radius * 0.05;
    camera.updateProjectionMatrix();
  }
  function setSpaceflight(mission: SpaceflightMission | null, onComplete?: () => void) {
    if (mission === 'vostok-1') {
      setLunarFlight(null);
      setVostokFlight(true, onComplete);
    } else {
      setVostokFlight(false);
      setLunarFlight(mission);
    }
  }
  controls.addEventListener('start', cancelCameraFollow);
  function resize() {
    width = host.clientWidth; height = host.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Keep the orbit centered in the open space while rendering behind
    // the transparent sidebar across the entire desktop viewport.
    if (lunarCycle && !mobileMedia.matches && width > 0 && height > 0) {
      const sidebar = host.parentElement?.querySelector('.cycle-controls');
      const sidebarWidth = sidebar ? width + host.getBoundingClientRect().left - sidebar.getBoundingClientRect().left : 0;
      camera.setViewOffset(width, height, sidebarWidth / 2, 0, width, height);
    } else {
      camera.clearViewOffset();
    }
  }
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  if (width < 700) camera.position.multiplyScalar(1.4);
  const sceneInput = bindSceneInput({
    canvas: renderer.domElement, host, camera, bodyScene, observerView: observerView!, selectionLocked: () => lunarCycle !== null,
    focus, zoomObserver: zoomEarthObserver,
    onSelect: (name) => { selected = name; onSelect(name); },
    onLandmarkSelect, onContextLost: () => { options.paused = true; }, onError,
  });
  let previous = performance.now();
  let firstFrame = true;
  renderer.setAnimationLoop((now) => {
    const elapsed = Math.min((now - previous) / 1000, 0.05); previous = now;
    const activeLunarFlight = lunarFlight ? lunarFlights[lunarFlight] : null;
    if (!document.hidden && !options.paused && landingElapsed === 0) {
      days += elapsed * options.speed;
      if (lunarCycle) days = THREE.MathUtils.clamp(days, cycleStartDay, cycleEndDay);
      if (vostokActive) days = THREE.MathUtils.clamp(days, vostokStartDay, vostokEndDay);
      if (activeLunarFlight) days = THREE.MathUtils.clamp(days, activeLunarFlight.startDay, activeLunarFlight.endDay);
    }
    const earthObserver = observerView!.current;
    const date = simulationDaysToDate(days);
    const selectedBodyUnavailable = selected !== null && !bodyExistsAt(selected, date.getTime());
    if (selectedBodyUnavailable) selected = 'Earth';
    const selectedSystem = updateBodies();
    if (selectedBodyUnavailable) {
      focusCamera.focus('Earth');
      onSelect('Earth');
    }
    vostok.group.visible = !lunarCycle && !earthObserver && days >= vostokStartDay && (days < vostokEndDay || (vostokActive && days === vostokEndDay));
    if (vostok.group.visible) {
      const second = THREE.MathUtils.clamp(Math.round((days - vostokStartDay) * 86_400_000) / 1000, 0, VOSTOK_DURATION_SECONDS);
      const position = vostok.update(second);
      earth.mesh.localToWorld(vostokBearing.copy(position)).sub(earth.group.position);
    }
    let lunarFlightDistance = 0;
    for (const flight of lunarFlightList) {
      const { group, startDay, endDay, duration } = flight;
      group.visible = !lunarCycle && !earthObserver && days >= startDay && (days < endDay || (flight === activeLunarFlight && days === endDay));
      if (group.visible) {
        const second = THREE.MathUtils.clamp(Math.round((days - startDay) * 86_400_000) / 1000, 0, duration);
        const distance = flight.update(second);
        if (flight === activeLunarFlight) lunarFlightDistance = distance;
      }
    }
    if (vostokActive && (landingElapsed > 0 || (days === vostokEndDay && options.speed > 0 && !options.paused))) {
      if (landingElapsed === 0) {
        landingBearing.subVectors(camera.position, controls.target);
        landingDistance = landingBearing.length();
        landingTurn.setFromUnitVectors(landingBearing.normalize(), normalEarthBearing);
      }
      if (!document.hidden) landingElapsed += elapsed;
    }
    const landingBlend = THREE.MathUtils.smoothstep(landingElapsed, 0, 1.8);
    if (landingElapsed > 0) {
      vostok.setOpacity(1 - landingBlend);
      bodyScene.earthOverlayOpacity.value = landingBlend;
      ambientLight.intensity = THREE.MathUtils.lerp(1.65, 0.32, landingBlend);
    }
    if (lunarCycle) {
      studyOffset.copy(earth.group.position).multiplyScalar(studyOrbitScale - 1);
      earth.group.position.add(studyOffset);
      moon.group.position.add(studyOffset);
      lunarShadowUniforms.uEarthPosition.value.add(studyOffset);
      lunarShadowUniforms.uMoonPosition.value.add(studyOffset);
      lunarShadowUniforms.uSunPosition.value.copy(studyOffset);
      lunarGuide.update(lunarCycle, earth.group.position, moon.group.position, days - cycleStartDay);
      // Keep the orbital coordinates and shadow inputs physical. Only the
      // displayed spheres and the Sun's distance use the study scale.
      earth.mesh.scale.setScalar(lunarGuideRadius * 0.21);
      moon.mesh.scale.setScalar(lunarGuideRadius * 0.10);
      sun.mesh.scale.setScalar(lunarGuideRadius * 0.29);

      for (const item of objects) {
        if (item !== earth && item !== moon && item !== sun) item.mesh.visible = false;
        if (item.ring) item.ring.visible = false;
      }
    }
    solarLight.position.copy(lunarCycle ? studyOffset : origin);
    solarLight.intensity = selectedSystem === 'Proxima Centauri' ? 0 : 3.2;
    proximaLight.position.copy(proxima.group.position);
    proximaLight.distance = realScale ? 2 : 20;
    if (lightPulseFrom && lightPulseTo) {
      const elapsedSimulationSeconds = (days - lightPulseStartedDay) * 86_400;
      const progress = lightPulseTravelSeconds > 0 ? THREE.MathUtils.clamp(elapsedSimulationSeconds / lightPulseTravelSeconds, 0, 1) : 1;
      // Use screen time for the arrival glow so fast playback still shows the hit.
      lightArrivalTime = progress === 1 ? lightArrivalTime ?? now : null;
      const opacity = lightArrivalTime === null ? 1 : 1 - THREE.MathUtils.smoothstep(now - lightArrivalTime, 250, 2000);
      lightPulse.group.visible = !lunarCycle && !earthObserver && elapsedSimulationSeconds >= 0 && opacity > 0;
      if (lightPulse.group.visible) lightPulse.update(objectByName.get(lightPulseFrom)!, objectByName.get(lightPulseTo)!, progress, opacity);
    }
    if (!lunarCycle && options.orbits && !earthObserver) bodyScene.rebaseFocusedOrbitLine(selected);
    if (options.orbits && !earthObserver && (!Number.isFinite(moonOrbitDay) || Math.abs(days - moonOrbitDay) > (lunarCycle ? 2 : 1 / 288))) {
      const date = simulationDaysToDate(days);
      writeMoonOrbitPath(date, moonOrbitMapper, realScale ? null : orbitRadius(moon.body, false), moonOrbitLine.geometry.getAttribute('position') as THREE.BufferAttribute);
      moonOrbitLine.geometry.computeBoundingSphere();
      moonOrbitDay = days;
    }
    const fixedApophisPath = usesFixedApophisFlybyPath(date);
    if (!lunarCycle && options.orbits && !earthObserver && (!Number.isFinite(apophisOrbitDay) || fixedApophisPath !== apophisOrbitFixed || (!fixedApophisPath && Math.abs(days - apophisOrbitDay) > 1 / 288))) {
      apophisMapper.writePath(date, realScale, apophisOrbitLine.geometry.getAttribute('position') as THREE.BufferAttribute, apophisOrbitLine.position);
      apophisOrbitLine.geometry.computeBoundingSphere();
      apophisOrbitDay = days;
      apophisOrbitFixed = fixedApophisPath;
    }
    sunGlow.position.copy(sun.group.position);
    sunGlow.scale.setScalar(sun.mesh.scale.x / sun.body.radius);
    sunGlow.visible = !observerView!.active;
    proximaGlow.position.copy(proxima.group.position);
    proximaGlow.scale.setScalar(bodyRadius(proxima.body) / objects[0].body.radius);
    proximaGlow.visible = !lunarCycle && !observerView!.active;
    const target = selected ? objectByName.get(selected)?.group.position ?? null : null;
    if (earthObserver) {
      observerView!.update(simulationDaysToDate(days));
    } else if (activeLunarFlight?.group.visible) {
      if (followingFlight) {
        const distance = lunarFlightDistance / Math.min(camera.aspect, 1);
        camera.position.copy(activeLunarFlight.frameTarget).addScaledVector(activeLunarFlight.cameraBearing, distance);
      } else {
        camera.position.add(activeLunarFlight.frameTarget).sub(controls.target);
      }
      controls.target.copy(activeLunarFlight.frameTarget);
    } else if (vostokActive) {
      if (followingFlight && landingElapsed > 0) {
        // Rotate around Earth at the current distance so the camera never
        // takes a straight-line shortcut through the globe.
        landingRotation.identity().slerp(landingTurn, landingBlend);
        camera.position.copy(landingBearing).applyQuaternion(landingRotation).multiplyScalar(landingDistance).add(earth.group.position);
      } else if (followingFlight) {
        const distance = earth.mesh.scale.x * (width <= 700 ? 5 : 3.9) / Math.min(camera.aspect, 1);
        camera.position.copy(vostokBearing).applyAxisAngle(vostokUp, -0.46).setLength(distance).add(earth.group.position);
      } else {
        camera.position.add(earth.group.position).sub(controls.target);
      }
      controls.target.copy(earth.group.position);
    } else focusCamera.update(lunarCycle ? origin : target, elapsed, now);
    paths.visible = !lunarCycle && options.orbits && !earthObserver;
    orbitLines.forEach(({ body, line }) => {
      line.visible = (!lunarCycle || body.name === 'Moon') && options.orbits && !earthObserver && camera.far <= 2500 && body.name !== selected && objectByName.get(body.name)?.mesh.visible !== false && (!isSatellite(body) || selectedSystem === body.parent);
    });
    if (!observerView!.active) {
      controls.zoomSpeed = navigationZoomSpeed(camera.position.distanceTo(controls.target), realScale);
      controls.update();
      updateTouchAction();
    }
    sunGlow.quaternion.copy(camera.quaternion);
    proximaGlow.quaternion.copy(camera.quaternion);
    renderer.render(scene, camera);
    if (firstFrame) { firstFrame = false; onReady(); }
    observerView!.updateCompass();
    updateBodyLabels(bodyScene, { camera, observerMarkers: observerView!.markers, earthObserver, selectedSystem, labels: options.labels, realScale, width, height });
    distanceScale.update(camera.getEffectiveFOV(), width, height, camera.position.distanceTo(controls.target), realScale, observerView!.active);
    if (landingBlend === 1) {
      const onComplete = onVostokComplete;
      setVostokFlight(false);
      onComplete?.();
    }
  });
  return {
    focus,
    setVostokFlight(active, onComplete) {
      if (active) setSpaceflight('vostok-1', onComplete);
      else setVostokFlight(false);
    },
    setSpaceflight,
    setLunarCycle(kind, end) {
      lunarCycle = kind;
      lunarGuide.group.visible = Boolean(kind);
      bodyScene.labelLayer.inert = Boolean(kind);
      ambientLight.intensity = kind ? 0.7 : 0.32;
      if (!kind) { camera.clearViewOffset(); return; }
      cycleStartDay = days;
      cycleEndDay = end ? dateToSimulationDays(end) : days + SAROS_DAYS;
      focus('Earth');
      if (kind === 'months') lunarGuide.setStartingLongitude(earth.group.position, moon.group.position);
      focusCamera.cancel();
      controls.target.copy(earth.group.position);
      const distance = lunarGuideRadius * 9.5 / Math.min(camera.aspect, 1);
      camera.position.set(0.25, kind === 'all' ? 1.6 : kind === 'node' ? 0.16 : 1.7, 1).setLength(distance).add(controls.target);
      controls.update();
    },
    focusStars() {
      if (!realScale) return;
      if (observerView!.active) { observerView!.exitForFocus(); updateTouchAction(); }
      selected = null;
      starNavigation = true;
      updateTouchAction();
      updateBodies();
      controls.maxDistance = interstellarMaximumDistance;
      focusCamera.focusStars();
      onSelect(null);
      onLandmarkSelect(null);
    },
    setEarthObserver,
    zoomEarthObserver,
    setOptions(next: Options) {
      controls.maxDistance = next.realScale ? interstellarMaximumDistance : 260;
      if (next.realScale !== options.realScale) {
        const focusedItem = vostokActive ? earth : selected ? objectByName.get(selected) : undefined;
        const previousRadius = focusedItem ? calculateBodyRadius(focusedItem.body, realScale) : 0;
        realScale = next.realScale;
        moonOrbitDay = Number.NaN;
        apophisOrbitDay = Number.NaN;
        refreshOrbitLines();
        if (observerView!.active) {
          camera.near = Math.max(bodyRadius(earth.body) * 0.0005, 0.000000001);
          camera.updateProjectionMatrix();
        } else if (vostokActive) {
          // Keep the camera the same distance from Earth in Earth radii,
          // including after manual input or during the landing transition.
          const radius = bodyRadius(earth.body);
          const scaleRatio = radius / previousRadius;
          scaleCameraOffset.subVectors(camera.position, controls.target).multiplyScalar(scaleRatio);
          landingDistance *= scaleRatio;
          updateBodies();
          controls.target.copy(earth.group.position);
          camera.position.copy(controls.target).add(scaleCameraOffset);
          setVostokCameraLimits(radius);
        } else if (lunarFlight) {
          const scaleRatio = orbitRadius(moon.body, realScale) / orbitRadius(moon.body, options.realScale);
          scaleCameraOffset.subVectors(camera.position, controls.target).multiplyScalar(scaleRatio);
          camera.position.copy(controls.target).add(scaleCameraOffset);
          setLunarFlightCameraLimits();
        } else if (selected === 'Apophis') {
          updateBodies();
          focusCamera.focus(selected, true);
        } else if (selected && focusedItem && previousRadius > 0 && (selected === 'International Space Station' || (options.realScale && !next.realScale))) {
          updateBodies();
          const nextRadius = calculateBodyRadius(focusedItem.body, realScale);
          scaleCameraOffset.copy(camera.position).sub(controls.target).multiplyScalar(nextRadius / previousRadius);
          if (scaleCameraOffset.length() > controls.maxDistance) scaleCameraOffset.setLength(controls.maxDistance);
          const target = focusedItem.group.position;
          camera.position.copy(target).add(scaleCameraOffset);
          controls.target.copy(target);
          focusCamera.focus(selected, true);
        } else {
          focus(selected);
        }
      }
      options = next;
    },
    setDate(date: Date) { days = dateToSimulationDays(date); },
    getDate() { return simulationDaysToDate(days); },
    getMoonPhase: moonPhase,
    getEclipseState: eclipseState,
    sendLight(from: BodyName, to: BodyName): LightTravel {
      if (from === to) throw new Error('Choose two different objects to send light between.');
      const fromPosition = physicalPositions.get(from);
      const toPosition = physicalPositions.get(to);
      if (!fromPosition || !toPosition) throw new Error('Unknown object in light travel route.');
      getPhysicalPosition(from, fromPosition);
      getPhysicalPosition(to, toPosition);
      let distanceAu = lightDifference.subVectors(fromPosition, toPosition).length() / SCENE_AU;
      if ((from === 'Earth' && to === 'Apophis') || (from === 'Apophis' && to === 'Earth')) {
        distanceAu = lightDifference.subVectors(objectByName.get('Apophis')!.group.position, earth.group.position).length() / SCENE_AU;
      }
      lightPulseFrom = from;
      lightPulseTo = to;
      lightPulseStartedDay = days;
      lightArrivalTime = null;
      lightPulseTravelSeconds = distanceAu * 499.004783836;
      return { distanceKm: distanceAu * KILOMETERS_PER_AU, travelSeconds: lightPulseTravelSeconds };
    },
    clearLight() { lightPulseFrom = null; lightPulseTo = null; lightPulse.group.visible = false; },
    reset() { setSpaceflight(null); days = dateToSimulationDays(new Date()); lightPulseFrom = null; lightPulseTo = null; lightPulse.group.visible = false; setEarthObserver(null); focus(null); },
    dispose() {
      renderer.setAnimationLoop(null); unsubscribeLanguage(); observer.disconnect();
      controls.removeEventListener('start', cancelCameraFollow);
      controls.dispose();
      mobileMedia.removeEventListener('change', updateTouchAction);
      sceneInput.dispose();
      observerView!.dispose();
      distanceScale.dispose();
      objects.forEach((item) => item.label.remove());
      bodyScene.labelLayer.remove();
      host.style.touchAction = previousHostTouchAction;
      resources.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
