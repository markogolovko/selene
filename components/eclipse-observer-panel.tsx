'use client';

import { t, locale } from '@/lib/language';

import { useEffect, useState } from 'react';
import { Crosshair, MapPin, X, ZoomIn, ZoomOut } from 'lucide-react';
import { SKY_TARGETS, type ObserverLocation, type SkyTarget } from '@/lib/astronomy/observer';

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
  { label: 'Warsaw', latitude: 52.2297, longitude: 21.0122, timeZone: 'Europe/Warsaw' },
  { label: 'Reykjavík', latitude: 64.1466, longitude: -21.9426, timeZone: 'Atlantic/Reykjavik' },
  { label: 'New York', latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York' },
  { label: 'Cairo', latitude: 30.0444, longitude: 31.2357, timeZone: 'Africa/Cairo' },
  { label: 'Tokyo', latitude: 35.6762, longitude: 139.6503, timeZone: 'Asia/Tokyo' },
  { label: 'Sydney', latitude: -33.8688, longitude: 151.2093, timeZone: 'Australia/Sydney' },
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

  return <aside className="eclipse-observer-panel" aria-label={t("Earth sky observer controls")}>
    <div className="observer-heading">
      <div><span>{t("EARTH SKY VIEW")}</span><strong>{freeLook ? t('Free camera') : `${t(target)} ${t('from Earth')}`}</strong></div>
      <button onClick={onClose} aria-label={t("Exit Earth observer view")}><X size={17} /></button>
    </div>
    <p className="observer-time">{t('Simulation time ·')} {new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: presets[selectedPreset]?.timeZone ?? location.timeZone ?? 'UTC', timeZoneName: 'short' }).format(currentDate)}</p>
    <label className="observer-place"><span><MapPin size={13} /> {t("Viewing location")}</span><select value={selectedPreset >= 0 ? String(selectedPreset) : 'custom'} onChange={(change) => choosePreset(change.target.value)}>
      {presets.map((preset, index) => <option key={`${preset.label}-${index}`} value={index}>{t(preset.label)}</option>)}
      <option value="custom">{selectedPreset < 0 && location.label !== 'Custom location' ? t(location.label) : t('Custom coordinates')}</option>
    </select></label>
    <label className="observer-target"><span>{t("LOOK AT")}</span><div><select value={freeLook ? 'free' : target} onChange={(change) => onTargetChange(change.target.value as SkyTarget)}>
      {freeLook && <option value="free" disabled>{t("Free camera")}</option>}
      {SKY_TARGETS.map((body) => <option key={body} value={body}>{t(body)}</option>)}
    </select><button type="button" onClick={onCenterTarget}><Crosshair size={12} /> {t("Center")}</button><button type="button" className="sky-zoom" onClick={onZoomOut} aria-label={t("Zoom sky map out")} title={t("Zoom out")}><ZoomOut size={13} /></button><button type="button" className="sky-zoom" onClick={onZoomIn} aria-label={t("Zoom sky map in")} title={t("Zoom in")}><ZoomIn size={13} /></button></div></label>
    <div className="observer-coordinates">
      <label><span>{t("LATITUDE")}</span><input type="number" min="-90" max="90" step="0.0001" value={latitude} onChange={(change) => setLatitude(change.target.value)} /></label>
      <label><span>{t("LONGITUDE")}</span><input type="number" min="-180" max="180" step="0.0001" value={longitude} onChange={(change) => setLongitude(change.target.value)} /></label>
      <button onClick={apply}><Crosshair size={13} /> {t("Apply")}</button>
    </div>
    <p className={`observer-status ${visible ? 'visible' : 'not-visible'}`}><i /> {status}</p>
    <small>{t("Drag to pan · Wheel or buttons to zoom · Dim markers are below the horizon")}</small>
  </aside>;
}
