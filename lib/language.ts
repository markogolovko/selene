import english from './en.json';
import ukrainian from './uk.json';

export type Language = 'en' | 'uk';
export type MessageKey = keyof typeof english;

const ukrainianMessages: Record<MessageKey, string> & Record<Exclude<keyof typeof ukrainian, MessageKey>, never> = ukrainian;
const messages: Record<Language, Record<MessageKey, string>> = { en: english, uk: ukrainianMessages };
const listeners = new Set<() => void>();
let current: Language = 'en';
export const locale = () => current;
export const englishMessage = (key: MessageKey) => english[key];

export function t(key: MessageKey, values?: Record<string, string | number>): string {
  const message = messages[current][key];
  return values ? message.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder)) : message;
}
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
