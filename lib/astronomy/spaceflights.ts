import { APOLLO_END_MS, APOLLO_LAUNCH_MS } from './apollo';
import { ARTEMIS_END_MS, ARTEMIS_LAUNCH_MS } from './artemis';
import { VOSTOK_END_MS, VOSTOK_LAUNCH_MS } from './vostok';

export const spaceflightMissions = {
  'vostok-1': { labelKey: 'spaceflight.vostok', launch: VOSTOK_LAUNCH_MS, end: VOSTOK_END_MS },
  'apollo-11': { labelKey: 'spaceflight.apollo', launch: APOLLO_LAUNCH_MS, end: APOLLO_END_MS },
  'artemis-ii': { labelKey: 'spaceflight.artemis', launch: ARTEMIS_LAUNCH_MS, end: ARTEMIS_END_MS },
} as const;

export type SpaceflightMission = keyof typeof spaceflightMissions;
