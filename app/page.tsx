'use client';

import { englishMessage, t, locale, restoreLanguage, setLanguage, subscribeLanguage } from '@/lib/language';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { flushSync } from 'react-dom';
import { Eye, EyeOff, Orbit } from 'lucide-react';
import { EclipseObserverPanel } from '@/components/eclipse-observer-panel';
import { ObjectBrowser } from '@/components/solar-system/object-browser';
import { SearchGlobalSolarEclipse } from 'astronomy-engine';
import { SAROS_DAYS } from '@/lib/astronomy/saros';
import { DAY_MS } from '@/lib/astronomy/time';
import { LunarMonths, type MonthStudy } from '@/components/solar-system/lunar-months';
import { lunarCycleStops, lunarMonthStops } from '@/lib/astronomy/lunar-cycle';
import { LunarCycleControls, type CycleStudy } from '@/components/solar-system/lunar-cycle-controls';
import { RelationshipsPanel } from '@/components/solar-system/relationships-panel';
import { LightTravelPanel } from '@/components/solar-system/light-travel-panel';
import { BodyDetails } from '@/components/solar-system/body-details';
import { SimulationControls, SPEED_STOPS } from '@/components/solar-system/simulation-controls';
import { bodyExistsAt, type BodyName } from '@/lib/solar-data';
import { createSolarSystem, type LandmarkSelection, type SolarSystem } from '@/lib/solar-system';
import { landmarkText } from '@/lib/solar-system/earth-overlays';
import type { EclipseState, MoonPhaseState } from '@/lib/astronomy/moon';
import { registerExplorerTool } from '@/lib/explorer-tool';
import { DEFAULT_OBSERVER, skyObservation, type ObserverLocation, type SkyTarget } from '@/lib/astronomy/observer';
import { apophisFlybyEvent, eventPlaybackDate, type AstronomyEvent } from '@/lib/astronomy/events';
import { spaceflightMissions, type SpaceflightMission } from '@/lib/astronomy/spaceflights';
import { MissionDashboard } from '@/components/solar-system/mission-dashboard';
import { SpaceflightsPanel } from '@/components/solar-system/spaceflights-panel';

const sceneErrorKeys = ['sceneError.textureLoadFailed', 'sceneError.contextLost', 'sceneError.webglUnavailable'] as const;

