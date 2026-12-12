'use client';

import { t } from '@/lib/language';

export function VostokMission({ landed }: { landed: boolean }) {
  return <aside className="detail-panel spaceflight-details" aria-labelledby="vostok-title">
    <h2 id="vostok-title">{t('Vostok 1')}</h2>
    <p className="mission-date"><time dateTime="1961-04-12">{t('April 12, 1961')}</time> · {t('First crewed spaceflight')}</p>
    <output className="mission-status">{t(landed ? 'Landed' : 'Approximate route')}</output>
    <h3>{t('Mission history')}</h3>
    <p>{t('Yuri Gagarin orbited Earth once. The Soviet press reported a safe landing and omitted his ejection and parachute descent.')}</p>
    <p>{t('Soviet leaders poured labor and materials into the program and used the flight for Cold War prestige. The state concealed Valentin Bondarenko’s fatal training fire and a separate missile explosion at Baikonur that killed soldiers and engineers.')}</p>
    <ul className="mission-sources">
      <li><a href="https://sma.nasa.gov/SignificantIncidents/assets/the-flight-of-vostok-1.pdf" target="_blank" rel="noreferrer">{t('ESA · Flight timeline')}</a></li>
      <li><a href="https://www.nasa.gov/wp-content/uploads/static/history/SP-4408pt1.pdf#page=275" target="_blank" rel="noreferrer">{t('NASA · Soviet space program history')}</a></li>
      <li><a href="https://www.wilsoncenter.org/blog-post/declassified-sources-gagarin" target="_blank" rel="noreferrer">{t('Wilson Center · Declassified Soviet records')}</a></li>
    </ul>
  </aside>;
}
