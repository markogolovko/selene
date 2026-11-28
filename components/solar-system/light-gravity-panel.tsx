'use client';

import { Waves, X } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { findBody, type BodyName } from '@/lib/solar-data';
import { relativityModel } from '@/lib/solar-system/gravity-field';
import type { LightTravel } from '@/lib/solar-system';
import { LightTravelControl } from './light-travel-control';

type Props = {
  selected: BodyName | null;
  gravityField: boolean;
  setGravityField: (enabled: boolean) => void;
  realScale: boolean;
  observerActive: boolean;
  ready: boolean;
  onSendRay: () => void;
  onSendLight: (from: BodyName, to: BodyName) => LightTravel | null;
  onClearLight: () => void;
};

export function LightGravityPanel({ selected, gravityField, setGravityField, realScale, observerActive, ready, onSendRay, onSendLight, onClearLight }: Props) {
  const model = selected ? relativityModel(findBody(selected)) : null;
  const available = Boolean(model && !observerActive);
  return <>
    <button type="button" className="tools-trigger" popoverTarget="light-gravity"><Waves size={16} />Light &amp; gravity</button>
    <section id="light-gravity" className="tools-panel" popover="auto" aria-labelledby="tools-title">
      <div className="tools-heading">
        <h2 id="tools-title">Light &amp; gravity</h2>
        <button type="button" popoverTarget="light-gravity" popoverTargetAction="hide" aria-label="Close light and gravity"><X size={16} /></button>
      </div>
      <div className="toggle-control"><label htmlFor="gravity-field-toggle">Curvature of space</label><Switch id="gravity-field-toggle" checked={available && gravityField} disabled={!available} onCheckedChange={setGravityField} /></div>
      {observerActive ? <p>Close sky view to explore curvature.</p> : !selected ? <p>Select a body to view its curvature.</p> : !model ? <p>Curvature data is unavailable for {selected}.</p> : gravityField && <p>The grid extends to four times {selected}’s radius. Its height is magnified {model.heightGain.toLocaleString()}× for every body.</p>}
      <LightTravelControl lens={available && gravityField ? model : null} onSendRay={onSendRay} selected={selected} realScale={realScale} observerActive={observerActive} ready={ready} onSend={onSendLight} onClear={onClearLight} />
    </section>
  </>;
}
