// Keep close-up wheel/pinch movements precise, then accelerate smoothly across
// the mostly empty space beyond the planetary systems. Positions stay physical.
export function navigationZoomSpeed(distance: number, realScale: boolean): number {
  if (!realScale || distance <= 1000) return 1;
  const progress = Math.min(1, Math.max(0, Math.log10(distance / 1000) / 2));
  return 1 + 7 * progress * progress * (3 - 2 * progress);
}

export function navigationTouchAction(mobile: boolean, observing: boolean, starOverview: boolean): 'pan-y' | 'none' {
  return mobile && !observing && !starOverview ? 'pan-y' : 'none';
}
