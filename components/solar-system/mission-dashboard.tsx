'use client';

import { ChevronDown } from 'lucide-react';
import { apolloPhase } from '@/lib/astronomy/apollo';
import { artemisPhase } from '@/lib/astronomy/artemis';
import { flightReading, vostokPhase } from '@/lib/astronomy/flight-telemetry';
import { spaceflightMissions, type SpaceflightMission } from '@/lib/astronomy/spaceflights';
import { locale, t, type MessageKey } from '@/lib/language';

type CrewMember = readonly [name: MessageKey, role: MessageKey];
type Source = readonly [label: MessageKey, url: string];
type MissionDetails = {
  dates: MessageKey;
  subtitle: MessageKey;
  craft: MessageKey;
  crew: readonly CrewMember[];
  phase: (second: number, complete: boolean) => MessageKey;
  history: readonly MessageKey[];
  sources: readonly Source[];
};

const missionDetails: Record<SpaceflightMission, MissionDetails> = {
  'vostok-1': {
    dates: 'spaceflight.vostokDate',
    subtitle: 'spaceflight.vostokSubtitle',
    craft: 'spaceflight.craft.vostok',
    crew: [['spaceflight.crew.gagarin', 'spaceflight.role.cosmonaut']],
    phase: (second, complete) => complete ? 'spaceflight.landed' : `spaceflight.vostokPhase.${vostokPhase(second)}`,
    history: ['spaceflight.vostokLandingHistory', 'spaceflight.vostokProgramHistory'],
    sources: [
      ['spaceflight.flightTimelineSource', 'https://www.esa.int/nb/articles/about-us/who-we-are/history/the-flight-of-vostok-1'],
      ['spaceflight.reconstructionSource', 'https://library.keldysh.ru/preprint.asp?id=2025-15&lg=e'],
      ['spaceflight.programHistorySource', 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4408pt1.pdf#page=275'],
      ['spaceflight.declassifiedRecordsSource', 'https://www.wilsoncenter.org/blog-post/declassified-sources-gagarin'],
    ],
  },
  'apollo-11': {
    dates: 'spaceflight.apolloDates',
    subtitle: 'spaceflight.apolloSubtitle',
    craft: 'spaceflight.craft.columbia',
    crew: [
      ['spaceflight.crew.armstrong', 'spaceflight.role.commander'],
      ['spaceflight.crew.collins', 'spaceflight.role.commandModulePilot'],
      ['spaceflight.crew.aldrin', 'spaceflight.role.lunarModulePilot'],
    ],
    phase: (second) => `spaceflight.apolloPhase.${apolloPhase(second)}`,
    history: ['spaceflight.apolloRoute', 'spaceflight.apolloLandingHistory', 'spaceflight.apolloReturnHistory'],
    sources: [
      ['spaceflight.apolloTimelineSource', 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_11i_Timeline.htm'],
      ['spaceflight.apolloHistorySource', 'https://www.nasa.gov/history/apollo-11-mission-overview/'],
      ['spaceflight.apolloReportSource', 'https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf'],
    ],
  },
  'artemis-ii': {
    dates: 'spaceflight.artemisDates',
    subtitle: 'spaceflight.artemisSubtitle',
    craft: 'spaceflight.craft.artemis',
    crew: [
      ['spaceflight.crew.wiseman', 'spaceflight.role.commander'],
      ['spaceflight.crew.glover', 'spaceflight.role.pilot'],
      ['spaceflight.crew.koch', 'spaceflight.role.missionSpecialist'],
      ['spaceflight.crew.hansen', 'spaceflight.role.missionSpecialist'],
    ],
    phase: (second) => `spaceflight.artemisPhase.${artemisPhase(second)}`,
    history: ['spaceflight.artemisRoute', 'spaceflight.artemisFlyby'],
    sources: [
      ['spaceflight.artemisFlybySource', 'https://www.nasa.gov/blogs/missions/2026/04/06/artemis-ii-flight-day-6-crew-wraps-historic-lunar-flyby/'],
      ['spaceflight.artemisMissionSource', 'https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/'],
      ['spaceflight.horizonsSource', 'https://ssd.jpl.nasa.gov/horizons/'],
    ],
  },
};

function elapsedTime(totalSeconds: number) {
  const whole = Math.floor(totalSeconds);
  const number = new Intl.NumberFormat(locale(), { minimumIntegerDigits: 2, useGrouping: false });
  return [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60]
    .map((part) => number.format(part)).join(':');
}

export function MissionDashboard({ mission, date }: { mission: SpaceflightMission; date: Date }) {
  const { labelKey, launch } = spaceflightMissions[mission];
  const details = missionDetails[mission];
  const reading = flightReading(mission, date);
  const phase = details.phase(reading.elapsed, reading.elapsed >= reading.duration - 0.001);
  const fraction = reading.elapsed / reading.duration;
  const percent = new Intl.NumberFormat(locale(), { style: 'percent' });
  const decimal = new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 });
  const whole = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 });
  const speed = reading.speedKmPerSecond < 0.1
    ? t('spaceflight.speedMeters', { value: whole.format(reading.speedKmPerSecond * 1000) })
    : t('spaceflight.speedKilometers', { value: decimal.format(reading.speedKmPerSecond) });

  return <aside className="detail-panel spaceflight-details" aria-labelledby="mission-dashboard-title">
    <h2 id="mission-dashboard-title">{t(labelKey)}</h2>
    <p className="mission-date"><time dateTime={new Date(launch).toISOString().slice(0, 10)}>{t(details.dates)}</time> · {t(details.subtitle)}</p>
    <section className="mission-telemetry" aria-label={t('spaceflight.telemetry')}>
      <div className="mission-phase">
        <output className="mission-status">{t(phase)}</output>
        <span className="mission-completion">{percent.format(fraction)}</span>
      </div>
      <progress aria-label={t('spaceflight.progress')} value={reading.elapsed} max={reading.duration} />
      <dl className="mission-metrics">
        <div><dt>{t('spaceflight.elapsedTime')}</dt><dd>{elapsedTime(reading.elapsed)}</dd></div>
        <div><dt>{t(`spaceflight.altitude.${reading.reference}`)}</dt><dd>{t('spaceflight.distanceKilometers', { value: whole.format(reading.altitudeKm) })}</dd></div>
        <div><dt>{t(`spaceflight.speed.${reading.reference}`)}</dt><dd>{speed}</dd></div>
        <div><dt>{t('spaceflight.tracking')}</dt><dd>{t(reading.vehicle ? `spaceflight.craft.${reading.vehicle}` : details.craft)}</dd></div>
      </dl>
      <p className="mission-telemetry-note">{t('spaceflight.telemetryEstimated')}</p>
    </section>
    <h3>{t('spaceflight.crewHeading')}</h3>
    <ul className="mission-crew">
      {details.crew.map(([name, role]) => <li key={name}><span>{t(name)}</span><small>{t(role)}</small></li>)}
    </ul>
    <details className="mission-history">
      <summary>{t('spaceflight.missionHistory')}<ChevronDown size={15} aria-hidden="true" /></summary>
      {details.history.map((paragraph) => <p key={paragraph}>{t(paragraph)}</p>)}
      <ul className="mission-sources">
        {details.sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{t(label)}</a></li>)}
      </ul>
    </details>
  </aside>;
}
