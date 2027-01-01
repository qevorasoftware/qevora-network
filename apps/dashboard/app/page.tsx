'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shell } from '../components/shell';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';

interface WebsiteItem {
  website: {
    id: string;
    name: string;
    slug: string;
    status: string;
    createdAt?: number;
    updatedAt?: number;
  };
}

interface StorageUsage {
  totalBytes?: number;
  objectCount?: number;
  deploymentCount?: number;
  capacity?: {
    physicalBytes?: number;
    usableBytes?: number;
    replicationFactor?: number;
  };
}

interface HealthResponse {
  status?: string;
  uptimeSeconds?: number;
  database?: string;
}

function formatBytes(bytes = 0): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function statusDot(status: string): string {
  if (status === 'live') return 'bg-emerald-500';
  if (status === 'deploying') return 'bg-amber-500';
  if (status === 'failed') return 'bg-red-500';
  if (status === 'local') return 'bg-indigo-500';
  return 'bg-slate-400';
}

export default function OverviewPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [websites, setWebsites] = useState<WebsiteItem[]>([]);
  const [storage, setStorage] = useState<StorageUsage | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  const loadDashboard = async () => {
    setDataLoading(true);
    setError('');
    const t0 = performance.now();
    try {
      const [sitesRes, storageRes, healthRes] = await Promise.allSettled([
        api.get<WebsiteItem[] | { items: WebsiteItem[] }>('/api/v1/websites'),
        api.get<StorageUsage>('/api/v1/storage/usage'),
        api.get<HealthResponse>('/api/v1/health'),
      ]);

      if (sitesRes.status === 'fulfilled') {
        const val = sitesRes.value;
        setWebsites(Array.isArray(val) ? val : val.items ?? []);
      } else {
        setError('Could not load websites from API.');
      }

      if (storageRes.status === 'fulfilled') {
        setStorage(storageRes.value);
      }

      if (healthRes.status === 'fulfilled') {
        setHealth(healthRes.value);
        setLatencyMs(Math.round(performance.now() - t0));
      }
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      void loadDashboard();
    }
  }, [user]);

  const filtered = useMemo(() => {
    return websites.filter((item) => {
      const w = item.website;
      const matchesStatus = statusFilter === 'all' || w.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q || w.name.toLowerCase().includes(q) || w.slug.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [websites, query, statusFilter]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  const statuses = ['all', 'local', 'live', 'deploying', 'failed'];

  return (
    <Shell>
      <div className="space-y-6">
        {/* Hero Header */}
        <section className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-6 text-white shadow-sm sm:p-8">
          <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                Qevora Control Plane · Live
              </span>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                Welcome back{user.email ? `, ${user.email.split('@')[0]}` : ''}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm text-indigo-100">
                Manage websites, deployments, domains, and storage from one unified dashboard backed by Neon PostgreSQL.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/websites/new"
                className="btn bg-white text-indigo-700 shadow-sm hover:bg-indigo-50"
              >
                + New Website
              </Link>
              <Link
                href="/storage"
                className="btn border border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                Storage Usage
              </Link>
              <button
                onClick={() => void loadDashboard()}
                className="btn border border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                Refresh
              </button>
            </div>
          </div>
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 right-24 h-48 w-48 rounded-full bg-violet-400/20 blur-3xl" />
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="card-hover">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Websites</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {dataLoading ? '—' : websites.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Registered projects in control plane</p>
          </div>

          <div className="card-hover">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Storage Used</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {dataLoading ? '—' : formatBytes(storage?.totalBytes ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {storage?.objectCount ?? 0} content-addressed objects
            </p>
          </div>

          <div className="card-hover">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Deployments</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {dataLoading ? '—' : storage?.deploymentCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Total versions recorded</p>
          </div>

          <div className="card-hover">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">API Health</p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  health ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
              <p className="text-3xl font-semibold tracking-tight text-slate-900">
                {dataLoading ? '—' : health ? 'Healthy' : 'Checking'}
              </p>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {latencyMs !== null ? `Response ~${latencyMs} ms` : 'Render + Neon PostgreSQL'}
            </p>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Main Grid */}
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Websites Table */}
          <div className="card xl:col-span-2">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Websites</h2>
                <p className="text-xs text-slate-500">Filter and inspect your hosted projects</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or slug…"
                  className="input !w-48 !py-1.5 text-xs"
                />
                <Link href="/websites/new" className="btn-primary !px-3 !py-1.5 text-xs">
                  + Create
                </Link>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {statuses.map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    statusFilter === s
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="mt-4 overflow-x-auto">
              {dataLoading ? (
                <div className="space-y-2 py-4">
                  <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 px-6 py-10 text-center">
                  <p className="text-sm font-medium text-slate-700">No websites match</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Create your first static website to deploy from a ZIP archive.
                  </p>
                  <Link href="/websites/new" className="btn-primary mt-4 !px-4 !py-1.5 text-xs">
                    Create website
                  </Link>
                </div>
              ) : (
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-medium uppercase tracking-wider text-slate-400">
                      <th className="pb-2.5 pr-4">Website</th>
                      <th className="pb-2.5 pr-4">Slug</th>
                      <th className="pb-2.5 pr-4">Status</th>
                      <th className="pb-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map(({ website }) => (
                      <tr key={website.id} className="group transition-colors hover:bg-slate-50/80">
                        <td className="py-3 pr-4 font-medium text-slate-900">{website.name}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-500">{website.slug}</td>
                        <td className="py-3 pr-4">
                          <span className={`badge badge-${website.status}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${statusDot(website.status)}`} />
                            {website.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            href={`/websites/${website.id}`}
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                          >
                            Manage →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right Column — Platform Status */}
          <div className="space-y-6">
            <div className="card">
              <h2 className="text-base font-semibold text-slate-900">Platform Services</h2>
              <p className="text-xs text-slate-500">Live status vs. roadmap modules</p>
              <div className="mt-4 space-y-2.5">
                {[
                  { name: 'Control Plane API', state: 'Online', tone: 'badge-live' },
                  { name: 'Neon PostgreSQL', state: 'Connected', tone: 'badge-live' },
                  { name: 'Dashboard (Vercel)', state: 'Online', tone: 'badge-live' },
                  { name: 'Domains & Routing', state: 'Local Mock', tone: 'badge-local' },
                  { name: 'Windows Node Agent', state: 'Planned (M4)', tone: 'badge-planned' },
                  { name: 'Wildcard SSL / ACME', state: 'Planned (M7)', tone: 'badge-planned' },
                ].map((svc) => (
                  <div
                    key={svc.name}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                  >
                    <span className="text-xs font-medium text-slate-700">{svc.name}</span>
                    <span className={`badge ${svc.tone}`}>{svc.state}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/websites/new" className="btn-secondary !justify-start !px-3 text-xs">
                  + New Site
                </Link>
                <Link href="/domains" className="btn-secondary !justify-start !px-3 text-xs">
                  Domains
                </Link>
                <Link href="/storage" className="btn-secondary !justify-start !px-3 text-xs">
                  Storage
                </Link>
                <Link href="/settings" className="btn-secondary !justify-start !px-3 text-xs">
                  Settings
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Shell>
  );
}
