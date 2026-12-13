'use client';

import { t, locale } from '@/lib/language';

import { useEffect, useState } from 'react';
import { Crosshair, MapPin, X, ZoomIn, ZoomOut } from 'lucide-react';
import { DEFAULT_OBSERVER, SKY_TARGETS, namedObserverLocation, observerLocationLabel, type ObserverLocation, type SkyTarget } from '@/lib/astronomy/observer';

export type { ObserverLocation, SkyTarget } from '@/lib/astronomy/observer';

type EclipseObserverPanelProps = {
  currentDate: Date;
  location: ObserverLocation;
  target: SkyTarget;
  freeLook: boolean;
  status: string;
  visible: boolean;
  onApply: (location: ObserverLocation) => void;
  onTargetChange: (target: SkyTarget) => void;
  onCenterTarget: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onClose: () => void;
};

const placePresets: ObserverLocation[] = [
  DEFAULT_OBSERVER,
  namedObserverLocation('observerLocation.reykjavik', 64.1466, -21.9426, 'Atlantic/Reykjavik'),
  namedObserverLocation('observerLocation.newYork', 40.7128, -74.006, 'America/New_York'),
  namedObserverLocation('observerLocation.cairo', 30.0444, 31.2357, 'Africa/Cairo'),
  namedObserverLocation('observerLocation.tokyo', 35.6762, 139.6503, 'Asia/Tokyo'),
  namedObserverLocation('observerLocation.sydney', -33.8688, 151.2093, 'Australia/Sydney'),
];

function sameCoordinates(first: ObserverLocation, second: ObserverLocation) {
  return Math.abs(first.latitude - second.latitude) < 0.0001 && Math.abs(first.longitude - second.longitude) < 0.0001;
}

export function EclipseObserverPanel({ currentDate, location, target, freeLook, status, visible, onApply, onTargetChange, onCenterTarget, onZoomIn, onZoomOut, onClose }: EclipseObserverPanelProps) {
  const presets = placePresets;
  const [latitude, setLatitude] = useState(String(location.latitude));
  const [longitude, setLongitude] = useState(String(location.longitude));
  const selectedPreset = presets.findIndex((preset) => sameCoordinates(preset, location));

  useEffect(() => {
    // oxlint-disable-next-line react/react-compiler
    setLatitude(String(Number(location.latitude.toFixed(5))));
    setLongitude(String(Number(location.longitude.toFixed(5))));
  }, [location.latitude, location.longitude]);

  const choosePreset = (value: string) => {
    const preset = presets[Number(value)];
    if (!preset) return;
    setLatitude(String(Number(preset.latitude.toFixed(5))));
    setLongitude(String(Number(preset.longitude.toFixed(5))));
    onApply(preset);
  };

  const apply = () => {
    const parsedLatitude = Number(latitude);
    const parsedLongitude = Number(longitude);
    if (!Number.isFinite(parsedLatitude) || !Number.isFinite(parsedLongitude)) return;
    onApply({
      label: 'Custom location',
      latitude: Math.max(-90, Math.min(90, parsedLatitude)),
      longitude: ((parsedLongitude + 180) % 360 + 360) % 360 - 180,
    });
  };

  return <aside className="eclipse-observer-panel" aria-label={t("observer.controls")}>
    <div className="observer-heading">
      <div><span>{t("observer.heading")}</span><strong>{freeLook ? t('observer.freeCamera') : t('observer.fromEarth', { target: t(`body.${target}.name`) })}</strong></div>
      <button onClick={onClose} aria-label={t("observer.exit")}><X size={17} /></button>
    </div>
    <p className="observer-time">{t('observer.simulationTime')} {new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: presets[selectedPreset]?.timeZone ?? location.timeZone ?? 'UTC', timeZoneName: 'short' }).format(currentDate)}</p>
    <label className="observer-place"><span><MapPin size={13} /> {t("observer.viewingLocation")}</span><select value={selectedPreset >= 0 ? String(selectedPreset) : 'custom'} onChange={(change) => choosePreset(change.target.value)}>
      {presets.map((preset, index) => <option key={preset.labelKey} value={index}>{observerLocationLabel(preset)}</option>)}
      <option value="custom">{selectedPreset < 0 && location.label !== 'Custom location' ? observerLocationLabel(location) : t('observer.customCoordinates')}</option>
    </select></label>
    <label className="observer-target"><span>{t("observer.lookAt")}</span><div><select value={freeLook ? 'free' : target} onChange={(change) => onTargetChange(change.target.value as SkyTarget)}>
      {freeLook && <option value="free" disabled>{t("observer.freeCamera")}</option>}
      {SKY_TARGETS.map((body) => <option key={body} value={body}>{t(`body.${body}.name`)}</option>)}
    </select><button type="button" onClick={onCenterTarget}><Crosshair size={12} /> {t("observer.center")}</button><button type="button" className="sky-zoom" onClick={onZoomOut} aria-label={t("observer.zoomMapOut")} title={t("observer.zoomOut")}><ZoomOut size={13} /></button><button type="button" className="sky-zoom" onClick={onZoomIn} aria-label={t("observer.zoomMapIn")} title={t("observer.zoomIn")}><ZoomIn size={13} /></button></div></label>
    <div className="observer-coordinates">
      <label><span>{t("observer.latitude")}</span><input type="number" min="-90" max="90" step="0.0001" value={latitude} onChange={(change) => setLatitude(change.target.value)} /></label>
      <label><span>{t("observer.longitude")}</span><input type="number" min="-180" max="180" step="0.0001" value={longitude} onChange={(change) => setLongitude(change.target.value)} /></label>
      <button onClick={apply}><Crosshair size={13} /> {t("observer.apply")}</button>
    </div>
    <p className={`observer-status ${visible ? 'visible' : 'not-visible'}`}><i /> {status}</p>
    <small>{t("observer.navigationHint")}</small>
  </aside>;
}
