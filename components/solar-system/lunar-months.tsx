'use client';

import { locale, t } from '@/lib/language';
import { DAY_MS } from '@/lib/astronomy/time';

export type MonthStudy = { kind: 'months'; originalDate: Date; epoch: Date; sidereal: Date; end: Date };

export function LunarMonths({ study, date, onDate }: { study: MonthStudy; date: Date; onDate: (date: Date) => void }) {
  const elapsed = (stop: Date) => ((stop.getTime() - study.epoch.getTime()) / DAY_MS).toLocaleString(locale(), { maximumFractionDigits: 2 });
  const stops = [
    { label: 'Starting new moon', date: study.epoch },
    { label: 'Sidereal month', date: study.sidereal },
    { label: 'Synodic month', date: study.end },
  ];
  return <section className="cycle-controls" aria-labelledby="month-study-title">
    <header><h2 id="month-study-title">{t('One orbit, two kinds of month')}</h2></header>
    <p>{t('The white line marks the Moon’s starting longitude among the stars. Green points to the Moon and gold points toward the Sun.')}</p>
    <div className="study-timeline">
      <label htmlFor="month-day">{t('Days since new moon')} · {elapsed(date)}
        <strong>{date.toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' })}</strong></label>
      <input id="month-day" type="range" min={study.epoch.getTime()} max={study.end.getTime()} step="any" value={date.getTime()} onChange={event => onDate(new Date(event.target.valueAsNumber))} />
    </div>
    <div className="study-actions">{stops.map(stop => <button key={stop.label} type="button" aria-pressed={Math.abs(date.getTime() - stop.date.getTime()) <= 1} onClick={() => onDate(stop.date)}>
      {t(stop.label)} · {elapsed(stop.date)}
    </button>)}</div>
    <p>{t('On average the Moon returns to the same longitude in 27.32 days. Earth moves around the Sun during that orbit, so reaching the next new moon takes 29.53 days on average.')}</p>
    <a href="https://science.nasa.gov/moon/moon-phases/">{t('NASA · Moon phases')}</a>
    <p className="study-scale-note">{t('Body sizes and the Sun’s distance are adjusted for display.')}</p>
  </section>;
}