export default function Home() {
  const language = useSyncExternalStore(subscribeLanguage, locale, () => 'en');
  useEffect(restoreLanguage, []);
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<SolarSystem | null>(null);
  const [selected, setSelected] = useState<BodyName | null>(null);
  const [starOverview, setStarOverview] = useState(false);
  const [selectedLandmark, setSelectedLandmark] = useState<LandmarkSelection>(null);
  const [paused, setPaused] = useState(false);
  const [reverseTime, setReverseTime] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [simulationNow, setSimulationNow] = useState(() => new Date(0));
  const [moonPhase, setMoonPhase] = useState<MoonPhaseState>({ illumination: 0, name: 'New Moon' });
  const [eclipse, setEclipse] = useState<EclipseState>(null);
  const [orbits, setOrbits] = useState(true);
  const [labels, setLabels] = useState(true);
  const [realScale, setRealScale] = useState(false);
  const [observerActive, setObserverActive] = useState(false);
  const [observerFreeLook, setObserverFreeLook] = useState(false);
  const [observerLocation, setObserverLocation] = useState<ObserverLocation>(DEFAULT_OBSERVER);
  const [observerTarget, setObserverTarget] = useState<SkyTarget>('Sun');
  const [uiHidden, setUiHidden] = useState(false);
  const [error, setError] = useState('');
  const errorKey = sceneErrorKeys.find((key) => englishMessage(key) === error);
  const [studyPlaying, setStudyPlaying] = useState(false);
  const [study, setStudy] = useState<CycleStudy | MonthStudy | null>(null);
  const [mission, setMission] = useState<SpaceflightMission | null>(null);
  const [ready, setReady] = useState(false);
  const speed = SPEED_STOPS[speedIndex].daysPerSecond * (reverseTime ? -1 : 1);
  const engineOptions = useRef({ paused, speed, orbits, labels, realScale });
  const stopSpaceflight = useCallback(() => {
    engine.current?.setSpaceflight(null);
    setMission(null);
  }, []);
  const stopSkyView = useCallback(() => {
    engine.current?.setEarthObserver(null);
    setObserverActive(false);
    setObserverFreeLook(false);
  }, []);
  const focus = useCallback((name: BodyName | null) => {
    if (name && !bodyExistsAt(name, engine.current?.getDate().getTime() ?? Date.now())) return;
    stopSpaceflight();
    engine.current?.setLunarCycle(null);
    setStudy(null);
    setStarOverview(false);
    stopSkyView();
    setSelected(name);
    setSelectedLandmark(null);
    if (name === 'Apophis' && !engineOptions.current.realScale) {
      const next = { ...engineOptions.current, realScale: true };
      engineOptions.current = next;
      setRealScale(true);
      engine.current?.setOptions(next);
    }
    engine.current?.focus(name);
  }, [stopSkyView, stopSpaceflight]);

  useEffect(() => {
    if (!host.current) return;
    try {
      engine.current = createSolarSystem(host.current, (name) => { stopSpaceflight(); engine.current?.setLunarCycle(null); setStudy(null); setSelected(name); setStarOverview(false); }, setSelectedLandmark, setError, () => {
        setSimulationNow(engine.current?.getDate() ?? new Date());
        setReady(true);
      }, () => setObserverFreeLook(true));
    } catch {
      // Renderer startup can fail synchronously; show its error in the interface.
      // oxlint-disable-next-line react/react-compiler
      setError(englishMessage('sceneError.webglUnavailable'));
    }
    return () => { engine.current?.dispose(); engine.current = null; };
  }, [stopSpaceflight]);
  useEffect(() => {
    const next = study ? { paused: !studyPlaying, speed, orbits: true, labels: true, realScale: true } : { paused, speed, orbits, labels, realScale };
    engineOptions.current = next;
    engine.current?.setOptions(next);
  }, [paused, speed, orbits, labels, realScale, study, studyPlaying]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentDate = engine.current?.getDate();
      if (currentDate) setSimulationNow(currentDate);
      if (mission && currentDate) {
        const { launch, end } = spaceflightMissions[mission];
        const now = currentDate.getTime();
        if ((reverseTime && now <= launch + 1) || (!reverseTime && mission !== 'vostok-1' && now >= end - 1)) setPaused(true);
      }
      if (study && currentDate) {
        const boundary = reverseTime ? study.epoch.getTime() : study.end.getTime();
        if (reverseTime ? currentDate.getTime() <= boundary : currentDate.getTime() >= boundary - 1) setStudyPlaying(false);
        return;
      }
      const currentMoonPhase = engine.current?.getMoonPhase();
      if (currentMoonPhase) setMoonPhase(currentMoonPhase);
      setEclipse(engine.current?.getEclipseState() ?? null);
    }, study || mission ? 100 : 1_000);
    return () => window.clearInterval(timer);
  }, [study, reverseTime, mission]);
  useEffect(() => registerExplorerTool((name) => {
    if (!engine.current) throw new Error('The solar system is not ready.');
    if (study) throw new Error('Return to the explorer before selecting another object.');
    if (name && !bodyExistsAt(name, engine.current.getDate().getTime())) throw new Error('This object is unavailable on the simulation date.');
    flushSync(() => focus(name));
  }), [focus, study]);
  const setSimulationDate = useCallback((date: Date) => {
    engine.current?.setDate(date);
    setSimulationNow(date);
  }, []);
  const startSpaceflight = (next: SpaceflightMission) => {
    const model = engine.current;
    if (!model) return;
    setSimulationDate(new Date(spaceflightMissions[next].launch));
    focus('Earth');
    model.setSpaceflight(next, () => setMission(null));
    const playbackOptions = { ...engineOptions.current, paused: false, speed: SPEED_STOPS[speedIndex].daysPerSecond };
    engineOptions.current = playbackOptions;
    model.setOptions(playbackOptions);
    setMission(next);
    setPaused(false);
    setReverseTime(false);
  };
  const setExplorerPaused = (value: boolean) => {
    if (!value && mission) {
      const now = engine.current?.getDate().getTime() ?? simulationNow.getTime();
      const { launch, end } = spaceflightMissions[mission];
      if (reverseTime && now <= launch + 1) setSimulationDate(new Date(end));
      if (!reverseTime && mission !== 'vostok-1' && now >= end - 1) setSimulationDate(new Date(launch));
    }
    setPaused(value);
  };
  const setStudyPaused = (value: boolean) => {
    if (!study) return;
    if (!value) {
      const now = engine.current?.getDate().getTime() ?? simulationNow.getTime();
      const start = study.epoch.getTime();
      const end = study.end.getTime();
      if (reverseTime && now <= start) setSimulationDate(new Date(end));
      if (!reverseTime && now >= end - 1) setSimulationDate(study.epoch);
    }
    setStudyPlaying(!value);
  };
  const startStudy = (kind: 'saros' | 'months') => {
    const model = engine.current;
    if (!model) return;
    stopSpaceflight();
    const originalDate = model.getDate();
    let next: CycleStudy | MonthStudy;
    if (kind === 'months') {
      const [epoch, sidereal, end] = lunarMonthStops(originalDate);
      next = { kind, originalDate, epoch, sidereal, end };
    } else {
      const epoch = SearchGlobalSolarEclipse(originalDate).peak.date;
      const stops = {
        phase: lunarCycleStops('phase', epoch),
        node: lunarCycleStops('node', epoch),
        distance: lunarCycleStops('distance', epoch),
      };
      next = { kind, originalDate, epoch, stops, end: new Date(epoch.getTime() + Math.round(SAROS_DAYS * DAY_MS)) };
    }
    stopSkyView();
    setSelected('Earth');
    setStarOverview(false);
    setSelectedLandmark(null);
    model.setOptions({ paused: true, speed, orbits: true, labels: true, realScale: true });
    setSimulationDate(next.epoch);
    model.setLunarCycle(kind === 'months' ? 'months' : 'all', next.end);
    setStudyPlaying(false);
    setStudy(next);
  };
  const seekStudy = (date: Date) => { setStudyPlaying(false); setSimulationDate(date); };
  const endStudy = () => {
    if (!study) return;
    engine.current?.setLunarCycle(null);
    setSimulationDate(study.originalDate);
    flushSync(() => setStudy(null));
    document.getElementById('relations')?.showPopover();
    document.getElementById(study.kind + '-launch')?.focus();
    engine.current?.focus('Earth');
  };
  const applyObserverLocation = (location: ObserverLocation, target: SkyTarget = observerTarget) => {
    setObserverLocation(location);
    setObserverFreeLook(false);
    engine.current?.setEarthObserver({ latitude: location.latitude, longitude: location.longitude, target });
  };
  const changeObserverTarget = (target: SkyTarget) => {
    setObserverTarget(target);
    setObserverFreeLook(false);
    engine.current?.setEarthObserver({ latitude: observerLocation.latitude, longitude: observerLocation.longitude, target });
  };
  const viewSkyFromEarth = () => {
    stopSpaceflight();
    const target: SkyTarget = 'Sun';
    setObserverActive(true);
    setObserverFreeLook(false);
    setObserverTarget(target);
    setSelected('Earth');
    setSelectedLandmark(null);
    setRealScale(true);
    engine.current?.setEarthObserver({ latitude: observerLocation.latitude, longitude: observerLocation.longitude, target });
  };
  const viewSolarEclipse = (event: AstronomyEvent) => {
    if (event.kind !== 'solar-eclipse' || !event.observation) return;
    const { date, location } = event.observation;
    setSimulationDate(date);
    setPaused(false);
    setReverseTime(false);
    setSpeedIndex(1);
    setObserverActive(true);
    setObserverFreeLook(false);
    setObserverLocation(location);
    setObserverTarget('Sun');
    setSelected('Earth');
    setSelectedLandmark(null);
    setRealScale(true);
    engine.current?.setEarthObserver({ latitude: location.latitude, longitude: location.longitude, target: 'Sun' });
    engine.current?.setOptions({ paused: false, speed: SPEED_STOPS[1].daysPerSecond, orbits, labels, realScale: true });
    engine.current?.zoomEarthObserver(-43);
  };
  const viewCalendarEvent = (event: AstronomyEvent) => {
    if (event.kind === 'spaceflight') {
      startSpaceflight(event.mission);
      return;
    }
    stopSpaceflight();
    if (event.kind === 'solar-eclipse' && event.observation) {
      viewSolarEclipse(event);
      return;
    }
    setSimulationDate(eventPlaybackDate(event));
    if (event.kind === 'asteroid-flyby') {
      stopSkyView();
      setRealScale(true);
      setPaused(false);
      setReverseTime(false);
      setSpeedIndex(2);
      setOrbits(true);
      setLabels(true);
      const playbackOptions = { ...engineOptions.current, paused: false, speed: SPEED_STOPS[2].daysPerSecond, orbits: true, labels: true, realScale: true };
      engineOptions.current = playbackOptions;
      engine.current?.setOptions(playbackOptions);
      focus('Apophis');
    }
  };
  const displayedObserverStatus = skyObservation(simulationNow, observerLocation, observerTarget);

  return (
    <>
      {study ? <button type="button" className="study-back" onClick={endStudy} aria-label={t('lunarCycle.backToRelationships')}>← {t('explorer.back')}</button> : <button
        className="interface-toggle-fallback"
        type="button"
        aria-label={uiHidden ? t('explorer.showInterface') : t('explorer.hideInterface')}
        aria-pressed={uiHidden}
        title={uiHidden ? t('explorer.showInterface') : t('explorer.hideInterface')}
        onClick={() => setUiHidden((hidden) => !hidden)}
      >
        {uiHidden ? <><Eye size={16} /><span>{t("explorer.showUi")}</span></> : <><EyeOff size={16} /><span>{t("explorer.hideUi")}</span></>}
      </button>}
    <main className={`observatory ${study ? 'cycle-study-active' : ''} ${mission ? 'spaceflight-active' : ''} ${observerActive ? 'eclipse-observer-active' : ''} ${uiHidden ? 'interface-hidden' : ''} ${starOverview && realScale && selected === null ? 'interstellar-overview' : ''}`}>
      <div className="space-viewport" ref={host} />
      {selectedLandmark && <dialog open className="landmark-popover" style={{ left: selectedLandmark.x, top: selectedLandmark.y }} aria-label={t('explorer.landmarkDetails', { name: landmarkText(selectedLandmark.landmark, 'name') })}>
        <button className="landmark-close" onClick={() => setSelectedLandmark(null)} aria-label={t("explorer.closeLandmark")}>×</button>
        <span>{t("explorer.landmarkHeading")}</span>
        <h3>{landmarkText(selectedLandmark.landmark, 'name')}</h3>
        <p>{landmarkText(selectedLandmark.landmark, 'location')}</p>
        <p>{landmarkText(selectedLandmark.landmark, 'description')}</p>
        <small>{Math.abs(selectedLandmark.landmark.latitude).toFixed(4)}° {selectedLandmark.landmark.latitude >= 0 ? t('compass.N') : t('compass.S')} · {Math.abs(selectedLandmark.landmark.longitude).toFixed(4)}° {selectedLandmark.landmark.longitude >= 0 ? t('compass.E') : t('compass.W')}</small>
      </dialog>}
      {observerActive && <EclipseObserverPanel
        currentDate={simulationNow}
        location={observerLocation}
        target={observerTarget}
        freeLook={observerFreeLook}
        status={displayedObserverStatus.status}
        visible={displayedObserverStatus.visible}
        onApply={(location) => applyObserverLocation(location)}
        onTargetChange={changeObserverTarget}
        onCenterTarget={() => changeObserverTarget(observerTarget)}
        onZoomIn={() => engine.current?.zoomEarthObserver(-8)}
        onZoomOut={() => engine.current?.zoomEarthObserver(8)}
        onClose={() => { stopSkyView(); engine.current?.focus('Earth'); }}
      />}
      <header className="masthead">
        <Link className="wordmark" href="/" aria-label={t("explorer.home")}><Orbit size={27} strokeWidth={1.4} /> SELENE&apos;S SPACE</Link>
        <fieldset className="language-picker" aria-label={t('explorer.language')}>
          <button type="button" lang="en" aria-label="English" title="English" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
          <button type="button" lang="uk" aria-label="Українська" title="Українська" aria-pressed={language === 'uk'} onClick={() => setLanguage('uk')}>UA</button>
        </fieldset>
        <LightTravelPanel selected={selected} realScale={realScale} observerActive={observerActive} ready={ready} onSendLight={(from, to) => engine.current?.sendLight(from, to) ?? null} onClearLight={() => engine.current?.clearLight()} />
      </header>
      <section className="intro">
        <h1>{t("explorer.title")}</h1>
        <div className="explorer-links">
          <RelationshipsPanel ready={ready} onStudy={startStudy} />
          <SpaceflightsPanel ready={ready && !error} onPlay={viewCalendarEvent} />
        </div>
      </section>
      {study?.kind === 'saros' && <LunarCycleControls study={study} date={simulationNow} onDate={seekStudy} />}
      {study?.kind === 'months' && <LunarMonths study={study} date={simulationNow} onDate={seekStudy} />}
      <ObjectBrowser selected={selected} onSelect={focus} simulationNow={simulationNow} realScale={realScale} starOverview={starOverview} onStarOverview={() => {
        stopSpaceflight();
        stopSkyView();
        setSelected(null);
        setSelectedLandmark(null);
        engine.current?.focusStars();
        setStarOverview(true);
      }} />
      {mission
        ? <MissionDashboard key={mission} mission={mission} date={simulationNow} />
        : <BodyDetails selected={selected} simulationNow={simulationNow} realScale={realScale} moonPhase={moonPhase} eclipse={eclipse} observerActive={observerActive} onViewSky={viewSkyFromEarth} onViewApophisFlyby={() => viewCalendarEvent(apophisFlybyEvent())} onFocus={focus} />}
      {error && <div className="scene-message" role="alert">{errorKey ? t(errorKey) : error}</div>}
      {!ready && !error && <output className="scene-message">{t("explorer.loading")}</output>}
      <footer className="bottom-area">
        <SimulationControls playbackOnly={Boolean(study)} paused={study ? !studyPlaying : paused} reverseTime={reverseTime} setReverseTime={setReverseTime} speedIndex={speedIndex} setPaused={study ? setStudyPaused : setExplorerPaused} setSpeedIndex={setSpeedIndex} simulationNow={simulationNow} setSimulationDate={(date) => { stopSpaceflight(); setSimulationDate(date); }} onEventView={viewCalendarEvent} ready={ready} orbits={orbits} labels={labels} realScale={realScale} observerActive={observerActive} setOrbits={setOrbits} setLabels={setLabels} setRealScale={(value) => { setRealScale(value); setStarOverview(false); }} reset={() => { const now = new Date(); focus(null); setPaused(false); setReverseTime(false); setSpeedIndex(0); setSimulationNow(now); setOrbits(true); setLabels(true); setRealScale(false); engine.current?.reset(); }} />
        <div className="footer-meta"><span>{t("explorer.orbitInstructions")}</span></div>
      </footer>
    </main>
    </>
  );
}
