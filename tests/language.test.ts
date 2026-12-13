import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apophisFlybyEvent } from '../lib/astronomy/events';
import { setLanguage, t } from '../lib/language';

describe('message catalogs', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { documentElement: { lang: 'en' } });
  });

  afterEach(() => {
    setLanguage('en');
    vi.unstubAllGlobals();
  });

  it('localizes a generated calendar event without changing its original label', () => {
    const event = apophisFlybyEvent();
    expect(t(event.labelKey)).toBe('Apophis Earth flyby');
    setLanguage('uk');
    expect(t(event.labelKey)).toBe('Проліт Апофіса поблизу Землі');
    expect(event.label).toBe('Apophis Earth flyby');
  });

  it.each(['en', 'uk'] as const)('keeps one flyby date link placeholder in %s', (language) => {
    setLanguage(language);
    const description = t('body.Apophis.description');
    const date = t('bodyDetails.apophisFlybyDate');
    expect(description.split('{flybyDate}')).toHaveLength(2);
    expect(t('body.Apophis.description', { flybyDate: date })).toContain(date);
  });
});
