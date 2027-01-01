/**
 * API request/response contracts (spec §15 starting point).
 * These are the wire shapes returned by the API; apps and tests share them.
 */

import type {
  AuditEvent,
  Deployment,
  Domain,
  HealthStatus,
  User,
  Website,
} from './entities';

export interface ApiError {
  error: {
    code: string;
    message: string;
    /** Field-level validation details where applicable. */
    details?: Record<string, string>;
  };
}

export interface AuthRegisterRequest {
  email: string;
  password: string;
}

export interface AuthLoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: Omit<User, 'passwordHash'>;
  csrfToken: string;
}

export interface MeResponse {
  user: Omit<User, 'passwordHash'>;
  csrfToken: string;
}

export interface CreateWebsiteRequest {
  name: string;
}

export interface UpdateWebsiteRequest {
  name?: string;
}

export interface WebsiteResponse {
  website: Website;
  /** Local preview path for this website (served by the edge router). */
  previewPath: string;
}

export interface CreateDomainRequest {
  /** Subdomain label; the base domain is platform-owned (local: qevora.local). */
  subdomain: string;
  canonical: 'www' | 'non-www' | 'both';
}

export interface DomainResponse {
  domain: Domain;
  /** Local mode: the hosts-file / Host-header routing hint, not public DNS. */
  localRoutingHint: string;
}

export interface DeploymentResponse {
  deployment: Deployment;
  previewPath: string;
}

export interface DeploymentListResponse {
  deployments: Deployment[];
}

export interface StorageUsage {
  websiteId: string;
  bytes: number;
  objects: number;
  deployments: number;
}

export interface StorageUsageResponse {
  usage: StorageUsage;
  /** Physical capacity vs usable capacity after replication overhead (spec §8.7). */
  capacity: {
    physicalBytes: number;
    usableBytes: number;
    replicationFactor: number;
    note: string;
  };
}

export interface AuditListResponse {
  events: AuditEvent[];
}

export interface HealthResponse extends HealthStatus {}

export interface ListResponse<T> {
  items: T[];
}
