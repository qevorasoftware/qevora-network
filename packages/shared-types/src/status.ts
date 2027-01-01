/**
 * Feature and entity status labels.
 *
 * Documentation and the UI must distinguish implemented, experimental,
 * planned and unavailable features (spec §18). These labels are the single
 * source of truth for that vocabulary.
 */

export const FeatureStatus = {
  IMPLEMENTED: 'implemented',
  EXPERIMENTAL: 'experimental',
  PLANNED: 'planned',
  UNAVAILABLE: 'unavailable',
} as const;

export type FeatureStatusValue = (typeof FeatureStatus)[keyof typeof FeatureStatus];

/** Deployment / website lifecycle states (spec §8.1 status labels). */
export const DeploymentStatus = {
  LOCAL: 'local',
  DEPLOYING: 'deploying',
  LIVE: 'live',
  DEGRADED: 'degraded',
  OFFLINE: 'offline',
  FAILED: 'failed',
} as const;

export type DeploymentStatusValue =
  (typeof DeploymentStatus)[keyof typeof DeploymentStatus];

export const DomainStatus = {
  PENDING: 'pending',
  VERIFIED: 'verified',
  FAILED: 'failed',
} as const;

export type DomainStatusValue = (typeof DomainStatus)[keyof typeof DomainStatus];

export const NodeStatus = {
  ONLINE: 'online',
  OFFLINE: 'offline',
  HEALTHY: 'healthy',
  DEGRADED: 'degraded',
  REVOKED: 'revoked',
} as const;

export type NodeStatusValue = (typeof NodeStatus)[keyof typeof NodeStatus];
