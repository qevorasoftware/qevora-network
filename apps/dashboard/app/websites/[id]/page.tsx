'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { Shell } from '../../../components/shell';
import { useAuth } from '../../../lib/auth';
import { api, ApiError } from '../../../lib/api';

interface Website {
  id: string;
  name: string;
  slug: string;
  status: string;
}

interface Deployment {
  id: string;
  version: number;
  status: string;
  createdAt: number;
  archiveSha256: string;
  manifest: { files: { path: string; sha256: string }[]; totalBytes: number };
}

interface Domain {
  id: string;
  hostname: string;
  canonical: string;
  status: string;
}

export default function WebsiteDetailPage() {
  const params = useParams<{ id: string }>();
  const websiteId = params.id;
  const { user, loading } = useAuth();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [website, setWebsite] = useState<Website | null>(null);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [domains, setDomains] = useState<Domain[]>([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  const load = async () => {
    try {
      const site = await api.get<{ website: Website }>(`/api/v1/websites/${websiteId}`);
      setWebsite(site.website);
      const [deps, doms] = await Promise.all([
        api.get<{ deployments: Deployment[] }>(`/api/v1/websites/${websiteId}/deployments`),
        api.get<{ items: Domain[] }>(`/api/v1/websites/${websiteId}/domains`),
      ]);
      setDeployments(deps.deployments);
      setDomains(doms.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load website');
    }
  };

  useEffect(() => {
    if (user && websiteId) void load();
  }, [user, websiteId]);

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError('Choose a ZIP file to upload.');
      return;
    }
    setUploading(true);
    setError('');
    setMessage('');
    try {
      await api.upload(`/api/v1/websites/${websiteId}/deployments`, file);
      setMessage('Deployment successful — the site is live on the preview route.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Deployment failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const rollback = async (deploymentId: string) => {
    setError('');
    setMessage('');
    try {
      await api.post(`/api/v1/deployments/${deploymentId}/rollback`);
      setMessage('Rollback complete.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Rollback failed');
    }
  };

  if (!user || !website) {
    return (
      <Shell>
        <p className="text-slate-500">Loading…</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="card">
        <h1 className="text-2xl font-semibold">{website.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Slug: <code className="rounded bg-slate-100 px-1.5 py-0.5">{website.slug}</code>
          <span className={`badge-${website.status} ml-3`}>{website.status}</span>
        </p>
        <p className="mt-2 text-sm">
          Preview:{' '}
          <a href={`/preview/${website.slug}`} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
            /preview/{website.slug}
          </a>
        </p>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold">Deploy static ZIP</h2>
        <form onSubmit={upload} className="mt-3 flex items-center gap-3">
          <input ref={fileRef} type="file" accept=".zip,application/zip" className="text-sm" />
          <button type="submit" disabled={uploading} className="btn-primary">
            {uploading ? 'Deploying…' : 'Deploy'}
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {message && <p className="mt-3 text-sm text-green-700">{message}</p>}
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold">Deployments</h2>
        {deployments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No deployments yet.</p>
        ) : (
          <div className="mt-3 overflow-hidden rounded-md border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-medium">Version</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Files</th>
                  <th className="px-4 py-2 font-medium">SHA-256</th>
                  <th className="px-4 py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deployments.map((dep) => (
                  <tr key={dep.id}>
                    <td className="px-4 py-3">v{dep.version}</td>
                    <td className="px-4 py-3">
                      <span className={`badge-${dep.status}`}>{dep.status}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{dep.manifest.files.length}</td>
                    <td className="px-4 py-3">
                      <code className="text-xs text-slate-500">{dep.archiveSha256.slice(0, 12)}…</code>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => rollback(dep.id)} className="btn-secondary text-xs">
                        Roll back
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold">Domains</h2>
        {domains.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No domains. Create a local subdomain in the Domains page.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {domains.map((domain) => (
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
