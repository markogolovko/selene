'use client';

import { t } from '@/lib/language';

import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { SimulationTimePicker } from '@/components/simulation-time-picker';
import type { AstronomyEvent } from '@/lib/astronomy/events';

export const SPEED_STOPS = [
  { daysPerSecond: 1 / 86_400, label: 'speed.realTime' }, { daysPerSecond: 1 / 1_440, label: 'speed.1MinSec' }, { daysPerSecond: 1 / 96, label: 'speed.15MinSec' },
  { daysPerSecond: 1 / 24, label: 'speed.1HourSec' }, { daysPerSecond: 0.125, label: 'speed.3HoursSec' }, { daysPerSecond: 0.25, label: 'speed.6HoursSec' },
  { daysPerSecond: 0.5, label: 'speed.12HoursSec' }, { daysPerSecond: 0.75, label: 'speed.18HoursSec' }, { daysPerSecond: 1, label: 'speed.1DaySec' },
  { daysPerSecond: 2, label: 'speed.2DaysSec' }, { daysPerSecond: 5, label: 'speed.5DaysSec' }, { daysPerSecond: 12, label: 'speed.12DaysSec' },
  { daysPerSecond: 25, label: 'speed.25DaysSec' }, { daysPerSecond: 50, label: 'speed.50DaysSec' }, { daysPerSecond: 100, label: 'speed.100DaysSec' },
] as const;
export type SimulationControlsProps = { playbackOnly?: boolean; paused: boolean; reverseTime: boolean; setReverseTime: (value: boolean) => void; speedIndex: number; setPaused: (value: boolean) => void; setSpeedIndex: (value: number) => void; simulationNow: Date; setSimulationDate: (date: Date) => void; onEventView: (event: AstronomyEvent) => void; ready: boolean; orbits: boolean; labels: boolean; realScale: boolean; observerActive: boolean; setOrbits: (value: boolean) => void; setLabels: (value: boolean) => void; setRealScale: (value: boolean) => void; reset: () => void };
export function SimulationControls(props: SimulationControlsProps) {
  const { paused, reverseTime, setReverseTime, speedIndex, setPaused, setSpeedIndex, simulationNow, setSimulationDate, onEventView, ready, orbits, labels, realScale, observerActive, setOrbits, setLabels, setRealScale, reset } = props;
  const speedLabel = t(SPEED_STOPS[speedIndex].label);
  const speedDescription = t(reverseTime ? 'simulation.backwardAtSpeed' : 'simulation.forwardAtSpeed', { speed: speedLabel });
  return <div className="controls-bar">
    <button className="play-button" aria-label={paused ? t('simulation.resumeSimulation') : t('simulation.pauseSimulation')} onClick={() => setPaused(!paused)}>{paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}</button>
    <div className="speed-control">
      <div><span id="speed-label">{t("simulation.timeSpeed")}</span><output aria-label={speedDescription}>{reverseTime ? '−' : ''}{speedLabel}</output></div>
      <div className="speed-slider-row">
        <button type="button" className={`time-direction-button${reverseTime ? ' reversed' : ''}`} aria-label={reverseTime ? t('simulation.playTimeForward') : t('simulation.playTimeBackward')} aria-pressed={reverseTime} title={reverseTime ? t('simulation.playTimeForward') : t('simulation.playTimeBackward')} onClick={() => setReverseTime(!reverseTime)}>{reverseTime ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}</button>
        <Slider aria-labelledby="speed-label" aria-valuetext={speedDescription} value={[speedIndex]} min={0} max={SPEED_STOPS.length - 1} step={1} onValueChange={(value) => setSpeedIndex(Array.isArray(value) ? value[0] : value)} />
      </div>
    </div>
    {!props.playbackOnly && <>
    {ready ? <SimulationTimePicker value={simulationNow} onChange={setSimulationDate} onEventView={onEventView} /> : <div className="simulation-time-placeholder"><span>{t("simulation.timeHeading")}</span><strong>{t("simulation.loading")}</strong></div>}
    <div className="control-divider" />
    <div className="view-controls">
      <div className="toggle-control"><label htmlFor="orbit-toggle">{t("simulation.orbits")}</label><Switch id="orbit-toggle" checked={orbits} onCheckedChange={setOrbits} aria-label={t("simulation.showOrbits")} /></div>
      <div className="toggle-control"><label htmlFor="label-toggle">{t("simulation.labels")}</label><Switch id="label-toggle" checked={labels} onCheckedChange={setLabels} aria-label={t("simulation.showLabels")} /></div>
      <div className="toggle-control"><label htmlFor="scale-toggle">{t("simulation.trueScale")}</label><Switch id="scale-toggle" checked={realScale} disabled={observerActive} onCheckedChange={setRealScale} aria-label={t("simulation.useRealSizesAndDistances")} /></div>
      <button className="reset-button" onClick={reset} aria-label={t("simulation.resetSimulation")}><RotateCcw size={17} /></button>
    </div>
    </>}
  </div>;
}
