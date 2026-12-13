'use client';

import { locale, t } from '@/lib/language';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Radio, Search, X } from 'lucide-react';
import { bodies, isDistantStar, isSatellite, type BodyName } from '@/lib/solar-data';
import { formatKilometers } from '@/lib/formatters';
import type { LightTravel } from '@/lib/solar-system';

function formatTravelTime(seconds: number): string {
  if (locale() === 'uk') {
    const units: [number, Intl.NumberFormatOptions['unit']][] = [[31_557_600, 'year'], [86_400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']];
    const [length, unit] = units.find(([length]) => seconds >= length) ?? units[4];
    return new Intl.NumberFormat('uk', { style: 'unit', unit, unitDisplay: 'long', maximumFractionDigits: 2 }).format(seconds / length);
  }
  if (seconds < 60) return `${seconds.toFixed(1)} seconds`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  if (minutes < 60) return remainingSeconds ? `${minutes} min ${remainingSeconds} sec` : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
  const days = seconds / 86_400;
  if (days >= 365.25) return `${(days / 365.25).toFixed(2)} years`;
  return `${days < 100 ? days.toFixed(1) : Math.round(days)} days`;
}

const pickerGroups = [
  { label: 'lightTravel.planetsGroup', items: bodies.filter((body) => !('parent' in body) && !isDistantStar(body) && body.kind !== 'DWARF PLANET' && body.kind !== 'NEAR-EARTH ASTEROID') },
  { label: 'lightTravel.starsGroup', items: bodies.filter(isDistantStar) },
  { label: 'lightTravel.dwarfPlanetsGroup', items: bodies.filter((body) => body.kind === 'DWARF PLANET') },
  { label: 'lightTravel.asteroidsGroup', items: bodies.filter((body) => body.kind === 'NEAR-EARTH ASTEROID') },
  ...[...new Set(bodies.filter(isSatellite).map((body) => body.parent))].map((parent) => ({
    label: `satelliteGroup.${parent}` as const,
    items: bodies.filter((body) => 'parent' in body && body.parent === parent),
  })),
] as const;

function BodyPicker({ label, value, active, onToggle }: {
  label: 'From' | 'To';
  value: BodyName;
  active: boolean;
  onToggle: () => void;
}) {
  return <div className="light-object-picker">
    <span>{t(label === 'From' ? 'lightTravel.fromHeading' : 'lightTravel.toHeading')}</span>
    <button type="button" className="light-object-picker-trigger" aria-label={`${t(label === 'From' ? 'lightTravel.from' : 'lightTravel.to')}: ${t(`body.${value}.name`)}`} aria-haspopup="true" aria-expanded={active} onClick={onToggle}>
      <i style={{ background: bodies.find((body) => body.name === value)?.color }} />
      <span>{t(`body.${value}.name`)}</span><ChevronDown size={13} />
    </button>
  </div>;
}

function BodyPickerMenu({ label, value, query, realScale, onSearch, onChoose, onClose }: {
  label: 'From' | 'To';
  value: BodyName;
  query: string;
  realScale: boolean;
  onSearch: (value: string) => void;
  onChoose: (value: BodyName) => void;
  onClose: () => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { searchRef.current?.focus(); }, []);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matchingGroups = pickerGroups.map((group) => ({
    ...group,
    matches: group.items.filter((body) => !normalizedQuery || t(`body.${body.name}.name`).toLocaleLowerCase().includes(normalizedQuery) || t(group.label).toLocaleLowerCase().includes(normalizedQuery)),
  })).filter((group) => group.matches.length > 0);

  return <div className="light-picker-menu">
    <div className="light-picker-search">
      <Search size={14} aria-hidden="true" />
      <input ref={searchRef} type="search" value={query} onChange={(event) => onSearch(event.target.value)} placeholder={t('lightTravel.searchAllObjects', { count: bodies.length })} aria-label={t(label === 'From' ? 'lightTravel.searchFromObjects' : 'lightTravel.searchToObjects')} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }} />
      <button type="button" aria-label={t("lightTravel.closeObjectSearch")} onClick={onClose}><X size={14} /></button>
    </div>
    <div className="light-picker-options" aria-label={t(label === 'From' ? 'lightTravel.chooseFromObject' : 'lightTravel.chooseToObject')}>
      {matchingGroups.map((group) => <section key={group.label}>
        <h4>{t(group.label)}</h4>
        {group.matches.map((body) => <button key={body.name} type="button" aria-pressed={body.name === value} disabled={body.name === 'Apophis' && !realScale} onClick={() => onChoose(body.name)}>
          <i style={{ background: body.color }} /><span>{t(`body.${body.name}.name`)}</span>{body.name === 'Apophis' && !realScale && <small>{t("simulation.trueScale")}</small>}
        </button>)}
      </section>)}
      {matchingGroups.length === 0 && <p className="light-picker-empty">{t("lightTravel.noObjectsFound")}</p>}
    </div>
  </div>;
}

