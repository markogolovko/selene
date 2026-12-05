'use client';

import { useRef, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { t, locale } from '@/lib/language';
import { findBody } from '@/lib/solar-data';
import { KILOMETERS_PER_AU } from '@/lib/solar-system/orbit-math';

const sunRadius = findBody('Sun').physicalRadiusKm;
const moonRadius = findBody('Moon').physicalRadiusKm;
const sunAngle = Math.asin(sunRadius / KILOMETERS_PER_AU);
function ApparentSize() {
  const [distance, setDistance] = useState(384400);
  const moonAngle = Math.asin(moonRadius / distance);
  const width = moonAngle / sunAngle;
  const format = (value: number, digits: number) => value.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return <>
    <h3>{t('Two disks, half a degree wide')}</h3>
    <p>{t('The Sun is about 400 times wider than the Moon and, at their average distances, about 389 times farther from Earth. That gives them nearly the same apparent width.')}</p>
    <figure className="relation-figure">
      <div className="relation-sun" aria-hidden="true"><div style={{ transform: 'scale(' + width + ')' }} /></div>
      <figcaption>{t('Sun')} {format(2 * sunAngle * 180 / Math.PI, 3)}° · {t('Moon')} {format(2 * moonAngle * 180 / Math.PI, 3)}°</figcaption>
    </figure>
    <label htmlFor="lunar-range">{t('Earth–Moon distance')} <strong>{format(distance, 0)} {t('km')}</strong></label>
    <input id="lunar-range" type="range" min="363400" max="405500" step="100" value={distance} onChange={event => setDistance(event.target.valueAsNumber)} />
    <a href="https://science.nasa.gov/eclipses/geometry/">{t('NASA · Eclipse geometry')}</a>
  </>;
}

type StudyProps = { ready: boolean; onStudy: (kind: 'saros' | 'months') => void };

export function RelationshipsPanel(props: StudyProps) {
  const panel = useRef<HTMLElement>(null);
  return <>
    <button type="button" className="relation-trigger" popoverTarget="relations">{t('Sun, Earth & Moon')}</button>
    <section ref={panel} id="relations" className="tools-panel relations" popover="auto" aria-labelledby="relations-title">
      <div className="tools-heading"><h2 id="relations-title">{t('Sun, Earth & Moon')}</h2>
        <button type="button" popoverTarget="relations" popoverTargetAction="hide" aria-label={t('Close')}><X size={16} /></button>
      </div>
      {(['saros', 'months'] as const).map(kind => <button key={kind} id={kind + '-launch'} type="button" className="relation-study-button" disabled={!props.ready} onClick={() => {
        panel.current?.hidePopover();
        props.onStudy(kind);
      }}>
        {t(kind === 'saros' ? 'Saros cycle' : 'One orbit, two kinds of month')} <span>{t('3D model')} <ArrowUpRight size={16} aria-hidden="true" /></span>
      </button>)}
      <ApparentSize />
    </section>
  </>;
}
