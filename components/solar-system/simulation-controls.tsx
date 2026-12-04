'use client';

import { locale, t } from '@/lib/language';

import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { SimulationTimePicker } from '@/components/simulation-time-picker';
import type { AstronomyEvent } from '@/lib/astronomy/events';

export const SPEED_STOPS = [
  { daysPerSecond: 1 / 86_400, label: '1×' }, { daysPerSecond: 1 / 1_440, label: '1 MIN / SEC' }, { daysPerSecond: 1 / 96, label: '15 MIN / SEC' },
  { daysPerSecond: 1 / 24, label: '1 HOUR / SEC' }, { daysPerSecond: 0.125, label: '3 HOURS / SEC' }, { daysPerSecond: 0.25, label: '6 HOURS / SEC' },
  { daysPerSecond: 0.5, label: '12 HOURS / SEC' }, { daysPerSecond: 0.75, label: '18 HOURS / SEC' }, { daysPerSecond: 1, label: '1 DAY / SEC' },
  { daysPerSecond: 2, label: '2 DAYS / SEC' }, { daysPerSecond: 5, label: '5 DAYS / SEC' }, { daysPerSecond: 12, label: '12 DAYS / SEC' },
  { daysPerSecond: 25, label: '25 DAYS / SEC' }, { daysPerSecond: 50, label: '50 DAYS / SEC' }, { daysPerSecond: 100, label: '100 DAYS / SEC' },
] as const;
export type SimulationControlsProps = { playbackOnly?: boolean; paused: boolean; reverseTime: boolean; setReverseTime: (value: boolean) => void; speedIndex: number; setPaused: (value: boolean) => void; setSpeedIndex: (value: number) => void; simulationNow: Date; setSimulationDate: (date: Date) => void; onEventView: (event: AstronomyEvent) => void; ready: boolean; orbits: boolean; labels: boolean; realScale: boolean; observerActive: boolean; setOrbits: (value: boolean) => void; setLabels: (value: boolean) => void; setRealScale: (value: boolean) => void; reset: () => void };
export function SimulationControls(props: SimulationControlsProps) {
  const { paused, reverseTime, setReverseTime, speedIndex, setPaused, setSpeedIndex, simulationNow, setSimulationDate, onEventView, ready, orbits, labels, realScale, observerActive, setOrbits, setLabels, setRealScale, reset } = props;
  const speedLabel = t(SPEED_STOPS[speedIndex].label);
  return <div className="controls-bar">
    <button className="play-button" aria-label={paused ? t('Resume simulation') : t('Pause simulation')} onClick={() => setPaused(!paused)}>{paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}</button>
    <div className="speed-control">
      <div><span id="speed-label">{t("TIME SPEED")}</span><output aria-label={locale() === 'uk' ? `${reverseTime ? 'Назад' : 'Уперед'} · ${speedLabel}` : `${reverseTime ? 'Backward' : 'Forward'} at ${speedLabel}`}>{reverseTime ? '−' : ''}{speedLabel}</output></div>
      <div className="speed-slider-row">
        <button type="button" className={`time-direction-button${reverseTime ? ' reversed' : ''}`} aria-label={reverseTime ? t('Play time forward') : t('Play time backward')} aria-pressed={reverseTime} title={reverseTime ? t('Play time forward') : t('Play time backward')} onClick={() => setReverseTime(!reverseTime)}>{reverseTime ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}</button>
        <Slider aria-labelledby="speed-label" aria-valuetext={locale() === 'uk' ? `${reverseTime ? 'Назад' : 'Уперед'} · ${speedLabel}` : `${reverseTime ? 'Backward' : 'Forward'} at ${speedLabel}`} value={[speedIndex]} min={0} max={SPEED_STOPS.length - 1} step={1} onValueChange={(value) => setSpeedIndex(Array.isArray(value) ? value[0] : value)} />
      </div>
    </div>
    {!props.playbackOnly && <>
    {ready ? <SimulationTimePicker value={simulationNow} onChange={setSimulationDate} onEventView={onEventView} /> : <div className="simulation-time-placeholder"><span>{t("TIME")}</span><strong>{t("Preparing…")}</strong></div>}
    <div className="control-divider" />
    <div className="view-controls">
      <div className="toggle-control"><label htmlFor="orbit-toggle">{t("Orbits")}</label><Switch id="orbit-toggle" checked={orbits} onCheckedChange={setOrbits} aria-label={t("Show orbits")} /></div>
      <div className="toggle-control"><label htmlFor="label-toggle">{t("Labels")}</label><Switch id="label-toggle" checked={labels} onCheckedChange={setLabels} aria-label={t("Show labels")} /></div>
      <div className="toggle-control"><label htmlFor="scale-toggle">{t("True scale")}</label><Switch id="scale-toggle" checked={realScale} disabled={observerActive} onCheckedChange={setRealScale} aria-label={t("Use real sizes and distances")} /></div>
      <button className="reset-button" onClick={reset} aria-label={t("Reset simulation")}><RotateCcw size={17} /></button>
    </div>
    </>}
  </div>;
}
