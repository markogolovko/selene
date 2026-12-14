'use client';

import { t } from '@/lib/language';
import { moonPhaseLabel, type EclipseState, type MoonPhaseState } from '@/lib/astronomy/moon';

import { Crosshair, Telescope } from 'lucide-react';
import { useMemo } from 'react';
import { bodies, findBody, isDistantStar, isExoplanet, type BodyName } from '@/lib/solar-data';
import { formatKilometers, formatMass } from '@/lib/formatters';
import { apophisAltitudeKm } from '@/lib/astronomy/apophis';
import { KILOMETERS_PER_AU } from '@/lib/solar-system/orbit-math';
import { apophisVisibleAtScale } from '@/lib/solar-system/apophis-display';

export type BodyDetailsProps = { selected: BodyName | null; simulationNow: Date; realScale: boolean; moonPhase: MoonPhaseState; eclipse: EclipseState; observerActive: boolean; onViewSky: () => void; onViewApophisFlyby: () => void; onFocus: (name: BodyName | null) => void };
const bodyKindMessages = {
  'G-TYPE STAR': 'bodyKind.gTypeStar',
  'RED DWARF STAR': 'bodyKind.redDwarfStar',
  'CONFIRMED EXOPLANET': 'bodyKind.confirmedExoplanet',
  'TERRESTRIAL PLANET': 'bodyKind.terrestrialPlanet',
  'GAS GIANT': 'bodyKind.gasGiant',
  'ICE GIANT': 'bodyKind.iceGiant',
  'DWARF PLANET': 'bodyKind.dwarfPlanet',
  'NEAR-EARTH ASTEROID': 'bodyKind.nearEarthAsteroid',
  'SPACE STATION': 'bodyKind.spaceStation',
  'EARTH’S NATURAL SATELLITE': 'bodyKind.earthMoon',
  'MARS’S NATURAL SATELLITE': 'bodyKind.marsMoon',
  'JUPITER’S NATURAL SATELLITE': 'bodyKind.jupiterMoon',
  'SATURN’S NATURAL SATELLITE': 'bodyKind.saturnMoon',
  'URANUS’S NATURAL SATELLITE': 'bodyKind.uranusMoon',
  'NEPTUNE’S NATURAL SATELLITE': 'bodyKind.neptuneMoon',
} as const;

