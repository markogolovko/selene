'use client';

import { t } from '@/lib/language';

import { Waves, X } from 'lucide-react';
import type { BodyName } from '@/lib/solar-data';
import type { LightTravel } from '@/lib/solar-system';
import { LightTravelControl } from './light-travel-control';

type Props = {
  selected: BodyName | null;
  realScale: boolean;
  observerActive: boolean;
  ready: boolean;
  onSendLight: (from: BodyName, to: BodyName) => LightTravel | null;
  onClearLight: () => void;
};

export function LightTravelPanel({ selected, realScale, observerActive, ready, onSendLight, onClearLight }: Props) {
  return <>
    <button type="button" className="tools-trigger" popoverTarget="light-travel-panel"><Waves size={16} />{t("lightTravel.title")}</button>
    <section id="light-travel-panel" className="tools-panel" popover="auto" aria-labelledby="tools-title">
      <div className="tools-heading">
        <h2 id="tools-title">{t("lightTravel.title")}</h2>
        <button type="button" popoverTarget="light-travel-panel" popoverTargetAction="hide" aria-label={t("lightTravel.close")}><X size={16} /></button>
      </div>
      <LightTravelControl selected={selected} realScale={realScale} observerActive={observerActive} ready={ready} onSend={onSendLight} onClear={onClearLight} />
    </section>
  </>;
}
