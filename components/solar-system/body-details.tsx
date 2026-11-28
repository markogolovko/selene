'use client';

import { t } from '@/lib/language';

import { Crosshair, Telescope } from 'lucide-react';
import { useMemo } from 'react';
import { bodies, isDistantStar, isExoplanet, type BodyName } from '@/lib/solar-data';
import { formatKilometers, formatMass } from '@/lib/formatters';
import { apophisAltitudeKm } from '@/lib/astronomy/apophis';
import { KILOMETERS_PER_AU } from '@/lib/solar-system/orbit-math';
import { apophisVisibleAtScale } from '@/lib/solar-system/apophis-display';

export type BodyDetailsProps = { selected: BodyName | null; simulationNow: Date; realScale: boolean; moonPhase: { name: string; illumination: number }; eclipse: { type: string; detail: string } | null; observerActive: boolean; onViewSky: () => void; onViewApophisFlyby: () => void; onFocus: (name: BodyName | null) => void };
export function BodyDetails({ selected, simulationNow, realScale, moonPhase, eclipse, observerActive, onViewSky, onViewApophisFlyby, onFocus }: BodyDetailsProps) {
  const body = selected ? bodies.find((item) => item.name === selected) : null;
  const altitudeKm = useMemo(() => selected === 'Apophis' ? apophisAltitudeKm(simulationNow) : null, [selected, simulationNow]);
  const hiddenAtDisplayScale = selected === 'Apophis' && !apophisVisibleAtScale(realScale);
  const dateLabel = 'April 13, 2029';
  const descriptionParts = body?.name === 'Apophis' ? t(body.description).split(t(dateLabel)) : null;
  return <aside className="detail-panel" aria-live="polite">
    {body && <><p className="eyebrow">{t(body.kind)}</p><h2>{t(body.name)}</h2></>}
    {body && <p>{descriptionParts ? <>{descriptionParts[0]}<button className="description-link" type="button" onClick={onViewApophisFlyby} aria-label={t("Watch the Apophis flyby on April 13, 2029")}>{t(dateLabel)}</button>{descriptionParts[1]}</> : t(body.description)}</p>}
    {hiddenAtDisplayScale && <div className="encounter-note"><strong>{t("Hidden at display scale")}</strong><span>{t("Turn on True scale, then recenter Apophis to inspect its physical size and flyby path.")}</span></div>}
    {body && <dl className="detail-facts">
      {altitudeKm !== null && <div><dt title={t("Approximate height above Earth using its equatorial radius")}>{t("Altitude above Earth")}</dt><dd>{formatKilometers(altitudeKm)}</dd></div>}
      {isDistantStar(body) ? <><div><dt>{t("Star system")}</dt><dd>{t("Alpha Centauri")}</dd></div><div><dt>{t("Rotation period")}</dt><dd>{Math.abs(body.rotationPeriod)} {t('Earth days')}</dd></div></> : <><div><dt>{t("Orbit around")}</dt><dd>{body.name === 'Sun' ? '—' : 'parent' in body ? t(body.parent) : t('Sun')}</dd></div><div><dt>{t("Orbital period")}</dt><dd>{t(body.periodLabel)}</dd></div></>}
      <div><dt>{isExoplanet(body) ? t('Minimum mass (m sin i)') : t('Mass')}</dt><dd>{body.massKg === null ? t('Not measured') : formatMass(body.massKg)}</dd></div>
      {isExoplanet(body) ? <><div><dt>{t("Radius")}</dt><dd>{t("Not measured")}</dd></div><div><dt>{t("Orbit size")}</dt><dd>{'orbitRadiusKm' in body ? (body.orbitRadiusKm / KILOMETERS_PER_AU).toFixed(5) : '—'} {t('AU')}</dd></div></> : <><div><dt>{t(`${body.radiusBasis} diameter`)}</dt><dd>{formatKilometers(body.physicalRadiusKm * 2)}</dd></div><div><dt>{t(`${body.radiusBasis} circumference`)}</dt><dd>{formatKilometers(2 * Math.PI * body.physicalRadiusKm)}</dd></div></>}
      {body.name === 'Moon' && <><div><dt>{t("Phase")}</dt><dd>{t(moonPhase.name)}</dd></div><div><dt>{t("Illumination")}</dt><dd>{Math.round(moonPhase.illumination * 100)}%</dd></div></>}{body.name === 'Earth' && <div><dt>{t("Landmarks")}</dt><dd>{t("3 marked sites")}</dd></div>}
    </dl>}
    {eclipse && (body?.name === 'Earth' || body?.name === 'Moon') && <div className="eclipse-alert"><strong>{t(eclipse.type)}</strong><span>{t(eclipse.detail)}</span></div>}
    {body?.name === 'Earth' && !observerActive && <button className="sky-view-button" onClick={onViewSky}><Telescope size={15} /> {t("View sky from Earth")}</button>}
    {body && <button className="recenter" onClick={() => onFocus(body.name)}><Crosshair size={15} /> {t('Recenter')} {t(body.name)}</button>}
    {body?.name === 'Apophis' && <p>{t("Apophis is shown only in True scale, where its physical size and distance are represented. Recenter to frame it, or select Earth from the whole-system view to include the Moon.")}</p>}
    {body && isDistantStar(body) && <p>{t('Position is fixed in its J2000 direction; stellar motion is not modeled.')} {t(realScale ? 'True scale places it at its physical distance. Use the object list to return to the solar system.' : 'Distances are compressed for exploration. True scale uses physical distances.')}</p>}
    {body && (isDistantStar(body) || isExoplanet(body)) && <p>{t("Proxima b and d are confirmed. Their orbital periods and distances follow measurements; planet sizes, surfaces, orbital orientations, phases and synchronous spins are illustrative. Proxima c is unconfirmed and is not shown.")}</p>}
    {!body && <details className="scale-note"><summary>{t("About this view")}</summary><p>{t(realScale ? 'Distances are to scale. Small sphere markers identify objects at interstellar distances. Select a sphere or its name to explore.' : 'Sizes and distances are compressed for visibility. Paths use each body’s eccentricity, orbital tilt, and relative period; positions are illustrative.')}</p></details>}
  </aside>;
}
