'use client';

import { APOLLO_LAUNCH_MS, apolloPhase } from '@/lib/astronomy/apollo';
import { t } from '@/lib/language';

export function ApolloMission({ date }: { date: Date }) {
  const phase = apolloPhase((date.getTime() - APOLLO_LAUNCH_MS) / 1000);
  return <aside className="detail-panel spaceflight-details" aria-labelledby="apollo-title">
    <h2 id="apollo-title">{t('spaceflight.apollo')}</h2>
    <p className="mission-date"><time dateTime="1969-07-16">{t('spaceflight.apolloDates')}</time> · {t('spaceflight.apolloSubtitle')}</p>
    <output className="mission-status">{t(`spaceflight.apolloPhase.${phase}`)}</output>
    <p>{t('spaceflight.apolloRoute')}</p>
    <h3>{t('spaceflight.missionHistory')}</h3>
    <p>{t('spaceflight.apolloLandingHistory')}</p>
    <p>{t('spaceflight.apolloReturnHistory')}</p>
    <ul className="mission-sources">
      <li><a href="https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_11i_Timeline.htm" target="_blank" rel="noreferrer">{t('spaceflight.apolloTimelineSource')}</a></li>
      <li><a href="https://www.nasa.gov/history/apollo-11-mission-overview/" target="_blank" rel="noreferrer">{t('spaceflight.apolloHistorySource')}</a></li>
    </ul>
  </aside>;
}
