'use client';

import { locale, t } from '@/lib/language';
import { DAY_MS } from '@/lib/astronomy/time';

export type MonthStudy = { kind: 'months'; originalDate: Date; epoch: Date; sidereal: Date; end: Date };

export function LunarMonths({ study, date, onDate }: { study: MonthStudy; date: Date; onDate: (date: Date) => void }) {
  const elapsed = (stop: Date) => ((stop.getTime() - study.epoch.getTime()) / DAY_MS).toLocaleString(locale(), { maximumFractionDigits: 2 });
  const stops = [
    { label: 'lunarMonths.startingNewMoon', date: study.epoch },
    { label: 'lunarMonths.siderealMonth', date: study.sidereal },
    { label: 'lunarMonths.synodicMonth', date: study.end },
  ] as const;
  return <section className="cycle-controls" aria-labelledby="month-study-title">
    <header><h2 id="month-study-title">{t('lunarMonths.title')}</h2></header>
    <p>{t('lunarMonths.longitudeGuide')}</p>
    <div className="study-timeline">
      <label htmlFor="month-day">{t('lunarMonths.daysSinceNewMoon')} · {elapsed(date)}
        <strong>{date.toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' })}</strong></label>
      <input id="month-day" type="range" min={study.epoch.getTime()} max={study.end.getTime()} step="any" value={date.getTime()} onChange={event => onDate(new Date(event.target.valueAsNumber))} />
    </div>
    <div className="study-actions">{stops.map(stop => <button key={stop.label} type="button" aria-pressed={Math.abs(date.getTime() - stop.date.getTime()) <= 1} onClick={() => onDate(stop.date)}>
      {t(stop.label)} · {elapsed(stop.date)}
    </button>)}</div>
    <p>{t('lunarMonths.durationExplanation')}</p>
    <a href="https://science.nasa.gov/moon/moon-phases/">{t('lunarMonths.phasesSource')}</a>
    <p className="study-scale-note">{t('lunarCycle.scaleNote')}</p>
  </section>;
}
