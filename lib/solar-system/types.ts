import type { MoonPhaseState, EclipseState } from '../astronomy/moon';
import type { SpaceflightMission } from '../astronomy/spaceflights';
import type { LunarCycle } from '../astronomy/lunar-cycle';
import type { BodyName } from '../solar-data';

export type Landmark = { name: string; location: string; latitude: number; longitude: number; description: string };
export type LandmarkSelection = { landmark: Landmark; x: number; y: number } | null;
export type EarthObserver = { latitude: number; longitude: number; target: BodyName };
export type SolarSystemOptions = { paused: boolean; speed: number; orbits: boolean; labels: boolean; realScale: boolean };
export type SolarSystemCallbacks = {
  onSelect: (name: BodyName | null) => void;
  onLandmarkSelect: (selection: LandmarkSelection) => void;
  onError: (message: string) => void;
  onReady: () => void;
  onObserverFreeLook: () => void;
};
export type { MoonPhaseState, EclipseState } from '../astronomy/moon';
export type LightTravel = { distanceKm: number; travelSeconds: number };
export interface SolarSystem {
  focus(name: BodyName | null): void;
  setLunarCycle(kind: LunarCycle | 'all' | 'months' | null, end?: Date): void;
  setSpaceflight(mission: SpaceflightMission | null, onComplete?: () => void): void;
  setVostokFlight(active: boolean, onComplete?: () => void): void;
  focusStars(): void;
  setEarthObserver(next: EarthObserver | null): void;
  zoomEarthObserver(delta: number): void;
  setOptions(next: SolarSystemOptions): void;
  setDate(date: Date): void;
  getDate(): Date;
  getMoonPhase(): MoonPhaseState;
  getEclipseState(): EclipseState;
  sendLight(from: BodyName, to: BodyName): LightTravel;
  clearLight(): void;
  reset(): void;
  dispose(): void;
}
