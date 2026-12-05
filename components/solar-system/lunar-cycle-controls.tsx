'use client';

import { lunarCycles, SAROS_DAYS } from '@/lib/astronomy/saros';
import { EclipticGeoMoon as eclipticGeoMoon, Illumination as illumination, MoonPhase as moonPhase, Body } from 'astronomy-engine';
import { locale, t } from '@/lib/language';
import { DAY_MS } from '@/lib/astronomy/time';
import type { LunarCycle } from '@/lib/astronomy/lunar-cycle';
import { KILOMETERS_PER_AU } from '@/lib/solar-system/orbit-math';
import { LunarCycleGauge, gaugeCaptions } from './lunar-cycle-gauges';

const cycles = [
  { kind: 'phase', label: 'Direction to the Sun', events: ['New Moon', 'Full Moon', 'Next new moon'] },
  { kind: 'node', label: 'Earth’s orbital plane', events: ['Northward crossing', 'Southward crossing', 'Next northward crossing'] },
  { kind: 'distance', label: 'Earth–Moon distance', events: ['Closest approach', 'Farthest point', 'Next closest approach'] },
] as const;

export type CycleStudy = { kind: 'saros'; end: Date; stops: Record<LunarCycle, [Date, Date, Date]>; originalDate: Date; epoch: Date };

export function LunarCycleControls({ study, date, onDate }: {
  study: CycleStudy; date: Date; onDate: (date: Date) => void;
}) {
  const start = study.epoch.getTime();
  const end = start + Math.round(SAROS_DAYS * DAY_MS);
  const elapsed = Math.max(0, (date.getTime() - start) / DAY_MS);
  const seek = (time: number) => onDate(new Date(time));
  const coords = eclipticGeoMoon(date);
  const number = (value: number, digits: number) => value.toLocaleString(locale(), { maximumFractionDigits: digits });
  const fraction = illumination(Body.Moon, date).phase_fraction;
  const waxing = moonPhase(date) < 180;
  const distanceKm = coords.dist * KILOMETERS_PER_AU;
  const captions = gaugeCaptions();
  const readings = {
    phase: number(fraction * 100, 1) + '% ' + t('illuminated'),
    node: number(coords.lat, 2) + '° · ' + t('Ecliptic latitude'),
    distance: number(distanceKm, 0) + ' ' + t('km'),
  };
  const eventTime = cycles.some(({ kind }) => study.stops[kind].some(stop => stop.getTime() === date.getTime())) ? date.getTime() : '';
  return <section className="cycle-controls" aria-labelledby="cycle-study-title">
    <header><h2 id="cycle-study-title">{t('Saros cycle')}</h2><strong>{number(elapsed / SAROS_DAYS * 100, 1)}%</strong></header>
    <p>{t('After about 18 years, the Moon returns to nearly the same phase, orbital crossing, and distance. The three rings nearly line up at the white mark again.')}</p>
    <div className="study-timeline">
      <label htmlFor="cycle-day">{t('Elapsed days')} · {number((date.getTime() - start) / DAY_MS, 2)}
        <strong>{date.toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' })}</strong></label>
      <input id="cycle-day" type="range" min={start} max={end} step="any" value={date.getTime()} onChange={event => seek(event.target.valueAsNumber)} />
    </div>
    <div className="study-legend-heading"><span>{t('Three rhythms')}</span><span>{t('Mean turns / Saros')}</span></div>
    <dl className="study-legend">{lunarCycles.map(({ kind, color, days, count, meaning }) => {
      const markerColor = '#' + color.toString(16).padStart(6, '0');
      return <div key={kind}>
        <dt><LunarCycleGauge kind={kind} fraction={fraction} waxing={waxing} latitude={coords.lat} date={date} />{captions[kind]}</dt>
        <dd>
          {readings[kind]}
          <strong className="study-ring-count" style={{ color: markerColor }}>
            <span className="study-ring-marker" aria-hidden="true" />
            {number(elapsed / days, 3)} / {count}
          </strong>
        </dd>
        <dd className="study-cycle-meaning">{t(meaning)}</dd>
      </div>;
    })}</dl>
    <div className="study-actions"><select aria-label={t('Jump to orbital event')} value={eventTime} onChange={event => seek(Number(event.target.value))}>
      <option value="" disabled>{t('Jump to orbital event')}</option>
      {cycles.map(({ kind, label, events }) => <optgroup key={kind} label={t(label)}>
        {study.stops[kind].map((stop, i) => <option key={stop.getTime()} value={stop.getTime()}>{t(events[i])}</option>)}
      </optgroup>)}
    </select>
    </div>
    <p className="study-scale-note">{t('Body sizes and the Sun’s distance are adjusted for display.')}</p>
  </section>;
}
