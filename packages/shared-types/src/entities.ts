/** Core entity shapes (spec §16 data model, MVP subset). */

import type {
  DeploymentStatusValue,
  DomainStatusValue,
} from './status';
import type { RoleValue } from './roles';

export interface User {
  id: string;
  email: string;
  role: RoleValue;
  createdAt: number;
}

export interface Website {
  id: string;
  userId: string;
  name: string;
  /** URL-safe slug used for local preview routes and subdomains. */
  slug: string;
  status: string;
  createdAt: number;
  updatedAt: number;
}

export interface Domain {
  id: string;
  websiteId: string;
  /** Full hostname, e.g. site.qevora.local (local mock mode). */
  hostname: string;
  /** 'subdomain' (platform-owned base) or 'custom' (later milestone). */
  kind: 'subdomain' | 'custom';
  /** 'www' | 'non-www' | 'both' */
  canonical: 'www' | 'non-www' | 'both';
  status: DomainStatusValue;
  createdAt: number;
}

export interface Deployment {
  id: string;
  websiteId: string;
  /** Monotonically increasing version number per website. */
  version: number;
  status: DeploymentStatusValue;
  /** SHA-256 checksum of the uploaded archive (spec §8.7 integrity). */
  archiveSha256: string;
  /** Manifest of deployed files: path -> { sha256, size }. */
  manifest: DeploymentManifest;
  createdAt: number;
  activatedAt: number | null;
  /** Set when this deployment replaced an active one (rollback source). */
  note?: string;
}

export interface DeploymentManifestFile {
  /** Relative path inside the site root. */
  path: string;
  sha256: string;
  size: number;
}

export interface DeploymentManifest {
  deploymentId: string;
  websiteId: string;
  version: number;
  files: DeploymentManifestFile[];
  totalBytes: number;
}

export interface StorageObject {
  id: string;
  /** Content address (SHA-256). */
  sha256: string;
  size: number;
  createdAt: number;
}

export interface AuditEvent {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: Record<string, unknown>;
  createdAt: number;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  checks: Record<string, unknown>;
}

export type { RoleValue };
