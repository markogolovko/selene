'use client';

import { useRef } from 'react';
import { Play, Rocket, X } from 'lucide-react';
import { spaceflightEvents, type AstronomyEvent } from '@/lib/astronomy/events';
import { locale, t } from '@/lib/language';

export function SpaceflightsPanel({ ready, onPlay }: {
  ready: boolean;
  onPlay: (event: Extract<AstronomyEvent, { kind: 'spaceflight' }>) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const dateFormat = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeZone: 'UTC' });

  return <>
    <button type="button" className="relation-trigger spaceflights-trigger" popoverTarget="spaceflights">
      <Rocket size={15} aria-hidden="true" /> {t('spaceflight.heading')}
    </button>
    <section ref={panel} id="spaceflights" className="tools-panel relations" popover="auto" aria-labelledby="spaceflights-title">
      <header className="tools-heading">
        <h2 id="spaceflights-title">{t('spaceflight.heading')}</h2>
        <button type="button" popoverTarget="spaceflights" popoverTargetAction="hide" aria-label={t('relationships.close')}><X size={16} aria-hidden="true" /></button>
      </header>
      {spaceflightEvents.map((flight) => <button key={flight.mission} type="button" className="relation-study-button" disabled={!ready} onClick={() => {
        panel.current?.hidePopover();
        onPlay(flight);
      }}>
        <span className="spaceflight-list-name">{t(flight.labelKey)}<time dateTime={flight.date.toISOString()}>{dateFormat.format(flight.date)}</time></span>
        <span>{t('spaceflight.playFlight')} <Play size={15} aria-hidden="true" /></span>
      </button>)}
    </section>
  </>;
}
