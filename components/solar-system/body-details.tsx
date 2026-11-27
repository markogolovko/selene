'use client';

import { Crosshair, Eye, EyeOff, Telescope } from 'lucide-react';
import { useMemo } from 'react';
import { Vector3 } from 'three';
import { bodies, isDistantStar, isExoplanet, type BodyName } from '@/lib/solar-data';
import { formatKilometers, formatMass } from '@/lib/formatters';
import { apophisGeocentricPosition } from '@/lib/astronomy/apophis';
import { KILOMETERS_PER_AU } from '@/lib/solar-system/orbit-math';
import { apophisVisibleAtScale } from '@/lib/solar-system/apophis-display';
import { LightTravelControl } from '@/components/solar-system/light-travel-control';
import type { LightTravel } from '@/lib/solar-system';

export type BodyDetailsProps = { selected: BodyName | null; simulationNow: Date; realScale: boolean; uiHidden: boolean; onToggleUi: () => void; moonPhase: { name: string; illumination: number }; eclipse: { type: string; detail: string } | null; observerActive: boolean; ready: boolean; onSendLight: (from: BodyName, to: BodyName) => LightTravel | null; onClearLight: () => void; onViewSky: () => void; onViewApophisFlyby: () => void; onFocus: (name: BodyName | null) => void };
export function BodyDetails({ selected, simulationNow, realScale, uiHidden, onToggleUi, moonPhase, eclipse, observerActive, ready, onSendLight, onClearLight, onViewSky, onViewApophisFlyby, onFocus }: BodyDetailsProps) {
  const body = selected ? bodies.find((item) => item.name === selected) : null;
  const earthDistance = useMemo(() => {
    if (selected !== 'Apophis') return null;
    const position = new Vector3();
    return apophisGeocentricPosition(simulationNow, position) ? position.length() * KILOMETERS_PER_AU : null;
  }, [selected, simulationNow]);
  const hiddenAtDisplayScale = selected === 'Apophis' && !apophisVisibleAtScale(realScale);
  const dateLabel = 'April 13, 2029';
  const descriptionParts = body?.name === 'Apophis' ? body.description.split(dateLabel) : null;
  return <aside className="detail-panel" aria-live="polite">
    <p className="eyebrow">{body ? body.kind : 'THE BIG PICTURE'}</p><h2>{body ? body.name : 'A little perspective.'}</h2>
    <button className="interface-toggle" type="button" aria-label={uiHidden ? 'Show interface' : 'Hide interface'} aria-pressed={uiHidden} onClick={onToggleUi}>
      {uiHidden ? <Eye size={15} /> : <EyeOff size={15} />}{uiHidden ? 'Show UI' : 'Hide UI'}
    </button>
    <p>{descriptionParts ? <>{descriptionParts[0]}<button className="description-link" type="button" onClick={onViewApophisFlyby} aria-label="Watch the Apophis flyby on April 13, 2029">{dateLabel}</button>{descriptionParts[1]}</> : body ? body.description : 'Follow an orbit, find your home, or drift a little farther out. Select any world to take a closer look.'}</p>
    {hiddenAtDisplayScale && <div className="encounter-note"><strong>Hidden at display scale</strong><span>Turn on True scale, then recenter Apophis to inspect its physical size and flyby path.</span></div>}
    {body && <dl className="detail-facts">
      {earthDistance !== null && <div><dt title="Distance between the centers of Earth and Apophis">Earth distance</dt><dd>{formatKilometers(earthDistance)}</dd></div>}
      {isDistantStar(body) ? <><div><dt>Star system</dt><dd>Alpha Centauri</dd></div><div><dt>Rotation period</dt><dd>{Math.abs(body.rotationPeriod)} Earth days</dd></div></> : <><div><dt>Orbit around</dt><dd>{body.name === 'Sun' ? '—' : 'parent' in body ? body.parent : 'Sun'}</dd></div><div><dt>Orbital period</dt><dd>{body.periodLabel}</dd></div></>}
      <div><dt>{isExoplanet(body) ? 'Minimum mass (m sin i)' : 'Mass'}</dt><dd>{body.massKg === null ? 'Not measured' : formatMass(body.massKg)}</dd></div>
      {isExoplanet(body) ? <><div><dt>Radius</dt><dd>Not measured</dd></div><div><dt>Orbit size</dt><dd>{'orbitRadiusKm' in body ? (body.orbitRadiusKm / KILOMETERS_PER_AU).toFixed(5) : '—'} AU</dd></div></> : <><div><dt>{body.radiusBasis} diameter</dt><dd>{formatKilometers(body.physicalRadiusKm * 2)}</dd></div><div><dt>{body.radiusBasis} circumference</dt><dd>{formatKilometers(2 * Math.PI * body.physicalRadiusKm)}</dd></div></>}
      {body.name === 'Moon' && <><div><dt>Phase</dt><dd>{moonPhase.name}</dd></div><div><dt>Illumination</dt><dd>{Math.round(moonPhase.illumination * 100)}%</dd></div></>}{body.name === 'Earth' && <div><dt>Landmarks</dt><dd>3 marked sites</dd></div>}
    </dl>}
    {eclipse && (body?.name === 'Earth' || body?.name === 'Moon') && <div className="eclipse-alert"><strong>{eclipse.type}</strong><span>{eclipse.detail}</span></div>}
    <LightTravelControl selected={selected} realScale={realScale} observerActive={observerActive} ready={ready} onSend={onSendLight} onClear={onClearLight} />
    {body?.name === 'Earth' && !observerActive && <button className="sky-view-button" onClick={onViewSky}><Telescope size={15} /> View sky from Earth</button>}
    {body && <button className="recenter" onClick={() => onFocus(body.name)}><Crosshair size={15} /> Recenter {body.name}</button>}
    {body?.name === 'Apophis' && <p>Apophis is shown only in True scale, where its physical size and distance are represented. Recenter to frame it, or select Earth from the whole-system view to include the Moon.</p>}
    {body && isDistantStar(body) && <p>Position is fixed in its J2000 direction; stellar motion is not modeled. {realScale ? 'True scale places it at its physical distance. Use the object list to return to the solar system.' : 'Distances are compressed for exploration. True scale uses physical distances.'}</p>}
    {body && (isDistantStar(body) || isExoplanet(body)) && <p>Proxima b and d are confirmed. Their orbital periods and distances follow measurements; planet sizes, surfaces, orbital orientations, phases and synchronous spins are illustrative. Proxima c is unconfirmed and is not shown.</p>}
    {!body && <div className="scale-note"><span>MODEL NOTES</span><p>{realScale ? 'Distances are to scale. Small sphere markers identify objects at interstellar distances. Select a sphere or its name to explore.' : 'Sizes and distances are compressed for visibility. Paths use each body’s eccentricity, orbital tilt, and relative period; positions are illustrative.'}</p></div>}
  </aside>;
}