export function LightTravelControl({ selected, realScale, observerActive, ready, onSend, onClear }: {
  selected: BodyName | null;
  realScale: boolean;
  observerActive: boolean;
  ready: boolean;
  onSend: (from: BodyName, to: BodyName) => LightTravel | null;
  onClear: () => void;
}) {
  const [source, setSource] = useState<{ selection: BodyName | null; from: BodyName }>({ selection: selected, from: selected ?? 'Sun' });
  const from = source.selection === selected ? source.from : selected ?? 'Sun';
  const [to, setTo] = useState<BodyName>('Earth');
  const [route, setRoute] = useState<{ from: BodyName; to: BodyName; result: LightTravel } | null>(null);
  const [openPicker, setOpenPicker] = useState<'from' | 'to' | null>(null);
  const [query, setQuery] = useState('');

  const send = () => {
    if (from === to) return;
    const result = onSend(from, to);
    if (result) setRoute({ from, to, result });
  };

  const apophisUnavailable = !realScale && (from === 'Apophis' || to === 'Apophis');

  return <section className="light-travel" aria-label={t("lightTravel.label")}>
    <div className="light-travel-heading"><span><Radio size={13} /> {t("lightTravel.heading")}</span><small>{t("lightTravel.speedOfLight")}</small></div>
    <div className="light-travel-route">
      <BodyPicker label="From" value={from} active={openPicker === 'from'}
        onToggle={() => { setOpenPicker(openPicker === 'from' ? null : 'from'); setQuery(''); }} />
      <ArrowRight size={15} aria-hidden="true" />
      <BodyPicker label="To" value={to} active={openPicker === 'to'}
        onToggle={() => { setOpenPicker(openPicker === 'to' ? null : 'to'); setQuery(''); }} />
    </div>
    {openPicker && <BodyPickerMenu key={openPicker} label={openPicker === 'from' ? 'From' : 'To'} value={openPicker === 'from' ? from : to} query={query} realScale={realScale} onSearch={setQuery}
      onChoose={(name) => { if (openPicker === 'from') setSource({ selection: selected, from: name }); else setTo(name); setOpenPicker(null); setQuery(''); }} onClose={() => setOpenPicker(null)} />}
    {apophisUnavailable && <small className="light-travel-hint">{t("lightTravel.enableApophis")}</small>}
    <div className="light-travel-actions">
      <button className="send-light-button" type="button" disabled={!ready || observerActive || from === to} onClick={send}>{t("lightTravel.sendLightPulse")}</button>
      {route && <button type="button" className="clear-light-button" onClick={() => { onClear(); setRoute(null); }}>{t("lightTravel.clearPulse")}</button>}
    </div>
    {observerActive && <small className="light-travel-hint">{t("lightTravel.exitObserverHint")}</small>}
    {route && <div className="light-travel-result" aria-live="polite">
      <strong>{formatTravelTime(route.result.travelSeconds)}</strong>
      <span>{formatKilometers(route.result.distanceKm)} · {t(`body.${route.from}.name`)} → {t(`body.${route.to}.name`)}</span>
      <small>{t("lightTravel.wavefrontExplanation")}</small>

    </div>}
  </section>;
}
