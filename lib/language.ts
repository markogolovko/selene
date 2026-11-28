import ukrainian from './uk.json';

export type Language = 'en' | 'uk';
const messages: Record<string, string> = ukrainian;
const listeners = new Set<() => void>();
let current: Language = 'en';
export const locale = () => current;
export const t = (text: string) => current === 'uk' ? messages[text] ?? text : text;
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setLanguage(next: Language) {
  current = next;
  document.documentElement.lang = next;
  try { localStorage.setItem('selene-language', next); } catch { /* Storage is optional. */ }
  listeners.forEach(listener => listener());
}
export function restoreLanguage() {
  let preferred = navigator.language.startsWith('uk') ? 'uk' : 'en';
  try { preferred = localStorage.getItem('selene-language') ?? preferred; } catch { /* Use browser preference. */ }
  setLanguage(preferred === 'uk' ? 'uk' : 'en');
}
