'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Radio, Search, X } from 'lucide-react';
import { bodies, isDistantStar, isExoplanet, type BodyName } from '@/lib/solar-data';
import { formatKilometers } from '@/lib/formatters';
import type { LightTravel } from '@/lib/solar-system';

function formatTravelTime(seconds: number): string {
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
  { label: 'Sun & planets', items: bodies.filter((body) => !('parent' in body) && !isDistantStar(body) && body.kind !== 'DWARF PLANET' && body.kind !== 'NEAR-EARTH ASTEROID') },
  { label: 'Nearby stars', items: bodies.filter(isDistantStar) },
  { label: 'Dwarf planets', items: bodies.filter((body) => body.kind === 'DWARF PLANET') },
  { label: 'Asteroids', items: bodies.filter((body) => body.kind === 'NEAR-EARTH ASTEROID') },
  ...[...new Set(bodies.filter((body) => 'parent' in body).map((body) => 'parent' in body ? body.parent : ''))].map((parent) => ({
    label: `${bodies.some((body) => 'parent' in body && body.parent === parent && isExoplanet(body)) ? 'Planets' : 'Moons'} of ${parent}`,
    items: bodies.filter((body) => 'parent' in body && body.parent === parent),
  })),
];

function BodyPicker({ label, value, active, onToggle }: {
  label: 'From' | 'To';
  value: BodyName;
  active: boolean;
  onToggle: () => void;
}) {
  return <div className="light-object-picker">
    <span>{label.toUpperCase()}</span>
    <button type="button" className="light-object-picker-trigger" aria-label={`${label}: ${value}`} aria-haspopup="true" aria-expanded={active} onClick={onToggle}>
      <i style={{ background: bodies.find((body) => body.name === value)?.color }} />
      <span>{value}</span><ChevronDown size={13} />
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
    matches: group.items.filter((body) => !normalizedQuery || body.name.toLocaleLowerCase().includes(normalizedQuery) || group.label.toLocaleLowerCase().includes(normalizedQuery)),
  })).filter((group) => group.matches.length > 0);

  return <div className="light-picker-menu">
    <div className="light-picker-search">
      <Search size={14} aria-hidden="true" />
      <input ref={searchRef} type="search" value={query} onChange={(event) => onSearch(event.target.value)} placeholder={`Search all ${bodies.length} objects`} aria-label={`Search ${label.toLowerCase()} objects`} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }} />
      <button type="button" aria-label="Close object search" onClick={onClose}><X size={14} /></button>
    </div>
    <div className="light-picker-options" aria-label={`Choose ${label.toLowerCase()} object`}>
      {matchingGroups.map((group) => <section key={group.label}>
        <h4>{group.label}</h4>
        {group.matches.map((body) => <button key={body.name} type="button" aria-pressed={body.name === value} disabled={body.name === 'Apophis' && !realScale} onClick={() => onChoose(body.name)}>
          <i style={{ background: body.color }} /><span>{body.name}</span>{body.name === 'Apophis' && !realScale && <small>True scale</small>}
        </button>)}
      </section>)}
      {matchingGroups.length === 0 && <p className="light-picker-empty">No objects found.</p>}
    </div>
  </div>;
}

export function LightTravelControl({ lens, onSendRay, selected, realScale, observerActive, ready, onSend, onClear }: {
  lens: { arcseconds: number; bendGain: number } | null;
  onSendRay: () => void;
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

  return <section className="light-travel" aria-label="Light travel demonstration">
    <div className="light-travel-heading"><span><Radio size={13} /> LIGHT TRAVEL</span><small>AT 299,792 KM/S</small></div>
    <div className="light-travel-route">
      <BodyPicker label="From" value={from} active={openPicker === 'from'}
        onToggle={() => { setOpenPicker(openPicker === 'from' ? null : 'from'); setQuery(''); }} />
      <ArrowRight size={15} aria-hidden="true" />
      <BodyPicker label="To" value={to} active={openPicker === 'to'}
        onToggle={() => { setOpenPicker(openPicker === 'to' ? null : 'to'); setQuery(''); }} />
    </div>
    {openPicker && <BodyPickerMenu key={openPicker} label={openPicker === 'from' ? 'From' : 'To'} value={openPicker === 'from' ? from : to} query={query} realScale={realScale} onSearch={setQuery}
      onChoose={(name) => { if (openPicker === 'from') setSource({ selection: selected, from: name }); else setTo(name); setOpenPicker(null); setQuery(''); }} onClose={() => setOpenPicker(null)} />}
    {apophisUnavailable && <small className="light-travel-hint">Select Apophis in the explorer to enable its true-scale view.</small>}
    <button className="send-light-button" type="button" disabled={!ready || observerActive || from === to} onClick={send}>Send light pulse</button>
    {lens && <div className="light-travel-result">
      <button type="button" className="send-light-button" disabled={!ready} onClick={onSendRay}>Send ray past {selected}</button>
      <span>Deflection at 1.2 body radii: {Number(lens.arcseconds.toPrecision(3))} arcseconds.</span>
      <small>The gold ray bends toward {selected}. The dashed line follows its incoming direction. Bending is magnified {lens.bendGain.toLocaleString()}× and playback takes five seconds. Pause holds the ray.</small>
    </div>}
    {observerActive && <small className="light-travel-hint">Close sky view to use the 3D route.</small>}
    {route && <div className="light-travel-result" aria-live="polite">
      <strong>{formatTravelTime(route.result.travelSeconds)}</strong>
      <span>{formatKilometers(route.result.distanceKm)} between {route.from} and {route.to}</span>
      <small>Wavefront follows simulation time. Use Time Speed to fast-forward; pause holds it in place.</small>
      <button type="button" className="clear-light-button" onClick={() => { onClear(); setRoute(null); }}>Clear wavefront</button>
    </div>}
  </section>;
}
