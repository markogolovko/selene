import { t } from '@/lib/language';
import { lunarDistanceCycleTurn, type LunarCycle } from '@/lib/astronomy/lunar-cycle';

export function LunarCycleGauge({ kind, fraction, waxing, latitude, date }: {
  kind: LunarCycle; fraction: number; waxing: boolean; latitude: number; date: Date;
}) {
  if (kind === 'phase') {
    // The projected terminator is a half ellipse. Its width changes sign at quarter moon.
    const terminator = 17 * (1 - 2 * fraction);
    const lit = `M24 5 A17 17 0 0 1 24 39 A${Math.abs(terminator)} 17 0 0 ${terminator < 0 ? 1 : 0} 24 5 Z`;
    return <svg viewBox="0 0 48 44" className="study-phase" aria-hidden="true">
      <circle cx="24" cy="22" r="17" fill="#192434" stroke="#718094" />
      <path d={lit} fill="#f3e5c4" transform={waxing ? undefined : 'translate(48 0) scale(-1 1)'} />
    </svg>;
  }
  if (kind === 'node') {
    const y = 22 - latitude * 3.1;
    return <svg viewBox="0 0 80 44" aria-hidden="true">
      <path d="M2 22H78" stroke="#80c5ff" strokeDasharray="4 2" />
      <path d={`M40 22V${y}`} stroke="#aac9e0" />
      <circle cx="40" cy={y} r="4" fill="#cbe8ff" />
    </svg>;
  }
  const angle = 2 * Math.PI * lunarDistanceCycleTurn(date);
  const x = 47 - 39 * Math.cos(angle);
  const y = 22 - 15 * Math.sin(angle);
  return <svg viewBox="0 0 94 44" aria-hidden="true">
    <ellipse cx="47" cy="22" rx="39" ry="15" fill="none" stroke="#8295a7" />
    <circle cx="23" cy="22" r="7" fill="#74acd6" />
    <line x1="23" y1="22" x2={x} y2={y} stroke="#69e3bd" opacity=".65" />
    <circle cx={x} cy={y} r="4.5" fill="#a5ffe3" />
  </svg>;
}

export const gaugeCaptions = () => ({
  phase: t('lunarCycle.phaseGauge'),
  node: t('lunarCycle.nodeGauge'),
  distance: t('lunarCycle.distanceGauge'),
});
