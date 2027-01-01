'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '../../components/shell';
import { useAuth } from '../../lib/auth';
import { api, ApiError } from '../../lib/api';

interface Website {
  id: string;
  name: string;
  slug: string;
}

interface Domain {
  id: string;
  websiteId: string;
  hostname: string;
  canonical: string;
  status: string;
}

export default function DomainsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [websites, setWebsites] = useState<Website[]>([]);
  const [items, setItems] = useState<Domain[]>([]);
  const [subdomain, setSubdomain] = useState('');
  const [canonical, setCanonical] = useState<'www' | 'non-www' | 'both'>('non-www');
  const [websiteId, setWebsiteId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  const load = async () => {
    try {
      const result = await api.get<{ items: ({ website: Website } & { website: Website })[] }>('/api/v1/websites');
      const list = result.items.map((item) => item.website);
      setWebsites(list);
      if (list.length > 0 && !websiteId) setWebsiteId(list[0].id);

      const allDomains: Domain[] = [];
      for (const site of list) {
        const domains = await api.get<{ items: Domain[] }>(`/api/v1/websites/${site.id}/domains`);
        allDomains.push(...domains.items);
      }
      setItems(allDomains);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load domains');
    }
  };

  useEffect(() => {
    if (user) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post(`/api/v1/websites/${websiteId}/domains`, { subdomain, canonical });
      setMessage('Local subdomain created and verified for Host-header routing.');
      setSubdomain('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create domain');
    }
  };

  if (!user) return null;

  return (
    <Shell>
      <div className="card max-w-xl">
        <h1 className="text-2xl font-semibold">Domains</h1>
        <p className="mt-2 text-sm text-slate-500">
          Local mock DNS mode: subdomains of the platform base domain are routed by the
          edge router via the Host header. Public DNS is not configured (Milestone 7).
        </p>
        <form onSubmit={create} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium">Website</label>
            <select className="input" value={websiteId} onChange={(e) => setWebsiteId(e.target.value)} required>
              {websites.map((site) => (
                <option key={site.id} value={site.id}>{site.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Subdomain</label>
            <input
              className="input"
              value={subdomain}
              onChange={(e) => setSubdomain(e.target.value)}
              placeholder="site"
              minLength={3}
              maxLength={63}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Canonical URL</label>
            <select className="input" value={canonical} onChange={(e) => setCanonical(e.target.value as typeof canonical)}>
              <option value="non-www">Non-www (site.qevora.local)</option>
              <option value="www">WWW (www.site.qevora.local)</option>
              <option value="both">Both (no redirect)</option>
            </select>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {message && <p className="text-sm text-green-700">{message}</p>}
          <button type="submit" className="btn-primary">Create subdomain</button>
        </form>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold">Registered domains</h2>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">None yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {items.map((domain) => (
              <li key={domain.id} className="flex items-center justify-between">
                <code className="rounded bg-slate-100 px-1.5 py-0.5">{domain.hostname}</code>
                <span className="text-slate-500">
                  {domain.canonical} · <span className={`badge-${domain.status}`}>{domain.status}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}