export function BodyDetails({ selected, simulationNow, realScale, moonPhase, eclipse, observerActive, onViewSky, onViewApophisFlyby, onFocus }: BodyDetailsProps) {
  const body = selected ? bodies.find((item) => item.name === selected) : null;
  const station = body?.name === 'International Space Station' ? body : null;
  const altitudeKm = useMemo(() => selected === 'Apophis' ? apophisAltitudeKm(simulationNow) : null, [selected, simulationNow]);
  const hiddenAtDisplayScale = selected === 'Apophis' && !apophisVisibleAtScale(realScale);
  const eclipseKind = eclipse?.type === 'Solar eclipse' ? 'solar' : eclipse?.type === 'Lunar eclipse' ? 'lunar' : null;
  const descriptionParts = body?.name === 'Apophis' ? t('body.Apophis.description').split('{flybyDate}') : null;
  return <aside className="detail-panel" aria-live="polite">
    {body && <><p className="eyebrow">{t(bodyKindMessages[body.kind])}</p><h2>{t(`body.${body.name}.name`)}</h2></>}
    {body && <p>{descriptionParts ? <>{descriptionParts[0]}<button className="description-link" type="button" onClick={onViewApophisFlyby} aria-label={t("bodyDetails.watchApophisFlyby")}>{t('bodyDetails.apophisFlybyDate')}</button>{descriptionParts[1]}</> : t(`body.${body.name}.description`)}</p>}
    {hiddenAtDisplayScale && <div className="encounter-note"><strong>{t("bodyDetails.hiddenAtDisplayScale")}</strong><span>{t("bodyDetails.apophisScaleHint")}</span></div>}
    {body && <dl className="detail-facts">
      {altitudeKm !== null && <div><dt title={t("bodyDetails.altitudeHelp")}>{t("bodyDetails.altitudeAboveEarth")}</dt><dd>{formatKilometers(altitudeKm)}</dd></div>}
      {isDistantStar(body) ? <><div><dt>{t("bodyDetails.starSystem")}</dt><dd>{t("bodyDetails.alphaCentauri")}</dd></div><div><dt>{t("bodyDetails.rotationPeriod")}</dt><dd>{Math.abs(body.rotationPeriod)} {t('bodyDetails.earthDays')}</dd></div></> : <><div><dt>{t("bodyDetails.orbitAround")}</dt><dd>{body.name === 'Sun' ? '—' : 'parent' in body ? t(`body.${body.parent}.name`) : t('body.Sun.name')}</dd></div><div><dt>{t("bodyDetails.orbitalPeriod")}</dt><dd>{t(`body.${body.name}.period`)}</dd></div></>}
      <div><dt>{isExoplanet(body) ? t('bodyDetails.minimumMassMSinI') : t('bodyDetails.mass')}</dt><dd>{body.massKg === null ? t('bodyDetails.notMeasured') : formatMass(body.massKg)}</dd></div>
      {station ? <>
        <div><dt>{t('bodyDetails.nominalAltitude')}</dt><dd>{formatKilometers(station.orbitRadiusKm - findBody('Earth').physicalRadiusKm)}</dd></div>
        <div><dt>{t('bodyDetails.orbitalInclination')}</dt><dd>{t('body.International Space Station.inclination')}</dd></div>
        <div><dt>{t('bodyDetails.solarArraySpan')}</dt><dd>{formatKilometers(station.physicalRadiusKm * 2)}</dd></div>
      </> : isExoplanet(body) ? <><div><dt>{t("bodyDetails.radius")}</dt><dd>{t("bodyDetails.notMeasured")}</dd></div><div><dt>{t("bodyDetails.orbitSize")}</dt><dd>{'orbitRadiusKm' in body ? (body.orbitRadiusKm / KILOMETERS_PER_AU).toFixed(5) : '—'} {t('bodyDetails.au')}</dd></div></> : <><div><dt>{t(body.radiusBasis === 'Equatorial' ? 'bodyDetails.equatorialDiameter' : 'bodyDetails.meanDiameter')}</dt><dd>{formatKilometers(body.physicalRadiusKm * 2)}</dd></div><div><dt>{t(body.radiusBasis === 'Equatorial' ? 'bodyDetails.equatorialCircumference' : 'bodyDetails.meanCircumference')}</dt><dd>{formatKilometers(2 * Math.PI * body.physicalRadiusKm)}</dd></div></>}
      {body.name === 'Moon' && <><div><dt>{t("bodyDetails.phase")}</dt><dd>{moonPhaseLabel(moonPhase.name)}</dd></div><div><dt>{t("bodyDetails.illumination")}</dt><dd>{Math.round(moonPhase.illumination * 100)}%</dd></div></>}{body.name === 'Earth' && <div><dt>{t("bodyDetails.landmarks")}</dt><dd>{t("bodyDetails.markedSites")}</dd></div>}
    </dl>}
    {eclipse && (body?.name === 'Earth' || body?.name === 'Moon') && <div className="eclipse-alert"><strong>{eclipseKind ? t(`calendar.${eclipseKind}Eclipse`) : eclipse.type}</strong><span>{eclipseKind ? t(`sceneEclipse.${eclipseKind}Detail`) : eclipse.detail}</span></div>}
    {body?.name === 'Earth' && !observerActive && <button className="sky-view-button" onClick={onViewSky}><Telescope size={15} /> {t("bodyDetails.viewSkyFromEarth")}</button>}
    {body && <button className="recenter" onClick={() => onFocus(body.name)}><Crosshair size={15} /> {t('bodyDetails.recenter')} {t(`body.${body.name}.name`)}</button>}
    {body?.name === 'Apophis' && <p>{t("bodyDetails.apophisViewingGuide")}</p>}
    {body && isDistantStar(body) && <p>{t('bodyDetails.fixedStarPosition')} {t(realScale ? 'bodyDetails.trueScaleStarGuide' : 'bodyDetails.compressedStarGuide')}</p>}
    {body && (isDistantStar(body) || isExoplanet(body)) && <p>{t("bodyDetails.proximaPlanetNotes")}</p>}
    {!body && <details className="scale-note"><summary>{t("bodyDetails.aboutThisView")}</summary><p>{t(realScale ? 'bodyDetails.trueScaleOverview' : 'bodyDetails.compressedOverview')}</p></details>}
  </aside>;
}
