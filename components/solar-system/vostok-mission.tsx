'use client';

import { t } from '@/lib/language';

export function VostokMission({ landed }: { landed: boolean }) {
  return <aside className="detail-panel spaceflight-details" aria-labelledby="vostok-title">
    <h2 id="vostok-title">{t('spaceflight.vostok')}</h2>
    <p className="mission-date"><time dateTime="1961-04-12">{t('spaceflight.vostokDate')}</time> · {t('spaceflight.vostokSubtitle')}</p>
    <output className="mission-status">{t(landed ? 'spaceflight.landed' : 'spaceflight.approximateRoute')}</output>
    <h3>{t('spaceflight.missionHistory')}</h3>
    <p>{t('spaceflight.vostokLandingHistory')}</p>
    <p>{t('spaceflight.vostokProgramHistory')}</p>
    <ul className="mission-sources">
      <li><a href="https://sma.nasa.gov/SignificantIncidents/assets/the-flight-of-vostok-1.pdf" target="_blank" rel="noreferrer">{t('spaceflight.flightTimelineSource')}</a></li>
      <li><a href="https://www.nasa.gov/wp-content/uploads/static/history/SP-4408pt1.pdf#page=275" target="_blank" rel="noreferrer">{t('spaceflight.programHistorySource')}</a></li>
      <li><a href="https://www.wilsoncenter.org/blog-post/declassified-sources-gagarin" target="_blank" rel="noreferrer">{t('spaceflight.declassifiedRecordsSource')}</a></li>
    </ul>
  </aside>;
}
